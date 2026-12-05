/**
 * ============================================================================
 * exportacao.js — Exporta o ETP em Markdown, Word (.docx), PDF e backup JSON
 * ============================================================================
 *
 * Todas as exportações funcionam OFFLINE: o arquivo é montado no próprio
 * navegador e baixado direto para o computador.
 *
 *  - Markdown (.md): texto simples, ótimo para versionar ou colar em sistemas.
 *  - Word (.docx):   para a equipe editar no Word/LibreOffice/Google Docs.
 *  - PDF:            usa a impressão do navegador ("Salvar como PDF").
 *  - Backup (.json): cópia completa do rascunho, para levar a outro computador.
 *
 * Em TODOS os formatos o aviso jurídico (disclaimer) é incluído no topo e no
 * final do documento, como exige a especificação do projeto.
 */

import { ETAPAS, ELEMENTOS, CAMINHOS, ESFERAS, REGULAMENTOS } from './dados/elementos.js';
import { criarZip } from './zip.js';

/** Aviso jurídico obrigatório, repetido em todos os documentos gerados. */
export const AVISO_JURIDICO =
  'AVISO: Este documento é uma VERSÃO INICIAL elaborada com apoio de ferramenta de inteligência artificial pública, gratuita e neutra. ' +
  'A IA pode cometer erros e não substitui a análise da equipe técnica e da assessoria jurídica. ' +
  'O conteúdo deve ser revisado, completado e validado pela Administração, que é a única responsável pelo ETP. ' +
  'A ferramenta não recomenda nem favorece marcas, empresas ou fornecedores.';

const rotulo = (lista, id) => lista.find((i) => i.id === id)?.rotulo || '—';

/** Monta a lista de seções (cabeçalho + 13 elementos) usada por todos os formatos. */
export function montarSecoes(etp) {
  const c = etp.contexto || {};
  const cabecalho = [
    ['Órgão / Secretaria', c.orgao || '—'],
    ['Ente', `${rotulo(ESFERAS, c.esfera)}${c.municipio ? ` — ${c.municipio}` : ''}${c.uf ? `/${c.uf}` : ''}`],
    ['Regulamento aplicável', `${rotulo(REGULAMENTOS, c.regulamento)}${c.regulamentoLocal ? ` (${c.regulamentoLocal})` : ''}`],
    ['Caminho de contratação', rotulo(CAMINHOS, c.caminho)],
    ['Objeto', etp.necessidadeInicial?.objeto || '—'],
    ['Responsável pela elaboração', [c.responsavel, c.setor].filter(Boolean).join(' — ') || '—'],
    ['Situação', etp.status === 'pronto-para-revisao' ? 'Pronto para revisão da Administração' : 'Rascunho em elaboração'],
    ['Data', new Date(etp.atualizadoEm || Date.now()).toLocaleDateString('pt-BR')],
  ];

  const etapas = ETAPAS.map((etapa) => ({
    titulo: etapa.titulo,
    elementos: ELEMENTOS.filter((e) => e.etapa === etapa.id).map((def) => {
      const v = etp.elementos?.[def.inciso] || {};
      let corpo;
      if (!def.obrigatorio && v.naoSeAplica) {
        corpo = `Não se aplica. Justificativa: ${v.justificativa || '(justificativa não informada)'}`;
      } else {
        corpo = (v.texto || '').trim() || '(não preenchido)';
      }
      return { inciso: def.inciso, titulo: def.titulo, obrigatorio: def.obrigatorio, corpo };
    }),
  }));

  return { titulo: etp.titulo || 'Estudo Técnico Preliminar', cabecalho, etapas };
}

/** Nome de arquivo seguro, ex.: "ETP-aquisicao-de-carteiras-2026-12-04". */
export function nomeArquivo(etp, extensao) {
  const base = (etp.titulo || 'ETP')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `ETP-${base}-${new Date().toISOString().slice(0, 10)}.${extensao}`;
}

