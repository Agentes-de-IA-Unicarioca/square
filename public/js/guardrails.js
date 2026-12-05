/**
 * ============================================================================
 * guardrails.js — Detector dos 7 sinais de alerta de um ETP fraco
 * ============================================================================
 *
 * Baseado no "Book prático" (material Square/UniCarioca), seção 7.
 * Os 7 sinais de alerta são:
 *
 *  S1. Necessidade genérica, sem dados concretos (alunos, escolas, diagnóstico)
 *  S2. Quantidade informada sem memória de cálculo
 *  S3. Levantamento de mercado com uma única opção, ou que cita marca/empresa
 *      como "a melhor"
 *  S4. Especificações excessivamente restritivas (direcionamento) sem
 *      justificativa legal
 *  S5. Ausência de justificativa para o parcelamento ou lote único
 *  S6. Conclusão genérica que não retoma a análise anterior
 *  S7. Indícios de texto copiado de outro órgão (nomes, datas ou números
 *      incompatíveis)
 *
 * COMO FUNCIONA: são regras simples de texto (expressões regulares e
 * contagens). Elas NÃO substituem a revisão humana: servem para chamar a
 * atenção do servidor para trechos que merecem um segundo olhar. Por isso a
 * linguagem dos alertas é sempre de sugestão, nunca de acusação.
 *
 * Tudo roda no navegador, portanto funciona OFFLINE.
 */

import { ORGAOS_DOS_MODELOS } from './dados/modelos.js';

/** Nível visual do alerta: 'atencao' (amarelo suave) ou 'importante' (terracota suave). */
const ATENCAO = 'atencao';
const IMPORTANTE = 'importante';

/** Normaliza texto: minúsculas e sem acentos, para comparar com mais facilidade. */
export function normalizar(texto) {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Conta quantos números "de verdade" aparecem no texto (ignora números romanos). */
function contarNumeros(texto) {
  return ((texto || '').match(/\d+([.,]\d+)*/g) || []).length;
}

/** Palavras "relevantes" de um texto (para medir se a conclusão retoma a análise). */
function palavrasRelevantes(texto) {
  const comuns = new Set([
    'para', 'como', 'pela', 'pelo', 'pelos', 'pelas', 'sobre', 'entre', 'mais', 'menos', 'que', 'com', 'sem', 'das', 'dos',
    'uma', 'umas', 'uns', 'este', 'esta', 'esse', 'essa', 'isso', 'aquele', 'aquela', 'sera', 'serao', 'foram', 'foi', 'sao',
    'contratacao', 'administracao', 'secretaria', 'municipal', 'necessidade', 'presente', 'forma', 'onde', 'quando', 'cada',
    'todos', 'todas', 'tambem', 'ainda', 'apos', 'ate', 'desde', 'seus', 'suas', 'nossa', 'nosso', 'objeto',
  ]);
  return new Set(
    normalizar(texto)
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((p) => p.length >= 5 && !comuns.has(p)),
  );
}

/**
 * Remove os marcadores [PREENCHER: ...]. Eles são orientações para o servidor
 * (não fazem parte do texto final) e não devem disparar alertas.
 */
function semMarcadores(texto) {
  return (texto || '').replace(/\[PREENCHER[^\]]*\]/gi, ' ');
}

/** Texto do elemento, sem marcadores (string vazia quando ausente). */
function textoDe(etp, inciso) {
  return semMarcadores(etp?.elementos?.[inciso]?.texto);
}

// ---------------------------------------------------------------------------
// Cada função abaixo implementa UM sinal de alerta.
// Todas recebem o ETP e devolvem uma lista de alertas (vazia se estiver tudo bem).
// Formato do alerta: { sinal, inciso, nivel, titulo, mensagem }
// ---------------------------------------------------------------------------

