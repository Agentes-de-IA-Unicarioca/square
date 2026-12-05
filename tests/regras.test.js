/**
 * tests/regras.test.js — Testes automáticos das regras de negócio
 *
 * Rodar com:  npm test
 *
 * Verificam: travas dos 13 elementos (validador), os 7 sinais de alerta
 * (guardrails), o simulador StudioCopilot (não inventa dados) e a geração
 * do arquivo .docx.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { validarEtp } from '../public/js/validador.js';
import { analisarEtp } from '../public/js/guardrails.js';
import { INCISOS_OBRIGATORIOS, ELEMENTOS } from '../public/js/dados/elementos.js';
import { StudioCopilot } from '../public/js/agente/StudioCopilot.js';
import { montarPedidoElemento } from '../public/js/agente/AgenteCopilot.js';
import { gerarDocx, gerarMarkdown, AVISO_JURIDICO } from '../public/js/exportacao.js';

/** ETP de exemplo bem preenchido (rede municipal fictícia do material de apoio). */
function etpBom() {
  return {
    id: 'etp-teste',
    titulo: 'Carteiras escolares',
    contexto: { esfera: 'municipio', orgao: 'Secretaria Municipal de Educação', municipio: 'São João do Exemplo', uf: 'MG', caminho: 'adesao', regulamento: 'lei14133' },
    necessidadeInicial: { objeto: 'conjuntos de carteira escolar', problema: 'Carteiras danificadas' },
    elementos: {
      I: { texto: 'Levantamento de agosto/2026 identificou 420 carteiras danificadas em 12 das 18 escolas da rede, afetando cerca de 1.300 alunos do 6º ao 9º ano, que hoje dividem mobiliário ou estudam em cadeiras inadequadas.' },
      II: { naoSeAplica: true, justificativa: 'O Município ainda não implantou o Plano de Contratações Anual.' },
      III: { texto: 'Conjunto aluno tamanho 6 (ABNT NBR 14006), estrutura em aço, garantia mínima de 12 meses.' },
      IV: { texto: '420 unidades para reposição + 180 para ampliação de turmas previstas para 2027 (memória de cálculo anexa), totalizando 600 unidades.' },
      V: { texto: 'Foram avaliadas três alternativas: (a) compra via licitação própria; (b) adesão à ata de registro de preços do Estado; (c) locação. A alternativa (b) é a mais vantajosa por preço unitário 12% inferior e prazo de entrega menor.' },
      VI: { texto: 'Preço unitário de referência de R$ 610,00 (mediana de contratações no PNCP); 600 unidades × R$ 610,00 = R$ 366.000,00.' },
      VII: { texto: 'A solução compreende o fornecimento, a entrega nas 12 escolas e a montagem, com garantia de 12 meses.' },
      VIII: { texto: 'Opta-se por lote único, pois o mobiliário deve ter padrão uniforme e a divisão aumentaria custos logísticos; não há prejuízo à competitividade.' },
      IX: { texto: 'Eliminar o compartilhamento de mobiliário em 100% das salas do 6º ao 9º ano até março/2027.' },
      X: { texto: 'Designação de fiscal e gestor do contrato e capacitação da equipe de almoxarifado.' },
      XI: { texto: 'Não há contratações correlatas, pois o transporte está incluído no objeto.' },
      XII: { texto: 'Logística reversa das carteiras danificadas, destinadas a cooperativa de reciclagem.' },
      XIII: { texto: 'Diante da necessidade demonstrada de 420 carteiras danificadas nas escolas da rede, das alternativas analisadas e da estimativa de valor de R$ 366.000,00, conclui-se pela adequação da contratação, recomendando-se o prosseguimento via adesão à ata de registro de preços.' },
    },
  };
}

test('há 13 elementos e 5 obrigatórios (I, IV, VI, VIII, XIII)', () => {
  assert.equal(ELEMENTOS.length, 13);
  assert.deepEqual(INCISOS_OBRIGATORIOS, ['I', 'IV', 'VI', 'VIII', 'XIII']);
});