/** Faz o navegador baixar um arquivo. */
function baixar(conteudo, nome, tipo) {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ------------------------------------------------------------------ Markdown

/** Gera o texto Markdown do ETP. */
export function gerarMarkdown(etp) {
  const s = montarSecoes(etp);
  const linhas = [
    `# Estudo Técnico Preliminar (ETP)`,
    `## ${s.titulo}`,
    '',
    `> ${AVISO_JURIDICO}`,
    '',
    ...s.cabecalho.map(([k, v]) => `- **${k}:** ${v}`),
    '',
    '_Base legal: art. 18, §1º e §2º, da Lei nº 14.133/2021._',
    '',
  ];
  s.etapas.forEach((etapa) => {
    linhas.push(`## ${etapa.titulo}`, '');
    etapa.elementos.forEach((el) => {
      linhas.push(`### Inciso ${el.inciso} — ${el.titulo}${el.obrigatorio ? ' (obrigatório)' : ''}`, '', el.corpo, '');
    });
  });
  linhas.push('---', '', `> ${AVISO_JURIDICO}`, '');
  return linhas.join('\n');
}

export function exportarMarkdown(etp) {
  baixar(gerarMarkdown(etp), nomeArquivo(etp, 'md'), 'text/markdown;charset=utf-8');
}

// ---------------------------------------------------------------------- DOCX

/** Escapa caracteres especiais do XML. */
const xml = (t) =>
  String(t)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Um parágrafo do Word, com estilo opcional. Quebras de linha viram parágrafos. */
function paragrafo(texto, estilo = null, extra = '') {
  return String(texto)
    .split(/\n+/)
    .map(
      (linha) =>
        `<w:p>${estilo ? `<w:pPr><w:pStyle w:val="${estilo}"/></w:pPr>` : ''}<w:r>${extra}<w:t xml:space="preserve">${xml(linha)}</w:t></w:r></w:p>`,
    )
    .join('');
}

/** Gera os bytes do arquivo .docx. */
export function gerarDocx(etp) {
  const s = montarSecoes(etp);
  const corpo = [
    paragrafo('Estudo Técnico Preliminar (ETP)', 'Title'),
    paragrafo(s.titulo, 'Subtitle'),
    paragrafo(AVISO_JURIDICO, 'Aviso'),
    ...s.cabecalho.map(([k, v]) => `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${xml(k)}: </w:t></w:r><w:r><w:t xml:space="preserve">${xml(v)}</w:t></w:r></w:p>`),
    paragrafo('Base legal: art. 18, §1º e §2º, da Lei nº 14.133/2021.', null, '<w:rPr><w:i/></w:rPr>'),
  ];
  s.etapas.forEach((etapa) => {
    corpo.push(paragrafo(etapa.titulo, 'Heading1'));
    etapa.elementos.forEach((el) => {
      corpo.push(paragrafo(`Inciso ${el.inciso} — ${el.titulo}${el.obrigatorio ? ' (obrigatório)' : ''}`, 'Heading2'));
      corpo.push(paragrafo(el.corpo));
    });
  });
  corpo.push(paragrafo(AVISO_JURIDICO, 'Aviso'));

  const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${corpo.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;

  // Estilos com as cores calmas do sistema (azul ardósia e verde-sálvia).
  const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="23"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="300" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:pPr><w:jc w:val="left"/><w:spacing w:after="80"/></w:pPr><w:rPr><w:b/><w:color w:val="2F4A5E"/><w:sz w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:pPr><w:jc w:val="left"/></w:pPr><w:rPr><w:color w:val="4F7466"/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:jc w:val="left"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="2F4A5E"/><w:sz w:val="30"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:jc w:val="left"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="4F7466"/><w:sz w:val="25"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Aviso"><w:name w:val="Aviso"/><w:basedOn w:val="Normal"/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="EEF3F1"/><w:spacing w:before="200" w:after="200"/></w:pPr><w:rPr><w:i/><w:color w:val="44525C"/><w:sz w:val="20"/></w:rPr></w:style>
</w:styles>`;

  return criarZip([
    {
      nome: '[Content_Types].xml',
      conteudo:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
    },
    {
      nome: '_rels/.rels',
      conteudo:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    },
    {
      nome: 'word/_rels/document.xml.rels',
      conteudo:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    },
    { nome: 'word/document.xml', conteudo: documento },
    { nome: 'word/styles.xml', conteudo: estilos },
  ]);
}

export function exportarDocx(etp) {
  baixar(
    new Blob([gerarDocx(etp)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
    nomeArquivo(etp, 'docx'),
  );
}

// ----------------------------------------------------------------------- PDF

/** Gera o HTML usado na visualização e na impressão (PDF). */
export function gerarHtmlDocumento(etp) {
  const s = montarSecoes(etp);
  const esc = (t) => xml(t).replace(/\n/g, '<br>');
  return `
    <article class="documento-etp">
      <header>
        <p class="doc-sobretitulo">Estudo Técnico Preliminar (ETP)</p>
        <h1>${esc(s.titulo)}</h1>
        <p class="doc-aviso">${esc(AVISO_JURIDICO)}</p>
        <dl class="doc-cabecalho">${s.cabecalho.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <p class="doc-base"><em>Base legal: art. 18, §1º e §2º, da Lei nº 14.133/2021.</em></p>
      </header>
      ${s.etapas
        .map(
          (etapa) => `<section><h2>${esc(etapa.titulo)}</h2>${etapa.elementos
            .map((el) => `<h3>Inciso ${el.inciso} — ${esc(el.titulo)}${el.obrigatorio ? ' <small>(obrigatório)</small>' : ''}</h3><p>${esc(el.corpo)}</p>`)
            .join('')}</section>`,
        )
        .join('')}
      <footer><p class="doc-aviso">${esc(AVISO_JURIDICO)}</p></footer>
    </article>`;
}

/** Abre a janela de impressão do navegador, onde o usuário escolhe "Salvar como PDF". */
export function exportarPdf(etp) {
  const area = document.getElementById('area-impressao');
  area.innerHTML = gerarHtmlDocumento(etp);
  document.body.classList.add('imprimindo');
  const tituloOriginal = document.title;
  document.title = nomeArquivo(etp, 'pdf').replace(/\.pdf$/, '');
  window.print();
  document.title = tituloOriginal;
  document.body.classList.remove('imprimindo');
}

// --------------------------------------------------------------------- JSON

export function exportarBackup(etp) {
  baixar(JSON.stringify(etp, null, 2), nomeArquivo(etp, 'json'), 'application/json');
}
