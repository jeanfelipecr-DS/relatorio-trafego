const test = require("node:test"), ok = require("node:assert/strict"), L = require("../leitor.js");
require("../exemplo.js");
test("números pt-BR, en-US e ambíguos", () => {
  ok.equal(L.numero("1.234,56", true), 1234.56); ok.equal(L.numero("1,234.56", true), 1234.56);
  ok.equal(L.numero("R$ 12,50", true), 12.5); ok.equal(L.numero("1.234"), 1234);
  ok.equal(L.numero("1.234", true, true), 1234); ok.equal(L.numero("1.234", true, false), 1.234);
  ok.equal(L.numero("", true), 0); ok.equal(L.numero("1.234.567"), 1234567);
});
test("datas", () => { ok.equal(L.data("21/12/2026"), "2026-12-21"); ok.equal(L.data(46377), "2026-12-21"); ok.equal(L.data(""), null); });
test("CSV com aspas, ponto e vírgula e quebra dentro da célula", () =>
  ok.deepEqual(L.lerCsv('\uFEFFa;b\r\n"x;""y""\nz";2\r\n'), [["a", "b"], ['x;"y"\nz', "2"]]));
test("linha de total não conta em dobro", () => {
  const d = L.interpretar([["Nome da campanha", "Valor usado (BRL)", "Impressões"], ["", 30, 300], ["A", 10, 100], ["B", 20, 200]]);
  ok.equal(L.etapa(d.registros, "gasto"), 30); ok.match(d.avisos[0], /total/);
});
test("inglês, moeda e coluna de custo não confunde", () => {
  const d = L.interpretar([["Campaign name", "Amount spent (USD)", "Impressions", "Cost per results", "Leads"], ["A", 10, 100, 5, 2]]);
  ok.equal(d.moeda, "USD"); ok.equal(L.etapa(d.registros, "leads"), 2);
});
test("coluna ausente é null, não zero", () => {
  const d = L.interpretar([["Nome da campanha", "Valor usado (BRL)", "Impressões"], ["A", 10, 100]]);
  ok.equal(L.etapa(d.registros, "cliques"), null); ok.equal(L.etapa(d.registros, "leads"), null);
});
test("resultado de compra não vira lead", () => {
  const d = L.interpretar([["Nome da campanha", "Valor usado (BRL)", "Impressões", "Resultados", "Indicador de resultados"],
    ["A", 10, 100, 3, "actions:offsite_conversion.fb_pixel_lead"], ["B", 10, 100, 9, "actions:offsite_conversion.fb_pixel_purchase"]]);
  ok.equal(L.etapa(d.registros, "leads"), 3); ok.equal(L.etapa(d.registros, "compras"), 9);
});
test("arquivo errado e coluna faltando explicam o problema", () => {
  ok.throws(() => L.interpretar([["Nome", "Telefone"], ["x", "1"]]), /não parece/);
  ok.throws(() => L.interpretar([["Nome da campanha", "Impressões"], ["x", "1"]]), /Valor usado/);
});
test("exemplo: soma dos grupos bate com o total", () => {
  const d = L.interpretar(L.lerCsv(globalThis.EXEMPLO_CSV)), g = L.agrupar(d.registros, "nome");
  ok.equal(g.length, 3); ok.equal(d.inicio, "2026-12-15"); ok.equal(d.fim, "2026-12-21");
  ok.ok(Math.abs(g.reduce((s, x) => s + x.gasto, 0) - L.etapa(d.registros, "gasto")) < 1e-6);
  ok.deepEqual([...new Set(g.map(x => x.tipo))].sort(), ["conversas", "lead_site"]);
});
test("resultado calculado, conversão personalizada e lead sem contar em dobro", () => {
  const h = ["Nome do anúncio", "Valor gasto (BRL)", "Impressões", "Custo por resultados", "Indicador de resultados", "Leads", "lead_x", "Custo por lead_x", "Visualizações da página de destino do site"];
  const d = L.interpretar([h,
    ["A", 100, 1000, 10, "actions:leadgen.other", 10, 1, 9, ""],
    ["B", 50, 500, 10, "conversions:offsite_conversion.fb_pixel_custom.lead_x", "", 5, 9, 20],
    ["C", 30, 300, "", "", "", 2, 9, 8],
    ["D", 20, 200, "", "", "", "", "", 4],
    ["E", 20, 200, .01, "video_thruplay_watched_actions", "", "", "", ""]]);
  ok.equal(L.etapa(d.registros, "leads"), 17);
  ok.equal(L.etapa(d.registros, "leads", new Set(["lead_x"])), 15);
  ok.equal(L.etapa(d.registros, "visitas"), 32);
  ok.deepEqual(d.fontesLead.map(f => [f.nome, f.total]), [["Resultados de lead", 15], ["Leads (coluna da Meta)", 10], ["lead_x", 8]]);
  ok.deepEqual(Object.fromEntries(L.agrupar(d.registros, "nome").map(g => [g.nome, g.tipo])), { A: "lead_form", B: "lead_site", C: "lead_site", D: "sem", E: "outro" });
});
test("evento próprio é resultado, não tráfego, e avisa quando lead pode faltar", () => {
  const h = ["Nome da campanha", "Valor gasto (BRL)", "Impressões", "Resultados", "Indicador de resultados"];
  const d = L.interpretar([h, ["A", 100, 1000, 4, "conversions:offsite_conversion.fb_pixel_custom.Agendou"], ["A", 50, 500, "", ""],
    ["B", 20, 200, 3, "conversions:offsite_conversion.fb_pixel_custom.lead_x"], ["C", 9, 90, 700, "video_thruplay_watched_actions"]]);
  ok.deepEqual(L.agrupar(d.registros, "nome").map(g => [g.nome, g.tipo]), [["A", "proprio"], ["B", "lead_site"], ["C", "outro"]]);
  ok.equal(L.etapa(d.registros, "eventos"), 4); ok.equal(L.etapa(d.registros, "leads"), 3);
  ok.deepEqual(d.eventos, ["Agendou"]); ok.match(d.avisos.join(), /resultado principal/);
});