/** S1 — Necessidade genérica, sem dados concretos. */
export function sinalNecessidadeGenerica(etp) {
  const texto = textoDe(etp, 'I');
  if (texto.trim().length === 0) return [];
  const n = normalizar(texto);
  const numeros = contarNumeros(texto);
  const temDiagnostico = /(levantamento|diagnostico|censo|pesquisa|relatorio|vistoria|inep|ideb|saeb|indicador|avaliacao|dados)/.test(n);
  if (numeros === 0 || (numeros < 2 && !temDiagnostico) || texto.trim().length < 120) {
    return [
      {
        sinal: 'S1',
        inciso: 'I',
        nivel: IMPORTANTE,
        titulo: 'Necessidade genérica',
        mensagem:
          'A necessidade parece genérica. Inclua dados concretos: quantas escolas/unidades, quantas pessoas afetadas, qual levantamento ou diagnóstico e quando foi feito.',
      },
    ];
  }
  return [];
}

/** S2 — Quantidade sem memória de cálculo. */
export function sinalQuantidadeSemMemoria(etp) {
  const texto = textoDe(etp, 'IV');
  if (texto.trim().length === 0) return [];
  const n = normalizar(texto);
  const temConta = /[+×x*=÷/]\s*\d|\d\s*[+×x*=÷/]/.test(texto);
  const temPalavraCalculo = /(memoria de calculo|calculo|por aluno|por escola|por turma|por unidade|multiplicad|somad|totaliz|resultando|considerando|com base)/.test(n);
  if (!temConta && !temPalavraCalculo) {
    return [
      {
        sinal: 'S2',
        inciso: 'IV',
        nivel: IMPORTANTE,
        titulo: 'Quantidade sem memória de cálculo',
        mensagem:
          'A quantidade aparece sem a conta que a justifica. Mostre de onde vem o número (ex.: 420 para reposição + 180 para ampliação = 600 unidades).',
      },
    ];
  }
  return [];
}

/** S3 — Mercado com uma única opção ou "a melhor empresa". */
export function sinalMercadoFraco(etp) {
  const texto = textoDe(etp, 'V');
  if (texto.trim().length === 0) return [];
  const n = normalizar(texto);
  const alertas = [];

  // Conta marcadores de alternativas: (a) (b), a) b), 1. 2., "alternativa", "opção".
  const marcadores = new Set();
  (texto.match(/\(([a-e])\)|(^|\s)([a-e])\)/gim) || []).forEach((m) => marcadores.add(m.replace(/[^a-e]/gi, '').toLowerCase()));
  (texto.match(/(^|\n)\s*\d+[.)-]/g) || []).forEach((m, i) => marcadores.add(`n${i}`));
  const mencoesAlternativa = (n.match(/alternativa|opcao|cenario|possibilidade/g) || []).length;
  const numeroPorExtenso = /(duas|tres|quatro|cinco|2|3|4|5)\s+(alternativas|opcoes|cenarios|solucoes|possibilidades)/.test(n);

  if (marcadores.size < 2 && mencoesAlternativa < 2 && !numeroPorExtenso) {
    alertas.push({
      sinal: 'S3',
      inciso: 'V',
      nivel: IMPORTANTE,
      titulo: 'Levantamento de mercado com uma única opção',
      mensagem:
        'Compare pelo menos duas alternativas de forma objetiva (ex.: licitação própria × adesão a ata × locação), indicando preço e prazo de cada uma.',
    });
  }

  if (/(a|o) melhor (empresa|fornecedor|do mercado|solucao do mercado|marca)|melhor do mercado|lider (de|do) mercado|unica empresa capaz/.test(n)) {
    alertas.push({
      sinal: 'S3',
      inciso: 'V',
      nivel: IMPORTANTE,
      titulo: 'Escolha baseada em "a melhor empresa"',
      mensagem:
        'Evite afirmar que uma empresa ou marca é "a melhor". Justifique a escolha com critérios objetivos (preço, prazo, desempenho), comparando tipos de solução.',
    });
  }
  return alertas;
}

