// Reduz malhas com o meshoptimizer, guardando os pontos onde o corpo dobra.
// uso: node tools/simplifica.mjs <dir de node_modules/meshoptimizer> <entrada.json>   (lê e escreve o mesmo ficheiro)
import fs from 'fs'; import path from 'path'; const [, , D, F] = process.argv, { MeshoptSimplifier: M } = await import(path.join(D, 'index.js')); await M.ready;
const L = JSON.parse(fs.readFileSync(F)); for (const g of L) {
  const [ix, err] = M.simplifyWithAttributes(Uint32Array.from(g.f), Float32Array.from(g.v), 3, Float32Array.from(g.a), g.na, g.wa, null, g.alvo * 3, 1, []); g.r = Array.from(ix); g.err = err; delete g.v; delete g.a; delete g.f; }
fs.writeFileSync(F, JSON.stringify(L));
