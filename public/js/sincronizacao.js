/**
 * ============================================================================
 * sincronizacao.js — Detecção de conexão e fila de sincronização
 * ============================================================================
 *
 * Como funciona, em palavras simples:
 *  1. Tudo o que o servidor público digita é salvo PRIMEIRO no aparelho
 *     (IndexedDB). Isso nunca depende da internet.
 *  2. Cada alteração também entra numa "fila" de pendências.
 *  3. Quando há internet, a fila é enviada ao servidor do sistema
 *     (PUT /api/rascunhos/:id) e as mensagens ao agente digitadas offline
 *     são entregues.
 *  4. A tela mostra o status: Online, Offline, Sincronizando ou Sincronizado.
 *
 * Se o app estiver hospedado sem o servidor Node (ex.: site estático), a
 * sincronização de rascunhos é desligada automaticamente e os dados ficam só
 * no aparelho — o que continua funcionando normalmente.
 */

import { CONFIG } from './config.js';
import { enfileirar, lerFila, removerDaFila, obterRascunho, salvarRascunho } from './armazenamento.js';

/** Estados possíveis exibidos na tela. */
export const STATUS = {
  ONLINE: 'online',
  OFFLINE: 'offline',
  SINCRONIZANDO: 'sincronizando',
  SINCRONIZADO: 'sincronizado',
  PENDENTE: 'pendente',
  /** Sem servidor de sincronização (ex.: GitHub Pages): tudo fica no aparelho. */
  LOCAL: 'local',
};

let statusAtual = navigator.onLine ? STATUS.ONLINE : STATUS.OFFLINE;
const ouvintesStatus = [];
let sincronizando = false;
let servidorAceitaRascunhos = true;

/** Função que entrega mensagens ao agente (registrada pelo app). */
let entregadorDeMensagens = null;

/** Permite que a tela seja avisada quando o status mudar. */
export function aoMudarStatus(callback) {
  ouvintesStatus.push(callback);
  callback(statusAtual);
}

function definirStatus(novo, detalhe = '') {
  statusAtual = novo;
  ouvintesStatus.forEach((cb) => cb(novo, detalhe));
}

export function statusConexao() {
  return statusAtual;
}

/** O app registra aqui como enviar ao agente uma mensagem que estava na fila. */
export function registrarEntregadorDeMensagens(funcao) {
  entregadorDeMensagens = funcao;
}

/** Marca um rascunho como alterado: entra na fila e tenta sincronizar. */
export async function marcarParaSincronizar(etpId) {
  const fila = await lerFila();
  // Evita duplicar: um rascunho só precisa aparecer uma vez na fila.
  if (!fila.some((i) => i.tipo === 'rascunho' && i.etpId === etpId)) {
    await enfileirar({ tipo: 'rascunho', etpId });
  }
  if (navigator.onLine) {
    agendarSincronizacao();
  } else {
    definirStatus(STATUS.OFFLINE);
  }
}

/** Guarda uma mensagem ao agente para enviar quando a internet voltar. */
export async function enfileirarMensagemAgente(etpId, mensagem) {
  await enfileirar({ tipo: 'mensagem-agente', etpId, mensagem });
  definirStatus(navigator.onLine ? STATUS.PENDENTE : STATUS.OFFLINE);
}

let timerAgendado = null;
/** Espera o usuário parar de digitar (2 s) antes de sincronizar. */
function agendarSincronizacao() {
  clearTimeout(timerAgendado);
  timerAgendado = setTimeout(sincronizarAgora, 2000);
}

/** Envia um rascunho ao servidor. Devolve true se deu certo. */
async function enviarRascunho(etpId) {
  if (!servidorAceitaRascunhos) return true; // modo "somente local"
  const etp = await obterRascunho(etpId);
  if (!etp) return true; // foi excluído: nada a enviar
  const resposta = await fetch(`${CONFIG.URL_RASCUNHOS}/${encodeURIComponent(etpId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(etp),
  });
  // Sem servidor do sistema (ex.: GitHub Pages devolve 404/405 e uma página
  // HTML em vez de JSON). Nesse caso os rascunhos ficam só no aparelho.
  const tipo = resposta.headers.get('content-type') || '';
  if ([404, 405, 501, 503].includes(resposta.status) || (resposta.ok && !tipo.includes('json'))) {
    // Não há servidor do sistema (hospedagem estática): fica só no aparelho.
    servidorAceitaRascunhos = false;
    return true;
  }
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  etp.sincronizadoEm = new Date().toISOString();
  await salvarRascunho(etp);
  return true;
}

/** Processa toda a fila de pendências, na ordem em que foram criadas. */
export async function sincronizarAgora() {
  if (sincronizando || !navigator.onLine) return;
  const fila = await lerFila();
  if (!fila.length) {
    definirStatus(servidorAceitaRascunhos ? STATUS.SINCRONIZADO : STATUS.LOCAL);
    return;
  }

  sincronizando = true;
  definirStatus(STATUS.SINCRONIZANDO);
  try {
    for (const item of fila) {
      if (item.tipo === 'rascunho') {
        await enviarRascunho(item.etpId);
      } else if (item.tipo === 'mensagem-agente') {
        if (!entregadorDeMensagens) continue; // o chat ainda não foi aberto
        await entregadorDeMensagens(item);
      }
      await removerDaFila(item.idFila);
    }
    const restante = await lerFila();
    if (restante.length) definirStatus(STATUS.PENDENTE);
    else if (servidorAceitaRascunhos) definirStatus(STATUS.SINCRONIZADO);
    else definirStatus(STATUS.LOCAL, 'Este endereço não tem servidor de sincronização: os rascunhos ficam salvos neste aparelho. Use o Backup (.json) para levar a outro computador.');
  } catch (erro) {
    console.warn('[sincronizacao] falhou, tentaremos de novo', erro);
    definirStatus(STATUS.PENDENTE, 'Não foi possível sincronizar agora. Tentaremos novamente.');
  } finally {
    sincronizando = false;
  }
}

/**
 * Descobre se existe o servidor do sistema (rota api/config respondendo JSON).
 * No GitHub Pages não existe: os rascunhos passam a ficar só no aparelho e o
 * indicador mostra "Salvo no aparelho" em vez de "Sincronizado".
 */
async function verificarServidor() {
  try {
    const resposta = await fetch(CONFIG.URL_CONFIG, { cache: 'no-store' });
    const tipo = resposta.headers.get('content-type') || '';
    servidorAceitaRascunhos = resposta.ok && tipo.includes('json');
  } catch {
    // Sem internet: não dá para saber agora; tentaremos de novo ao sincronizar.
  }
}

/** Liga os "sensores" de conexão do navegador. Chamado uma vez no início. */
export async function iniciarSincronizacao() {
  window.addEventListener('online', async () => {
    definirStatus(STATUS.ONLINE);
    await verificarServidor();
    sincronizarAgora();
  });
  window.addEventListener('offline', () => definirStatus(STATUS.OFFLINE));

  // O Service Worker avisa quando a sincronização em segundo plano dispara.
  navigator.serviceWorker?.addEventListener('message', (evento) => {
    if (evento.data?.tipo === 'sincronizar') sincronizarAgora();
  });

  // Tentativa periódica (caso algum evento se perca).
  setInterval(() => {
    if (navigator.onLine) sincronizarAgora();
  }, CONFIG.INTERVALO_SINCRONIZACAO_MS);

  if (navigator.onLine) {
    await verificarServidor();
    sincronizarAgora();
  }
}