/** S4 — Especificação restritiva / direcionamento sem justificativa. */
export function sinalEspecificacaoRestritiva(etp) {
  const alertas = [];
  const caminho = etp?.contexto?.caminho;
  ['III', 'VII'].forEach((inciso) => {
    const texto = textoDe(etp, inciso);
    if (!texto.trim()) return;
    const n = normalizar(texto);
    const restritivo =
      /((?<!sem (indicacao de )?)\bmarca\b(?! ou similar)(?! de referencia)|exclusivamente (da|do|de)|somente (a|o) (fabricante|empresa)|unico fornecedor|apenas (a|o) (fabricante|empresa)|patente(ad)?|modelo exclusivo|cor exclusiva|nao sera aceito similar)/.test(n);
    const temJustificativa = /(justifica|em razao|porque|pois|art\.? ?74|inexigibilidade|padronizacao|compatibilidade|exclusividade comprovada|atestado de exclusividade)/.test(n);
    if (restritivo && !temJustificativa) {
      alertas.push({
        sinal: 'S4',
        inciso,
        nivel: IMPORTANTE,
        titulo: 'Especificação possivelmente restritiva',
        mensagem:
          caminho === 'inexigibilidade'
            ? 'Há indicação de marca/fornecedor exclusivo. Na inexigibilidade isso é possível, mas precisa estar justificado e comprovado (ex.: atestado de exclusividade).'
            : 'Há termos que podem direcionar a contratação a um único fornecedor (marca, exclusividade). Retire-os ou justifique tecnicamente; prefira "ou similar/equivalente".',
      });
    }
  });
  return alertas;
}

/** S5 — Parcelamento sem justificativa. */
export function sinalParcelamentoSemJustificativa(etp) {
  const texto = textoDe(etp, 'VIII');
  const n = normalizar(texto);
  if (!texto.trim()) {
    return [
      {
        sinal: 'S5',
        inciso: 'VIII',
        nivel: IMPORTANTE,
        titulo: 'Parcelamento sem justificativa',
        mensagem: 'A justificativa para parcelar ou não a contratação nunca pode faltar. Diga se será lote único ou dividido, e por quê.',
      },
    ];
  }
  const falaDeLote = /(lote|parcel|agrupa|itens? separad|divisao|dividid|item unico|por item)/.test(n);
  const explica = /(pois|porque|em razao|devido|uma vez que|considerando|tendo em vista|justifica|visto que|ja que)/.test(n);
  if (!falaDeLote || !explica) {
    return [
      {
        sinal: 'S5',
        inciso: 'VIII',
        nivel: ATENCAO,
        titulo: 'Justificativa de parcelamento incompleta',
        mensagem:
          'Deixe claro se a opção é por lote único ou parcelamento, e explique o motivo (padronização, logística, competitividade, economia de escala).',
      },
    ];
  }
  return [];
}

/** S6 — Conclusão genérica que não retoma a análise. */
export function sinalConclusaoGenerica(etp) {
  const texto = textoDe(etp, 'XIII');
  if (!texto.trim()) return [];
  const n = normalizar(texto);
  const curta = texto.trim().length < 140;
  const palavrasConclusao = palavrasRelevantes(texto);
  const anteriores = palavrasRelevantes([textoDe(etp, 'I'), textoDe(etp, 'V'), textoDe(etp, 'VI')].join(' '));
  let emComum = 0;
  palavrasConclusao.forEach((p) => {
    if (anteriores.has(p)) emComum += 1;
  });
  const citaValorOuCaminho = /(r\$|valor|licitacao|pregao|adesao|ata|dispensa|inexigibilidade|cooperacao|alternativa)/.test(n);
  if (curta || emComum < 3 || !citaValorOuCaminho) {
    return [
      {
        sinal: 'S6',
        inciso: 'XIII',
        nivel: IMPORTANTE,
        titulo: 'Conclusão genérica',
        mensagem:
          'A conclusão deve retomar a necessidade, as alternativas analisadas e o valor estimado, e recomendar o caminho de contratação. Evite apenas "a contratação é viável".',
      },
    ];
  }
  return [];
}

