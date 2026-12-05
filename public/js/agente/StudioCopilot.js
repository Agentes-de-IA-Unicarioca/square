/**
 * ============================================================================
 * StudioCopilot.js — SIMULADOR do agente do Microsoft Copilot Studio
 * ============================================================================
 *
 * Enquanto o agente real não estiver publicado, este arquivo "finge" ser ele.
 * Ele implementa exatamente o mesmo contrato do DirectLineCopilot.js
 * (conectar, aoReceber, enviar, desconectar) e devolve respostas no mesmo
 * formato de "atividade" do Bot Framework, inclusive com botões de ação
 * sugerida (suggestedActions). Por isso o resto do app não percebe a troca.
 *
 * O QUE ELE FAZ:
 *  - Redige uma primeira versão de cada inciso do ETP a partir do que o
 *    servidor informou (contexto + necessidade), usando moldes calibrados com
 *    os "trechos bons" do material da Square e os modelos reais da biblioteca.
 *  - NUNCA inventa números, datas, preços ou nomes: quando falta um dado, ele
 *    escreve [PREENCHER: ...]. O validador impede finalizar o ETP enquanto
 *    houver esses marcadores. É a nossa principal defesa contra "alucinação".
 *  - Responde perguntas frequentes (o que é ETP, dispensa, inexigibilidade...).
 *  - Revisa um inciso já escrito usando os mesmos guardrails da tela.
 *
 * O QUE ELE NÃO FAZ: não é uma IA de verdade. Os textos são moldes
 * inteligentes. Para respostas realmente generativas, troque pelo agente real
 * (veja o README.md, seção "Como trocar o simulador pelo agente real").
 *
 * Funciona 100% offline e sem custo.
 */

import { buscarElemento, CAMINHOS } from '../dados/elementos.js';
import { modelosPorCaminho } from '../dados/modelos.js';
import { analisarEtp } from '../guardrails.js';

/** Atraso artificial (ms) para a conversa parecer natural. */
const ATRASO_MIN = 500;
const ATRASO_MAX = 1100;

/** Marca de dado que o servidor precisa completar. */
const P = (descricao) => `[PREENCHER: ${descricao}]`;

/** Usa o valor informado ou, se estiver vazio, um marcador [PREENCHER]. */
const ou = (valor, descricao) => ((valor || '').trim() ? valor.trim() : P(descricao));

/** Remove ponto final para poder emendar frases. */
const semPonto = (t) => (t || '').trim().replace(/[.;]+$/, '');

export class StudioCopilot {
  constructor(opcoes = {}) {
    this.nome = 'Assistente (simulador do Copilot Studio)';
    this.usuario = opcoes.usuario || { id: 'usuario-local', nome: 'Servidor(a)' };
    this.ouvintes = [];
    this.conectado = false;
    this.contador = 0;
  }

  /** Registra quem quer ouvir as respostas. */
  aoReceber(callback) {
    this.ouvintes.push(callback);
  }

  /** Simula a abertura da conversa e envia a saudação (como o tópico "Conversation Start"). */
  async conectar() {
    if (this.conectado) return;
    this.conectado = true;
    this.responder({
      text:
        'Olá! Sou o assistente do ETP Público (versão simulada). Posso redigir uma primeira versão de cada elemento do seu ETP, revisar trechos e tirar dúvidas. ' +
        'Lembre-se: eu não invento dados. Onde faltar informação, vou marcar [PREENCHER] para você completar.',
      suggestedActions: {
        actions: [
          { type: 'imBack', title: 'O que é um ETP?', value: 'O que é um ETP?' },
          { type: 'imBack', title: 'Quais elementos são obrigatórios?', value: 'Quais elementos são obrigatórios?' },
          { type: 'imBack', title: 'Qual caminho de contratação usar?', value: 'Qual caminho de contratação usar?' },
        ],
      },
    });
  }

  /** Encerra a conversa simulada. */
  desconectar() {
    this.conectado = false;
  }

  /**
   * Recebe uma mensagem do usuário.
   * @param {{texto: string, valor?: object}} mensagem
   */
  async enviar({ texto, valor }) {
    if (!this.conectado) await this.conectar();
    // Mostra "digitando..." como o Copilot Studio faz.
    this.emitir({ type: 'typing', from: { id: 'simulador', role: 'bot' } });

    let resposta;
    if (valor?.acao === 'sugerir_elemento') {
      resposta = this.sugerirElemento(valor);
    } else if (valor?.acao === 'revisar_elemento') {
      resposta = this.revisarElemento(valor);
    } else {
      resposta = this.responderPergunta(texto || '');
    }
    this.responder(resposta);
  }

