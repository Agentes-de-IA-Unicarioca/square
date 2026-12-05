/**
 * ============================================================================
 * armazenamento.js — Persistência local (IndexedDB) dos rascunhos de ETP
 * ============================================================================
 *
 * Por que IndexedDB? Porque ele guarda os dados NO PRÓPRIO APARELHO, mesmo sem
 * internet, e aguenta textos grandes. Assim o servidor pode fechar o navegador,
 * desligar o computador e voltar depois: o rascunho continua lá.
 *
 * Bancos/tabelas ("object stores") criados:
 *  - rascunhos: um registro por ETP (chave = id)
 *  - fila:      operações pendentes de sincronização (rascunhos alterados e
 *               mensagens ao agente digitadas sem internet)
 *
 * Se o navegador não suportar IndexedDB (raro), usamos o localStorage como
 * plano B, com a mesma interface de funções.
 */

const NOME_BANCO = 'etp-publico';
const VERSAO_BANCO = 1;

let promessaBanco = null;

/** Abre (ou cria) o banco de dados. A conexão é reaproveitada. */
function abrirBanco() {
  if (promessaBanco) return promessaBanco;
  promessaBanco = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const pedido = indexedDB.open(NOME_BANCO, VERSAO_BANCO);
    // Executado só na primeira vez (ou quando a versão sobe): cria as tabelas.
    pedido.onupgradeneeded = () => {
      const banco = pedido.result;
      if (!banco.objectStoreNames.contains('rascunhos')) {
        banco.createObjectStore('rascunhos', { keyPath: 'id' });
      }
      if (!banco.objectStoreNames.contains('fila')) {
        banco.createObjectStore('fila', { keyPath: 'idFila', autoIncrement: true });
      }
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
  return promessaBanco;
}

/** Executa uma operação numa tabela e devolve o resultado como Promise. */
async function operar(tabela, modo, acao) {
  const banco = await abrirBanco();
  return new Promise((resolve, reject) => {
    const transacao = banco.transaction(tabela, modo);
    const pedido = acao(transacao.objectStore(tabela));
    transacao.oncomplete = () => resolve(pedido?.result);
    transacao.onerror = () => reject(transacao.error);
  });
}

// ----------------------------------------------------------- Plano B (localStorage)
const chaveLS = (tabela) => `etp-publico:${tabela}`;
const lerLS = (tabela) => JSON.parse(localStorage.getItem(chaveLS(tabela)) || '[]');
const gravarLS = (tabela, lista) => localStorage.setItem(chaveLS(tabela), JSON.stringify(lista));

/** Verifica se o IndexedDB funciona; se não, passa a usar o localStorage. */
let usarLocalStorage = false;
export async function iniciarArmazenamento() {
  try {
    await abrirBanco();
  } catch (erro) {
    console.warn('[armazenamento] Usando localStorage como plano B:', erro);
    usarLocalStorage = true;
  }
}

// ------------------------------------------------------------------- Rascunhos

/** Gera um identificador único simples (data + aleatório). */
export function gerarId() {
  return `etp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Cria um ETP vazio, com a estrutura usada por todo o sistema.
 * Qualquer campo novo no futuro deve ser adicionado aqui.
 */
export function novoEtp() {
  const agora = new Date().toISOString();
  return {
    id: gerarId(),
    titulo: 'Novo ETP',
    criadoEm: agora,
    atualizadoEm: agora,
    status: 'rascunho', // 'rascunho' | 'pronto-para-revisao'
    sincronizadoEm: null, // data da última sincronização com o servidor
    contexto: {
      esfera: 'municipio',
      orgao: '',
      municipio: '',
      uf: '',
      regulamento: 'lei14133',
      regulamentoLocal: '',
      caminho: 'licitacao',
      responsavel: '',
      setor: '',
    },
    necessidadeInicial: {
      problema: '',
      objeto: '',
      publico: '',
      dadosConcretos: '',
      prazo: '',
    },
    // Um item por inciso: { texto, naoSeAplica, justificativa }
    elementos: {},
    // Histórico da conversa com o assistente (agente do Copilot Studio ou simulador)
    conversa: [],
  };
}

/** Lista todos os rascunhos, do mais recente para o mais antigo. */
export async function listarRascunhos() {
  const lista = usarLocalStorage ? lerLS('rascunhos') : await operar('rascunhos', 'readonly', (t) => t.getAll());
  return (lista || []).sort((a, b) => (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''));
}

/** Busca um rascunho pelo id. */
export async function obterRascunho(id) {
  if (usarLocalStorage) return lerLS('rascunhos').find((r) => r.id === id) || null;
  return (await operar('rascunhos', 'readonly', (t) => t.get(id))) || null;
}

/** Salva (cria ou atualiza) um rascunho. */
export async function salvarRascunho(etp) {
  const copia = structuredClone(etp);
  if (usarLocalStorage) {
    const lista = lerLS('rascunhos').filter((r) => r.id !== copia.id);
    lista.push(copia);
    gravarLS('rascunhos', lista);
    return copia;
  }
  await operar('rascunhos', 'readwrite', (t) => t.put(copia));
  return copia;
}

/** Exclui um rascunho do aparelho. */
export async function excluirRascunho(id) {
  if (usarLocalStorage) {
    gravarLS('rascunhos', lerLS('rascunhos').filter((r) => r.id !== id));
    return;
  }
  await operar('rascunhos', 'readwrite', (t) => t.delete(id));
}

// ------------------------------------------------------- Fila de sincronização

/**
 * Coloca uma operação na fila. Exemplos:
 *  { tipo: 'rascunho', etpId: '...' }
 *  { tipo: 'mensagem-agente', etpId: '...', atividade: {...} }
 */
export async function enfileirar(item) {
  const registro = { ...item, criadoEm: new Date().toISOString() };
  if (usarLocalStorage) {
    const lista = lerLS('fila');
    registro.idFila = Date.now() + Math.random();
    lista.push(registro);
    gravarLS('fila', lista);
    return;
  }
  await operar('fila', 'readwrite', (t) => t.add(registro));
}

/** Lê toda a fila, na ordem em que as operações foram criadas. */
export async function lerFila() {
  if (usarLocalStorage) return lerLS('fila');
  return (await operar('fila', 'readonly', (t) => t.getAll())) || [];
}

/** Remove um item da fila depois que ele foi processado com sucesso. */
export async function removerDaFila(idFila) {
  if (usarLocalStorage) {
    gravarLS('fila', lerLS('fila').filter((i) => i.idFila !== idFila));
    return;
  }
  await operar('fila', 'readwrite', (t) => t.delete(idFila));
}
