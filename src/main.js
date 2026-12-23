import * as T from 'three';
import { Pipeline } from './render.js'; import { CityView } from './cityview.js'; import { U, setMood, MOODS } from './moods.js'; import { makeBody } from './body.js'; import { Player } from './player.js'; import { HANDS } from './rig.js'; import { Input } from './input.js'; import { Sound } from './audio.js'; import { Fx } from './fx.js'; import { ray, sdf, floorAt, block } from './city.js'; import { Vida, vidaU } from './vida.js'; import { Tempo, TEMPOS } from './tempo.js'; import { makeUI } from './ui.js';
import { clamp, lerp, damp, smooth, wrapPi } from './util.js';
const $ = (s) => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const store = { get(k, d) { try { const v = localStorage.getItem('pairar.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('pairar.' + k, JSON.stringify(v)); } catch {} } };

async function boot() {
  const canvas = $('#c'), P = new Pipeline(canvas); const body = await makeBody(); const shared = { ...U, ...P.lightU, ...vidaU }, city = new CityView(shared); P.scene.add(city.scene, body.group); P.glow.add(city.glow); const fx = new Fx(shared, P.glow), snd = new Sound();
  const S = { started: false, paused: false, mood: 0, from: 0, moodT: 1, hud: true, q: 'auto' }, org = { x: 0, z: 0 }, cam = { yaw: 0, pitch: -.13, dist: 4.4, piv: V(), roll: 0, fov: 58, shake: 0, kick: 0, idle: 0, off: 0, intro: 0, lift: .16, aim: .035, slide: 0, cut: 1, sl: null }; let ui, inp, vida, tempo, last = 0;
  const ev = (e, k = 0) => { snd.play(e, k); vida?.ev(e, k); if (e === 'boost') { cam.kick = Math.max(cam.kick, k); cam.shake = Math.max(cam.shake, .35 * k); inp.shake(.35 * k, 160); } if (e === 'land') { const f = V(pl.pos.x - org.x, pl.feet, pl.pos.z - org.z); fx.burst(f, k > .8 ? 26 : 7, k > .8 ? 11 : 2.6, k > .8 ? 1.4 : .5, U.uTime.value, k > .8 ? 2.1 : 1.3); cam.shake = Math.max(cam.shake, k > .8 ? 1 : k * .35); inp.shake(k, 90 + k * 160); } if (e === 'takeoff') { fx.burst(V(pl.pos.x - org.x, pl.feet, pl.pos.z - org.z), k > .8 ? 24 : 10, k > .8 ? 9 : 4, .8, U.uTime.value, 1.6); if (k > .8) { cam.kick = 1; cam.shake = .7; } } if (e === 'parede') { cam.shake = Math.max(cam.shake, .18); inp.shake(.25, 90); } if (e === 'cai') cam.kick = Math.max(cam.kick, .3); if (e === 'apanha') { fx.burst(V(pl.pos.x - org.x, pl.pos.y - 1.6, pl.pos.z - org.z), 24, 5 + 9 * k, 1.1, U.uTime.value, 2); cam.shake = Math.max(cam.shake, k); inp.shake(k, 260); } if (e === 'hit') { cam.shake = Math.max(cam.shake, .3 + k * .6); inp.shake(.5, 120); } if (e === 'takeoff' || (e === 'boost' && S.hint < 3)) ui.hint(e); };
  const pl = new Player(body, ev); vida = new Vida(shared, P, { snd, fx, pl, org }); vida.uPeg = U.uPeg.value; tempo = new Tempo(shared, P, { snd, pl, org, cam }); tempo.muda = (i) => ui.tempo(i, true, true);
  const poeTempo = (i, ja) => { tempo.escolhe(i, ja); store.set('tempo', i); ui.tempo(tempo.i, tempo.auto, ja); };
  const mood = (i, now) => { S.from = S.mood; S.mood = (i + MOODS.length) % MOODS.length; S.moodT = now ? 1 : 0; if (now) { S.from = S.mood; setMood(S.mood, S.mood, 1); } else snd.play('mood'); snd.root = MOODS[S.mood].root; ui.mood(S.mood, now); store.set('mood', S.mood); };
  const roupa = (i) => { S.roupa = i === 1 ? 1 : 0; pl.roupa(S.roupa); store.set('roupa', S.roupa); S.menuFrame = true; };
  ui = makeUI({ tempo: (i) => poeTempo(i ?? (tempo.i + 1) % TEMPOS.length), mood: () => mood(S.mood + 1), setMood: (i) => i !== S.mood && mood(i), menu: (v) => menu(v), start: () => start(), quality: (q) => { S.q = q; store.set('q', q); applyQ(); }, roupa: (i) => roupa(i), fps30: (v) => { S.fps30 = !!v; store.set('fps30', S.fps30); ritmo(); }, sound: (v) => { snd.mute(!v); store.set('snd', v); }, invert: (v) => { inp.invert = v; store.set('inv', v); }, sens: (v) => { inp.sens = v; store.set('sens', v); } }, MOODS, TEMPOS);
  inp = new Input(canvas, ui); inp.invert = store.get('inv', false); inp.sens = store.get('sens', 1); snd.on = store.get('snd', true); S.q = store.get('q', 'auto'); S.fps30 = store.get('fps30', false) === true; roupa(store.get('roupa', 0)); ui.load({ fps30: S.fps30, roupa: S.roupa, q: S.q, snd: snd.on, inv: inp.invert, sens: inp.sens }); mood(store.get('mood', 0), true); { const t = store.get('tempo', -1); poeTempo(Number.isInteger(t) && t < TEMPOS.length ? t : -1, true); }
  const start = () => { if (S.started) return; S.started = true; S.wait = true; snd.start(); ui.started(); cam.intro = 1; }, menu = (v) => { if (!S.started) return; S.paused = v ?? !S.paused; inp.blocked = S.paused; ui.menu(S.paused); };
  for (const e of ['pointerdown', 'pointerup', 'touchend']) addEventListener(e, () => { if (S.started) snd.start(); }, true);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); api.hold = true; }); canvas.addEventListener('webglcontextrestored', () => location.reload()); document.addEventListener('visibilitychange', () => { last = 0; snd.hush?.(document.hidden); });

  // --- resolução adaptativa
  const Q = { auto: [1.6, 3, 24, 4], alta: [2, 2.5, 30, 4], suave: [1.15, 4, 18, 2] }; let scale = .92, ceil = 1, rose = false, ft = 16, ftN = 0, W = 0, H = 0; const alvo = () => (S.fps30 ? 33.3 : 16.7), ritmo = () => { ft = alvo(); ftN = 0; ceil = 1; rose = false; }; // ritmo pretendido, em ms por imagem
  const applyQ = () => { const [m, c, s, a] = Q[S.q] || Q.auto; P.quality = { cloud: c, steps: s, samples: a }; const px = Math.min(devicePixelRatio || 1, m), cap = Math.sqrt((S.q === 'alta' ? 4.2e6 : S.q === 'suave' ? 1.3e6 : 2.6e6) / Math.max(1, innerWidth * innerHeight * px * px)); P.scale = Math.min(1, cap) * scale; W = innerWidth; H = innerHeight; P.resize(W, H, px); };
  addEventListener('resize', () => { applyQ(); }); applyQ();

  // --- sombra da personagem
  const shRT = new T.WebGLRenderTarget(256, 256, { depthBuffer: false, type: T.UnsignedByteType, format: T.RGBAFormat }), shCam = new T.OrthographicCamera(-1.7, 1.7, 1.7, -1.7, -20, 20), shScene = new T.Scene(); U.uShMap.value = shRT.texture;
  const shadow = () => { const d = U.uSunDir.value.clone().multiplyScalar(.75).add(V(0, 1, 0)).normalize(), c = body.group.position; shCam.position.copy(c); shCam.up.set(0, 0, 1); shCam.lookAt(c.clone().sub(d)); shCam.updateMatrixWorld(true); shCam.matrixWorldInverse.copy(shCam.matrixWorld).invert(); shScene.add(body.group); for (const m of body.meshes) m.material = m.userData.sh; P.R.setRenderTarget(shRT); P.R.setClearColor(0, 0); P.R.clear(true, false, false); P.R.render(shScene, shCam); for (const m of body.meshes) m.material = m.userData.main; P.scene.add(body.group); U.uShMat.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse); U.uShP.value.set(c.x, c.y, c.z, .85); };

  // braço da câmara: percorre o caminho até à posição ideal e desliza pelas paredes em vez de se colar às costas
  const N = V(), Tn = V(); const boom = (o, b, dist, dt) => {
    const p = o.clone(), st = 12, h = dist / st; let block = 0;
    for (let i = 0; i < st; i++) { const g = Tn.copy(b); const d0 = sdf(p.x + b.x * h, p.y + b.y * h, p.z + b.z * h, N, 6); if (d0 < .5) { const bn = b.dot(N); if (bn < 0) g.addScaledVector(N, -bn); const l = g.length(); if (l < .5) { g.y += (.5 - l) * 1.6; } if (g.lengthSq() > 1) g.normalize(); block++; } p.addScaledVector(g, h * (block ? .8 : 1)); const d = sdf(p.x, p.y, p.z, N, 6); if (d < .42) p.addScaledVector(N, .42 - d); }
    p.sub(o); const want = b.clone().multiplyScalar(dist); if (!cam.sl) cam.sl = V(); const off = p.sub(want); cam.sl.lerp(off, damp(off.lengthSq() > cam.sl.lengthSq() ? 13 : 3.2, dt)); p.copy(want).add(cam.sl); cam.slide = cam.sl.length();
    let l = p.length(); if (cam.slide > .02) { const r = ray(o.x, o.y, o.z, p.x / l, p.y / l, p.z / l, l, .06); const c = r < l ? Math.max(.6, r) / l : 1; cam.cut += (c - cam.cut) * damp(c < cam.cut ? 16 : 3, dt); } else cam.cut += (1 - cam.cut) * damp(3, dt);
    p.multiplyScalar(cam.cut); { const d = sdf(o.x + p.x, o.y + p.y, o.z + p.z, N, 6); if (d < .2) p.addScaledVector(N, .2 - d); } return p;
  };
  const tail = V(pl.pos.x, pl.pos.y, pl.pos.z), wind = P.w.uWind.value; let time = 0;
  function frame(dt) {
    time += dt; U.uTime.value = time; inp.poll(dt); for (const e of inp.ev.splice(0)) { if (e === 'start') start(); else if (!S.started) { if (e !== 'hud') start(); } else if (e === 'act') { if (!S.paused) pl.accao(); } else if (e === 'mood') mood(S.mood + 1); else if (e === 'tempo') poeTempo((tempo.i + 1) % TEMPOS.length); else if (e === 'menu') menu(); else if (e === 'hud') { S.hud = !S.hud; ui.hud(S.hud); } }
    if (!S.started && (inp.k.Space || inp.k.Enter)) start(); if (!S.started) { inp.mx = inp.my = inp.up = inp.down = inp.lx = inp.ly = 0; inp.boost = false; inp.gas = inp.brake = 0; }
    if (S.wait) { if (inp.up) inp.up = 0; else S.wait = false; }
    if (S.moodT < 1) S.moodT = Math.min(1, S.moodT + dt / 5); { const t = S.moodT; setMood(S.from, S.mood, t * t * (3 - 2 * t)); } if (S.started) tempo.update(dt, time, P.cam); tempo.aplica(); vida.neve = tempo.neve; vida.vento = pl.vento = tempo.a.v;
    wind.x += dt * .0022; wind.z += dt * .0031; wind.y += dt * .0009;
    // câmara: intenção
    const air = pl.mode === 'air', sp = pl.speed; cam.idle = inp.look ? 0 : cam.idle + dt; cam.yaw += inp.lx; cam.pitch = clamp(cam.pitch + inp.ly, -1.38, 1.32);
    // enquadramento: para cima ao correr na fachada, para baixo na queda
    const alvoP = pl.mode === 'wall' ? (pl.salta ? -.12 : pl.vel.y > 3 ? .62 : null) : pl.cai ? -.50 : S.volta > 0 ? -.06 : null; if (pl.cai || pl.salta) S.volta = 1.3; else if (S.volta > 0) S.volta -= dt; if (alvoP !== null && cam.idle > .5) cam.pitch += (alvoP - cam.pitch) * damp(pl.salta ? 4 : 1.5, dt);
    if (pl.ctx !== S.ctx) { S.ctx = pl.ctx; ui.accao(S.ctx); }
    if (air) { const a = clamp(sp / 26); cam.yaw -= inp.mx * lerp(.55, 1.15, a) * dt * (inp.my > -.4 ? 1 : 0); if (cam.idle > 2.2 && inp.my > .3) cam.pitch += (-.03 - cam.pitch) * damp(.10, dt); } else if (pl.mode === 'ground' && (inp.my > .2 || Math.abs(inp.mx) > .3)) cam.yaw -= inp.mx * .9 * dt;
    pl.update(dt, inp, cam.yaw, cam.pitch);
    // origem flutuante
    let shift = null; if (Math.abs(pl.pos.x - org.x) > 4600 || Math.abs(pl.pos.z - org.z) > 4600) { const nx = Math.round(pl.pos.x / 3072) * 3072, nz = Math.round(pl.pos.z / 3072) * 3072; shift = V(nx - org.x, 0, nz - org.z); org.x = nx; org.z = nz; fx.shift(shift); }
    body.group.position.set(pl.pos.x - org.x, pl.pos.y, pl.pos.z - org.z);
    // câmara: braço com mola
    const k = clamp((sp - 6) / 60), fast = smooth(.6, 1.35, pl.theta) * (air ? 1 : 0); const td = air ? lerp(3.9, 3.7, k) : lerp(3.5, 3.9, clamp(sp / 6)); cam.dist += (td - cam.dist) * damp(2.4, dt); cam.kick *= Math.exp(-dt * 1.6);
    const tf = 56 + k * 13 + cam.kick * 6 + (air ? 2 : 0); cam.fov += (tf - cam.fov) * damp(3.2, dt); const hy = air ? lerp(.62, .34, fast) : .62, piv = V(pl.pos.x, pl.pos.y + hy, pl.pos.z); if (!cam.set) { cam.piv.copy(piv); cam.set = 1; }
    const kk = damp(lerp(13, 24, k), dt), ky = damp(air ? lerp(9, 22, k) : 8, dt); cam.piv.x += (piv.x - cam.piv.x) * kk; cam.piv.z += (piv.z - cam.piv.z) * kk; cam.piv.y += (piv.y - cam.piv.y) * ky; { const l = cam.piv.distanceTo(piv); const lm = .75 + pl.wBoost * .35; if (l > lm) cam.piv.lerp(piv, 1 - lm / l); }
    const cy = cam.yaw, cp = cam.pitch, f = V(Math.sin(cy) * Math.cos(cp), Math.sin(cp), Math.cos(cy) * Math.cos(cp)), up = V(-Math.sin(cy) * Math.sin(cp), Math.cos(cp), -Math.cos(cy) * Math.sin(cp)), o = cam.piv, b = f.clone().multiplyScalar(-1).addScaledVector(up, cam.lift += (lerp(.16, .33, fast) - cam.lift) * damp(1.8, dt)).normalize(); const sl = boom(o, b, cam.dist, dt), D = sl.length(), aim = lerp(.035, .085, fast);
    cam.roll += ((air ? -pl.bank * .30 * clamp(sp / 24) : 0) - cam.roll) * damp(3, dt); cam.shake *= Math.exp(-dt * 3.4); const sk = cam.shake * .035 + (air ? k * k * .0035 : 0), n = (s) => Math.sin(time * 31 * s + s * 9) * .6 + Math.sin(time * 47 * s) * .4;
    const c = P.cam; c.position.set(o.x + sl.x - org.x, Math.max(.35, o.y + sl.y), o.z + sl.z - org.z); c.rotation.set(cp - (cam.aim += (aim - cam.aim) * damp(1.8, dt)) + n(1) * sk, cy + Math.PI + n(1.31) * sk, cam.roll + n(.83) * sk * .5, 'YXZ'); if (cam.slide > .02) { const q = new T.Quaternion().setFromUnitVectors(b.clone().negate(), sl.clone().normalize().negate()); c.quaternion.premultiply(new T.Quaternion().slerp(q, .8)); } c.fov = cam.fov * (innerWidth < innerHeight ? 1.22 : 1);
    // as nuvens abrem-se em volta de quem voa
    tail.lerp(pl.pos, damp(1.5, dt)); if (tail.distanceTo(pl.pos) > 60) tail.copy(pl.pos).addScaledVector(pl.vel, -60 / Math.max(sp, 1)); P.w.uPl.value.set(pl.pos.x - org.x, pl.pos.y, pl.pos.z - org.z); P.w.uPlTail.value.set(tail.x - org.x, tail.y, tail.z - org.z);
    fx.u.uOff.value.set(c.position.x + org.x, c.position.y, c.position.z + org.z); const m = (v, B) => ((v % B) + B) % B; fx.u.uOff.value.set(m(c.position.x + org.x, 70), m(c.position.y, 46), m(c.position.z + org.z, 70)); fx.update(dt, pl.vel, sp);
    vida.update(dt, time);
    P.speed += ((clamp((sp - 34) / 60) + cam.kick * .35) - P.speed) * damp(5, dt); P.fade += (1 - P.fade) * damp(.9, dt);
    body.group.visible = D > .85; city.update(pl.pos.x, pl.pos.z, org.x, org.z, 1); snd.update(sp, pl.pos.y, pl.near, air); ui.tick(dt, inp, S, pl); shadow(); P.render(shift);
  }
  // --- arranque: gera a cidade próxima antes de mostrar
  let guard = 0;  while (!city.update(pl.pos.x, pl.pos.z, 0, 0, 6) && guard++ < 200) { ui.progress(Math.min(1, city.sectors.size / 74)); await new Promise((r) => setTimeout(r)); }
  city.update(pl.pos.x, pl.pos.z, 0, 0, 99); P.fade = 0; for (let i = 0; i < 40; i++) pl.update(1 / 60, inp, 0, cam.pitch);
  const api = window.dbg = { bloco: block, tempo, TEMPOS, poeTempo, vida, floorAt, HANDS, roupa, snd, P, city, U, setMood, mood, MOODS, pl, cam, inp, S, T, org, fx, start, ui, frame, sdf, run(s, o = {}, step = 1 / 30) { S.started = true; api.hold = true; const poll = inp.poll; inp.poll = () => { Object.assign(inp, { mx: 0, my: 0, up: 0, down: 0, boost: false, gas: 0, brake: 0, lx: 0, ly: 0, roll: 0, look: false }, o); o.roll = 0; }; const R = P.render; if (o.fast) P.render = () => {}; for (let t = 0; t < s; t += step) frame(step); P.render = R; inp.poll = poll; }, orbit(az, el, d, fov = 34, n = 3) { const c = P.cam, g = body.group.position, a = pl.yaw + az, sp = P.speed; P.speed = 0; c.position.set(g.x + Math.sin(a) * Math.cos(el) * d, g.y + Math.sin(el) * d, g.z + Math.cos(a) * Math.cos(el) * d); c.up.set(0, 1, 0); c.lookAt(g.x, g.y + .05, g.z); c.fov = fov; P.reset = true; for (let i = 0; i < n; i++) { P.fade = 1; P.render(); } P.speed = sp; return [pl.speed.toFixed(1), pl.theta.toFixed(2), pl.mode]; }, shot(n = 3) { for (let i = 0; i < n; i++) { P.fade = 1; const poll = inp.poll; inp.poll = () => { Object.assign(inp, api.last || {}); }; P.render(); inp.poll = poll; } return [P.calls, P.tris]; } };
  const loop = (t) => { requestAnimationFrame(loop); if (api.hold) return; if (S.fps30 && last && t - last < 29) return; const raw = last ? t - last : 16.7; last = t; if (raw > 400) return; const dt = Math.min(raw / 1000, .05);
    if (!S.paused || S.moodT < 1 || S.menuFrame) { frame(S.paused ? 1e-4 : dt); S.menuFrame = false; }
    // ajusta a resolução à folga real da GPU
    ft += (Math.min(raw, 80) - ft) * .05; ftN++; if (S.q !== 'auto' || S.paused || !S.started) { ftN = 0; ft = alvo(); return; } const A = alvo();
    if (ftN > 50 && ft > A * 1.17 && scale > .5) { if (ftN < 500 && rose) ceil = scale * .95; scale = Math.max(.5, scale * clamp(Math.sqrt(A / ft), .72, .93)); ftN = 0; ft = A; rose = false; applyQ(); }
    else if (ftN > 900 && ft < A * 1.042 && scale < ceil * .97) { scale = Math.min(ceil, scale * 1.08); ftN = 0; rose = true; applyQ(); } };
  requestAnimationFrame(loop); ui.ready(); window.ready = 1;
}
boot().catch((e) => { console.error(e); const l = $('#load'); if (l) { l.textContent = 'Este dispositivo não conseguiu iniciar o WebGL 2, necessário para o jogo.'; l.hidden = false; } window.failed = String(e && e.stack || e); });
