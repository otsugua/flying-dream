// Teste de desempenho: vistas fixas, para saber quanto custa cada parte, e dois voos sempre iguais, para contar as quebras.
// Dá um texto curto que se pode copiar e comparar entre versões.
const espera = (ms = 0) => new Promise((r) => setTimeout(r, ms)), quadro = () => new Promise((r) => requestAnimationFrame(r)), n1 = (x) => x.toFixed(1).replace('.', ',');
const VISTAS = [
  { nome: 'Avenida, Dourado', m: 0, t: 0, p: [0, 9, 60], yaw: 0, pitch: 0 },
  { nome: 'Do alto, Dourado', m: 0, t: 0, p: [300, 210, -300], yaw: .7, pitch: -.28 },
  { nome: 'Avenida, Noite azul com tempestade', m: 1, t: 4, p: [0, 6, 60], yaw: 0, pitch: .02 },
  { nome: 'Avenida, Elétrica com chuva', m: 3, t: 3, p: [0, 14, 60], yaw: 0, pitch: .05 },
];
export async function teste(d, diz, versao) {
  const { P, pl, cam, S, inp, city, org } = d, gl = P.R.getContext(), px = new Uint8Array(4), poll = inp.poll, V = pl.pos.clone(), estado = { mood: S.mood, tempo: d.tempo.auto ? -1 : d.tempo.i, yaw: cam.yaw, pitch: cam.pitch, fp: S.fp, paused: S.paused, mode: pl.mode };
  d.hold = true; S.paused = false; const L = [], total = VISTAS.length + 2; let passo = 0; const nada = { mx: 0, my: 0, up: 0, down: 0, boost: false, gas: 0, brake: 0, lx: 0, ly: 0, roll: 0, look: true }; let quer = nada; inp.poll = () => { Object.assign(inp, quer); };
  const poe = async (m, t, p, yaw, pitch) => { d.mood(m, true); S.troca = null; S.moodT = 1; d.poeTempo(t, true, true); pl.mode = 'air'; pl.cai = 0; pl.pos.set(...p); pl.vel.set(0, 0, 0); for (let i = 0; i < 400 && !city.update(p[0], p[2], org.x, org.z, 3); i++) if (i % 2) await espera(); cam.yaw = yaw; cam.pitch = pitch; const R = P.render; P.render = () => {}; for (let i = 0; i < 40; i++) { cam.yaw = yaw; cam.pitch = pitch; d.frame(1 / 60); } P.render = R; P.fade = 1; for (let i = 0; i < 3; i++) { P.render(); await quadro(); } };
  const mede = async (ms = 260) => { const um = () => { P.render(); P.R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; um(); await quadro(); const T = performance.now(); let n = 0; do { um(); n++; } while (performance.now() - T < ms); const r = (performance.now() - T) / n; await quadro(); return r; };
  L.push(`Pairar, teste ${versao}`, `Ecrã ${P.ow}×${P.oh}, interno ${P.pw}×${P.ph} (${Math.round(P.scale * 100)}%)`);
  try {
    for (const v of VISTAS) { // ms por imagem: tudo, sem cena, sem nuvens
      diz(++passo, total, v.nome); await poe(v.m, v.t, v.p, v.yaw, v.pitch); const t = await mede(420); P.scene.visible = false; const sc = await mede(); P.scene.visible = true; const pass = P.pass; P.pass = function (m, a) { if (m !== P.mCloud && m !== P.mTaa) pass.call(this, m, a); }; const sn = await mede(); P.pass = pass;
      L.push(`${v.nome}: ${n1(t)} ms (cena ${n1(Math.max(0, t - sc))}, nuvens ${n1(Math.max(0, t - sn))}, resto ${n1(Math.max(0, sc - Math.max(0, t - sn)))})`); }
    for (const [m, t, nome] of [[0, 0, 'Voo, Dourado'], [3, 3, 'Voo, Elétrica com chuva']]) {
      diz(++passo, total, nome); await poe(m, t, [0, 34, 60], 0, 0); quer = { ...nada, my: 1, gas: 1, boost: true }; const T = [], C = []; let ant = await quadro(), ini = ant; while (ant - ini < 11000) { const a = performance.now(); cam.yaw = Math.sin((ant - ini) / 2600) * .05; cam.pitch = .012; d.frame(Math.min((T[T.length - 1] || 16.7) / 1000, .05)); const c = performance.now() - a, q = await quadro(); T.push(q - ant); C.push(c); ant = q; } quer = nada;
      const s = T.slice(5).sort((a, b) => b - a), med = T.reduce((a, b) => a + b, 0) / T.length, pior = s.slice(0, Math.max(1, Math.ceil(s.length / 100))).reduce((a, b) => a + b, 0) / Math.max(1, Math.ceil(s.length / 100)), qb = T.map((x, i) => [x, C[i]]).slice(5).filter(([x]) => x > 26), pr = qb.filter(([x, c]) => c > x * .55).length, cm = C.slice().sort((a, b) => a - b)[C.length >> 1];
      L.push(`${nome}: ${Math.round(1000 / med)} fps, pior 1% ${Math.round(1000 / pior)} fps, ${qb.length} quebras (${pr} do processador), processador ${n1(cm)} ms`); }
  } finally { inp.poll = poll; d.mood(estado.mood, true); S.troca = null; d.poeTempo(estado.tempo, true, true); pl.pos.copy(V); pl.vel.set(0, 0, 0); pl.mode = 'air'; cam.yaw = estado.yaw; cam.pitch = estado.pitch; P.reset = true; for (let i = 0; i < 400 && !city.update(V.x, V.z, org.x, org.z, 3); i++) if (i % 2) await espera(); S.paused = estado.paused; d.hold = false; }
  return L.join('\n');
}
