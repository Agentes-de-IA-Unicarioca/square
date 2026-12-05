/**
 * ============================================================================
 * elementos.js — Os 13 elementos do ETP (art. 18, §1º, Lei nº 14.133/2021)
 * ============================================================================
 *
 * Este arquivo é a "fonte da verdade" sobre QUAIS campos um ETP tem, QUAIS são
 * obrigatórios e COMO orientar o usuário em cada um deles.
 *
 * Regra legal (art. 18, §2º): os incisos I, IV, VI, VIII e XIII são
 * OBRIGATÓRIOS. Os demais (II, III, V, VII, IX, X, XI, XII) podem ficar de fora,
 * mas SOMENTE com uma justificativa expressa.
 *
 * Cada elemento tem:
 *  - inciso:        número romano do inciso (usado como identificador único)
 *  - titulo:        nome curto exibido na tela
 *  - descricaoLegal: texto do inciso, em linguagem próxima à da lei
 *  - obrigatorio:   true = bloqueia a finalização se estiver vazio
 *  - etapa:         em qual etapa da "história" do ETP o elemento aparece
 *  - ajuda:         explicação simples, sem "juridiquês"
 *  - exemploRuim / exemploBom: padrão de referência do material da Square
 *  - placeholder:   texto de exemplo que aparece dentro da caixa vazia
 *
 * Para estender o sistema a outros documentos (ex.: Termo de Referência),
 * basta criar um arquivo parecido com este (ex.: elementosTR.js).
 */

/**
 * Etapas da narrativa do ETP, na ordem em que a "história" é contada:
 * problema → necessidade → alternativas → escolha justificada →
 * quantidades e valor → resultados esperados → conclusão.
 */
export const ETAPAS = [
  {
    id: 'necessidade',
    titulo: '1. Problema e necessidade',
    resumo: 'O que está acontecendo, quem é afetado e por que a Administração precisa agir.',
  },
  {
    id: 'alternativas',
    titulo: '2. Alternativas de mercado',
    resumo: 'Quais caminhos existem para resolver o problema e quanto cada um custa.',
  },
  {
    id: 'escolha',
    titulo: '3. Escolha justificada',
    resumo: 'Qual solução foi escolhida, como ela funciona e se será dividida em lotes.',
  },
  {
    id: 'quantidades',
    titulo: '4. Quantidades e valor',
    resumo: 'Quanto será contratado e quanto deve custar, sempre com a conta explicada.',
  },
  {
    id: 'resultados',
    titulo: '5. Resultados e providências',
    resumo: 'O que se espera alcançar e o que precisa ser feito antes e ao redor do contrato.',
  },
  {
    id: 'conclusao',
    titulo: '6. Conclusão',
    resumo: 'O posicionamento final, retomando tudo o que foi analisado.',
  },
];

