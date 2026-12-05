/**
 * scripts/gerar-capturas.mjs — Gera as capturas de tela usadas no manifest
 * (janela de instalação "mais rica" do Chrome/Android/Windows).
 *
 * Uso:
 *   npm start                         # em outro terminal
 *   node scripts/gerar-capturas.mjs   # (endereço opcional como argumento)
 *
 * Gera public/icones/captura-larga.png (1280x720) e captura-estreita.png (390x844).
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] || 'http://localhost:3000/';
const pasta = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icones');
const navegador = await chromium.launch();

/** Prepara um ETP de demonstração e abre uma tela. */
async function capturar({ largura, altura, movel, tela, arquivo }) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1, isMobile: movel, hasTouch: movel });
  const p = await ctx.newPage();
  await p.goto(base);
  await p.waitForSelector('#novo-etp');
  if (tela !== 'inicio') {
    await p.click('#novo-etp');
    await p.fill('[data-campo="orgao"]', 'Secretaria Municipal de Educação');
    await p.fill('[data-campo="municipio"]', 'São João do Exemplo');
    await p.click('[data-ir="necessidade"]');
    await p.fill('[data-campo="titulo"]', 'Carteiras escolares 2027');
    await p.fill('[data-necessidade="problema"]', 'Levantamento de agosto/2026 identificou 420 carteiras danificadas em 12 das 18 escolas da rede');
    await p.fill('[data-necessidade="objeto"]', 'conjuntos de carteira e cadeira escolar');
    await p.click('#gerar-tudo');
    await p.waitForFunction(() => document.querySelector('#progresso-geracao')?.textContent.startsWith('Pronto'), null, { timeout: 60000 });
    await p.click(`[data-tela="${tela}"]`);
  }
  await p.waitForTimeout(800);
  // Esconde avisos rápidos e o botão de instalar, que não fazem sentido na captura.
  await p.evaluate(() => {
    document.querySelector('#avisos').innerHTML = '';
    document.querySelector('#botao-instalar').hidden = true;
  });
  await p.screenshot({ path: path.join(pasta, arquivo) });
  await ctx.close();
}

await capturar({ largura: 1280, altura: 720, movel: false, tela: 'elaborar', arquivo: 'captura-larga.png' });
await capturar({ largura: 390, altura: 844, movel: true, tela: 'inicio', arquivo: 'captura-estreita.png' });
await navegador.close();
console.log('Capturas geradas em public/icones/');
