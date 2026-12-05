/**
 * ============================================================================
 * AgenteCopilot.js — "Tomada única" que liga o app ao agente de IA
 * ============================================================================
 *
 * O resto do aplicativo NUNCA conversa diretamente com o simulador ou com o
 * Direct Line. Ele sempre usa este arquivo. Assim, trocar o simulador pelo
 * agente real do Microsoft Copilot Studio é só uma questão de configuração
 * (variável AGENTE_MODO no .env do servidor), sem reescrever telas.
 *
 * CONTRATO (interface) que os dois "motores" implementam:
 *
 *   const agente = new Motor({ usuario });
 *   await agente.conectar();                    // abre a conversa
 *   agente.aoReceber((atividade) => { ... });   // escuta as respostas
 *   await agente.enviar({ texto, valor });      // manda uma mensagem
 *   agente.desconectar();                       // encerra
 *   agente.nome                                  // nome para exibir na tela
 *
 * As respostas seguem o formato de "atividade" do Bot Framework (o mesmo do
 * Copilot Studio): { type: 'message', text, suggestedActions, attachments,
 * channelData, from: { role: 'bot' } }.
 *
 * Motores disponíveis:
 *   - 'simulador'  → ./StudioCopilot.js       (simulador local, funciona offline)
 *   - 'directline' → ./DirectLineCopilot.js   (agente real via Direct Line)
 */

import { StudioCopilot } from './StudioCopilot.js';
import { DirectLineCopilot } from './DirectLineCopilot.js';
import { buscarElemento, CAMINHOS, ESFERAS, REGULAMENTOS } from '../dados/elementos.js';
import { modelosPorCaminho } from '../dados/modelos.js';

/**
 * Cria o motor do agente de acordo com o modo.
 * >>> PONTO DE TROCA: é aqui que o modo decide qual motor é usado. <<<
 *
 * @param {'simulador'|'directline'} modo
 * @param {object} opcoes  { usuario: { id, nome } }
 */
export function criarAgente(modo, opcoes = {}) {
  if (modo === 'directline') {
    return new DirectLineCopilot(opcoes);
  }
  return new StudioCopilot(opcoes);
}

/** Rótulo legível de um item de lista (esfera, regulamento, caminho). */
function rotulo(lista, id) {
  return lista.find((i) => i.id === id)?.rotulo || id || 'não informado';
}

/**
 * Resume o contexto do ETP em texto corrido. Esse resumo vai junto de cada
 * pedido ao agente, para que ele não precise "adivinhar" nada.
 */
export function resumirContexto(etp) {
  const c = etp.contexto || {};
  const n = etp.necessidadeInicial || {};
  const linhas = [
    `Ente: ${rotulo(ESFERAS, c.esfera)}${c.municipio ? ` — ${c.municipio}` : ''}${c.uf ? `/${c.uf}` : ''}`,
    `Órgão/Secretaria: ${c.orgao || 'não informado'}`,
    `Regulamento: ${rotulo(REGULAMENTOS, c.regulamento)}${c.regulamentoLocal ? ` (${c.regulamentoLocal})` : ''}`,
    `Caminho de contratação pretendido: ${rotulo(CAMINHOS, c.caminho)}`,
    `Problema relatado: ${n.problema || 'não informado'}`,
    `Objeto que se pretende contratar: ${n.objeto || 'não informado'}`,
    `Público afetado: ${n.publico || 'não informado'}`,
    `Dados concretos disponíveis: ${n.dadosConcretos || 'não informados'}`,
    `Prazo desejado: ${n.prazo || 'não informado'}`,
  ];
  return linhas.join('\n');
}

/**
 * Monta o pedido de sugestão para UM elemento do ETP.
 *
 * O pedido tem duas partes:
 *  - texto: instrução em linguagem natural (funciona com qualquer agente
 *           generativo do Copilot Studio, sem configuração extra);
 *  - valor: os mesmos dados em formato estruturado (JSON), que chegam ao
 *           Copilot Studio em "Activity.Value" e podem ser lidos por um tópico.
 */
export function montarPedidoElemento(etp, inciso) {
  const def = buscarElemento(inciso);
  const modelos = modelosPorCaminho(etp.contexto?.caminho).map((m) => `${m.orgao} (${m.ano || 's/ano'}): ${m.pontoForte}`);
  const preenchidos = Object.entries(etp.elementos || {})
    .filter(([i, v]) => i !== inciso && (v?.texto || '').trim())
    .map(([i, v]) => `Inciso ${i}: ${v.texto.trim().slice(0, 600)}`);

  const texto = [
    `Por favor, redija uma PRIMEIRA VERSÃO do inciso ${inciso} do ETP — "${def.titulo}" (art. 18, §1º, Lei nº 14.133/2021).`,
    `O que a lei pede: ${def.descricaoLegal}`,
    '',
    'Contexto informado pelo servidor:',
    resumirContexto(etp),
    preenchidos.length ? `\nTrechos já escritos do ETP:\n${preenchidos.join('\n')}` : '',
    modelos.length ? `\nModelos de referência (use o MÉTODO, não o objeto):\n${modelos.join('\n')}` : '',
    '',
    'Regras obrigatórias:',
    '1. NÃO invente números, datas, nomes, preços ou fontes. Quando faltar um dado, escreva [PREENCHER: descrição do dado].',
    '2. Seja neutro: não cite marcas nem empresas e não diga que alguma é "a melhor".',
    `3. Bom exemplo de referência: "${def.exemploBom}"`,
    `4. Evite: "${def.exemploRuim}"`,
    '5. Responda apenas com o texto do inciso, em português, pronto para colar no documento.',
  ]
    .filter((l) => l !== '')
    .join('\n');

  return {
    texto,
    valor: {
      acao: 'sugerir_elemento',
      documento: 'ETP',
      inciso,
      titulo: def.titulo,
      contexto: etp.contexto,
      necessidadeInicial: etp.necessidadeInicial,
      elementos: Object.fromEntries(Object.entries(etp.elementos || {}).map(([i, v]) => [i, v?.texto || ''])),
    },
  };
}

/** Monta um pedido de revisão crítica de um elemento já escrito. */
export function montarPedidoRevisao(etp, inciso) {
  const def = buscarElemento(inciso);
  const atual = etp.elementos?.[inciso]?.texto || '';
  return {
    texto: [
      `Revise criticamente o inciso ${inciso} ("${def.titulo}") do ETP abaixo, apontando o que falta para ficar específico, coerente e aderente à Lei nº 14.133/2021.`,
      'Não invente dados; indique quais informações o servidor precisa buscar.',
      '',
      `Texto atual:\n${atual}`,
      '',
      `Contexto:\n${resumirContexto(etp)}`,
    ].join('\n'),
    valor: { acao: 'revisar_elemento', documento: 'ETP', inciso, texto: atual, contexto: etp.contexto },
  };
}

/**
 * Extrai de uma resposta do agente o texto que pode ser inserido no ETP.
 * - Se o agente devolver channelData.etp = { inciso, sugestao }, usamos isso
 *   (é o que o simulador faz e o que recomendamos configurar no agente real).
 * - Caso contrário, usamos o texto inteiro da mensagem.
 */
export function extrairSugestao(atividade) {
  const estruturado = atividade?.channelData?.etp || atividade?.value?.etp;
  if (estruturado?.sugestao) return { inciso: estruturado.inciso || null, texto: estruturado.sugestao };
  if (atividade?.text) return { inciso: null, texto: atividade.text };
  return null;
}
