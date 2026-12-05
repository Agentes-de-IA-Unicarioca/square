/**
 * ============================================================================
 * modelos.js — Biblioteca de modelos reais de ETP (disponível offline)
 * ============================================================================
 *
 * Fonte: documento "Bons modelos de ETP por forma de contratação"
 * (Agent.IA | material de apoio aos estudantes, Square / UniCarioca).
 *
 * IMPORTANTE: alguns modelos foram escolhidos pela QUALIDADE DO MÉTODO
 * (estrutura, levantamento de mercado, estimativa de valor, justificativa) e
 * não pela relevância do objeto. Use-os como modelo de MÉTODO, não de OBJETO.
 *
 * Campos de cada modelo:
 *  - id, caminho (licitacao | adesao | inexigibilidade | dispensa)
 *  - orgao, ano, objeto, valor (quando informado)
 *  - pontoForte: o que vale a pena copiar no método
 *  - ressalva:   cuidado ao usar como referência (quando houver)
 *  - link:       endereço público do documento original
 *  - licoes:     lista de "o que aprender" usada pelo simulador e pela tela
 *
 * Os links abrem apenas com internet; o resumo abaixo fica salvo no
 * aparelho e pode ser consultado offline.
 */

export const MODELOS = [
  // ---------------------------------------------------------------- Licitação
  {
    id: 'braganca-2025',
    caminho: 'licitacao',
    orgao: 'Bragança Paulista/SP',
    ano: 2025,
    objeto: 'Sistema de ensino integrado',
    valor: 'R$ 7.898.461,76',
    pontoForte: 'Tem cotações e compara o PNLD (material gratuito do MEC) com a solução integrada.',
    ressalva: '',
    link: 'https://pncp.gov.br/pncp-api/v1/orgaos/46352746000165/compras/2025/335/arquivos/2',
    licoes: [
      'Compare a solução paga com a alternativa gratuita já disponível (ex.: PNLD).',
      'Apoie a estimativa de valor em cotações documentadas.',
    ],
  },
  {
    id: 'cabo-2025',
    caminho: 'licitacao',
    orgao: 'Cabo de Santo Agostinho/PE',
    ano: 2025,
    objeto: 'Kits e plataforma educacional',
    valor: '',
    pontoForte: 'Tem o melhor levantamento de mercado do conjunto, com 4 alternativas comparadas.',
    ressalva: '',
    link: 'https://pncp.gov.br/pncp-api/v1/orgaos/11294402000162/compras/2025/243/arquivos/4',
    licoes: [
      'Levante pelo menos três ou quatro alternativas reais antes de escolher.',
      'Compare as alternativas pelos mesmos critérios (preço, prazo, qualidade, aderência).',
    ],
  },
  {
    id: 'cerquilho',
    caminho: 'licitacao',
    orgao: 'Cerquilho/SP',
    ano: null,
    objeto: 'Licitação por técnica e preço',
    valor: '',
    pontoForte: 'Estimativa de quantidade calculada a partir das matrículas mensais.',
    ressalva: '',
    link: 'https://cerquilho.sp.gov.br/licitacao/download/2181/',
    licoes: [
      'Derive a quantidade de um dado oficial e verificável (ex.: matrículas no Censo Escolar).',
      'Explique quando e por que usar técnica e preço em vez de menor preço.',
    ],
  },
  {
    id: 'rodeio-2025',
    caminho: 'licitacao',
    orgao: 'Rodeio/SC',
    ano: 2025,
    objeto: 'Livros paradidáticos',
    valor: '',
    pontoForte: 'Objeto simples, mas ótima referência de estrutura e de raciocínio.',
    ressalva: 'Use como modelo de método, não de objeto.',
    link: 'https://rodeio.sc.gov.br/uploads/sites/343/2025/09/Estudo-tecnico-preliminar.pdf',
    licoes: ['Siga uma estrutura clara, inciso por inciso, mesmo em contratações simples.'],
  },

  // ------------------------------------------------------- Adesão (carona)
  {
    id: 'santacruz-2025',
    caminho: 'adesao',
    orgao: 'Santa Cruz/PE',
    ano: 2025,
    objeto: 'Adesão a ata de registro de preços de outro órgão',
    valor: '',
    pontoForte: 'Bom modelo de ETP para quem adere à ata de outro órgão (carona).',
    ressalva: 'Link não disponível no material de apoio; localize o documento no PNCP.',
    link: 'https://pncp.gov.br/app/editais?q=Santa%20Cruz%20ata%20de%20registro%20de%20pre%C3%A7os',
    licoes: [
      'Demonstre a vantajosidade da adesão em comparação com uma licitação própria.',
      'Registre a ata de origem, o órgão gerenciador e os limites de adesão.',
    ],
  },

  // ---------------------------------------------- Inexigibilidade (art. 74)
  {
    id: 'arapua-2026',
    caminho: 'inexigibilidade',
    orgao: 'Arapuã/PR',
    ano: 2026,
    objeto: 'Sistema Maxi (art. 74, I)',
    valor: 'R$ 187.128,32',
    pontoForte: 'Votação dos professores (75,86%) e declarações de exclusividade da CBL.',
    ressalva: 'O documento é Termo de Referência, não ETP.',
    link: 'https://pncp.gov.br/pncp-api/v1/orgaos/01612388000144/compras/2026/15/arquivos/1',
    licoes: [
      'Envolva a equipe pedagógica na escolha e registre o resultado (ex.: votação).',
      'Junte documento de exclusividade emitido por entidade reconhecida.',
    ],
  },
  {
    id: 'fema-2025',
    caminho: 'inexigibilidade',
    orgao: 'FEMA Assis/SP',
    ano: 2025,
    objeto: 'Biblioteca digital (Minha Biblioteca)',
    valor: '',
    pontoForte: 'Usa dado concreto de uso (2.300 acessos) para demonstrar a necessidade.',
    ressalva: '',
    link: 'https://www.fema.edu.br/wp-content/uploads/2025/05/2.-ETP-MINHA-BIBLIOTECA.pdf',
    licoes: ['Use indicadores de uso real para provar a necessidade.'],
  },
  {
    id: 'trf6-2026',
    caminho: 'inexigibilidade',
    orgao: 'TRF6',
    ano: 2026,
    objeto: 'Palestra',
    valor: 'R$ 25.730,00',
    pontoForte: 'Referência para justificar a singularidade do serviço.',
    ressalva: 'Objeto simples; use como modelo de método.',
    link: 'https://portal.trf6.jus.br/wp-content/uploads/2026/06/1-Estudo-Tecnico-Preliminar-ETP-Lei-14.133_2021.pdf',
    licoes: ['Explique objetivamente o que torna o serviço singular e o profissional notório.'],
  },
  {
    id: 'ajuricaba-2026',
    caminho: 'inexigibilidade',
    orgao: 'Ajuricaba/RS',
    ano: 2026,
    objeto: 'Sistema SIM FTD (art. 74, caput)',
    valor: '',
    pontoForte: 'Mostra o resultado no IMERS (de 251º para 40º).',
    ressalva: 'Levantamento de mercado fraco e valores apenas em anexo. Não copie esses pontos.',
    link: 'https://pncp.gov.br/pncp-api/v1/orgaos/87613253000119/compras/2026/11/arquivos/2',
    licoes: [
      'Indicadores de resultado (ranking, avaliação) fortalecem a justificativa.',
      'Evite: levantamento de mercado fraco e valores escondidos em anexo.',
    ],
  },

  // ---------------------------------------------------- Dispensa (art. 75)
  {
    id: 'sobral-2025',
    caminho: 'dispensa',
    orgao: 'Sobral/CE',
    ano: 2025,
    objeto: 'SENAC para a EJA (art. 75, XV)',
    valor: 'R$ 1.001.980,00',
    pontoForte: 'Inclui comparação de preços.',
    ressalva: '',
    link: 'https://transparencia.sobral.ce.gov.br/arquivo/nome:d2432f31b658da3e603e3e32315a5c37.pdf',
    licoes: ['Mesmo na dispensa, compare preços para demonstrar compatibilidade com o mercado.'],
  },
  {
    id: 'cordilheira-2025',
    caminho: 'dispensa',
    orgao: 'Cordilheira Alta/SC',
    ano: 2025,
    objeto: 'Oficinas culturais com o SESI (art. 75, XV)',
    valor: '',
    pontoForte: 'Boa referência de método para dispensa com instituição sem fins lucrativos.',
    ressalva: 'Objeto simples; use como modelo de método.',
    link: 'https://pmcordi.sc.gov.br/uploads/sites/275/2025/04/2._ETP_-_Oficinas_Cultura_assinado.pdf',
    licoes: ['Cite o inciso exato do art. 75 e demonstre o enquadramento da instituição.'],
  },
];

