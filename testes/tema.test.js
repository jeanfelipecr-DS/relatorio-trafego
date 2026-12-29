const test = require("node:test"), ok = require("node:assert/strict"), T = require("../tema.js");
test("sem escolha, vale a identidade do Jean", () => ok.equal(T.criar(), T.PADRAO));
test("qualquer par de cores sai legível", () => {
  const cs = ["#000000", "#FFFFFF", "#FFE600", "#D32F2F", "#0B5CAD", "#7FD1AE", "#808080", "#F5C6D6", "#2A0A4A", "#16140F"];
  for (const p of cs) for (const d of cs) {
    const t = T.criar(p, d), v = (a, b, m) => ok.ok(T.contraste(t[a] || a, t[b] || b) >= m, `${p} ${d}: ${a} em ${b}`);
    v("sobreCapa", "capa", 4.5); v("apoioCapa", "capa", 4.5); v("acentoCapa", "capa", 3);
    v("texto", "papel", 7); v("texto", "faixa", 7); v("apoio", "papel", 4.5); v("apoio", "faixa", 4.5); v("apoio", "#FFFFFF", 4.5);
    v("forma", "#FFFFFF", 3); v("sobreForma", "forma", 4.5); v("acento", "#FFFFFF", 3); v("sobreAcento", "acento", 4.5);
  }
});
const pintar = (w, h, f) => { const d = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.push(...f(x, y)); return d; };
test("logo branco sem fundo ganha placa no claro e vai direto no escuro", () => {
  const l = T.analisar(pintar(100, 50, x => x < 40 ? [255, 255, 255, 255] : [0, 0, 0, 0]), 100, 50);
  ok.equal(T.placa(l, "#16140F"), null); ok.equal(T.placa(l, "#F7F4EE"), "#16140F");
});
test("cores do logo: a mais escura é a principal", () => {
  const l = T.analisar(pintar(100, 50, x => x < 50 ? [255, 255, 255, 255] : x < 80 ? [255, 120, 0, 255] : [10, 40, 120, 255]), 100, 50);
  ok.deepEqual(l.cores, ["#0A2878", "#FF7800"]);
});
