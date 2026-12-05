/**
 * ============================================================================
 * server/server.js — Servidor do ETP Público (Node.js, sem dependências)
 * ============================================================================
 *
 * Este pequeno servidor faz TRÊS coisas:
 *
 *  1. Entrega os arquivos do aplicativo (pasta /public).
 *
 *  2. Entrega ao navegador um TOKEN TEMPORÁRIO do Direct Line para conversar
 *     com o agente do Microsoft Copilot Studio:   GET /api/directline/token
 *     → O SEGREDO do canal nunca sai deste servidor (fica no arquivo .env).
 *     → Duas formas de configurar (escolha UMA no .env):
 *        a) DIRECT_LINE_SECRET     = segredo do canal (Copilot Studio →
 *                                    Configurações → Segurança → Web channel security)
 *        b) COPILOT_TOKEN_ENDPOINT = "Token endpoint" do agente (Copilot Studio →
 *                                    Canais → Aplicativo móvel/Web app), para
 *                                    agentes sem autenticação.
 *
 *  3. Recebe os rascunhos sincronizados pelos navegadores e os guarda em
 *     arquivos JSON na pasta /data/rascunhos:      PUT /api/rascunhos/:id
 *
 * E ainda informa ao navegador qual agente usar:   GET /api/config
 *
 * Para rodar:  npm start   (ou: node server/server.js)
 * Variáveis de ambiente: veja o arquivo .env.example.
 */

import http from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------- Caminhos
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASTA_PUBLICA = path.join(RAIZ, 'public');
const PASTA_RASCUNHOS = path.join(RAIZ, 'data', 'rascunhos');

// ------------------------------------------------- Leitura do arquivo .env
/**
 * Lê o arquivo .env (se existir) e coloca os valores em process.env.
 * Formato: NOME=valor (uma variável por linha; linhas com # são comentários).
 * Variáveis já definidas no sistema têm prioridade sobre o .env.
 */
function carregarEnv() {
  const arquivo = path.join(RAIZ, '.env');
  if (!existsSync(arquivo)) return;
  readFileSync(arquivo, 'utf8')
    .split(/\r?\n/)
    .forEach((linha) => {
      const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (!m || linha.trim().startsWith('#')) return;
      const valor = m[2].replace(/^["']|["']$/g, '');
      if (process.env[m[1]] === undefined) process.env[m[1]] = valor;
    });
}
carregarEnv();

// ----------------------------------------------------------- Configuração
const CONFIG = {
  PORTA: Number(process.env.PORT || 3000),
  /** 'simulador' (padrão) ou 'directline' (agente real do Copilot Studio). */
  AGENTE_MODO: (process.env.AGENTE_MODO || 'simulador').toLowerCase(),
  DIRECT_LINE_SECRET: process.env.DIRECT_LINE_SECRET || '',
  COPILOT_TOKEN_ENDPOINT: process.env.COPILOT_TOKEN_ENDPOINT || '',
  /** Domínio do Direct Line. Vazio = padrão global ou detecção automática. */
  DIRECT_LINE_DOMINIO: (process.env.DIRECT_LINE_DOMINIO || '').replace(/\/$/, ''),
  /** Liga/desliga o recebimento de rascunhos no servidor. */
  SALVAR_RASCUNHOS: (process.env.SALVAR_RASCUNHOS || 'sim').toLowerCase() !== 'nao',
};

const DOMINIO_PADRAO = 'https://directline.botframework.com/v3/directline';
const VERSAO_APP = JSON.parse(readFileSync(path.join(RAIZ, 'package.json'), 'utf8')).version;

// ------------------------------------------------------- Tipos de arquivo
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/** Cabeçalhos de segurança aplicados a todas as respostas. */
const CABECALHOS_SEGURANCA = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

// ----------------------------------------------------------------- Apoio
function responderJson(res, status, dados) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CABECALHOS_SEGURANCA });
  res.end(JSON.stringify(dados));
}

