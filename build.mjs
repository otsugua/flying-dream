import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: !process.argv.includes('--dev'), format: 'iife', target: ['safari16'], write: false, legalComments: 'none', loader: { '.json': 'json', '.bin': 'binary', '.jpg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' } });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'); const html = fs.readFileSync('src/index.html', 'utf8');
const f = (w) => 'data:font/woff2;base64,' + fs.readFileSync(`node_modules/@fontsource/josefin-sans/files/josefin-sans-latin-${w}-normal.woff2`).toString('base64');
// --amostra: a mesma página em docs/estilo/, para experimentar um aspeto novo sem mexer na que se joga
const am = process.argv.includes('--amostra'), out = am ? 'docs/estilo/index.html' : 'docs/index.html', sobe = (t, a, b) => { if (!t.includes(a)) throw new Error('falta ' + a); return t.replaceAll(a, b); };
const js1 = am ? sobe(js, '"som/"', '"../som/"') : js, html1 = am ? sobe(html, 'href="icones/', 'href="../icones/').replace(/<link rel="manifest"[^>]*>\n?/, '').replace('<title>Pairar</title>', '<title>Pairar (amostra)</title>') : html;
fs.mkdirSync(am ? 'docs/estilo' : 'docs', { recursive: true }); fs.writeFileSync(out, html1.replace('/*F300*/', () => f(300)).replace('/*F400*/', () => f(400)).replace('/*BUNDLE*/', () => js1)); console.log(out, (fs.statSync(out).size / 1e6).toFixed(2), 'MB');
