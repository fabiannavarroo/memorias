import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { paginationFixture } from '../src/fixtures/pagination.js';
import { renderDocument } from '../src/pdf/render.js';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'output/pdf');
await mkdir(output, {recursive: true});
const reference = await readFile(resolve(root, 'memoria_borrador.pdf'));
const referenceHash = createHash('sha256').update(reference).digest('hex');
const browser = await chromium.launch();
try {
  const context = await browser.newContext({offline: true});
  const network: string[] = [];
  await context.route(/^https?:/, route => { network.push(route.request().url()); return route.abort(); });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  await page.setContent('<html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="600" height="180" viewBox="0 0 600 180"><rect width="600" height="180" fill="#eff3f8"/><circle cx="440" cy="50" r="22" fill="#d5a857"/><path d="M0 180L150 40L290 180Z" fill="#a7b8cd"/><path d="M150 180L350 25L570 180Z" fill="#647f9e"/><path d="M350 180L490 80L600 180Z" fill="#203d62"/></svg></body></html>');
  const image = await page.locator('svg').screenshot({type: 'png'});
  const fixture = paginationFixture({id: 'image-demo', mime: 'image/png', dataUrl: `data:image/png;base64,${image.toString('base64')}`, alt: 'Ilustración geométrica ficticia de montañas'});
  const fontCss: string[] = [];
  for (const [weight, style] of [[400, 'normal'], [400, 'italic'], [700, 'normal']] as const) {
    const data = await readFile(resolve(root, `node_modules/@fontsource/libertinus-serif/files/libertinus-serif-latin-${weight}-${style}.woff2`));
    fontCss.push(`@font-face{font-family:'Libertinus Serif';font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${data.toString('base64')}) format('woff2');}`);
  }
  let katexCss = await readFile(resolve(root, 'node_modules/katex/dist/katex.min.css'), 'utf8');
  // Embed every KaTeX font: no CDN, remote URL or platform font dependency.
  const urls = [...new Set([...katexCss.matchAll(/url\((fonts\/[^)]+)\)/g)].map(m => m[1]).filter((s): s is string => !!s))];
  for (const url of urls) {
    const bytes = await readFile(resolve(root, 'node_modules/katex/dist', url));
    const mime = url.endsWith('.woff2') ? 'font/woff2' : url.endsWith('.woff') ? 'font/woff' : 'font/ttf';
    katexCss = katexCss.replaceAll(url, `data:${mime};base64,${bytes.toString('base64')}`);
  }
  const css = await readFile(resolve(root, 'src/pdf/academic.css'), 'utf8');
  const html = renderDocument(fixture, css, fontCss.join('\n'), katexCss);
  await writeFile(resolve(output, 'prueba-fuente.html'), html);
  await writeFile(resolve(output, 'documento-prueba.json'), JSON.stringify(fixture, null, 2));
  await page.setContent(html);
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.pdf({path: resolve(output, 'prueba-academica.pdf'), preferCSSPageSize: true, printBackground: true, tagged: true});
  const nativeMetrics = await page.evaluate(() => ({
    fontsReady: document.fonts.status === 'loaded',
    horizontalOverflow: [...document.querySelectorAll<HTMLElement>('article *')].filter(node => {
      if (node.closest('.katex-mathml')) return false; // Accessibility-only layer is clipped by KaTeX.
      const box = node.getBoundingClientRect();
      const article = document.querySelector('article')!.getBoundingClientRect();
      return box.width > 0 && (box.left < article.left - 2 || box.right > article.right + 2);
    }).map(node => node.id || node.tagName),
    figures: document.querySelectorAll('figure').length,
  }));

  const pagedJs = await readFile(resolve(root, 'node_modules/pagedjs/dist/paged.js'), 'utf8');
  // This code runs after pagination and reads real page boxes; it never estimates page counts.
  const paginate = async () => {
    const win = window as typeof window & { Paged: { Previewer: new () => { preview: () => Promise<unknown> } } };
    document.body.classList.add('paginated');
    await document.fonts.ready;
    await new win.Paged.Previewer().preview();
    await document.fonts.ready;
    const pages = [...document.querySelectorAll<HTMLElement>('.pagedjs_page')];
    return pages.length;
  };
  await page.setContent(html);
  await page.addScriptTag({content: pagedJs});
  const count = await page.evaluate(paginate);
  const metrics = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.pagedjs_page')].map((sheet, index) => {
    const content = sheet.querySelector<HTMLElement>('.pagedjs_page_content');
    if (!content) throw new Error('Página sin caja de contenido');
    const box = content.getBoundingClientRect();
    const outside: string[] = [];
    for (const node of content.querySelectorAll<HTMLElement>('h1,h2,h3,p,tr,figure,pre,.equation')) {
      const r = node.getBoundingClientRect();
      if (r.width && r.height && (r.left < box.left - 2 || r.right > box.right + 2 || r.bottom > box.bottom + 2 || r.top < box.top - 2)) outside.push(node.id || node.tagName);
    }
    return {page: index + 1, textLength: content.innerText.trim().length, footer: sheet.querySelector('.pagedjs_margin-bottom-right')?.textContent?.trim(), tableHeaders: content.querySelectorAll('thead').length, tableRows: content.querySelectorAll('tbody tr').length, overflow: outside};
  }));
  await page.pdf({path: resolve(output, 'comparacion-pagedjs.pdf'), preferCSSPageSize: true, printBackground: true, tagged: true});
  const preview = `<!doctype html><html lang="es"><meta charset="utf-8"><title>Vista paginada · Prueba académica</title><style>body{margin:0;background:#f1f3f5;font:16px system-ui;color:#18253b}header{padding:18px 24px;background:white;border-bottom:1px solid #d9dfe7}h1{font-size:19px;margin:0 0 8px}p{margin:0}a{color:#000080}iframe{width:100%;height:calc(100vh - 110px);border:0}a:focus-visible{outline:3px solid #3f6de0}</style><header><h1>Prueba de maquetación · Fase 0</h1><p>Esta vista abre el PDF final, con sus páginas reales. <a href="prueba-academica.pdf">Abrir o descargar PDF</a></p></header><iframe title="Documento PDF paginado" src="prueba-academica.pdf"></iframe></html>`;
  await writeFile(resolve(output, 'vista-paginada.html'), preview);
  const previewPage = await context.newPage();
  await previewPage.goto(`file://${resolve(output, 'vista-paginada.html')}`);
  const previewTarget = await previewPage.locator('iframe').getAttribute('src');
  if (previewTarget !== 'prueba-academica.pdf') throw new Error('La vista no apunta al PDF final');
  const result = {chromium: browser.version(), referenceSha256: referenceHash, offline: true, networkAttempts: network, selectedEngine: 'Chromium CSS de impresión', nativeMetrics, alternative: {engine: 'Paged.js', pages: count, metrics}};
  await writeFile(resolve(output, 'validacion-dom.json'), JSON.stringify(result, null, 2));
  if (network.length) throw new Error('Se intentaron solicitudes de red');
  if (!nativeMetrics.fontsReady || nativeMetrics.horizontalOverflow.length) throw new Error('Error de fuentes o desbordamiento horizontal');
  if (createHash('sha256').update(await readFile(resolve(root, 'memoria_borrador.pdf'))).digest('hex') !== referenceHash) throw new Error('Se ha modificado la referencia');
  console.log(`PDF Chromium generado. Alternativa Paged.js: ${count} páginas. Sin solicitudes de red. Referencia conservada. Ejecutar la validación PDF y la inspección visual.`);
} finally { await browser.close(); }