  // ------------------------------------------------------------------ apoio

  /**
   * Entrega a atividade aos ouvintes depois de um pequeno atraso.
   * As respostas saem em fila, na mesma ordem dos pedidos (como num chat real).
   */
  responder(parcial) {
    const atraso = ATRASO_MIN + Math.random() * (ATRASO_MAX - ATRASO_MIN);
    this.filaRespostas = (this.filaRespostas || Promise.resolve())
      .then(() => new Promise((ok) => setTimeout(ok, atraso)))
      .then(() => {
        this.contador += 1;
        this.emitir({
          type: 'message',
          id: `sim-${this.contador}`,
          timestamp: new Date().toISOString(),
          from: { id: 'simulador', name: this.nome, role: 'bot' },
          locale: 'pt-BR',
          ...parcial,
        });
      });
  }

  emitir(atividade) {
    this.ouvintes.forEach((cb) => cb(atividade));
  }

  // ------------------------------------------------------------ sugestões

  /** Gera o rascunho de um inciso e devolve uma atividade com channelData.etp. */
  sugerirElemento(valor) {
    const { inciso } = valor;
    const def = buscarElemento(inciso);
    const gerador = GERADORES[inciso];
    const sugestao = gerador ? gerador(montarDados(valor)) : P(def?.descricaoLegal || 'conteúdo do elemento');
    const pendentes = (sugestao.match(/\[PREENCHER[^\]]*\]/g) || []).length;
    // Dica de método a partir de um modelo real do mesmo caminho de contratação.
    const modelo = modelosPorCaminho(valor.contexto?.caminho)[0];
    const referencia = modelo ? `\n\nReferência de método: veja o ETP de ${modelo.orgao} na Biblioteca (${modelo.pontoForte.toLowerCase()})` : '';

    return {
      text:
        `Aqui está uma primeira versão do inciso ${inciso} (${def.titulo}):\n\n${sugestao}${referencia}\n\n` +
        (pendentes
          ? `Deixei ${pendentes} marcação(ões) [PREENCHER] onde faltam dados reais do seu órgão. Complete antes de finalizar.`
          : 'Revise com atenção e ajuste à realidade do seu órgão.'),
      // channelData.etp permite ao app oferecer o botão "Inserir no ETP".
      channelData: { etp: { inciso, sugestao } },
      suggestedActions: {
        actions: [{ type: 'imBack', title: `Como melhorar o inciso ${inciso}?`, value: `Como melhorar o inciso ${inciso}?` }],
      },
    };
  }

  /** Revisa um inciso já escrito, reaproveitando os guardrails da tela. */
  revisarElemento(valor) {
    const { inciso, texto } = valor;
    const def = buscarElemento(inciso);
    const etpFalso = { contexto: valor.contexto || {}, elementos: { [inciso]: { texto } } };
    // Para S6 (conclusão) precisaríamos de outros incisos; aqui revisamos só o trecho.
    const alertas = analisarEtp(etpFalso).filter((a) => a.inciso === inciso && a.sinal !== 'S6');
    const pendentes = (texto.match(/\[PREENCHER[^\]]*\]/g) || []).length;

    const pontos = [];
    if (!texto.trim()) pontos.push('O trecho está vazio. Peça uma sugestão ou comece pelo exemplo de "trecho bom".');
    alertas.forEach((a) => pontos.push(`• ${a.titulo}: ${a.mensagem}`));
    if (pendentes) pontos.push(`• Ainda há ${pendentes} dado(s) [PREENCHER] a completar.`);
    if (texto.trim().length > 0 && texto.trim().length < 200) pontos.push('• O texto está curto. Bons ETPs costumam detalhar números, fontes e datas.');
    if (!pontos.length) pontos.push('Não encontrei sinais de alerta neste trecho. Mesmo assim, confira se todos os números têm fonte e se o texto conversa com os demais incisos.');

    return {
      text: `Revisão do inciso ${inciso} (${def.titulo}):\n\n${pontos.join('\n')}\n\nReferência de trecho bom: "${def.exemploBom}"`,
    };
  }

  // -------------------------------------------------- perguntas frequentes

  /** Responde perguntas livres com base em palavras-chave. */
  responderPergunta(texto) {
    const t = texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');

    const melhorar = t.match(/melhorar o inciso ([ivx]+)/);
    if (melhorar) {
      const def = buscarElemento(melhorar[1].toUpperCase());
      if (def) return { text: `Dica para o inciso ${def.inciso} (${def.titulo}): ${def.ajuda}\n\nEvite: "${def.exemploRuim}"\nPrefira: "${def.exemploBom}"` };
    }

    for (const faq of PERGUNTAS_FREQUENTES) {
      if (faq.chaves.some((c) => t.includes(c))) return { text: faq.resposta, suggestedActions: faq.acoes };
    }

    return {
      text:
        'Sou um simulador e entendo melhor perguntas sobre o ETP e a Lei nº 14.133/2021. ' +
        'Experimente: "o que é ETP", "parcelamento", "inexigibilidade", "dispensa", "adesão a ata", "memória de cálculo" ou "levantamento de mercado". ' +
        'Para redigir um elemento, use o botão "Pedir sugestão" ao lado dele.',
      suggestedActions: {
        actions: [
          { type: 'imBack', title: 'O que é memória de cálculo?', value: 'O que é memória de cálculo?' },
          { type: 'imBack', title: 'Como fazer o levantamento de mercado?', value: 'Como fazer o levantamento de mercado?' },
        ],
      },
    };
  }
}