/** Lê o corpo da requisição (com limite de tamanho para evitar abusos). */
function lerCorpo(req, limiteBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const partes = [];
    req.on('data', (parte) => {
      total += parte.length;
      if (total > limiteBytes) {
        reject(new Error('corpo grande demais'));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on('end', () => resolve(Buffer.concat(partes).toString('utf8')));
    req.on('error', reject);
  });
}

/**
 * Limite simples de pedidos por IP (protege o endpoint de token contra abuso).
 * Padrão: 30 pedidos por minuto por endereço IP.
 */
const contadores = new Map();
function dentroDoLimite(ip, limite = 30, janelaMs = 60000) {
  const agora = Date.now();
  const registro = contadores.get(ip) || { inicio: agora, total: 0 };
  if (agora - registro.inicio > janelaMs) {
    registro.inicio = agora;
    registro.total = 0;
  }
  registro.total += 1;
  contadores.set(ip, registro);
  return registro.total <= limite;
}

// ------------------------------------------------------ Direct Line (token)

let dominioDetectado = null;

/**
 * Descobre o domínio regional do Direct Line a partir do token endpoint do
 * Copilot Studio (agentes hospedados fora dos EUA podem usar outra região).
 * Se não conseguir, usa o domínio global padrão.
 */
async function descobrirDominio() {
  if (CONFIG.DIRECT_LINE_DOMINIO) return CONFIG.DIRECT_LINE_DOMINIO;
  if (dominioDetectado) return dominioDetectado;
  if (CONFIG.COPILOT_TOKEN_ENDPOINT) {
    try {
      const origem = new URL(CONFIG.COPILOT_TOKEN_ENDPOINT).origin;
      const versao = new URL(CONFIG.COPILOT_TOKEN_ENDPOINT).searchParams.get('api-version') || '2022-03-01-preview';
      const resposta = await fetch(`${origem}/powervirtualagents/regionalchannelsettings?api-version=${versao}`);
      if (resposta.ok) {
        const dados = await resposta.json();
        const url = dados?.channelUrlsById?.directline;
        if (url) {
          dominioDetectado = `${url.replace(/\/$/, '')}/v3/directline`;
          return dominioDetectado;
        }
      }
    } catch (erro) {
      console.warn('[token] não foi possível detectar a região; usando o domínio padrão.', erro.message);
    }
  }
  dominioDetectado = DOMINIO_PADRAO;
  return dominioDetectado;
}

/** Gera um token temporário do Direct Line (o segredo nunca vai ao navegador). */
async function gerarToken() {
  const dominio = await descobrirDominio();

  // Forma (b): token endpoint do Copilot Studio (sem segredo)
  if (CONFIG.COPILOT_TOKEN_ENDPOINT) {
    const resposta = await fetch(CONFIG.COPILOT_TOKEN_ENDPOINT, { method: 'GET' });
    if (!resposta.ok) throw new Error(`Token endpoint respondeu HTTP ${resposta.status}`);
    const dados = await resposta.json();
    return { token: dados.token, conversationId: dados.conversationId, expires_in: dados.expires_in, dominio };
  }

  // Forma (a): segredo do canal Direct Line / Web channel security
  if (CONFIG.DIRECT_LINE_SECRET) {
    const resposta = await fetch(`${dominio}/tokens/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${CONFIG.DIRECT_LINE_SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (!resposta.ok) throw new Error(`Direct Line respondeu HTTP ${resposta.status}`);
    const dados = await resposta.json();
    return { token: dados.token, conversationId: dados.conversationId, expires_in: dados.expires_in, dominio };
  }

  throw new Error('Nenhuma credencial configurada. Defina DIRECT_LINE_SECRET ou COPILOT_TOKEN_ENDPOINT no .env.');
}

// ------------------------------------------------------------------ Rotas

/** Trata as rotas /api/... */
async function tratarApi(req, res, url) {
  // Configuração pública lida pelo navegador
  if (url.pathname === '/api/config' && req.method === 'GET') {
    return responderJson(res, 200, { modoAgente: CONFIG.AGENTE_MODO === 'directline' ? 'directline' : 'simulador', versao: VERSAO_APP });
  }

  // Token temporário do Direct Line
  if (url.pathname === '/api/directline/token' && req.method === 'GET') {
    const ip = req.socket.remoteAddress || 'desconhecido';
    if (!dentroDoLimite(ip)) return responderJson(res, 429, { erro: 'Muitas solicitações. Aguarde um minuto.' });
    try {
      return responderJson(res, 200, await gerarToken());
    } catch (erro) {
      console.error('[token]', erro.message);
      return responderJson(res, 502, { erro: erro.message });
    }
  }

  // Sincronização de rascunhos
  const m = url.pathname.match(/^\/api\/rascunhos\/([A-Za-z0-9_-]{4,80})$/);
  if (m) {
    if (!CONFIG.SALVAR_RASCUNHOS) return responderJson(res, 501, { erro: 'Sincronização desativada neste servidor.' });
    const arquivo = path.join(PASTA_RASCUNHOS, `${m[1]}.json`);
    if (req.method === 'PUT') {
      try {
        const etp = JSON.parse(await lerCorpo(req));
        if (etp.id !== m[1]) return responderJson(res, 400, { erro: 'O id do corpo não confere com o endereço.' });
        await mkdir(PASTA_RASCUNHOS, { recursive: true });
        await writeFile(arquivo, JSON.stringify({ ...etp, recebidoEm: new Date().toISOString() }, null, 2));
        return responderJson(res, 200, { ok: true, recebidoEm: new Date().toISOString() });
      } catch (erro) {
        return responderJson(res, 400, { erro: `Rascunho inválido: ${erro.message}` });
      }
    }
    if (req.method === 'GET') {
      try {
        return responderJson(res, 200, JSON.parse(await readFile(arquivo, 'utf8')));
      } catch {
        return responderJson(res, 404, { erro: 'Rascunho não encontrado.' });
      }
    }
  }

  return responderJson(res, 404, { erro: 'Rota não encontrada.' });
}

/** Entrega um arquivo da pasta /public (com proteção contra "../"). */
async function servirArquivo(req, res, url) {
  let caminho = decodeURIComponent(url.pathname);
  if (caminho.endsWith('/')) caminho += 'index.html';
  const completo = path.normalize(path.join(PASTA_PUBLICA, caminho));
  if (!completo.startsWith(PASTA_PUBLICA)) {
    res.writeHead(403);
    return res.end('Acesso negado');
  }
  try {
    const info = await stat(completo);
    if (!info.isFile()) throw new Error('não é arquivo');
    const extensao = path.extname(completo).toLowerCase();
    const cabecalhos = {
      'Content-Type': TIPOS[extensao] || 'application/octet-stream',
      // O Service Worker e o HTML não devem ficar presos em cache do navegador.
      'Cache-Control': ['.html', '.webmanifest'].includes(extensao) || completo.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600',
      ...CABECALHOS_SEGURANCA,
    };
    res.writeHead(200, cabecalhos);
    res.end(await readFile(completo));
  } catch {
    // Endereço desconhecido: devolve o app (útil para links diretos).
    res.writeHead(200, { 'Content-Type': TIPOS['.html'], 'Cache-Control': 'no-cache', ...CABECALHOS_SEGURANCA });
    res.end(await readFile(path.join(PASTA_PUBLICA, 'index.html')));
  }
}

// --------------------------------------------------------------- Servidor
const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) await tratarApi(req, res, url);
    else await servirArquivo(req, res, url);
  } catch (erro) {
    console.error('[servidor]', erro);
    if (!res.headersSent) responderJson(res, 500, { erro: 'Erro interno.' });
  }
});

servidor.listen(CONFIG.PORTA, () => {
  console.log('');
  console.log('  ETP Público rodando em  http://localhost:%d', CONFIG.PORTA);
  console.log('  Agente: %s', CONFIG.AGENTE_MODO === 'directline' ? 'Microsoft Copilot Studio (Direct Line)' : 'Simulador local (StudioCopilot.js)');
  if (CONFIG.AGENTE_MODO === 'directline' && !CONFIG.DIRECT_LINE_SECRET && !CONFIG.COPILOT_TOKEN_ENDPOINT) {
    console.log('  ATENÇÃO: AGENTE_MODO=directline, mas faltam DIRECT_LINE_SECRET ou COPILOT_TOKEN_ENDPOINT no .env');
  }
  console.log('');
});

export { servidor, CONFIG };
