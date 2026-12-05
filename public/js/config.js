/**
 * ============================================================================
 * config.js — Configurações do FRONT-END (o que roda no navegador)
 * ============================================================================
 *
 * ATENÇÃO: NUNCA coloque segredos (chaves, senhas, "secret" do Direct Line)
 * neste arquivo. Tudo o que está aqui é público e pode ser lido por qualquer
 * pessoa que abrir o site. Os segredos ficam no arquivo .env do SERVIDOR.
 *
 * Como o modo do agente é escolhido (em ordem de prioridade):
 *   1. O servidor responde em /api/config com { modoAgente: 'directline' }
 *      quando a variável AGENTE_MODO=directline está no .env (recomendado).
 *   2. Se o servidor não responder (ex.: site estático ou offline), vale o
 *      último modo recebido e guardado no aparelho.
 *   3. Se nunca houve resposta, vale MODO_AGENTE_PADRAO abaixo.
 *
 * >>> Veja o README.md, seção "Como trocar o simulador pelo agente real". <<<
 */

export const CONFIG = {
  /** Nome exibido no topo do aplicativo. */
  NOME_APP: 'ETP Público',

  /**
   * Modo do agente quando o servidor não disser nada:
   *  - 'simulador'  → usa o arquivo js/agente/StudioCopilot.js (sem internet, sem custo)
   *  - 'directline' → conversa com o agente real do Microsoft Copilot Studio
   *                   (exige o servidor com DIRECT_LINE_SECRET ou COPILOT_TOKEN_ENDPOINT)
   */
  MODO_AGENTE_PADRAO: 'simulador',

  /*
   * Os endereços abaixo são RELATIVOS (sem "/" no início). Assim o app funciona
   * tanto no servidor Node (http://localhost:3000/) quanto numa subpasta, como
   * no GitHub Pages (https://agentes-de-ia-unicarioca.github.io/square/public/).
   * No GitHub Pages não existe servidor: essas chamadas falham com elegância e
   * o app segue com o simulador e com os rascunhos salvos no aparelho.
   * Se o backend estiver em outro domínio, coloque o endereço completo,
   * por exemplo: 'https://meu-backend.exemplo.gov.br/api/directline/token'.
   */

  /** Endereço (no nosso servidor) que entrega o token temporário do Direct Line. */
  URL_TOKEN: 'api/directline/token',

  /** Endereço (no nosso servidor) que informa as configurações públicas. */
  URL_CONFIG: 'api/config',

  /** Endereço (no nosso servidor) que recebe os rascunhos sincronizados. */
  URL_RASCUNHOS: 'api/rascunhos',

  /** Intervalo (ms) entre tentativas automáticas de sincronização. */
  INTERVALO_SINCRONIZACAO_MS: 30000,

  /** Tempo máximo (ms) esperando a resposta do agente antes de avisar o usuário. */
  TEMPO_LIMITE_AGENTE_MS: 45000,
};
