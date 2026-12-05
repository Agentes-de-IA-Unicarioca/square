/**
 * scripts/gerar-icones.mjs — Gera os ícones PNG, o favicon.ico e a thumbnail
 * (og-image.png) a partir do favicon.svg, usando o Playwright (Chromium).
 *
 * Uso (só é necessário se você mudar o desenho do ícone):
 *   npx playwright install chromium   # apenas na primeira vez
 *   node scripts/gerar-icones.mjs
 *
 * Os arquivos gerados já estão no repositório, então este passo é opcional.
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = path.join(raiz, 'public', 'icones');
const svg = readFileSync(path.join(pasta, 'favicon.svg'), 'utf8').replace(/<!--[\s\S]*?-->/, '');

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ deviceScaleFactor: 1 });

/** Renderiza um HTML num PNG de tamanho fixo. */
async function renderizar(html, largura, altura) {
  await pagina.setViewportSize({ width: largura, height: altura });
  await pagina.setContent(`<html><body style="margin:0">${html}</body></html>`);
  return pagina.screenshot({ type: 'png', omitBackground: true });
}

// Ícones simples (o SVG ocupa a área toda)
const icone = (t) => `<div style="width:${t}px;height:${t}px">${svg.replace('<svg ', `<svg width="${t}" height="${t}" `)}</div>`;
for (const t of [16, 32, 48, 180, 192, 512]) {
  const png = await renderizar(icone(t), t, t);
  if (t === 180) writeFileSync(path.join(pasta, 'apple-touch-icon.png'), png);
  if (t === 192 || t === 512) writeFileSync(path.join(pasta, `icone-${t}.png`), png);
  if (t <= 48) writeFileSync(path.join(pasta, `tmp-${t}.png`), png);
}

// Ícone "maskable": fundo cheio e desenho com margem de segurança (Android recorta em círculo)
const maskable = `<div style="width:512px;height:512px;background:#404040;display:grid;place-items:center">${svg.replace('<svg ', '<svg width="360" height="360" ')}</div>`;
writeFileSync(path.join(pasta, 'icone-maskable-512.png'), await renderizar(maskable, 512, 512));
const maskable192 = `<div style="width:192px;height:192px;background:#404040;display:grid;place-items:center">${svg.replace('<svg ', '<svg width="135" height="135" ')}</div>`;
writeFileSync(path.join(pasta, 'icone-maskable-192.png'), await renderizar(maskable192, 192, 192));

// favicon.ico com 16, 32 e 48 px (formato ICO contendo PNGs)
const pngs = [16, 32, 48].map((t) => ({ t, dados: readFileSync(path.join(pasta, `tmp-${t}.png`)) }));
const cabecalho = Buffer.alloc(6 + 16 * pngs.length);
cabecalho.writeUInt16LE(0, 0);
cabecalho.writeUInt16LE(1, 2);
cabecalho.writeUInt16LE(pngs.length, 4);
let deslocamento = cabecalho.length;
pngs.forEach(({ t, dados }, i) => {
  const o = 6 + i * 16;
  cabecalho.writeUInt8(t, o);
  cabecalho.writeUInt8(t, o + 1);
  cabecalho.writeUInt16LE(1, o + 4);
  cabecalho.writeUInt16LE(32, o + 6);
  cabecalho.writeUInt32LE(dados.length, o + 8);
  cabecalho.writeUInt32LE(deslocamento, o + 12);
  deslocamento += dados.length;
});
writeFileSync(path.join(pasta, 'favicon.ico'), Buffer.concat([cabecalho, ...pngs.map((p) => p.dados)]));

// Thumbnail de compartilhamento (Open Graph) 1200x630
const og = `
<div style="width:1200px;height:630px;background:#f6f5f2;font-family:'Segoe UI',Helvetica,Arial,sans-serif;display:flex;position:relative;overflow:hidden">
  <div style="width:420px;background:#404040;display:grid;place-items:center">${svg.replace('<svg ', '<svg width="220" height="220" ')}</div>
  <div style="flex:1;padding:80px 70px;display:flex;flex-direction:column;justify-content:center">
    <div style="font-size:22px;letter-spacing:6px;text-transform:uppercase;color:#5f7f6e;font-weight:600">Pública · Gratuita · Neutra</div>
    <div style="font-size:72px;font-weight:700;color:#2a2a2a;letter-spacing:4px;margin:18px 0 10px">ETP PÚBLICO</div>
    <div style="font-size:32px;color:#404040;line-height:1.35">Estudo Técnico Preliminar, com calma e passo a passo.</div>
    <div style="margin-top:34px;font-size:22px;color:#5f6368">Os 13 elementos da Lei nº 14.133/2021 · funciona offline</div>
  </div>
  <div style="position:absolute;right:48px;bottom:40px;width:46px;height:46px;border:4px solid #404040"></div>
  <div style="position:absolute;right:70px;bottom:62px;width:46px;height:46px;background:#c9d9cf"></div>
</div>`;
writeFileSync(path.join(pasta, 'og-image.png'), await renderizar(og, 1200, 630));

await navegador.close();
for (const t of [16, 32, 48]) (await import('node:fs')).unlinkSync(path.join(pasta, `tmp-${t}.png`));
console.log('Ícones gerados em public/icones/');
