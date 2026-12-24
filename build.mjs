import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: !process.argv.includes('--dev'), format: 'iife', target: ['safari16'], write: false, legalComments: 'none', loader: { '.json': 'json', '.bin': 'binary', '.jpg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl' } });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'); const html = fs.readFileSync('src/index.html', 'utf8');
const f = (w) => 'data:font/woff2;base64,' + fs.readFileSync(`node_modules/@fontsource/josefin-sans/files/josefin-sans-latin-${w}-normal.woff2`).toString('base64');
fs.mkdirSync('docs', { recursive: true }); fs.writeFileSync('docs/index.html', html.replace('/*F300*/', () => f(300)).replace('/*F400*/', () => f(400)).replace('/*BUNDLE*/', () => js)); console.log('docs/index.html', (fs.statSync('docs/index.html').size / 1e6).toFixed(2), 'MB');
