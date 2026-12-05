/**
 * ============================================================================
 * validador.js — Trava de completude dos 13 elementos (art. 18, Lei 14.133)
 * ============================================================================
 *
 * Regras implementadas (funcionam 100% offline, pois rodam no navegador):
 *
 *  1. Os 5 elementos OBRIGATÓRIOS (I, IV, VI, VIII, XIII) precisam ter texto.
 *     Se algum estiver vazio, o ETP NÃO pode ser finalizado.
 *  2. Os outros 8 elementos podem ficar sem texto, mas SOMENTE se o usuário
 *     marcar "Não se aplica" E escrever uma justificativa expressa.
 *  3. Marcadores "[PREENCHER ...]" deixados pelo assistente indicam dados que
 *     a IA NÃO inventou e que o servidor precisa completar. Enquanto existirem,
 *     o ETP também não pode ser finalizado (prevenção contra alucinação).
 *
 * Este arquivo não mexe na tela: ele só recebe o ETP e devolve um relatório.
 * Isso facilita os testes automatizados (ver pasta /tests).
 */

import { ELEMENTOS } from './dados/elementos.js';

/** Tamanho mínimo (em caracteres) para considerar um texto "preenchido". */
export const TAMANHO_MINIMO = 20;

/** Tamanho mínimo para uma justificativa de "não se aplica". */
export const TAMANHO_MINIMO_JUSTIFICATIVA = 15;

/** Expressão que encontra os marcadores de dado pendente. */
export const REGEX_PENDENTE = /\[PREENCHER[^\]]*\]/gi;

/** Remove espaços extras e devolve o texto limpo (ou string vazia). */
function limpar(texto) {
  return (texto || '').replace(/\s+/g, ' ').trim();
}

/**
 * Avalia UM elemento e devolve sua situação.
 *
 * @param {object} definicao  item da lista ELEMENTOS
 * @param {object} valor      { texto, naoSeAplica, justificativa } do ETP
 * @returns {{inciso, situacao, mensagem, pendencias}}
 *   situacao pode ser:
 *    - 'ok'            preenchido corretamente
 *    - 'justificado'   opcional, marcado como "não se aplica" com justificativa
 *    - 'pendente'      tem marcadores [PREENCHER] a completar
 *    - 'falta'         obrigatório vazio (bloqueia)
 *    - 'sem-justificativa' opcional vazio sem justificativa (bloqueia)
 */
export function avaliarElemento(definicao, valor = {}) {
  const texto = limpar(valor.texto);
  const pendencias = (valor.texto || '').match(REGEX_PENDENTE) || [];

  // Caso 1: elemento opcional marcado como "não se aplica".
  if (!definicao.obrigatorio && valor.naoSeAplica) {
    const just = limpar(valor.justificativa);
    if (just.length >= TAMANHO_MINIMO_JUSTIFICATIVA) {
      return { inciso: definicao.inciso, situacao: 'justificado', mensagem: 'Ausência justificada.', pendencias: [] };
    }
    return {
      inciso: definicao.inciso,
      situacao: 'sem-justificativa',
      mensagem: 'Você marcou "não se aplica", mas falta escrever a justificativa (mínimo de uma frase).',
      pendencias: [],
    };
  }

  // Caso 2: texto vazio ou curto demais.
  if (texto.length < TAMANHO_MINIMO) {
    if (definicao.obrigatorio) {
      return {
        inciso: definicao.inciso,
        situacao: 'falta',
        mensagem: 'Elemento obrigatório pela lei (art. 18, §2º). Preencha para poder finalizar.',
        pendencias: [],
      };
    }
    return {
      inciso: definicao.inciso,
      situacao: 'sem-justificativa',
      mensagem: 'Preencha este elemento ou marque "não se aplica" e escreva a justificativa.',
      pendencias: [],
    };
  }

  // Caso 3: preenchido, mas com dados ainda a completar.
  if (pendencias.length > 0) {
    return {
      inciso: definicao.inciso,
      situacao: 'pendente',
      mensagem: `Há ${pendencias.length} dado(s) marcado(s) como [PREENCHER] para você completar.`,
      pendencias,
    };
  }

  return { inciso: definicao.inciso, situacao: 'ok', mensagem: 'Preenchido.', pendencias: [] };
}

/**
 * Valida o ETP inteiro.
 *
 * @param {object} etp  objeto do rascunho (ver armazenamento.js → novoEtp)
 * @returns {{
 *   podeFinalizar: boolean,
 *   resultados: object[],
 *   faltamObrigatorios: string[],
 *   faltamJustificativas: string[],
 *   pendentes: string[],
 *   progresso: number   // 0 a 100
 * }}
 */
export function validarEtp(etp) {
  const resultados = ELEMENTOS.map((def) => avaliarElemento(def, etp?.elementos?.[def.inciso]));

  const faltamObrigatorios = resultados.filter((r) => r.situacao === 'falta').map((r) => r.inciso);
  const faltamJustificativas = resultados.filter((r) => r.situacao === 'sem-justificativa').map((r) => r.inciso);
  const pendentes = resultados.filter((r) => r.situacao === 'pendente').map((r) => r.inciso);
  const concluidos = resultados.filter((r) => r.situacao === 'ok' || r.situacao === 'justificado').length;

  return {
    podeFinalizar: faltamObrigatorios.length === 0 && faltamJustificativas.length === 0 && pendentes.length === 0,
    resultados,
    faltamObrigatorios,
    faltamJustificativas,
    pendentes,
    progresso: Math.round((concluidos / ELEMENTOS.length) * 100),
  };
}
