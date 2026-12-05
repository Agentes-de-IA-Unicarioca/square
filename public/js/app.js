/**
 * ============================================================================
 * app.js — Controlador principal do aplicativo ETP Público
 * ============================================================================
 *
 * Responsabilidades deste arquivo:
 *  - Desenhar cada tela (Início, Contexto, Necessidade, Elaborar, Revisar,
 *    Biblioteca e Como usar).
 *  - Salvar automaticamente o rascunho no aparelho a cada alteração.
 *  - Mostrar, em tempo real, os alertas de qualidade (guardrails) e as travas
 *    dos 13 elementos (validador).
 *  - Conversar com o agente de IA (simulador ou Copilot Studio real) pelo
 *    painel "Assistente".
 *  - Registrar o Service Worker (funcionamento offline e instalação).
 *
 * Organização: o arquivo está dividido em blocos com títulos em caixa alta.
 * Para localizar algo, procure pelo título do bloco (ex.: "TELA: ELABORAR").
 */

import { CONFIG } from './config.js';
import { ETAPAS, ELEMENTOS, ESFERAS, REGULAMENTOS, CAMINHOS, buscarElemento } from './dados/elementos.js';
import { MODELOS, FONTES_OFICIAIS, ROTULOS_CAMINHO } from './dados/modelos.js';
import { validarEtp, avaliarElemento } from './validador.js';
import { analisarEtp, alertasPorInciso } from './guardrails.js';
import {
  iniciarArmazenamento,
  novoEtp,
  listarRascunhos,
  obterRascunho,
  salvarRascunho,
  excluirRascunho,
} from './armazenamento.js';
import {
  iniciarSincronizacao,
  aoMudarStatus,
  marcarParaSincronizar,
  enfileirarMensagemAgente,
  registrarEntregadorDeMensagens,
  sincronizarAgora,
  STATUS,
} from './sincronizacao.js';
import { criarAgente, montarPedidoElemento, montarPedidoRevisao, extrairSugestao } from './agente/AgenteCopilot.js';
import { exportarMarkdown, exportarDocx, exportarPdf, exportarBackup, gerarHtmlDocumento } from './exportacao.js';

// ============================================================================
// ESTADO GLOBAL
// ============================================================================

/** Tudo o que o app precisa lembrar enquanto está aberto. */
const estado = {
  etp: null, // rascunho aberto no momento
  tela: 'inicio', // tela visível
  etapa: ETAPAS[0].id, // etapa visível dentro de "Elaborar o ETP"
  modoAgente: CONFIG.MODO_AGENTE_PADRAO, // 'simulador' | 'directline'
  agente: null, // instância do motor do agente
  promessaConexao: null, // conexão em andamento/concluída com o agente
  resolverSaudacao: null, // aguarda a saudação inicial do agente
  aguardandoInciso: null, // inciso cuja sugestão estamos esperando
  esperas: [], // promessas aguardando a próxima resposta do agente
  filtroBiblioteca: 'todos',
  eventoInstalacao: null,
};

/** Atalho para document.querySelector. */
const $ = (seletor, raiz = document) => raiz.querySelector(seletor);

