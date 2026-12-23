// Teste de desempenho: o que custa cada parte da imagem e quantas imagens por segundo se conseguem em cada nível.
// Cada parte é tirada à vez e comparada com a imagem completa, medida logo antes e logo depois. Dá um texto para copiar.
const espera = (ms = 0) => new Promise((r) => setTimeout(r, ms)), quadro = () => new Promise((r) => requestAnimationFrame(r)), n1 = (x) => x.toFixed(1).replace('.', ',');
const meio = (a, q = .5) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * q))]; };
const VISTAS = [['Avenida, Dourado', 0, 0, [0, 9, 60], .0], ['Avenida, Elétrica com chuva', 3, 3, [0, 14, 60], .05]];
const NORMAL = [.60, 1], ALTO = [.84, 1], MEIO = [.50, .88];
const VOOS = [['Voo, Dourado, normal', 0, 0, NORMAL, 7], ['Voo, Dourado, 84%', 0, 0, ALTO, 6], ['Voo, Dourado, 50/88', 0, 0, MEIO, 6], ['Parado, Dourado, só imagem', 0, 0, NORMAL, 4, 1], ['Voo, Elétrica com chuva, normal', 3, 3, NORMAL, 7], ['Voo, Elétrica com chuva, 50/88', 3, 3, MEIO, 6]];
export async function teste(d, diz, versao, modo) {
  const { P, pl, cam, S, inp, city, org } = d, gl = P.R.getContext(), px = new Uint8Array(4), poll = inp.poll, V = pl.pos.clone(), estado = { mood: S.mood, tempo: d.tempo.auto ? -1 : d.tempo.i, yaw: cam.yaw, pitch: cam.pitch, paused: S.paused, n: [P.scale, P.saida], det: city.det };
  d.hold = true; S.paused = false; city.det = 1; const L = [], total = VISTAS.length + VOOS.length; let passo = 0; const nada = { mx: 0, my: 0, up: 0, down: 0, boost: false, gas: 0, brake: 0, lx: 0, ly: 0, roll: 0, look: true }; let quer = nada; inp.poll = () => { Object.assign(inp, quer); };
  const poe = async (m, t, p, pitch, n) => { P.escala(...n); d.mood(m, true); S.troca = null; S.moodT = 1; d.poeTempo(t, true, true); pl.mode = 'air'; pl.cai = 0; pl.pos.set(...p); pl.vel.set(0, 0, 0); for (let i = 0; i < 400 && !city.update(p[0], p[2], org.x, org.z, 3); i++) if (i % 2) await espera(); const R = P.render; P.render = () => {}; for (let i = 0; i < 40; i++) { cam.yaw = 0; cam.pitch = pitch; d.frame(1 / 60); } P.render = R; P.fade = 1; for (let i = 0; i < 3; i++) { P.render(); await quadro(); } };
  const le = () => { P.R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, um = () => { P.render(); le(); };
  const sem = (...M) => (f) => { const o = P.pass; P.pass = function (m, a) { if (!M.includes(m)) o.call(this, m, a); }; try { f(); } finally { P.pass = o; } }, em = (n) => (f) => { P.escala(...n); f(); };
  // peças da cena, para tirar um grupo de cada vez sem mexer no resto
  const pred = city.baldes.map((q) => q.o), corpo = [], resto = []; P.scene.traverse((o) => { if (!o.isMesh || pred.includes(o) || o === city.ground) return; let q = o, c = false; while (q) { if (q === d.body.group) c = true; q = q.parent; } (c ? corpo : resto).push(o); });
  const tira = (M) => (f) => { for (const o of M) o.layers.set(7); try { f(); } finally { for (const o of M) o.layers.set(0); } }, semPontos = (f) => { const t = P.rtS; t.scissor.set(0, 0, 4, 4); t.scissorTest = true; try { f(); } finally { t.scissor.set(0, 0, t.width, t.height); t.scissorTest = false; } };
  const VAR = [['prédios', tira(pred)], ['rua e obras', tira(resto)], ['corpo', tira(corpo)], ['só pontos da cena', semPontos], ['nuvens', sem(P.mCloud, P.mTaa)], ['brilho e raios', sem(P.mDown, P.mUp, P.mRays)], ['reconstrução', sem(P.mTemp)], ['de 100 para 88% de saída', em([.58, .88])], ['de 60 para 42% dos pontos', em([.42, 1])]];
  try {
    { const T = []; let a = await quadro(); for (let i = 0; i < 40; i++) { const q = await quadro(); T.push(q - a); a = q; } L.push(`Pairar, teste ${versao}`, `Ecrã ${P.ow}×${P.oh}, ritmo ${Math.round(1000 / meio(T))} Hz, Imagem ${modo}, em jogo ${Math.round(estado.n[0] * 100)}/${Math.round(estado.n[1] * 100)}%`); }
    for (const [nome, m, t, p, pitch] of VISTAS) {
      diz(++passo, total, nome); await poe(m, t, p, pitch, NORMAL); const D = VAR.map(() => []), T = [], Z = [];
      const mede = (g) => { g(); le(); const a = performance.now(); let n = 0; do { g(); n++; } while (n < 3 || performance.now() - a < 34 && n < 60); return (performance.now() - a) / n; };
      // cada parte mede-se sempre encostada à imagem completa: antes, sem ela, depois. Assim o ritmo da placa gráfica anula-se
      for (let v = 0; v < (d.voltas || 7); v++) { for (let i = 0; i < VAR.length; i++) { P.escala(...NORMAL); const a = mede(um); let x; VAR[i][1](() => { x = mede(um); }); P.escala(...NORMAL); const b = mede(um); T.push(a, b); D[i].push(1 - 2 * x / (a + b)); } Z.push(mede(() => { P.R.setRenderTarget(null); P.R.clear(true, false, false); le(); })); await quadro(); }
      const t0 = meio(T), pc = (x) => n1(x * t0); L.push(`${nome}: ${n1(t0)} ms (${n1(meio(T, .1))} a ${n1(meio(T, .9))}), vazio ${n1(meio(Z))}, ${P.calls} ordens, ${Math.round(P.tris / 1e3)} mil triângulos. Custo de cada parte: ` + VAR.map(([k], i) => `${k} ${pc(meio(D[i]))} (±${n1((meio(D[i], .8) - meio(D[i], .2)) / 2 * t0)})`).join(', ')); }
    for (const [nome, m, t, n, seg, parado] of VOOS) {
      diz(++passo, total, nome); await poe(m, t, [0, 34, 60], .012, n); quer = parado ? nada : { ...nada, my: 1, gas: 1, boost: true }; const T = [], C = []; let ant = await quadro(); const ini = ant;
      while (ant - ini < seg * 1000) { const a = performance.now(); if (parado) P.render(); else { cam.yaw = Math.sin((ant - ini) / 2600) * .05; cam.pitch = .012; d.frame(Math.min((T[T.length - 1] || 16.7) / 1000, .05)); } const c = performance.now() - a, q = await quadro(); T.push(q - ant); C.push(c); ant = q; } quer = nada;
      const s = T.slice(8), media = s.reduce((a, b) => a + b, 0) / s.length, f = (a, b) => Math.round(s.filter((x) => x > a && x <= b).length / s.length * 100);
      L.push(`${nome}: ${Math.round(1000 / media)} fps, típica ${n1(meio(s))}, pior 1% ${n1(meio(s, .99))} ms, até 18/26/35/mais: ${f(0, 18)}/${f(18, 26)}/${f(26, 35)}/${f(35, 1e9)}%, processador ${n1(C.reduce((a, b) => a + b, 0) / C.length)} (pior 1% ${n1(meio(C, .99))}) ms`); }
  } finally { inp.poll = poll; city.det = estado.det; P.escala(...estado.n); d.mood(estado.mood, true); S.troca = null; d.poeTempo(estado.tempo, true, true); pl.pos.copy(V); pl.vel.set(0, 0, 0); pl.mode = 'air'; cam.yaw = estado.yaw; cam.pitch = estado.pitch; P.reset = true; for (let i = 0; i < 400 && !city.update(V.x, V.z, org.x, org.z, 3); i++) if (i % 2) await espera(); S.paused = estado.paused; d.hold = false; }
  return L.join('\n');
}