// ===========================================================================
// Moldes de redação de cada inciso
// ===========================================================================

/** Reúne os dados do pedido em um formato fácil de usar nos moldes. */
function montarDados(valor) {
  const c = valor.contexto || {};
  const n = valor.necessidadeInicial || {};
  const e = valor.elementos || {};
  const caminho = CAMINHOS.find((x) => x.id === c.caminho) || CAMINHOS[0];
  const ente = c.esfera === 'municipio' ? `Município de ${ou(c.municipio, 'nome do município')}` : ou(c.orgao, 'nome do ente');
  return {
    c,
    n,
    e,
    caminho,
    ente,
    orgao: c.orgao?.trim() ? `órgão (${c.orgao.trim()})` : `órgão ${P('nome da secretaria/órgão')}`,
    objeto: ou(semPonto(n.objeto), 'objeto a ser contratado'),
    modelos: modelosPorCaminho(c.caminho),
  };
}

/** Frase específica de cada caminho para o levantamento de mercado. */
const ALTERNATIVAS_POR_CAMINHO = {
  licitacao: (d) =>
    `Foram avaliadas as seguintes alternativas para atender à necessidade: (a) licitação própria do ${d.ente}; (b) adesão a ata de registro de preços vigente de outro órgão, ${P('ata identificada no PNCP, se houver')}; (c) ${P('outra alternativa, ex.: locação, solução gratuita do governo federal ou execução direta')}.`,
  adesao: (d) =>
    `Foram avaliadas as seguintes alternativas: (a) adesão à Ata de Registro de Preços nº ${P('número da ata')}, gerenciada por ${P('órgão gerenciador')}; (b) licitação própria do ${d.ente}; (c) ${P('outra alternativa, ex.: locação ou solução gratuita disponível')}.`,
  dispensa: (d) =>
    `Foram avaliadas as seguintes alternativas: (a) contratação direta por dispensa de licitação, com fundamento no art. 75, ${P('inciso aplicável')}, da Lei nº 14.133/2021; (b) licitação; (c) ${P('outra alternativa')}. Foram comparados preços de ${P('número')} fornecedores/instituições aptos.`,
  inexigibilidade: (d) =>
    `Foram avaliadas as soluções disponíveis no mercado para a necessidade descrita: (a) ${P('solução pretendida, descrita de forma técnica')}; (b) ${P('solução similar avaliada')}; (c) ${P('solução gratuita ou alternativa avaliada, ex.: material do PNLD')}. A análise indicou que apenas a alternativa (a) atende aos requisitos técnicos essenciais, por ${P('motivo técnico objetivo')}, o que caracteriza a inviabilidade de competição (art. 74, ${P('inciso')}), comprovada por ${P('documento, ex.: atestado de exclusividade emitido por entidade reconhecida')}.`,
  cooperacao: (d) =>
    `Foram avaliadas as seguintes alternativas: (a) acordo de cooperação técnica, sem transferência de recursos financeiros; (b) contratação onerosa por ${P('licitação/dispensa')}; (c) ${P('execução direta pela equipe do órgão')}.`,
};

