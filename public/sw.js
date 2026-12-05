/**
 * ============================================================================
 * sw.js — Service Worker: faz o app abrir e funcionar SEM INTERNET
 * ============================================================================
 *
 * O Service Worker é um pequeno programa que o navegador guarda e roda "por
 * trás" da página. Ele:
 *  1. Na instalação, baixa e guarda (cache) todos os arquivos do app.
 *  2. Quando o usuário abre o app sem internet, entrega esses arquivos do cache.
 *  3. Para as chamadas de API (/api/...), tenta a rede primeiro e, se falhar,
 *     devolve um erro amigável (os dados ficam no IndexedDB e sincronizam depois).
 *  4. Avisa a página quando o navegador dispara a sincronização em segundo plano.
 *
 * IMPORTANTE: sempre que mudar arquivos do app, aumente o número da VERSAO
 * abaixo. Assim o navegador sabe que precisa baixar a versão nova.
 */

const VERSAO = 'etp-publico-v1.2.0';

/** Arquivos guardados para uso offline ("app shell"). */
const ARQUIVOS_DO_APP = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/estilo.css',
  './js/app.js',
  './js/config.js',
  './js/armazenamento.js',
  './js/sincronizacao.js',
  './js/validador.js',
  './js/guardrails.js',
  './js/exportacao.js',
  './js/zip.js',
  './js/dados/elementos.js',
  './js/dados/modelos.js',
  './js/agente/AgenteCopilot.js',
  './js/agente/StudioCopilot.js',
  './js/agente/DirectLineCopilot.js',
  './icones/favicon.svg',
  './icones/favicon.ico',
  './icones/apple-touch-icon.png',
  './icones/icone-192.png',
  './icones/icone-512.png',
  './icones/icone-maskable-512.png',
  './icones/icone-maskable-192.png',
  './icones/og-image.png',
  './icones/captura-larga.png',
  './icones/captura-estreita.png',
];

// 1. Instalação: guarda todos os arquivos do app.
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(VERSAO)
      .then((cache) => cache.addAll(ARQUIVOS_DO_APP))
      .then(() => self.skipWaiting()),
  );
});

// 2. Ativação: apaga caches de versões antigas.
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// 3. Interceptação das requisições.
self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  const url = new URL(request.url);

  // Só tratamos pedidos GET do nosso próprio site. O resto (Direct Line,
  // links externos da biblioteca) segue direto para a internet.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // APIs: rede primeiro; sem rede, resposta de erro amigável em JSON.
  // (usamos includes para funcionar também em subpastas, como no GitHub Pages)
  if (url.pathname.includes('/api/')) {
    evento.respondWith(
      fetch(request).catch(
        () =>
          new Response(JSON.stringify({ erro: 'offline', mensagem: 'Sem conexão com o servidor.' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );
    return;
  }

  // Arquivos do app: "stale-while-revalidate" — responde do cache na hora
  // (rápido e offline) e, em paralelo, busca a versão nova para a próxima vez.
  evento.respondWith(
    caches.open(VERSAO).then(async (cache) => {
      const emCache = await cache.match(request, { ignoreSearch: true });
      const daRede = fetch(request)
        .then((resposta) => {
          if (resposta.ok) cache.put(request, resposta.clone());
          return resposta;
        })
        .catch(() => null);
      if (emCache) return emCache;
      const resposta = await daRede;
      if (resposta) return resposta;
      // Navegação offline para um endereço desconhecido: mostra o app.
      if (request.mode === 'navigate') return cache.match('./index.html');
      return new Response('', { status: 504 });
    }),
  );
});

// 4. Sincronização em segundo plano (Background Sync): avisa as páginas abertas.
self.addEventListener('sync', (evento) => {
  if (evento.tag === 'sincronizar-etp') {
    evento.waitUntil(
      self.clients.matchAll().then((clientes) => clientes.forEach((c) => c.postMessage({ tipo: 'sincronizar' }))),
    );
  }
});