/** Fontes oficiais para consulta e validação normativa. */
export const FONTES_OFICIAIS = [
  { nome: 'Portal Nacional de Contratações Públicas (PNCP)', link: 'https://pncp.gov.br', descricao: 'Documentos de grande parte das contratações do país, incluindo ETPs e TRs.' },
  { nome: 'Compras.gov.br – ETP Digital', link: 'https://www.gov.br/compras/pt-br', descricao: 'Sistema federal de elaboração de ETP; mostra a estrutura de campos da União.' },
  { nome: 'AGU – Modelos de licitações e contratos', link: 'https://www.gov.br/agu/pt-br', descricao: 'Modelos de ETP, TR e editais elaborados pela Advocacia-Geral da União.' },
  { nome: 'TCU – Publicações e jurisprudência', link: 'https://portal.tcu.gov.br', descricao: 'Guias de licitações e decisões sobre falhas de planejamento.' },
  { nome: 'TCE-MG e TCE-RJ', link: 'https://www.tce.mg.gov.br', descricao: 'Orientações e cartilhas voltadas a municípios.' },
  { nome: 'Planalto – Lei nº 14.133/2021', link: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm', descricao: 'Texto oficial e atualizado da lei.' },
];

/** Rótulos amigáveis para os caminhos usados nos filtros da biblioteca. */
export const ROTULOS_CAMINHO = {
  licitacao: 'Licitação',
  adesao: 'Adesão (carona)',
  inexigibilidade: 'Inexigibilidade (art. 74)',
  dispensa: 'Dispensa (art. 75)',
  cooperacao: 'Acordo de cooperação',
};

/** Devolve os modelos recomendados para um caminho de contratação. */
export function modelosPorCaminho(caminho) {
  return MODELOS.filter((m) => m.caminho === caminho);
}

/** Nomes de órgãos dos modelos (usado pelo detector de "texto copiado"). */
export const ORGAOS_DOS_MODELOS = MODELOS.map((m) => m.orgao.split('/')[0]);
