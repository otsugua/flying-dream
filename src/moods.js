// Os quatro sonhos: paletas completas; tudo é interpolado ao mudar de um para outro.
import { Vector2, Vector3, Vector4 } from 'three';
const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };
export const MOODS = [
  { id: 'dourado', nome: 'Dourado', css: ['#e9c878', '#7d8a86'],
    uSunDir: dir(-24, 17), uSunCol: [2.5, 1.62, .78], uZenith: [.40, .47, .45], uHorizon: [.80, .64, .38], uGlowCol: [1.1, .72, .30], uAmbUp: [.23, .27, .29], uAmbDn: [.10, .095, .085], uBounce: [.16, .13, .08],
    uHaze: [.00060, .0046, 46, 40], uCloud: [62, .9, .50, .030], uLampCol: [.5, .3, .12],
    uWin: [.75, .17, 1, 1], uWinA: [1, .86, .62], uWinB: [1, .62, .26], uWinC: [.95, .92, .8], uTint: [1, 1, 1],
    uCloudLit: [1.18, .93, .58], uCloudShade: [.42, .38, .30], uCityGlow: [.10, .06, .02], uStar: [0, .021, 0, 0], uDisc: [9, 6.6, 3.6], uCirrus: [.30, .23, .13],
    uGrade: [.92, 1.12, .0, .55], uLift: [.012, .010, .004], uGain: [1.03, 1.0, .93], uBloom: [.12, .55, 0, 0], uFx: [.42, .030, 1.0, 0], uCoat: [.262, .182, .074], uRim: [.9, .68, .36], uFill: [.10, .09, .07], uCyber: [0, 30, 0, 0], root: 196,
    serra: { uSunCol: [3.0, 2.12, 1.30], uZenith: [.155, .285, .50], uHorizon: [.72, .65, .56], uGlowCol: [1.0, .64, .34], uAmbUp: [.30, .37, .47], uAmbDn: [.115, .12, .105], uBounce: [.15, .14, .10], uCloudLit: [1.22, 1.03, .84], uCloudShade: [.40, .41, .47], uCirrus: [.36, .29, .23], uGrade: [1.06, 1.10, 0, .5], uLift: [.007, .008, .009], uGain: [1.02, 1, .98], uFx: [.36, .026, 1, 0], uDisc: [9, 7.2, 4.8], uCityGlow: [.03, .02, .01] } },
  { id: 'noite', nome: 'Noite azul', css: ['#4f79d8', '#0a0f24'],
    uSunDir: dir(27, 31), uSunCol: [.26, .36, .70], uZenith: [.0006, .0009, .0025], uHorizon: [.0075, .0135, .042], uGlowCol: [.012, .022, .055], uAmbUp: [.030, .042, .090], uAmbDn: [.030, .045, .10], uBounce: [.10, .165, .42],
    uHaze: [.00036, .0022, 40, 60], uCloud: [84, .95, .70, .050], uLampCol: [1.25, .62, .22],
    uWin: [1.55, .46, 1, 1], uWinA: [.80, .90, 1.0], uWinB: [1.0, .47, .13], uWinC: [1, .84, .52], uTint: [1, 1, 1],
    uCloudLit: [.33, .50, 1.12], uCloudShade: [.026, .055, .20], uCityGlow: [.50, .25, .09], uStar: [1.5, .026, 1, 0], uDisc: [2.4, 2.7, 3.2], uCirrus: [.003, .005, .012],
    uGrade: [1.12, 1.12, .0, .5], uLift: [0, .001, .006], uGain: [1, 1, 1.03], uBloom: [.16, 1.0, 0, 0], uFx: [.12, .07, 1.0, 0], uCoat: [.46, .33, .15], uRim: [.30, .45, .98], uFill: [.34, .33, .40], uCyber: [0, 30, 0, 0], root: 174.6,
    serra: { uSunCol: [.62, .80, 1.30], uZenith: [.0016, .0032, .0095], uHorizon: [.020, .036, .092], uAmbUp: [.088, .122, .225], uAmbDn: [.045, .062, .12], uCloudLit: [.13, .20, .42], uCloudShade: [.020, .036, .100], uCityGlow: [.06, .03, .012] } },
  { id: 'nevoa', nome: 'Névoa verde', css: ['#7fc49a', '#12301f'],
    uSunDir: dir(10, 62), uSunCol: [.30, .46, .36], uZenith: [.36, .66, .49], uHorizon: [.185, .40, .285], uGlowCol: [.05, .10, .07], uAmbUp: [.13, .245, .185], uAmbDn: [.05, .10, .075], uBounce: [.05, .11, .075],
    uHaze: [.0016, .0042, 85, 34], uCloud: [96, 1.1, .56, .021], uLampCol: [.75, .95, .50],
    uWin: [1.0, .15, 1, 1], uWinA: [.80, 1, .78], uWinB: [.95, .85, .38], uWinC: [.6, 1, .8], uTint: [.86, 1.05, .92],
    uCloudLit: [.33, .62, .45], uCloudShade: [.060, .155, .105], uCityGlow: [.42, .52, .24], uStar: [0, .02, 0, 0], uDisc: [0, 0, 0], uCirrus: [.03, .05, .035],
    uGrade: [1.08, .98, .0, .5], uLift: [.0, .008, .004], uGain: [.95, 1.03, .96], uBloom: [.14, .8, 0, 0], uFx: [.10, .045, 1.0, 0], uCoat: [.20, .195, .125], uRim: [.42, .74, .55], uFill: [.16, .22, .17], uCyber: [0, 30, 0, 0], root: 146.8,
    serra: { uSunCol: [.62, .78, .56], uHorizon: [.26, .44, .33], uAmbUp: [.16, .26, .19], uHaze: [.0013, .0042, 85, 34], uCityGlow: [.05, .07, .03], uTint: [.92, 1.03, .94], uFx: [.20, .040, 1, 0] } },
  { id: 'eletrica', nome: 'Elétrica', css: ['#ff2f74', '#0b3f58'], cidade: 1,
    uSunDir: dir(27, 11), uSunCol: [.12, .24, .32], uZenith: [.0030, .013, .024], uHorizon: [.017, .088, .112], uGlowCol: [.46, .045, .060], uAmbUp: [.036, .078, .104], uAmbDn: [.070, .034, .060], uBounce: [.085, .045, .085],
    uHaze: [.00150, .0036, 80, 26], uCloud: [88, 1.0, .46, .026], uLampCol: [.55, .92, 1.15],
    uWin: [1.45, .36, 1, 1], uWinA: [.62, .92, 1.0], uWinB: [1.0, .52, .17], uWinC: [.42, 1.0, .86], uTint: [1, 1, 1],
    uCloudLit: [.10, .24, .32], uCloudShade: [.020, .030, .055], uCityGlow: [.62, .13, .26], uStar: [0, .02, 0, 0], uDisc: [0, 0, 0], uCirrus: [.030, .012, .022],
    uGrade: [1.14, 1.16, .0, .55], uLift: [0, .002, .006], uGain: [1.01, 1, 1.03], uBloom: [.19, 1.15, 0, 0], uFx: [.10, .034, 1.0, 0], uCoat: [.46, .33, .15], uRim: [.75, .42, .66], uFill: [.26, .30, .38], uCyber: [1, 46, .21, 1.9], root: 130.8,
    serra: { uSunCol: [.44, .80, 1.08], uGlowCol: [.17, .030, .055], uAmbUp: [.080, .150, .205], uAmbDn: [.062, .052, .080], uHaze: [.0010, .0036, 80, 26], uCloudLit: [.09, .20, .29], uCityGlow: [.10, .025, .05], uStar: [.8, .024, 0, 0] } },
];
const keys = Object.keys(MOODS[0]).filter((k) => k[0] === 'u');
export const U = {}; // uniforms partilhados
for (const k of keys) { const v = MOODS[0][k]; U[k] = { value: v.length === 4 ? new Vector4(...v) : new Vector3(...v) }; }
U.uRio = { value: 1 }; U.uSerra = { value: new Vector4(1e9, 0, 0, 0) }; U.uSerO = { value: new Vector4() }; U.uSerK = { value: new Vector2() }; U.uAlto = { value: new Vector4(1150, 1750, 0, 0) }; U.uAlt2 = { value: new Vector4(0, 0, .6, 0) }; U.uOrg = { value: new Vector4() }; U.uTeto = { value: new Vector4() }; U.uAur1 = { value: new Vector3() }; U.uAur2 = { value: new Vector3() }; /* céu alto: base e topo do mar de nuvens, espaço, presença das nuvens | cidade ao longe, descida do horizonte, cobertura, auroras | origem flutuante */ U.uTempo = { value: new Vector4() }; U.uCeu = { value: new Vector4(0, 0, .35, 0) }; U.uRaio = { value: new Vector3(0, 1, 0) }; U.uPeg = { value: Array.from({ length: 24 }, () => new Vector4(0, -999, 0, 0)) }; // meteorologia e pegadas
/** de um ambiente para outro (t); s: quanto já se está na serra, que tem o ar mais limpo */
const mist = [[0, 0, 0, 0], [0, 0, 0, 0]], cor = (m, k, s, o) => { const a = m[k], c = s > 0 && m.serra[k]; if (!c) return a; for (let i = 0; i < a.length; i++) o[i] = a[i] + (c[i] - a[i]) * s; return o; };
export function setMood(a, b, t, s = 0) {
  U.uSerra.value.y = 0; // a névoa volta inteira para uHaze; main.js reparte-a depois entre cidade e serra
  for (const k of keys) { const v = U[k].value, L = MOODS[a][k].length, p = cor(MOODS[a], k, s, mist[0]), q = cor(MOODS[b], k, s, mist[1]); v.set(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, L > 3 ? p[3] + (q[3] - p[3]) * t : 0); }
  U.uSunDir.value.normalize();
}