/** Lista completa dos 13 elementos, na ordem dos incisos da lei. */
export const ELEMENTOS = [
  {
    inciso: 'I',
    titulo: 'Descrição da necessidade',
    descricaoLegal:
      'Descrição da necessidade da contratação, considerado o problema a ser resolvido sob a perspectiva do interesse público.',
    obrigatorio: true,
    etapa: 'necessidade',
    ajuda:
      'Conte o problema com dados reais: quantas escolas, quantos alunos, qual levantamento, quando foi feito. Evite frases genéricas.',
    exemploRuim: 'A Secretaria necessita adquirir carteiras escolares para atender às suas necessidades.',
    exemploBom:
      'Levantamento de agosto/2026 identificou 420 carteiras danificadas em 12 das 18 escolas da rede, afetando cerca de 1.300 alunos do 6º ao 9º ano, que hoje dividem mobiliário ou estudam em cadeiras inadequadas.',
    placeholder:
      'Ex.: Levantamento de [mês/ano] identificou [número] [itens/situação] em [número] das [total] escolas da rede, afetando cerca de [número] alunos...',
  },
  {
    inciso: 'II',
    titulo: 'Previsão no Plano de Contratações Anual (PCA)',
    descricaoLegal: 'Demonstração da previsão da contratação no plano de contratações anual, sempre que elaborado.',
    obrigatorio: false,
    etapa: 'necessidade',
    ajuda:
      'Informe se a contratação está prevista no PCA do órgão (número do item, ano). Se o município ainda não elabora PCA, justifique.',
    exemploRuim: 'Está previsto.',
    exemploBom:
      'A contratação consta do Plano de Contratações Anual de 2027 da Secretaria Municipal de Educação, item nº 14, aprovado em [data].',
    placeholder: 'Ex.: Consta do PCA [ano], item nº [número], aprovado em [data]...',
  },
  {
    inciso: 'III',
    titulo: 'Requisitos da contratação',
    descricaoLegal: 'Requisitos da contratação.',
    obrigatorio: false,
    etapa: 'necessidade',
    ajuda:
      'Liste as características mínimas que a solução precisa ter (desempenho, normas técnicas, prazos, garantia). Cuidado: requisitos muito restritos podem direcionar a um único fornecedor.',
    exemploRuim: 'Carteira da marca X, modelo Y, cor azul royal exclusiva.',
    exemploBom:
      'Conjunto aluno tamanho 6 (ABNT NBR 14006), estrutura em aço com pintura epóxi, garantia mínima de 12 meses, entrega em até 45 dias após a ordem de fornecimento.',
    placeholder: 'Ex.: Requisitos técnicos mínimos, normas aplicáveis, prazo de entrega, garantia...',
  },
  {
    inciso: 'IV',
    titulo: 'Estimativa das quantidades',
    descricaoLegal:
      'Estimativas das quantidades para a contratação, acompanhadas das memórias de cálculo e dos documentos que lhes dão suporte.',
    obrigatorio: true,
    etapa: 'quantidades',
    ajuda:
      'Mostre a conta. A quantidade deve nascer da necessidade descrita no inciso I (ex.: itens danificados + ampliação prevista = total).',
    exemploRuim: 'Serão adquiridas 1.000 unidades.',
    exemploBom:
      '420 unidades para reposição + 180 para ampliação de turmas previstas para 2027 (memória de cálculo anexa), totalizando 600 unidades.',
    placeholder: 'Ex.: [número] para reposição + [número] para ampliação = [total] unidades (memória de cálculo: ...)',
  },
  {
    inciso: 'V',
    titulo: 'Levantamento de mercado',
    descricaoLegal:
      'Levantamento de mercado, que consiste na análise das alternativas possíveis, e justificativa técnica e econômica da escolha do tipo de solução a contratar.',
    obrigatorio: false,
    etapa: 'alternativas',
    ajuda:
      'Compare pelo menos duas alternativas de forma objetiva (preço, prazo, qualidade). Nunca diga que uma empresa é "a melhor": compare tipos de solução.',
    exemploRuim: 'Foi escolhida a empresa X por ser a melhor do mercado.',
    exemploBom:
      'Foram avaliadas três alternativas: (a) compra via licitação própria; (b) adesão à ata de registro de preços do Estado; (c) locação. A alternativa (b) é a mais vantajosa por preço unitário 12% inferior e prazo de entrega menor.',
    placeholder: 'Ex.: Foram avaliadas [número] alternativas: (a) ...; (b) ...; (c) .... A alternativa (...) é a mais vantajosa porque...',
  },
  {
    inciso: 'VI',
    titulo: 'Estimativa do valor da contratação',
    descricaoLegal:
      'Estimativa do valor da contratação, acompanhada dos preços unitários referenciais, das memórias de cálculo e dos documentos que lhe dão suporte.',
    obrigatorio: true,
    etapa: 'quantidades',
    ajuda:
      'Informe o preço unitário de referência, de onde ele veio (PNCP, painel de preços, cotações) e a conta do valor total.',
    exemploRuim: 'O valor estimado é de R$ 500.000,00.',
    exemploBom:
      'Preço unitário de referência de R$ 610,00, obtido pela mediana de 5 contratações similares no PNCP (2025-2026) e 3 cotações; 600 unidades × R$ 610,00 = R$ 366.000,00.',
    placeholder: 'Ex.: Preço unitário de R$ [valor] (fonte: ...) × [quantidade] = R$ [total]',
  },
  {
    inciso: 'VII',
    titulo: 'Descrição da solução como um todo',
    descricaoLegal:
      'Descrição da solução como um todo, inclusive das exigências relacionadas à manutenção e à assistência técnica, quando for o caso.',
    obrigatorio: false,
    etapa: 'escolha',
    ajuda:
      'Explique como a solução vai funcionar na prática: entrega, instalação, treinamento, manutenção, suporte, garantia.',
    exemploRuim: 'Fornecimento de carteiras.',
    exemploBom:
      'A solução compreende o fornecimento, a entrega nas 12 escolas indicadas e a montagem dos conjuntos, com garantia de 12 meses contra defeitos de fabricação e substituição em até 10 dias úteis.',
    placeholder: 'Ex.: A solução compreende [fornecimento/serviço], [entrega/instalação], [garantia/assistência]...',
  },
  {
    inciso: 'VIII',
    titulo: 'Justificativa para o parcelamento ou não',
    descricaoLegal: 'Justificativas para o parcelamento ou não da contratação.',
    obrigatorio: true,
    etapa: 'escolha',
    ajuda:
      'Diga se a contratação será dividida em lotes/itens ou feita em lote único, e POR QUÊ. Este campo nunca pode ficar vazio.',
    exemploRuim: '(ausente)',
    exemploBom:
      'Opta-se por lote único, pois o mobiliário deve ter padrão uniforme e a divisão aumentaria custos logísticos; não há prejuízo à competitividade, dado o número de fornecedores aptos.',
    placeholder: 'Ex.: Opta-se por [lote único / parcelamento em X lotes], pois...',
  },
  {
    inciso: 'IX',
    titulo: 'Resultados pretendidos',
    descricaoLegal:
      'Demonstrativo dos resultados pretendidos em termos de economicidade e de melhor aproveitamento dos recursos humanos, materiais e financeiros disponíveis.',
    obrigatorio: false,
    etapa: 'resultados',
    ajuda: 'O que deve melhorar depois da contratação? Use metas mensuráveis sempre que possível.',
    exemploRuim: 'Melhorar a educação.',
    exemploBom:
      'Eliminar o compartilhamento de mobiliário em 100% das salas do 6º ao 9º ano até março/2027, com economia estimada de 12% em relação à licitação própria.',
    placeholder: 'Ex.: Espera-se [resultado mensurável] até [data], com [economia/benefício]...',
  },
  {
    inciso: 'X',
    titulo: 'Providências prévias da Administração',
    descricaoLegal:
      'Providências a serem adotadas pela Administração previamente à celebração do contrato, inclusive quanto à capacitação de servidores ou de empregados para fiscalização e gestão contratual.',
    obrigatorio: false,
    etapa: 'resultados',
    ajuda: 'O que o órgão precisa fazer antes de assinar o contrato? Ex.: designar fiscal, preparar espaço, capacitar equipe.',
    exemploRuim: 'Nenhuma.',
    exemploBom:
      'Designação de fiscal e gestor do contrato; capacitação da equipe de almoxarifado para recebimento; definição do cronograma de entrega com as direções escolares.',
    placeholder: 'Ex.: Designação de fiscal, capacitação de..., adequação de...',
  },
  {
    inciso: 'XI',
    titulo: 'Contratações correlatas e/ou interdependentes',
    descricaoLegal: 'Contratações correlatas e/ou interdependentes.',
    obrigatorio: false,
    etapa: 'resultados',
    ajuda: 'Existe outra contratação ligada a esta? Ex.: comprar computadores exige contratar internet ou mobiliário.',
    exemploRuim: '',
    exemploBom: 'Não há contratações correlatas. O transporte até as escolas está incluído no objeto, dispensando contratação de frete.',
    placeholder: 'Ex.: Há/Não há contratações correlatas, pois...',
  },
  {
    inciso: 'XII',
    titulo: 'Impactos ambientais e medidas mitigadoras',
    descricaoLegal:
      'Descrição de possíveis impactos ambientais e respectivas medidas mitigadoras, incluídos requisitos de baixo consumo de energia e de outros recursos, bem como logística reversa para desfazimento e reciclagem de bens e refugos, quando aplicável.',
    obrigatorio: false,
    etapa: 'resultados',
    ajuda: 'Pense em descarte, reciclagem, consumo de energia e embalagens.',
    exemploRuim: 'Não há impactos.',
    exemploBom:
      'Exigência de madeira com certificação de origem e logística reversa das carteiras danificadas, que serão destinadas a cooperativa de reciclagem.',
    placeholder: 'Ex.: Possíveis impactos: ...; medidas: logística reversa, certificação...',
  },
  {
    inciso: 'XIII',
    titulo: 'Posicionamento conclusivo',
    descricaoLegal:
      'Posicionamento conclusivo sobre a adequação da contratação para o atendimento da necessidade a que se destina.',
    obrigatorio: true,
    etapa: 'conclusao',
    ajuda:
      'Retome a necessidade, as alternativas analisadas e o valor estimado, e recomende o caminho de contratação. Evite apenas "a contratação é viável".',
    exemploRuim: 'A contratação é viável.',
    exemploBom:
      'Diante da necessidade demonstrada, das alternativas analisadas e da estimativa de valor, conclui-se pela adequação da contratação, recomendando-se o prosseguimento via adesão à ata.',
    placeholder: 'Ex.: Diante da necessidade de [resumo], das alternativas analisadas e do valor estimado de R$ [valor], conclui-se...',
  },
];

