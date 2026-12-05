/**
 * ============================================================================
 * DirectLineCopilot.js — Conexão com o agente REAL do Microsoft Copilot Studio
 * ============================================================================
 *
 * Opção de arquitetura escolhida: "Interface Web Customizada com Direct Line
 * API" (ver docs/ARQUITETURA.md para a matriz de custo-benefício).
 *
 * Fluxo de segurança:
 *   1. O navegador pede um TOKEN TEMPORÁRIO ao NOSSO servidor
 *      (GET /api/directline/token). O segredo do canal fica só no servidor.
 *   2. Com o token, o navegador abre uma conversa no Direct Line
 *      (POST {dominio}/conversations).
 *   3. As respostas chegam por WebSocket (streamUrl). Se o WebSocket falhar
 *      (proxy de prefeitura, por exemplo), caímos para "polling" HTTP.
 *   4. O token é renovado automaticamente antes de expirar.
 *
 * Referência do protocolo: Bot Framework Direct Line API 3.0.
 * Nenhuma biblioteca externa é necessária: usamos fetch e WebSocket nativos.
 */

import { CONFIG } from '../config.js';

/** Domínio padrão do Direct Line (o servidor pode informar um domínio regional). */
const DOMINIO_PADRAO = 'https://directline.botframework.com/v3/directline';

/** Renova o token a cada 15 minutos (ele costuma durar 30 a 60 minutos). */
const INTERVALO_RENOVACAO_MS = 15 * 60 * 1000;

/** Intervalo do polling quando o WebSocket não está disponível. */
const INTERVALO_POLLING_MS = 1500;

export class DirectLineCopilot {
  /**
   * @param {object} opcoes
   * @param {{id: string, nome: string}} opcoes.usuario  identificação anônima do usuário
   */
  constructor(opcoes = {}) {
    this.nome = 'Agente Copilot Studio';
    this.usuario = opcoes.usuario || { id: `usuario-${Math.random().toString(36).slice(2, 10)}`, nome: 'Servidor(a)' };
    this.ouvintes = [];
    this.dominio = DOMINIO_PADRAO;
    this.token = null;
    this.conversationId = null;
    this.watermark = null;
    this.socket = null;
    this.timerPolling = null;
    this.timerRenovacao = null;
    this.conectado = false;
  }

  /** Registra uma função que será chamada a cada atividade recebida do agente. */
  aoReceber(callback) {
    this.ouvintes.push(callback);
  }

  /** Repassa a atividade a todos os ouvintes. */
  emitir(atividade) {
    this.ouvintes.forEach((cb) => {
      try {
        cb(atividade);
      } catch (erro) {
        console.error('[DirectLine] erro no ouvinte', erro);
      }
    });
  }

  /** Passo 1: busca o token temporário no nosso servidor. */
  async obterToken() {
    const resposta = await fetch(CONFIG.URL_TOKEN, { method: 'GET', headers: { 'Content-Type': 'application/json' } });
    if (!resposta.ok) {
      const detalhe = await resposta.text();
      throw new Error(`Não foi possível obter o token do agente (HTTP ${resposta.status}). ${detalhe}`);
    }
    const dados = await resposta.json();
    // "dominio" é opcional: usado quando o agente está numa região específica.
    if (dados.dominio) this.dominio = dados.dominio.replace(/\/$/, '');
    this.token = dados.token;
    return dados;
  }