/** Um gerador por inciso. Cada um recebe os dados e devolve o texto sugerido. */
const GERADORES = {
  I: (d) => {
    const problema = semPonto(d.n.problema);
    return [
      `${problema ? `${problema}.` : `${P('descreva o problema concreto que motiva a contratação')}.`}`,
      `${d.n.dadosConcretos?.trim() ? `Os dados disponíveis indicam que ${semPonto(d.n.dadosConcretos)}.` : `Levantamento realizado em ${P('mês/ano')} por ${P('setor responsável')} identificou ${P('dado quantitativo do problema, ex.: número de itens, escolas ou unidades afetadas')}.`}`,
      `A situação afeta ${ou(d.n.publico, 'público afetado, com números, ex.: cerca de 1.300 alunos do 6º ao 9º ano')}, comprometendo ${P('impacto no serviço público, ex.: condições de aprendizagem, segurança ou atendimento')}.`,
      `Sob a perspectiva do interesse público, a contratação de ${d.objeto} é necessária para ${P('resultado que a Administração precisa alcançar')}, em atendimento às competências do ${d.orgao}.`,
    ].join(' ');
  },

  II: (d) =>
    `A presente contratação está prevista no Plano de Contratações Anual (PCA) de ${P('ano')} do ${d.ente}, item nº ${P('número do item')}, ${P('data de aprovação/publicação')}. ` +
    `(Caso o ente ainda não elabore PCA, substitua este texto pela justificativa da ausência, ex.: "O Município ainda não implantou o PCA, conforme regulamento local ${P('número do decreto')}".)`,

  III: (d) =>
    `A solução a ser contratada deverá atender aos seguintes requisitos mínimos: (i) ${P('requisito técnico/funcional principal, descrito de forma objetiva e sem indicação de marca')}; ` +
    `(ii) conformidade com ${P('normas técnicas aplicáveis, ex.: ABNT, INMETRO, LGPD')}; (iii) prazo de entrega/execução de até ${P('prazo')} ${d.n.prazo ? `(prazo desejado informado: ${d.n.prazo})` : ''}; ` +
    `(iv) garantia mínima de ${P('período')}. Os requisitos foram definidos para assegurar o atendimento da necessidade sem restringir indevidamente a competição, admitindo-se soluções equivalentes.`,

  IV: (d) =>
    `A quantidade estimada foi calculada a partir da necessidade descrita no inciso I: ${P('quantidade para atender a demanda atual')} (${P('base de cálculo, ex.: itens danificados, matrículas do Censo Escolar')}) + ${P('quantidade para demanda futura/ampliação')} (${P('justificativa, ex.: turmas previstas para o próximo ano')}) = ${P('total')} ${P('unidade de medida')}. ` +
    `Memória de cálculo: ${P('conta detalhada e documento de suporte, ex.: planilha anexa, relatório de vistoria')}.`,

  V: (d) => {
    const base = (ALTERNATIVAS_POR_CAMINHO[d.c.caminho] || ALTERNATIVAS_POR_CAMINHO.licitacao)(d);
    // A referência ao modelo vai na mensagem do chat (ver sugerirElemento), e
    // não no texto do ETP, para não parecer texto copiado de outro órgão.
    return (
      `${base} Os critérios de comparação foram: preço estimado, prazo de atendimento, qualidade técnica e aderência à necessidade. ` +
      `A alternativa ${P('letra')} mostrou-se a mais vantajosa, pois ${P('justificativa técnica e econômica objetiva, com números, ex.: preço 12% inferior e prazo menor')}.`
    );
  },

  VI: (d) =>
    d.c.caminho === 'cooperacao'
      ? 'Por se tratar de acordo de cooperação técnica, não há transferência de recursos financeiros entre as partes. ' +
        `Os custos indiretos para a Administração limitam-se a ${P('ex.: horas da equipe técnica, espaço, internet')}, estimados em ${P('valor ou "não mensuráveis"')}.`
      : `O preço unitário de referência é de R$ ${P('valor unitário')}, obtido a partir de ${P('fontes da pesquisa de preços, ex.: mediana de contratações similares no PNCP e cotações com fornecedores')}, realizadas em ${P('mês/ano')}. ` +
        `Memória de cálculo: ${P('quantidade do inciso IV')} × R$ ${P('valor unitário')} = R$ ${P('valor total estimado')}. Os documentos da pesquisa de preços constam em anexo.`,

  VII: (d) =>
    `A solução compreende ${d.objeto}, incluindo ${P('etapas de execução, ex.: entrega, instalação, configuração')} nas unidades ${P('locais de entrega/execução')}, ` +
    `${P('capacitação dos usuários, se houver')}, e assistência técnica/garantia de ${P('período')}, com atendimento a chamados em até ${P('prazo')}. ` +
    `A solução deverá ser entregue em pleno funcionamento, de modo a atender integralmente a necessidade descrita no inciso I.`,

  VIII: () =>
    `Opta-se por ${P('lote único OU parcelamento em X lotes/itens')}, pois ${P('motivo objetivo, ex.: necessidade de padronização, compatibilidade entre componentes, redução de custos logísticos, OU ampliação da competitividade com a divisão')}. ` +
    `A escolha não prejudica a competitividade, considerando ${P('ex.: número de fornecedores aptos no mercado')}, e observa o art. 40, §2º e §3º, da Lei nº 14.133/2021.`,

  IX: (d) =>
    `Com a contratação, espera-se: (i) ${P('resultado mensurável principal, com meta e prazo')}; (ii) ${P('ganho de economicidade, ex.: % de economia em relação a outra alternativa')}; ` +
    `(iii) melhor aproveitamento dos recursos humanos e materiais do ${d.orgao}, por ${P('como, ex.: redução de retrabalho ou de deslocamentos')}. Os resultados serão acompanhados por ${P('indicador e responsável')}.`,

  X: (d) =>
    `Antes da celebração do contrato, a Administração deverá: (i) designar formalmente o gestor e o fiscal do contrato; (ii) ${P('capacitação necessária para fiscalização e uso da solução')}; ` +
    `(iii) ${P('adequações prévias, ex.: preparação de espaço, rede elétrica, internet')}; (iv) ${P('outras providências, ex.: cronograma com as unidades atendidas')}.`,

  XI: () =>
    `${P('Há OU Não há')} contratações correlatas e/ou interdependentes. ${P('Se houver, descreva, ex.: contratação de internet necessária para uso da plataforma; se não houver, explique por quê')}.`,

  XII: () =>
    `Possíveis impactos ambientais: ${P('ex.: descarte de embalagens, consumo de energia, resíduos eletrônicos')}. Medidas mitigadoras: ${P('ex.: logística reversa, exigência de certificações, eficiência energética')}. ` +
    `(Se não houver impacto relevante, justifique, ex.: "serviço de natureza intelectual, sem geração de resíduos".)`,

  XIII: (d) => {
    const necessidade = semPonto(d.e.I || d.n.problema || '').split(/(?<=[.!?])\s/)[0];
    return (
      `Diante da necessidade demonstrada${necessidade ? ` (${semPonto(necessidade).slice(0, 220)})` : ''}, das alternativas analisadas no levantamento de mercado e da estimativa de valor de R$ ${P('valor total do inciso VI')}, ` +
      `conclui-se pela adequação da contratação de ${d.objeto} para o atendimento da necessidade, recomendando-se o prosseguimento por meio de ${d.caminho.rotulo.toLowerCase()}, ` +
      `observadas as providências do inciso X e a revisão final pela equipe técnica e pela assessoria jurídica do ${d.orgao}.`
    );
  },
};