/** Lista dos incisos obrigatórios (art. 18, §2º). */
export const INCISOS_OBRIGATORIOS = ELEMENTOS.filter((e) => e.obrigatorio).map((e) => e.inciso);

/** Busca um elemento pelo inciso (ex.: buscarElemento('IV')). */
export function buscarElemento(inciso) {
  return ELEMENTOS.find((e) => e.inciso === inciso);
}

/**
 * Devolve os elementos na ordem da NARRATIVA (etapa por etapa), que é a ordem
 * usada no editor e no documento exportado.
 */
export function elementosEmOrdemNarrativa() {
  return ETAPAS.flatMap((etapa) => ELEMENTOS.filter((e) => e.etapa === etapa.id));
}

/** Opções de esfera do ente público. */
export const ESFERAS = [
  { id: 'municipio', rotulo: 'Município' },
  { id: 'estado', rotulo: 'Estado / Distrito Federal' },
  { id: 'uniao', rotulo: 'União (órgão federal)' },
];

/** Regulamentos aplicáveis mais comuns. */
export const REGULAMENTOS = [
  { id: 'lei14133', rotulo: 'Lei nº 14.133/2021 (aplicação direta)' },
  { id: 'in58', rotulo: 'Lei nº 14.133/2021 + IN SEGES/ME nº 58/2022 (adotada por referência)' },
  { id: 'decreto', rotulo: 'Lei nº 14.133/2021 + decreto/regulamento local' },
];