test('ETP vazio não pode ser finalizado', () => {
  const v = validarEtp({ elementos: {} });
  assert.equal(v.podeFinalizar, false);
  assert.deepEqual(v.faltamObrigatorios, INCISOS_OBRIGATORIOS);
  assert.equal(v.faltamJustificativas.length, 8);
});

test('ETP completo pode ser finalizado', () => {
  const v = validarEtp(etpBom());
  assert.equal(v.podeFinalizar, true, JSON.stringify(v));
  assert.equal(v.progresso, 100);
});

test('opcional marcado "não se aplica" sem justificativa bloqueia', () => {
  const etp = etpBom();
  etp.elementos.II = { naoSeAplica: true, justificativa: '' };
  const v = validarEtp(etp);
  assert.equal(v.podeFinalizar, false);
  assert.deepEqual(v.faltamJustificativas, ['II']);
});

test('obrigatório não aceita "não se aplica"', () => {
  const etp = etpBom();
  etp.elementos.VIII = { texto: '', naoSeAplica: true, justificativa: 'Não quero justificar o parcelamento.' };
  assert.deepEqual(validarEtp(etp).faltamObrigatorios, ['VIII']);
});

test('marcadores [PREENCHER] bloqueiam a finalização', () => {
  const etp = etpBom();
  etp.elementos.VI.texto = 'Preço unitário de R$ [PREENCHER: valor] × 600 unidades = R$ [PREENCHER: total].';
  const v = validarEtp(etp);
  assert.equal(v.podeFinalizar, false);
  assert.deepEqual(v.pendentes, ['VI']);
});

test('ETP bom não dispara sinais de alerta', () => {
  const alertas = analisarEtp(etpBom());
  assert.deepEqual(alertas, [], JSON.stringify(alertas, null, 2));
});

test('trechos ruins disparam os 7 sinais de alerta', () => {
  const etp = etpBom();
  etp.elementos.I.texto = 'A Secretaria necessita adquirir carteiras escolares para atender às suas necessidades.';
  etp.elementos.IV.texto = 'Serão adquiridas 1.000 unidades.';
  etp.elementos.V.texto = 'Foi escolhida a empresa X por ser a melhor do mercado.';
  etp.elementos.III.texto = 'Carteira da marca Exemplar, cor exclusiva, não será aceito similar.';
  etp.elementos.VIII.texto = '';
  etp.elementos.XIII.texto = 'A contratação é viável.';
  etp.elementos.VII.texto = 'Conforme ETP da Prefeitura Municipal de Rodeio, em 2017, CNPJ 12.345.678/0001-90.';
  const sinais = new Set(analisarEtp(etp).map((a) => a.sinal));
  assert.deepEqual([...sinais].sort(), ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7']);
});

test('simulador StudioCopilot responde com o formato de atividade e não inventa números', async () => {
  const agente = new StudioCopilot();
  const recebidas = [];
  agente.aoReceber((a) => recebidas.push(a));
  await agente.conectar();
  const etp = etpBom();
  etp.elementos = {};
  await agente.enviar(montarPedidoElemento(etp, 'VI'));
  await new Promise((r) => setTimeout(r, 2500));
  const mensagens = recebidas.filter((a) => a.type === 'message');
  assert.equal(mensagens.length, 2); // saudação + sugestão
  const sugestao = mensagens[1].channelData.etp;
  assert.equal(sugestao.inciso, 'VI');
  assert.match(sugestao.sugestao, /\[PREENCHER/);
  // Nenhum valor em reais inventado:
  assert.doesNotMatch(sugestao.sugestao, /R\$ ?\d/);
});

test('exportação inclui o aviso jurídico e gera um .docx válido (zip)', () => {
  const md = gerarMarkdown(etpBom());
  assert.ok(md.includes(AVISO_JURIDICO));
  const bytes = gerarDocx(etpBom());
  assert.equal(bytes[0], 0x50); // "P"
  assert.equal(bytes[1], 0x4b); // "K" — assinatura de arquivo zip
  assert.ok(bytes.length > 2000);
});