// ===========================================================================
// Perguntas frequentes (respostas curtas, baseadas no material de apoio)
// ===========================================================================

const PERGUNTAS_FREQUENTES = [
  {
    chaves: ['o que e um etp', 'o que e etp', 'estudo tecnico'],
    resposta:
      'O Estudo Técnico Preliminar (ETP) é o primeiro documento do planejamento de uma contratação (art. 6º, XX, Lei nº 14.133/2021). ' +
      'Em linguagem simples, ele responde: do que precisamos, por quê, quais são as opções existentes e qual delas é a melhor — e por quê. Ele é a base do Termo de Referência.',
  },
  {
    chaves: ['obrigatori', 'quais elementos'],
    resposta:
      'Pelo art. 18, §2º, cinco elementos são obrigatórios: I (necessidade), IV (quantidades com memória de cálculo), VI (valor estimado), VIII (justificativa de parcelamento) e XIII (conclusão). ' +
      'Os outros oito podem ficar de fora, mas sempre com justificativa expressa. O sistema não deixa finalizar sem isso.',
  },
  {
    chaves: ['qual caminho', 'caminho de contratacao', 'modalidade'],
    resposta:
      'Resumo dos caminhos: licitação é a regra geral; adesão a ata serve para itens padronizáveis já licitados por outro órgão; dispensa (art. 75) vale em hipóteses listadas na lei, como baixo valor; ' +
      'inexigibilidade (art. 74) quando a competição é inviável, como fornecedor exclusivo; e acordo de cooperação técnica quando não há pagamento. Em todos eles o ETP é, como regra, exigido (art. 72, I).',
  },
  {
    chaves: ['parcelamento', 'lote unico', 'parcelar'],
    resposta:
      'O inciso VIII exige justificar se a contratação será dividida em lotes/itens ou feita em lote único. A regra é parcelar quando isso for técnica e economicamente viável (art. 40). ' +
      'Exemplo bom: "Opta-se por lote único, pois o mobiliário deve ter padrão uniforme e a divisão aumentaria custos logísticos; não há prejuízo à competitividade, dado o número de fornecedores aptos."',
  },
  {
    chaves: ['inexigibilidade', 'art. 74', 'art 74', 'exclusiv'],
    resposta:
      'Inexigibilidade (art. 74) é quando a competição é inviável: fornecedor exclusivo, serviço técnico singular com profissional de notória especialização, entre outros. ' +
      'O ETP precisa demonstrar por que não há concorrência possível, com documentos (ex.: atestado de exclusividade) e justificativa de preço. Veja os modelos de Arapuã/PR e TRF6 na Biblioteca.',
  },
  {
    chaves: ['dispensa', 'art. 75', 'art 75'],
    resposta:
      'Dispensa (art. 75) é quando a lei autoriza contratar sem licitar em hipóteses específicas (ex.: baixo valor, instituições do art. 75, XV). ' +
      'Mesmo assim, faça comparação de preços. Veja os modelos de Sobral/CE e Cordilheira Alta/SC na Biblioteca.',
  },
  {
    chaves: ['adesao', 'carona', 'ata de registro'],
    resposta:
      'Na adesão (carona), o órgão usa a ata de registro de preços de outro órgão. O ETP deve mostrar que aderir é mais vantajoso do que licitar (preço, prazo) e que os limites de adesão são respeitados. ' +
      'Veja o modelo de Santa Cruz/PE na Biblioteca.',
  },
  {
    chaves: ['memoria de calculo', 'quantidade'],
    resposta:
      'Memória de cálculo é a conta que explica de onde veio a quantidade ou o valor. Exemplo: "420 unidades para reposição + 180 para ampliação de turmas previstas para 2027 = 600 unidades". ' +
      'Sem ela, o Tribunal de Contas pode questionar a contratação.',
  },
  {
    chaves: ['levantamento de mercado', 'alternativas', 'pesquisa de mercado'],
    resposta:
      'O levantamento de mercado (inciso V) compara alternativas de solução — por exemplo, licitação própria × adesão a ata × locação — com critérios objetivos como preço e prazo. ' +
      'Nunca escolha "a empresa X por ser a melhor". O ETP de Cabo de Santo Agostinho/PE é a melhor referência, com 4 alternativas.',
  },
  {
    chaves: ['pca', 'plano de contratacoes'],
    resposta:
      'O inciso II pede a demonstração de que a contratação está no Plano de Contratações Anual (PCA). Se o seu município ainda não elabora PCA, marque "não se aplica" e justifique.',
  },
  {
    chaves: ['quem pode', 'empresa pode', 'fornecedor pode', 'neutr'],
    resposta:
      'O ETP é elaborado pela própria Administração. A empresa interessada em vender NÃO pode redigi-lo, pois isso compromete a imparcialidade e pode configurar direcionamento. ' +
      'Por isso esta ferramenta é pública, gratuita e neutra: ela não recomenda marcas nem fornecedores.',
  },
];