/** Escapa texto para inserir com segurança no HTML (evita injeção de código). */
const esc = (t) =>
  String(t ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Mostra uma mensagem rápida no canto da tela. */
function avisar(texto, tipo = 'info') {
  const el = document.createElement('div');
  el.className = `aviso-rapido aviso-${tipo}`;
  el.textContent = texto;
  $('#avisos').appendChild(el);
  setTimeout(() => el.classList.add('saindo'), 3200);
  setTimeout(() => el.remove(), 3800);
}

// ============================================================================
// SALVAMENTO AUTOMÁTICO
// ============================================================================

let timerSalvar = null;

/**
 * Agenda o salvamento do rascunho atual (espera 600 ms sem digitação).
 * Salva sempre no aparelho e marca para sincronizar com o servidor.
 */
function salvarDepois() {
  clearTimeout(timerSalvar);
  timerSalvar = setTimeout(salvarAgora, 600);
}

async function salvarAgora() {
  if (!estado.etp) return;
  estado.etp.atualizadoEm = new Date().toISOString();
  await salvarRascunho(estado.etp);
  localStorage.setItem('etp-publico:ultimo', estado.etp.id);
  await marcarParaSincronizar(estado.etp.id);
  atualizarProgresso();
}

/** Garante que existe um rascunho aberto (cria um novo se preciso). */
async function garantirEtp() {
  if (!estado.etp) {
    estado.etp = novoEtp();
    await salvarAgora();
  }
  return estado.etp;
}

/** Garante a estrutura { texto, naoSeAplica, justificativa } de um inciso. */
function valorElemento(inciso) {
  const etp = estado.etp;
  etp.elementos[inciso] = etp.elementos[inciso] || { texto: '', naoSeAplica: false, justificativa: '' };
  return etp.elementos[inciso];
}

// ============================================================================
// NAVEGAÇÃO ENTRE TELAS
// ============================================================================

/** Telas que exigem um rascunho aberto. */
const TELAS_DO_ETP = ['contexto', 'necessidade', 'elaborar', 'revisar'];

async function navegar(tela) {
  if (TELAS_DO_ETP.includes(tela)) await garantirEtp();
  estado.tela = tela;
  document.querySelectorAll('.tela').forEach((s) => s.classList.toggle('ativa', s.id === `tela-${tela}`));
  document.querySelectorAll('.menu button[data-tela]').forEach((b) => {
    const ativo = b.dataset.tela === tela;
    b.classList.toggle('ativo', ativo);
    if (ativo) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  RENDERIZADORES[tela]?.();
  $('#conteudo').focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/** Rodapé com botões "Voltar" e "Continuar", usado nas telas do fluxo. */
function rodapeNavegacao(anterior, proxima, rotuloProxima = 'Continuar') {
  return `
    <div class="rodape-navegacao">
      ${anterior ? `<button class="botao botao-suave" data-ir="${anterior}">← Voltar</button>` : '<span></span>'}
      ${proxima ? `<button class="botao botao-primario" data-ir="${proxima}">${rotuloProxima} →</button>` : ''}
    </div>`;
}

/** Liga os botões [data-ir] de uma tela à navegação. */
function ligarBotoesIr(raiz) {
  raiz.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => navegar(b.dataset.ir)));
}

/** Atualiza a barra de progresso do menu lateral. */
function atualizarProgresso() {
  const caixa = $('#menu-progresso');
  if (!estado.etp) {
    caixa.hidden = true;
    return;
  }
  const v = validarEtp(estado.etp);
  caixa.hidden = false;
  $('#barra-progresso').style.width = `${v.progresso}%`;
  $('#texto-progresso').textContent = `${v.progresso}% — ${estado.etp.titulo || 'ETP sem título'}`;
}

// ============================================================================
// TELA: INÍCIO
// ============================================================================

async function renderInicio() {
  const tela = $('#tela-inicio');
  const rascunhos = await listarRascunhos();
  tela.innerHTML = `
    <div class="boas-vindas">
      <p class="sobretitulo">Ferramenta pública, gratuita e neutra</p>
      <h1 id="titulo-inicio">Seu Estudo Técnico Preliminar, com calma e passo a passo</h1>
      <p class="lead">
        Responda algumas perguntas simples sobre o que a sua secretaria precisa contratar.
        O assistente ajuda a redigir a <strong>primeira versão</strong> dos 13 elementos do ETP
        (art. 18 da Lei nº 14.133/2021), e o sistema avisa o que ainda falta ou merece atenção.
      </p>
      <div class="acoes-inicio">
        <button class="botao botao-primario botao-grande" id="novo-etp">Começar um novo ETP</button>
        <label class="botao botao-suave botao-grande">
          Abrir um backup (.json)
          <input type="file" id="importar-backup" accept="application/json,.json" hidden />
        </label>
      </div>
    </div>

    <ol class="passos-inicio">
      <li><span>1</span><div><strong>Contexto</strong><p>Quem está contratando, qual a lei aplicável e qual o caminho (licitação, adesão, dispensa…).</p></div></li>
      <li><span>2</span><div><strong>Necessidade</strong><p>Conte o problema com suas palavras e com os números que você tiver.</p></div></li>
      <li><span>3</span><div><strong>Elaborar</strong><p>Peça sugestões ao assistente, elemento por elemento, e ajuste o texto.</p></div></li>
      <li><span>4</span><div><strong>Revisar e exportar</strong><p>Confira as travas e os alertas e baixe em Word, PDF ou Markdown.</p></div></li>
    </ol>

    <h2 class="titulo-secao">Meus rascunhos <small>(salvos neste aparelho)</small></h2>
    ${
      rascunhos.length
        ? `<ul class="lista-rascunhos">${rascunhos
            .map((r) => {
              const v = validarEtp(r);
              return `
              <li class="cartao cartao-rascunho">
                <div>
                  <strong>${esc(r.titulo || 'ETP sem título')}</strong>
                  <small>${esc(r.contexto?.orgao || 'Órgão não informado')} · atualizado em ${new Date(r.atualizadoEm).toLocaleString('pt-BR')}</small>
                  <div class="barra pequena"><div class="barra-preenchida" style="width:${v.progresso}%"></div></div>
                  <small>${v.progresso}% concluído · ${r.status === 'pronto-para-revisao' ? 'pronto para revisão' : 'rascunho'} · ${r.sincronizadoEm ? 'sincronizado' : 'somente neste aparelho'}</small>
                </div>
                <div class="cartao-acoes">
                  <button class="botao botao-primario" data-abrir="${esc(r.id)}">Abrir</button>
                  <button class="botao botao-suave" data-backup="${esc(r.id)}">Backup</button>
                  <button class="botao botao-texto" data-excluir="${esc(r.id)}">Excluir</button>
                </div>
              </li>`;
            })
            .join('')}</ul>`
        : '<p class="vazio">Você ainda não tem rascunhos. Clique em “Começar um novo ETP”.</p>'
    }
  `;

  $('#novo-etp', tela).addEventListener('click', async () => {
    estado.etp = novoEtp();
    await salvarAgora();
    avisar('Novo ETP criado. Vamos começar pelo contexto.');
    navegar('contexto');
  });

  $('#importar-backup', tela).addEventListener('change', async (ev) => {
    const arquivo = ev.target.files?.[0];
    if (!arquivo) return;
    try {
      const dados = JSON.parse(await arquivo.text());
      if (!dados.id || !dados.elementos) throw new Error('Arquivo não parece ser um backup do ETP Público.');
      estado.etp = { ...novoEtp(), ...dados };
      await salvarAgora();
      avisar('Backup aberto com sucesso.', 'sucesso');
      navegar('elaborar');
    } catch (erro) {
      avisar(`Não foi possível abrir: ${erro.message}`, 'erro');
    }
  });

  tela.querySelectorAll('[data-abrir]').forEach((b) =>
    b.addEventListener('click', async () => {
      estado.etp = await obterRascunho(b.dataset.abrir);
      localStorage.setItem('etp-publico:ultimo', estado.etp.id);
      atualizarProgresso();
      navegar('elaborar');
    }),
  );
  tela.querySelectorAll('[data-backup]').forEach((b) =>
    b.addEventListener('click', async () => exportarBackup(await obterRascunho(b.dataset.backup))),
  );
  tela.querySelectorAll('[data-excluir]').forEach((b) =>
    b.addEventListener('click', async () => {
      // Confirmação feita na própria página (sem janelas pop-up do navegador).
      if (b.dataset.confirmar !== 'sim') {
        b.dataset.confirmar = 'sim';
        b.textContent = 'Confirmar exclusão';
        b.classList.add('botao-alerta');
        return;
      }
      await excluirRascunho(b.dataset.excluir);
      if (estado.etp?.id === b.dataset.excluir) {
        estado.etp = null;
        localStorage.removeItem('etp-publico:ultimo');
        atualizarProgresso();
      }
      avisar('Rascunho excluído deste aparelho.');
      renderInicio();
    }),
  );
}

// ============================================================================
// TELA: CONTEXTO
// ============================================================================

/** Gera as opções de um <select>. */
const opcoes = (lista, atual) =>
  lista.map((i) => `<option value="${esc(i.id)}" ${i.id === atual ? 'selected' : ''}>${esc(i.rotulo)}</option>`).join('');

function renderContexto() {
  const tela = $('#tela-contexto');
  const c = estado.etp.contexto;
  const caminho = CAMINHOS.find((x) => x.id === c.caminho);
  tela.innerHTML = `
    <p class="sobretitulo">Etapa 1 de 4</p>
    <h1 id="titulo-contexto">Contexto da contratação</h1>
    <p class="lead">Essas informações ajudam o assistente a usar a lei e os modelos certos. Você pode mudar depois.</p>

    <div class="cartao formulario">
      <div class="grade-2">
        <label>Quem está contratando?
          <select data-campo="esfera">${opcoes(ESFERAS, c.esfera)}</select>
        </label>
        <label>Órgão ou secretaria
          <input data-campo="orgao" value="${esc(c.orgao)}" placeholder="Ex.: Secretaria Municipal de Educação" />
        </label>
        <label>Município (ou ente)
          <input data-campo="municipio" value="${esc(c.municipio)}" placeholder="Ex.: São João do Exemplo" />
        </label>
        <label>UF
          <input data-campo="uf" value="${esc(c.uf)}" maxlength="2" placeholder="Ex.: MG" class="campo-curto" />
        </label>
      </div>

      <label>Regulamento aplicável
        <select data-campo="regulamento">${opcoes(REGULAMENTOS, c.regulamento)}</select>
      </label>
      <label id="campo-regulamento-local" ${c.regulamento === 'decreto' ? '' : 'hidden'}>Qual decreto ou regulamento local?
        <input data-campo="regulamentoLocal" value="${esc(c.regulamentoLocal)}" placeholder="Ex.: Decreto Municipal nº 123/2023" />
      </label>

      <fieldset class="caminhos">
        <legend>Qual caminho de contratação você pretende seguir?</legend>
        ${CAMINHOS.map(
          (x) => `
          <label class="opcao-caminho ${x.id === c.caminho ? 'selecionada' : ''}">
            <input type="radio" name="caminho" value="${esc(x.id)}" ${x.id === c.caminho ? 'checked' : ''} />
            <span>${esc(x.rotulo)}</span>
          </label>`,
        ).join('')}
      </fieldset>
      <p class="dica" id="dica-caminho"><strong>Dica:</strong> ${esc(caminho?.dica || '')}</p>

      <div class="grade-2">
        <label>Seu nome (responsável pela elaboração)
          <input data-campo="responsavel" value="${esc(c.responsavel)}" placeholder="Opcional" />
        </label>
        <label>Setor
          <input data-campo="setor" value="${esc(c.setor)}" placeholder="Ex.: Departamento de Compras" />
        </label>
      </div>
    </div>
    ${rodapeNavegacao('inicio', 'necessidade')}
  `;

  // Cada campo com data-campo grava direto em etp.contexto.
  tela.querySelectorAll('[data-campo]').forEach((campo) =>
    campo.addEventListener('input', () => {
      let valor = campo.value;
      if (campo.dataset.campo === 'uf') valor = valor.toUpperCase();
      estado.etp.contexto[campo.dataset.campo] = valor;
      if (campo.dataset.campo === 'regulamento') $('#campo-regulamento-local').hidden = valor !== 'decreto';
      salvarDepois();
    }),
  );
  tela.querySelectorAll('input[name="caminho"]').forEach((r) =>
    r.addEventListener('change', () => {
      estado.etp.contexto.caminho = r.value;
      tela.querySelectorAll('.opcao-caminho').forEach((l) => l.classList.toggle('selecionada', l.contains(r)));
      $('#dica-caminho').innerHTML = `<strong>Dica:</strong> ${esc(CAMINHOS.find((x) => x.id === r.value)?.dica)}`;
      salvarDepois();
    }),
  );
  ligarBotoesIr(tela);
}

// ============================================================================
// TELA: NECESSIDADE
// ============================================================================

function renderNecessidade() {
  const tela = $('#tela-necessidade');
  const n = estado.etp.necessidadeInicial;
  tela.innerHTML = `
    <p class="sobretitulo">Etapa 2 de 4</p>
    <h1 id="titulo-necessidade">Conte, com suas palavras, o que precisa ser resolvido</h1>
    <p class="lead">Não precisa escrever bonito. O importante é ter <strong>dados reais</strong>: números, datas, locais. Eles deixam o ETP forte.</p>

    <div class="cartao formulario">
      <label>Dê um nome curto para este ETP
        <input data-campo="titulo" value="${esc(estado.etp.titulo === 'Novo ETP' ? '' : estado.etp.titulo)}" placeholder="Ex.: Aquisição de carteiras escolares 2027" />
      </label>
      <label>Qual é o problema?
        <textarea data-necessidade="problema" rows="4" placeholder="Ex.: Muitas carteiras das escolas estão quebradas e os alunos dividem mesas.">${esc(n.problema)}</textarea>
      </label>
      <label>O que vocês pensam em contratar?
        <input data-necessidade="objeto" value="${esc(n.objeto)}" placeholder="Ex.: Conjuntos de carteira e cadeira escolar (sem citar marcas)" />
      </label>
      <div class="grade-2">
        <label>Quem é afetado? Quantas pessoas?
          <input data-necessidade="publico" value="${esc(n.publico)}" placeholder="Ex.: cerca de 1.300 alunos do 6º ao 9º ano" />
        </label>
        <label>Prazo desejado
          <input data-necessidade="prazo" value="${esc(n.prazo)}" placeholder="Ex.: antes do início do ano letivo de 2027" />
        </label>
      </div>
      <label>Que dados concretos vocês já têm?
        <textarea data-necessidade="dadosConcretos" rows="3" placeholder="Ex.: Levantamento de agosto/2026 encontrou 420 carteiras danificadas em 12 das 18 escolas.">${esc(n.dadosConcretos)}</textarea>
      </label>
      <p class="dica"><strong>Por que isso importa?</strong> Um ETP com necessidade genérica (“a Secretaria necessita adquirir…”) é um dos principais motivos de questionamento pelos Tribunais de Contas.</p>
    </div>

    <div class="cartao destaque-suave">
      <h2>Quer uma primeira versão de tudo de uma vez?</h2>
      <p>O assistente pode sugerir um texto inicial para todos os elementos que ainda estão vazios. Onde faltar informação, ele marca <code>[PREENCHER]</code> em vez de inventar.</p>
      <button class="botao botao-primario" id="gerar-tudo">Gerar primeira versão dos elementos vazios</button>
      <p class="pequeno" id="progresso-geracao" aria-live="polite"></p>
    </div>
    ${rodapeNavegacao('contexto', 'elaborar', 'Ir para a elaboração')}
  `;

  tela.querySelector('[data-campo="titulo"]').addEventListener('input', (ev) => {
    estado.etp.titulo = ev.target.value || 'Novo ETP';
    salvarDepois();
  });
  tela.querySelectorAll('[data-necessidade]').forEach((campo) =>
    campo.addEventListener('input', () => {
      estado.etp.necessidadeInicial[campo.dataset.necessidade] = campo.value;
      salvarDepois();
    }),
  );
  $('#gerar-tudo', tela).addEventListener('click', gerarTodosVazios);
  ligarBotoesIr(tela);
}

/**
 * Pede ao agente uma sugestão para cada elemento vazio, um de cada vez,
 * e coloca o texto no campo (o usuário revisa depois).
 */
async function gerarTodosVazios() {
  const botao = $('#gerar-tudo');
  const info = $('#progresso-geracao');
  const vazios = ELEMENTOS.filter((e) => !(estado.etp.elementos[e.inciso]?.texto || '').trim() && !estado.etp.elementos[e.inciso]?.naoSeAplica);
  if (!vazios.length) {
    avisar('Todos os elementos já têm texto.');
    return;
  }
  if (estado.modoAgente === 'directline' && !navigator.onLine) {
    avisar('Sem internet: o agente real precisa de conexão. Tente de novo quando a conexão voltar.', 'erro');
    return;
  }
  botao.disabled = true;
  await conectarAgente();
  let feitos = 0;
  for (const def of vazios) {
    info.textContent = `Gerando inciso ${def.inciso} — ${def.titulo} (${feitos + 1} de ${vazios.length})…`;
    try {
      const atividade = await pedirSugestao(def.inciso, { silencioso: true });
      const sugestao = extrairSugestao(atividade);
      if (sugestao?.texto) {
        valorElemento(def.inciso).texto = sugestao.texto;
        valorElemento(def.inciso).origemIA = true;
        feitos += 1;
      }
    } catch (erro) {
      info.textContent = `Parei no inciso ${def.inciso}: ${erro.message}`;
      break;
    }
  }
  await salvarAgora();
  botao.disabled = false;
  info.textContent = `Pronto! ${feitos} elemento(s) receberam uma primeira versão. Revise cada um na etapa “Elaborar o ETP”.`;
  avisar('Primeira versão gerada. Revise com atenção!', 'sucesso');
}

// ============================================================================
// TELA: ELABORAR O ETP (13 elementos, organizados pela narrativa)
// ============================================================================

function renderElaborar() {
  const tela = $('#tela-elaborar');
  const etapaAtual = ETAPAS.find((e) => e.id === estado.etapa) || ETAPAS[0];
  const indice = ETAPAS.indexOf(etapaAtual);
  const validacao = validarEtp(estado.etp);
  const situacaoPorInciso = Object.fromEntries(validacao.resultados.map((r) => [r.inciso, r.situacao]));

  tela.innerHTML = `
    <p class="sobretitulo">Etapa 3 de 4</p>
    <h1 id="titulo-elaborar">Elaborar o ETP</h1>
    <p class="lead">O ETP conta uma história: <em>problema → necessidade → alternativas → escolha justificada → quantidades e valor → resultados → conclusão</em>.</p>

    <nav class="abas-etapas" aria-label="Partes do ETP">
      ${ETAPAS.map((et) => {
        const incisos = ELEMENTOS.filter((e) => e.etapa === et.id).map((e) => e.inciso);
        const completos = incisos.filter((i) => ['ok', 'justificado'].includes(situacaoPorInciso[i])).length;
        return `<button class="aba ${et.id === etapaAtual.id ? 'ativa' : ''}" data-etapa="${et.id}">
          ${esc(et.titulo)}<small>${completos}/${incisos.length}</small></button>`;
      }).join('')}
    </nav>

    <p class="resumo-etapa">${esc(etapaAtual.resumo)}</p>
    <div id="lista-elementos">
      ${ELEMENTOS.filter((e) => e.etapa === etapaAtual.id).map(cartaoElemento).join('')}
    </div>

    <div class="rodape-navegacao">
      ${indice > 0 ? `<button class="botao botao-suave" data-etapa-ir="${ETAPAS[indice - 1].id}">← ${esc(ETAPAS[indice - 1].titulo)}</button>` : '<button class="botao botao-suave" data-ir="necessidade">← Necessidade</button>'}
      ${indice < ETAPAS.length - 1 ? `<button class="botao botao-primario" data-etapa-ir="${ETAPAS[indice + 1].id}">${esc(ETAPAS[indice + 1].titulo)} →</button>` : '<button class="botao botao-primario" data-ir="revisar">Revisar e exportar →</button>'}
    </div>
  `;

  tela.querySelectorAll('[data-etapa], [data-etapa-ir]').forEach((b) =>
    b.addEventListener('click', () => {
      estado.etapa = b.dataset.etapa || b.dataset.etapaIr;
      renderElaborar();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }),
  );
  ligarBotoesIr(tela);
  ELEMENTOS.filter((e) => e.etapa === etapaAtual.id).forEach((def) => ligarCartaoElemento(def));
}

/** HTML do cartão de UM elemento (inciso). */
function cartaoElemento(def) {
  const v = valorElemento(def.inciso);
  return `
    <article class="cartao elemento" id="elemento-${def.inciso}" data-inciso="${def.inciso}">
      <header class="elemento-topo">
        <span class="inciso">${def.inciso}</span>
        <div>
          <h2>${esc(def.titulo)}</h2>
          <p class="descricao-legal">${esc(def.descricaoLegal)}</p>
        </div>
        <span class="selo ${def.obrigatorio ? 'selo-obrigatorio' : 'selo-opcional'}">${def.obrigatorio ? 'Obrigatório' : 'Preencher ou justificar'}</span>
      </header>

      <p class="ajuda">${esc(def.ajuda)}</p>
      <details class="exemplos">
        <summary>Ver exemplo de trecho ruim × trecho bom</summary>
        <div class="exemplos-grade">
          <div class="exemplo exemplo-ruim"><strong>Evite</strong><p>${esc(def.exemploRuim || '(deixar em branco)')}</p></div>
          <div class="exemplo exemplo-bom"><strong>Prefira</strong><p>${esc(def.exemploBom)}</p></div>
        </div>
      </details>

      <div class="area-texto" ${v.naoSeAplica ? 'hidden' : ''}>
        <label class="visualmente-oculto" for="texto-${def.inciso}">Texto do inciso ${def.inciso}</label>
        <textarea id="texto-${def.inciso}" class="texto-elemento" rows="7" placeholder="${esc(def.placeholder)}">${esc(v.texto)}</textarea>
        ${v.origemIA ? '<p class="marca-ia">Texto sugerido pelo assistente. Revise antes de usar.</p>' : ''}
      </div>

      ${
        def.obrigatorio
          ? ''
          : `
        <label class="nao-se-aplica">
          <input type="checkbox" class="check-nsa" ${v.naoSeAplica ? 'checked' : ''} />
          Este elemento não se aplica a esta contratação
        </label>
        <div class="area-justificativa" ${v.naoSeAplica ? '' : 'hidden'}>
          <label>Justificativa (obrigatória pelo art. 18, §2º)
            <textarea class="texto-justificativa" rows="3" placeholder="Explique por que este elemento não se aplica.">${esc(v.justificativa)}</textarea>
          </label>
        </div>`
      }

      <div class="elemento-acoes">
        <button class="botao botao-secundario" data-acao="sugerir">✦ Pedir sugestão ao assistente</button>
        <button class="botao botao-suave" data-acao="revisar">Revisar este trecho</button>
      </div>
      <div class="alertas" aria-live="polite"></div>
    </article>`;
}

/** Liga os eventos de um cartão e desenha seus alertas. */
function ligarCartaoElemento(def) {
  const cartao = $(`#elemento-${def.inciso}`);
  if (!cartao) return;
  const v = valorElemento(def.inciso);

  $('.texto-elemento', cartao).addEventListener('input', (ev) => {
    v.texto = ev.target.value;
    v.origemIA = v.origemIA && v.texto.length > 0;
    salvarDepois();
    agendarAlertas();
  });

  const check = $('.check-nsa', cartao);
  if (check) {
    check.addEventListener('change', () => {
      v.naoSeAplica = check.checked;
      $('.area-texto', cartao).hidden = check.checked;
      $('.area-justificativa', cartao).hidden = !check.checked;
      salvarDepois();
      atualizarAlertas();
    });
    $('.texto-justificativa', cartao).addEventListener('input', (ev) => {
      v.justificativa = ev.target.value;
      salvarDepois();
      agendarAlertas();
    });
  }

  cartao.querySelector('[data-acao="sugerir"]').addEventListener('click', () => pedirSugestao(def.inciso));
  cartao.querySelector('[data-acao="revisar"]').addEventListener('click', () => pedirRevisao(def.inciso));
  atualizarAlertas();
}

let timerAlertas = null;
function agendarAlertas() {
  clearTimeout(timerAlertas);
  timerAlertas = setTimeout(atualizarAlertas, 500);
}

/** Recalcula travas + guardrails e redesenha os alertas dos cartões visíveis. */
function atualizarAlertas() {
  if (!estado.etp) return;
  const porInciso = alertasPorInciso(analisarEtp(estado.etp));
  document.querySelectorAll('.elemento[data-inciso]').forEach((cartao) => {
    const inciso = cartao.dataset.inciso;
    const def = buscarElemento(inciso);
    const situacao = avaliarElemento(def, estado.etp.elementos[inciso]);
    const itens = [];
    if (situacao.situacao === 'ok' || situacao.situacao === 'justificado') {
      itens.push(`<li class="alerta alerta-ok">✓ ${esc(situacao.mensagem)}</li>`);
    } else {
      itens.push(`<li class="alerta alerta-trava">${situacao.situacao === 'pendente' ? '✎' : '●'} ${esc(situacao.mensagem)}</li>`);
    }
    (porInciso[inciso] || []).forEach((a) =>
      itens.push(`<li class="alerta alerta-${a.nivel}"><strong>${esc(a.titulo)}.</strong> ${esc(a.mensagem)}</li>`),
    );
    $('.alertas', cartao).innerHTML = `<ul>${itens.join('')}</ul>`;
    cartao.classList.toggle('elemento-completo', ['ok', 'justificado'].includes(situacao.situacao));
  });
}

// ============================================================================
// TELA: REVISAR E EXPORTAR
// ============================================================================

function renderRevisar() {
  const tela = $('#tela-revisar');
  const v = validarEtp(estado.etp);
  const alertas = analisarEtp(estado.etp);
  const rotuloSituacao = {
    ok: ['Preenchido', 'ok'],
    justificado: ['Ausência justificada', 'ok'],
    pendente: ['Tem [PREENCHER]', 'atencao'],
    falta: ['Obrigatório vazio', 'trava'],
    'sem-justificativa': ['Falta texto ou justificativa', 'trava'],
  };

  tela.innerHTML = `
    <p class="sobretitulo">Etapa 4 de 4</p>
    <h1 id="titulo-revisar">Revisar e exportar</h1>

    <div class="cartao resumo-validacao ${v.podeFinalizar ? 'resumo-ok' : 'resumo-pendente'}">
      <div class="resumo-numero">${v.progresso}%</div>
      <div>
        <h2>${v.podeFinalizar ? 'Tudo certo para a revisão da equipe!' : 'Ainda há itens a resolver antes de finalizar'}</h2>
        <p>${
          v.podeFinalizar
            ? 'Os 5 elementos obrigatórios estão preenchidos e os demais estão preenchidos ou justificados.'
            : [
                v.faltamObrigatorios.length ? `Obrigatórios vazios: <strong>${v.faltamObrigatorios.join(', ')}</strong>.` : '',
                v.faltamJustificativas.length ? `Sem texto nem justificativa: <strong>${v.faltamJustificativas.join(', ')}</strong>.` : '',
                v.pendentes.length ? `Com dados [PREENCHER] a completar: <strong>${v.pendentes.join(', ')}</strong>.` : '',
              ].join(' ')
        }</p>
        <p class="pequeno">Você pode exportar a qualquer momento como rascunho. A marcação “pronto para revisão” só é liberada quando todas as travas forem resolvidas.</p>
      </div>
    </div>

    <div class="grade-revisao">
      <div class="cartao">
        <h2>Os 13 elementos</h2>
        <ul class="lista-checagem">
          ${v.resultados
            .map((r) => {
              const def = buscarElemento(r.inciso);
              const [texto, classe] = rotuloSituacao[r.situacao];
              return `<li><button class="link-elemento" data-ir-inciso="${r.inciso}"><span class="inciso pequeno">${r.inciso}</span> ${esc(def.titulo)}</button>
                <span class="etiqueta etiqueta-${classe}">${texto}</span></li>`;
            })
            .join('')}
        </ul>
      </div>
      <div class="cartao">
        <h2>Sinais de alerta (${alertas.length})</h2>
        ${
          alertas.length
            ? `<ul class="lista-alertas">${alertas
                .map((a) => `<li class="alerta alerta-${a.nivel}"><strong>Inciso ${a.inciso} — ${esc(a.titulo)}.</strong> ${esc(a.mensagem)}</li>`)
                .join('')}</ul>`
            : '<p class="vazio">Nenhum sinal de alerta encontrado. Mesmo assim, faça uma leitura atenta.</p>'
        }
        <p class="pequeno">Os alertas são automáticos e servem para chamar sua atenção; não substituem a análise da equipe e da assessoria jurídica.</p>
      </div>
    </div>

    <div class="cartao">
      <h2>Exportar</h2>
      <p>Todos os formatos funcionam mesmo sem internet e incluem o aviso jurídico no início e no fim do documento.</p>
      <div class="botoes-exportar">
        <button class="botao botao-primario" data-exportar="docx">Baixar Word (.docx)</button>
        <button class="botao botao-secundario" data-exportar="pdf">Salvar em PDF</button>
        <button class="botao botao-suave" data-exportar="md">Baixar Markdown (.md)</button>
        <button class="botao botao-suave" data-exportar="json">Backup (.json)</button>
      </div>
      <div class="finalizar">
        ${
          estado.etp.status === 'pronto-para-revisao'
            ? '<p class="etiqueta etiqueta-ok">Marcado como pronto para revisão da Administração.</p><button class="botao botao-texto" id="voltar-rascunho">Voltar para rascunho</button>'
            : `<button class="botao botao-primario" id="marcar-pronto" ${v.podeFinalizar ? '' : 'disabled aria-disabled="true"'}>Marcar como pronto para revisão</button>`
        }
      </div>
    </div>

    <h2 class="titulo-secao">Pré-visualização do documento</h2>
    <div class="cartao previa">${gerarHtmlDocumento(estado.etp)}</div>
    ${rodapeNavegacao('elaborar', null)}
  `;

  tela.querySelectorAll('[data-exportar]').forEach((b) =>
    b.addEventListener('click', () => {
      const f = { docx: exportarDocx, pdf: exportarPdf, md: exportarMarkdown, json: exportarBackup }[b.dataset.exportar];
      f(estado.etp);
    }),
  );
  tela.querySelectorAll('[data-ir-inciso]').forEach((b) =>
    b.addEventListener('click', () => irParaInciso(b.dataset.irInciso)),
  );
  $('#marcar-pronto', tela)?.addEventListener('click', async () => {
    if (!validarEtp(estado.etp).podeFinalizar) return; // trava de segurança
    estado.etp.status = 'pronto-para-revisao';
    await salvarAgora();
    avisar('ETP marcado como pronto para revisão.', 'sucesso');
    renderRevisar();
  });
  $('#voltar-rascunho', tela)?.addEventListener('click', async () => {
    estado.etp.status = 'rascunho';
    await salvarAgora();
    renderRevisar();
  });
  ligarBotoesIr(tela);
}

/** Abre a etapa certa e rola até o cartão de um inciso. */
function irParaInciso(inciso) {
  estado.etapa = buscarElemento(inciso).etapa;
  navegar('elaborar').then(() => {
    const alvo = $(`#elemento-${inciso}`);
    alvo?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    alvo?.querySelector('textarea')?.focus({ preventScroll: true });
  });
}

// ============================================================================
// TELA: BIBLIOTECA DE MODELOS (offline)
// ============================================================================

function renderBiblioteca() {
  const tela = $('#tela-biblioteca');
  const filtro = estado.filtroBiblioteca;
  const lista = filtro === 'todos' ? MODELOS : MODELOS.filter((m) => m.caminho === filtro);
  tela.innerHTML = `
    <p class="sobretitulo">Consulta disponível mesmo sem internet</p>
    <h1 id="titulo-biblioteca">Biblioteca de modelos de ETP</h1>
    <p class="lead">ETPs reais, selecionados pela qualidade do <strong>método</strong>. Use-os para entender a estrutura e o raciocínio, não para copiar o objeto.</p>

    <div class="filtros" role="group" aria-label="Filtrar por caminho de contratação">
      ${['todos', 'licitacao', 'adesao', 'inexigibilidade', 'dispensa']
        .map((c) => `<button class="chip ${c === filtro ? 'ativo' : ''}" data-filtro="${c}">${c === 'todos' ? 'Todos' : esc(ROTULOS_CAMINHO[c])}</button>`)
        .join('')}
    </div>

    <div class="grade-modelos">
      ${lista
        .map(
          (m) => `
        <article class="cartao modelo">
          <span class="etiqueta etiqueta-caminho">${esc(ROTULOS_CAMINHO[m.caminho])}</span>
          <h2>${esc(m.orgao)}${m.ano ? ` <small>(${m.ano})</small>` : ''}</h2>
          <p class="modelo-objeto">${esc(m.objeto)}${m.valor ? ` · ${esc(m.valor)}` : ''}</p>
          <p><strong>Ponto forte:</strong> ${esc(m.pontoForte)}</p>
          ${m.ressalva ? `<p class="ressalva"><strong>Ressalva:</strong> ${esc(m.ressalva)}</p>` : ''}
          <details><summary>O que aprender com este modelo</summary><ul>${m.licoes.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></details>
          <a class="botao botao-suave" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">Abrir documento original ↗</a>
          <small class="pequeno">O documento original abre apenas com internet.</small>
        </article>`,
        )
        .join('')}
    </div>

    <h2 class="titulo-secao">Fontes oficiais</h2>
    <ul class="lista-fontes">
      ${FONTES_OFICIAIS.map((f) => `<li><a href="${esc(f.link)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)} ↗</a><span>${esc(f.descricao)}</span></li>`).join('')}
    </ul>
    <p class="pequeno">Confira sempre a redação vigente da Lei nº 14.133/2021 e da IN SEGES/ME nº 58/2022 nos sites oficiais.</p>
  `;
  tela.querySelectorAll('[data-filtro]').forEach((b) =>
    b.addEventListener('click', () => {
      estado.filtroBiblioteca = b.dataset.filtro;
      renderBiblioteca();
    }),
  );
}

// ============================================================================
// TELA: COMO USAR (resumo do manual)
// ============================================================================

function renderAjuda() {
  const tela = $('#tela-ajuda');
  tela.innerHTML = `
    <h1 id="titulo-ajuda">Como usar, em poucas palavras</h1>
    <p class="lead">O manual completo está no arquivo <code>MANUAL.md</code> do projeto. Aqui vai o essencial.</p>
    <div class="cartao">
      <ol class="lista-ajuda">
        <li><strong>Comece um novo ETP</strong> na tela Início. Tudo é salvo automaticamente neste aparelho.</li>
        <li><strong>Preencha o Contexto:</strong> órgão, município, regulamento e caminho de contratação.</li>
        <li><strong>Descreva a Necessidade</strong> com números reais. Se quiser, clique em “Gerar primeira versão dos elementos vazios”.</li>
        <li><strong>Elabore cada elemento.</strong> Use “Pedir sugestão ao assistente” e depois ajuste o texto. Troque cada <code>[PREENCHER: …]</code> por um dado verdadeiro.</li>
        <li><strong>Elementos opcionais</strong> podem ser marcados como “não se aplica”, mas sempre com justificativa.</li>
        <li><strong>Revise e exporte</strong> em Word, PDF ou Markdown. Leve o documento para a revisão da equipe e da assessoria jurídica.</li>
      </ol>
    </div>
    <div class="grade-2">
      <div class="cartao">
        <h2>Sem internet?</h2>
        <p>Sem problema. Você pode abrir o app, consultar a biblioteca, escrever, validar e exportar. Quando a conexão voltar, o indicador no topo mostra “Sincronizando” e depois “Sincronizado”.</p>
      </div>
      <div class="cartao">
        <h2>Instalar no computador ou celular</h2>
        <p>Clique em “Instalar” no topo (quando aparecer) ou use o menu do navegador → “Instalar aplicativo” / “Adicionar à tela inicial”.</p>
      </div>
    </div>
    <div class="cartao destaque-suave">
      <h2>Lembretes importantes</h2>
      <ul>
        <li>A IA pode errar. O ETP é responsabilidade da Administração.</li>
        <li>Não cite marcas nem diga que uma empresa é “a melhor”.</li>
        <li>Empresas interessadas em vender não podem redigir o ETP pelo órgão.</li>
        <li>Agente em uso agora: <strong>${estado.modoAgente === 'directline' ? 'Microsoft Copilot Studio (real)' : 'Simulador local (StudioCopilot)'}</strong>.</li>
      </ul>
    </div>
  `;
}

/** Mapa tela → função que a desenha. */
const RENDERIZADORES = {
  inicio: renderInicio,
  contexto: renderContexto,
  necessidade: renderNecessidade,
  elaborar: renderElaborar,
  revisar: renderRevisar,
  biblioteca: renderBiblioteca,
  ajuda: renderAjuda,
};

// ============================================================================
// ASSISTENTE (chat com o agente)
// ============================================================================

/** Abre o painel do assistente. */
function abrirAssistente() {
  const painel = $('#painel-assistente');
  painel.hidden = false;
  document.body.classList.add('assistente-aberto');
  $('#botao-assistente').setAttribute('aria-expanded', 'true');
  conectarAgente();
  setTimeout(() => $('#campo-chat').focus(), 50);
}

function fecharAssistente() {
  $('#painel-assistente').hidden = true;
  document.body.classList.remove('assistente-aberto');
  $('#botao-assistente').setAttribute('aria-expanded', 'false');
}

/**
 * Cria o motor do agente (uma vez) e abre a conversa.
 * Espera a mensagem de saudação (até 4 s) para que ela não seja confundida
 * com a resposta de um pedido de sugestão.
 */
function conectarAgente() {
  if (estado.promessaConexao) return estado.promessaConexao;
  estado.promessaConexao = (async () => {
    const usuario = { id: obterIdAnonimo(), nome: estado.etp?.contexto?.responsavel || 'Servidor(a)' };
    estado.agente = criarAgente(estado.modoAgente, { usuario });
    $('#nome-agente').textContent = estado.agente.nome;
    estado.agente.aoReceber(tratarAtividade);
    try {
      if (estado.modoAgente === 'directline' && !navigator.onLine) {
        adicionarBolha('sistema', 'Você está sem internet. Suas mensagens ficarão guardadas e serão enviadas ao agente quando a conexão voltar.');
      } else {
        const saudacao = new Promise((resolve) => {
          estado.resolverSaudacao = resolve;
          setTimeout(() => {
            estado.resolverSaudacao = null;
            resolve();
          }, 4000);
        });
        await estado.agente.conectar();
        await saudacao;
      }
    } catch (erro) {
      estado.resolverSaudacao = null;
      adicionarBolha('sistema', `Não foi possível conectar ao agente: ${erro.message}. Verifique o README (seção “Como trocar o simulador pelo agente real”).`);
    }
    return estado.agente;
  })();
  return estado.promessaConexao;
}

/** Identificador anônimo e estável do usuário (sem dados pessoais). */
function obterIdAnonimo() {
  let id = localStorage.getItem('etp-publico:usuario');
  if (!id) {
    id = `dl_${crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)}`;
    localStorage.setItem('etp-publico:usuario', id);
  }
  return id;
}

/**
 * Envia uma mensagem ao agente. Se for o agente real e não houver internet,
 * a mensagem vai para a fila e é entregue depois (sincronização).
 */
async function enviarAoAgente({ texto, valor, rotulo }) {
  adicionarBolha('usuario', rotulo || texto);
  if (estado.modoAgente === 'directline' && !navigator.onLine) {
    await enfileirarMensagemAgente(estado.etp?.id, { texto, valor });
    adicionarBolha('sistema', 'Sem internet: mensagem guardada. Ela será enviada automaticamente quando a conexão voltar.');
    return;
  }
  await conectarAgente();
  await estado.agente.enviar({ texto, valor });
}

/** Entregador usado pela sincronização para mensagens que estavam na fila. */
registrarEntregadorDeMensagens(async (item) => {
  await conectarAgente();
  await estado.agente.enviar(item.mensagem);
});

/**
 * Pede ao agente uma sugestão para um inciso.
 * Devolve uma Promise com a atividade de resposta (usada pelo "gerar tudo").
 */
function pedirSugestao(inciso, { silencioso = false } = {}) {
  if (!estado.etp) return Promise.reject(new Error('Nenhum ETP aberto.'));
  if (!silencioso) abrirAssistente();
  const pedido = montarPedidoElemento(estado.etp, inciso);
  estado.aguardandoInciso = inciso;
  const espera = esperarResposta();
  enviarAoAgente({ ...pedido, rotulo: `Pedi uma sugestão para o inciso ${inciso} — ${buscarElemento(inciso).titulo}.` }).catch((erro) =>
    adicionarBolha('sistema', `Erro ao enviar: ${erro.message}`),
  );
  return espera;
}

/** Pede ao agente uma revisão crítica do texto atual de um inciso. */
function pedirRevisao(inciso) {
  abrirAssistente();
  const pedido = montarPedidoRevisao(estado.etp, inciso);
  estado.aguardandoInciso = null;
  enviarAoAgente({ ...pedido, rotulo: `Pedi uma revisão do inciso ${inciso}.` }).catch((erro) =>
    adicionarBolha('sistema', `Erro ao enviar: ${erro.message}`),
  );
}

/** Cria uma Promise resolvida na próxima mensagem do agente (com tempo limite). */
function esperarResposta() {
  return new Promise((resolve, reject) => {
    const registro = { resolve, reject };
    registro.timer = setTimeout(() => {
      estado.esperas = estado.esperas.filter((e) => e !== registro);
      reject(new Error('o agente demorou demais para responder'));
    }, CONFIG.TEMPO_LIMITE_AGENTE_MS);
    estado.esperas.push(registro);
  });
}

/** Trata cada atividade recebida do agente (mensagem, "digitando", etc.). */
function tratarAtividade(atividade) {
  if (atividade.type === 'typing') {
    mostrarDigitando(true);
    return;
  }
  if (atividade.type !== 'message') return;
  mostrarDigitando(false);

  // A primeira mensagem após conectar é a saudação do agente.
  if (estado.resolverSaudacao) {
    const resolver = estado.resolverSaudacao;
    estado.resolverSaudacao = null;
    adicionarBolha('agente', atividade.text || textoDeCartoes(atividade), { acoes: atividade.suggestedActions?.actions || [] });
    resolver();
    return;
  }

  const sugestao = extrairSugestao(atividade);
  const inciso = sugestao?.inciso || estado.aguardandoInciso;
  // Se estávamos esperando uma sugestão, a próxima resposta é para esse inciso.
  if (estado.aguardandoInciso) estado.aguardandoInciso = null;

  adicionarBolha('agente', atividade.text || textoDeCartoes(atividade), {
    acoes: atividade.suggestedActions?.actions || [],
    inserir: inciso && sugestao?.texto ? { inciso, texto: sugestao.texto } : null,
  });

  const espera = estado.esperas.shift();
  if (espera) {
    clearTimeout(espera.timer);
    espera.resolve({ ...atividade, channelData: { ...(atividade.channelData || {}), etp: { inciso, sugestao: sugestao?.texto } } });
  }
}

/** Extrai texto simples de Adaptive Cards (o Copilot Studio pode enviá-los). */
function textoDeCartoes(atividade) {
  const textos = [];
  const percorrer = (no) => {
    if (!no || typeof no !== 'object') return;
    if (no.type === 'TextBlock' && no.text) textos.push(no.text);
    Object.values(no).forEach((v) => (Array.isArray(v) ? v.forEach(percorrer) : percorrer(v)));
  };
  (atividade.attachments || []).forEach((a) => percorrer(a.content));
  return textos.join('\n') || '(o agente enviou um conteúdo que não pode ser exibido aqui)';
}

/** Mostra ou esconde o indicador "digitando…". */
function mostrarDigitando(ativo) {
  let el = $('#digitando');
  if (ativo && !el) {
    el = document.createElement('div');
    el.id = 'digitando';
    el.className = 'bolha bolha-agente digitando';
    el.innerHTML = '<span></span><span></span><span></span>';
    $('#mensagens').appendChild(el);
    el.scrollIntoView({ block: 'end' });
  } else if (!ativo && el) {
    el.remove();
  }
}

/**
 * Adiciona uma "bolha" de conversa.
 * @param {'usuario'|'agente'|'sistema'} autor
 * @param {string} texto
 * @param {{acoes?: object[], inserir?: {inciso, texto}}} extras
 */
function adicionarBolha(autor, texto, extras = {}) {
  const el = document.createElement('div');
  el.className = `bolha bolha-${autor}`;
  el.innerHTML = esc(texto).replace(/\n/g, '<br>').replace(/\[PREENCHER:([^\]]*)\]/g, '<mark>[PREENCHER:$1]</mark>');

  if (extras.inserir) {
    const botao = document.createElement('button');
    botao.className = 'botao botao-primario botao-pequeno';
    botao.textContent = `Inserir no inciso ${extras.inserir.inciso}`;
    botao.addEventListener('click', () => inserirSugestao(extras.inserir.inciso, extras.inserir.texto, botao));
    el.appendChild(botao);
  }
  if (extras.acoes?.length) {
    const grupo = document.createElement('div');
    grupo.className = 'acoes-sugeridas';
    extras.acoes.forEach((acao) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = acao.title;
      b.addEventListener('click', () => enviarAoAgente({ texto: acao.value || acao.title }));
      grupo.appendChild(b);
    });
    el.appendChild(grupo);
  }
  $('#mensagens').appendChild(el);
  el.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

/** Coloca o texto sugerido no campo do inciso (substitui ou acrescenta). */
async function inserirSugestao(inciso, texto, botao) {
  await garantirEtp();
  const v = valorElemento(inciso);
  const jaTinha = (v.texto || '').trim();
  if (jaTinha && botao.dataset.confirmar !== 'sim') {
    // Confirmação na própria interface, sem pop-ups do navegador.
    botao.dataset.confirmar = 'sim';
    botao.textContent = 'O campo já tem texto. Clique de novo para substituir';
    return;
  }
  v.texto = texto;
  v.naoSeAplica = false;
  v.origemIA = true;
  await salvarAgora();
  botao.textContent = `Inserido no inciso ${inciso} ✓`;
  botao.disabled = true;
  avisar(`Sugestão inserida no inciso ${inciso}. Revise o texto!`, 'sucesso');
  if (estado.tela === 'elaborar' && buscarElemento(inciso).etapa === estado.etapa) renderElaborar();
}

// ============================================================================
// STATUS DE CONEXÃO NA TELA
// ============================================================================

const TEXTOS_STATUS = {
  [STATUS.ONLINE]: 'Online',
  [STATUS.OFFLINE]: 'Offline — salvando no aparelho',
  [STATUS.SINCRONIZANDO]: 'Sincronizando…',
  [STATUS.SINCRONIZADO]: 'Sincronizado',
  [STATUS.PENDENTE]: 'Alterações pendentes',
  [STATUS.LOCAL]: 'Salvo no aparelho',
};

function mostrarStatus(status, detalhe) {
  const el = $('#status-conexao');
  el.dataset.status = status;
  $('.status-texto', el).textContent = TEXTOS_STATUS[status] || status;
  el.title = detalhe || '';
}

// ============================================================================
// CONFIGURAÇÃO (modo do agente) E INICIALIZAÇÃO
// ============================================================================

/**
 * Pergunta ao servidor qual modo de agente usar (simulador ou directline).
 * Se não houver resposta (offline ou site estático), usa o último modo salvo.
 */
async function carregarConfiguracao() {
  try {
    const resposta = await fetch(CONFIG.URL_CONFIG, { cache: 'no-store' });
    if (resposta.ok) {
      const dados = await resposta.json();
      if (dados.modoAgente) {
        estado.modoAgente = dados.modoAgente;
        localStorage.setItem('etp-publico:modoAgente', dados.modoAgente);
        return;
      }
    }
  } catch {
    /* sem servidor ou sem internet: segue para o plano B */
  }
  estado.modoAgente = localStorage.getItem('etp-publico:modoAgente') || CONFIG.MODO_AGENTE_PADRAO;
}

/** Registra o Service Worker (cache offline e instalação do app). */
function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker
    .register('sw.js')
    .then((registro) => {
      // Pede sincronização em segundo plano quando o navegador suportar.
      if ('sync' in registro) registro.sync.register('sincronizar-etp').catch(() => {});
    })
    .catch((erro) => console.warn('[app] Service Worker não registrado', erro));
}

/** Botão "Instalar app" (aparece quando o navegador permite instalar). */
function prepararInstalacao() {
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    estado.eventoInstalacao = ev;
    $('#botao-instalar').hidden = false;
  });
  $('#botao-instalar').addEventListener('click', async () => {
    if (!estado.eventoInstalacao) return;
    estado.eventoInstalacao.prompt();
    await estado.eventoInstalacao.userChoice;
    estado.eventoInstalacao = null;
    $('#botao-instalar').hidden = true;
  });
}

/** Ponto de partida do aplicativo. */
async function iniciar() {
  await iniciarArmazenamento();
  await carregarConfiguracao();

  // Reabre o último rascunho usado, se existir.
  const ultimo = localStorage.getItem('etp-publico:ultimo');
  if (ultimo) estado.etp = await obterRascunho(ultimo);

  // Menu lateral
  document.querySelectorAll('.menu button[data-tela]').forEach((b) => b.addEventListener('click', () => navegar(b.dataset.tela)));

  // Assistente
  $('#botao-assistente').addEventListener('click', () => ($('#painel-assistente').hidden ? abrirAssistente() : fecharAssistente()));
  $('#fechar-assistente').addEventListener('click', fecharAssistente);
  $('#form-chat').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const campo = $('#campo-chat');
    const texto = campo.value.trim();
    if (!texto) return;
    campo.value = '';
    enviarAoAgente({ texto });
  });
  // Enter envia; Shift+Enter quebra linha.
  $('#campo-chat').addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      $('#form-chat').requestSubmit();
    }
  });

  aoMudarStatus(mostrarStatus);
  iniciarSincronizacao();
  prepararInstalacao();
  registrarServiceWorker();
  atualizarProgresso();
  // Abre a tela indicada no endereço (ex.: atalho do app "index.html#biblioteca").
  const telaDoEndereco = location.hash.replace('#', '');
  navegar(RENDERIZADORES[telaDoEndereco] ? telaDoEndereco : 'inicio');
}

// Expõe algumas funções para testes manuais no console do navegador.
window.etpPublico = { estado, sincronizarAgora };

iniciar();