/** S7 — Indícios de texto copiado de outro órgão. */
export function sinalTextoCopiado(etp, anoAtual = new Date().getFullYear()) {
  const alertas = [];
  const municipio = normalizar(etp?.contexto?.municipio || '');
  const orgao = normalizar(etp?.contexto?.orgao || '');
  const uf = (etp?.contexto?.uf || '').toUpperCase();
  const todos = Object.entries(etp?.elementos || {});

  todos.forEach(([inciso, valor]) => {
    const texto = semMarcadores(valor?.texto);
    if (!texto.trim()) return;
    const n = normalizar(texto);
    const motivos = [];

    // a) Nome de órgão de um dos modelos de referência que não é o do usuário.
    ORGAOS_DOS_MODELOS.forEach((nome) => {
      const nomeN = normalizar(nome);
      if (nomeN && n.includes(nomeN) && !municipio.includes(nomeN) && !orgao.includes(nomeN)) {
        motivos.push(`menciona "${nome}", que não é o seu ente`);
      }
    });

    // b) "Prefeitura/Município de X" diferente do município informado.
    const regexEnte = /(prefeitura (municipal )?de|municipio de|camara municipal de)\s+([a-zà-ú][a-zà-ú\s]{2,40}?)(?=[,.;:)\n]|\s(-|\/|e|que|no|na|em)\s|$)/gi;
    let m;
    while ((m = regexEnte.exec(texto)) !== null) {
      const citado = normalizar(m[3]).trim();
      if (municipio && citado && !municipio.includes(citado) && !citado.includes(municipio)) {
        motivos.push(`cita "${m[3].trim()}", diferente do município informado`);
      }
    }

    // c) Sigla de UF diferente da informada, no formato "Cidade/UF".
    if (uf) {
      (texto.match(/\/(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/g) || []).forEach((s) => {
        if (s.slice(1) !== uf) motivos.push(`contém a sigla "${s.slice(1)}", diferente da UF informada (${uf})`);
      });
    }

    // d) Anos muito antigos para um ETP atual (podem indicar cópia).
    (texto.match(/\b(19\d{2}|20\d{2})\b/g) || []).forEach((a) => {
      const ano = Number(a);
      // Leis e normas citadas (ex.: Lei 14.133/2021) não contam: só anos soltos.
      const contextoLei = new RegExp(`(lei|decreto|in|instrucao normativa|portaria|resolucao)[^.]{0,40}${a}`).test(n);
      if (!contextoLei && (ano < anoAtual - 4 || ano > anoAtual + 5)) {
        motivos.push(`cita o ano ${a}, que parece incompatível com uma contratação atual`);
      }
    });

    // e) CNPJ no texto (o ETP não deve trazer CNPJ de fornecedor nem de outro órgão).
    if (/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/.test(texto)) {
      motivos.push('contém um número de CNPJ; confira se pertence ao seu órgão');
    }

    if (motivos.length) {
      alertas.push({
        sinal: 'S7',
        inciso,
        nivel: ATENCAO,
        titulo: 'Possível texto copiado de outro órgão',
        mensagem: `Confira este trecho: ${[...new Set(motivos)].slice(0, 3).join('; ')}.`,
      });
    }
  });
  return alertas;
}

/** Lista das regras, na ordem dos 7 sinais (útil para documentação e testes). */
export const REGRAS = [
  sinalNecessidadeGenerica,
  sinalQuantidadeSemMemoria,
  sinalMercadoFraco,
  sinalEspecificacaoRestritiva,
  sinalParcelamentoSemJustificativa,
  sinalConclusaoGenerica,
  sinalTextoCopiado,
];

/**
 * Roda todas as regras e devolve a lista completa de alertas.
 * O sinal S5 só é cobrado quando o servidor já começou a preencher o ETP,
 * para não assustar quem acabou de abrir um rascunho vazio.
 */
export function analisarEtp(etp) {
  const comecou = Object.values(etp?.elementos || {}).some((v) => (v?.texto || '').trim().length > 0);
  if (!comecou) return [];
  return REGRAS.flatMap((regra) => regra(etp));
}

/** Agrupa os alertas por inciso: { I: [...], IV: [...] }. */
export function alertasPorInciso(alertas) {
  return alertas.reduce((acc, a) => {
    (acc[a.inciso] = acc[a.inciso] || []).push(a);
    return acc;
  }, {});
}