/**
 * Caminhos de contratação, com uma orientação curta para cada um.
 * A "dica" aparece na tela quando o usuário escolhe o caminho.
 */
export const CAMINHOS = [
  {
    id: 'licitacao',
    rotulo: 'Licitação (pregão, concorrência, técnica e preço etc.)',
    dica: 'Regra geral. O pregão é usado para bens e serviços comuns. O levantamento de mercado deve comparar alternativas e a pesquisa de preços deve ser ampla.',
  },
  {
    id: 'adesao',
    rotulo: 'Adesão a Ata de Registro de Preços (carona)',
    dica: 'Demonstre que aderir à ata de outro órgão é mais vantajoso do que licitar (preço, prazo) e que os limites legais de adesão são respeitados.',
  },
  {
    id: 'dispensa',
    rotulo: 'Dispensa de licitação (art. 75)',
    dica: 'Indique o inciso do art. 75 que fundamenta a dispensa e faça comparação de preços para mostrar que o valor é compatível com o mercado.',
  },
  {
    id: 'inexigibilidade',
    rotulo: 'Inexigibilidade (art. 74)',
    dica: 'Demonstre por que a competição é inviável (fornecedor exclusivo, serviço singular etc.), com documentos comprobatórios, e justifique o preço.',
  },
  {
    id: 'cooperacao',
    rotulo: 'Acordo de Cooperação Técnica (sem transferência financeira)',
    dica: 'Não há pagamento. Mesmo assim, descreva a necessidade, os resultados esperados e as obrigações das partes. Nos campos de valor, explique a ausência de custo.',
  },
];