  /** Cabeçalhos padrão das chamadas ao Direct Line. */
  cabecalhos() {
    return { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' };
  }

  /** Passos 1 a 3: obtém token, inicia a conversa e começa a escutar. */
  async conectar() {
    if (this.conectado) return;
    await this.obterToken();

    const resposta = await fetch(`${this.dominio}/conversations`, { method: 'POST', headers: this.cabecalhos() });
    if (!resposta.ok) throw new Error(`Falha ao iniciar a conversa no Direct Line (HTTP ${resposta.status}).`);
    const conversa = await resposta.json();
    this.conversationId = conversa.conversationId;
    if (conversa.token) this.token = conversa.token;

    this.escutar(conversa.streamUrl);
    this.agendarRenovacao();
    this.conectado = true;

    // O Copilot Studio usa este evento para disparar o tópico de saudação
    // ("Conversation Start"). Sem ele, o agente só fala depois do usuário.
    await this.postarAtividade({ type: 'event', name: 'startConversation', locale: 'pt-BR' });
  }

  /** Abre o WebSocket; se não der certo, usa polling HTTP. */
  escutar(streamUrl) {
    if (!streamUrl || !('WebSocket' in globalThis)) {
      this.iniciarPolling();
      return;
    }
    try {
      this.socket = new WebSocket(streamUrl);
      this.socket.onmessage = (evento) => {
        if (!evento.data) return; // mensagens vazias são "ping" do servidor
        const pacote = JSON.parse(evento.data);
        this.processarPacote(pacote);
      };
      this.socket.onerror = () => {
        console.warn('[DirectLine] WebSocket falhou; mudando para polling.');
        this.iniciarPolling();
      };
      this.socket.onclose = () => {
        if (this.conectado) this.iniciarPolling();
      };
    } catch (erro) {
      console.warn('[DirectLine] WebSocket indisponível', erro);
      this.iniciarPolling();
    }
  }

  /** Busca novas atividades periodicamente (plano B do WebSocket). */
  iniciarPolling() {
    if (this.timerPolling) return;
    this.timerPolling = setInterval(async () => {
      try {
        const url = `${this.dominio}/conversations/${this.conversationId}/activities${this.watermark ? `?watermark=${this.watermark}` : ''}`;
        const resposta = await fetch(url, { headers: this.cabecalhos() });
        if (resposta.ok) this.processarPacote(await resposta.json());
      } catch (erro) {
        console.warn('[DirectLine] polling falhou (sem internet?)', erro);
      }
    }, INTERVALO_POLLING_MS);
  }

  /** Recebe um pacote { activities, watermark } e repassa só as do agente. */
  processarPacote(pacote) {
    if (pacote.watermark) this.watermark = pacote.watermark;
    (pacote.activities || [])
      .filter((a) => a.from?.id !== this.usuario.id) // ignora o "eco" das nossas mensagens
      .forEach((a) => this.emitir(a));
  }

  /** Renova o token periodicamente para a conversa não cair. */
  agendarRenovacao() {
    clearInterval(this.timerRenovacao);
    this.timerRenovacao = setInterval(async () => {
      try {
        const resposta = await fetch(`${this.dominio}/tokens/refresh`, { method: 'POST', headers: this.cabecalhos() });
        if (resposta.ok) this.token = (await resposta.json()).token;
      } catch (erro) {
        console.warn('[DirectLine] não foi possível renovar o token', erro);
      }
    }, INTERVALO_RENOVACAO_MS);
  }

  /** Envia uma atividade qualquer ao agente. */
  async postarAtividade(atividade) {
    const corpo = { from: { id: this.usuario.id, name: this.usuario.nome }, locale: 'pt-BR', ...atividade };
    const resposta = await fetch(`${this.dominio}/conversations/${this.conversationId}/activities`, {
      method: 'POST',
      headers: this.cabecalhos(),
      body: JSON.stringify(corpo),
    });
    if (!resposta.ok) throw new Error(`Falha ao enviar mensagem ao agente (HTTP ${resposta.status}).`);
    return resposta.json();
  }

  /**
   * Envia uma mensagem de texto ao agente.
   * @param {{texto: string, valor?: object}} mensagem
   *   - texto: o que o agente "lê"
   *   - valor: dados estruturados (chegam no Copilot Studio como Activity.Value)
   */
  async enviar({ texto, valor }) {
    if (!this.conectado) await this.conectar();
    return this.postarAtividade({ type: 'message', text: texto, value: valor });
  }

  /** Encerra a conversa e libera recursos. */
  desconectar() {
    this.conectado = false;
    clearInterval(this.timerPolling);
    clearInterval(this.timerRenovacao);
    this.timerPolling = null;
    if (this.socket) this.socket.close();
  }
}
