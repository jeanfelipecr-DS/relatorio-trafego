/* Export FICTÍCIO, no formato do Gerenciador, por anúncio e por dia. Nenhum número é de cliente real. */
(function (raiz) {
  const cab = "Início dos relatórios,Término dos relatórios,Nome da campanha,Nome do conjunto de anúncios,Nome do anúncio,Dia,Valor usado (BRL),Impressões,Alcance,Cliques no link,Visualizações da página de destino,Resultados,Indicador de resultados";
  const A = [
    ["Matrículas | Página | Dez", "Interesses", "Vídeo depoimento", 62, 21, .017, .78, .14, "actions:offsite_conversion.fb_pixel_lead"],
    ["Matrículas | Página | Dez", "Interesses", "Carrossel turmas", 48, 24, .012, .74, .09, "actions:offsite_conversion.fb_pixel_lead"],
    ["Matrículas | Página | Dez", "Semelhantes", "Foto fachada", 35, 27, .008, .70, .05, "actions:offsite_conversion.fb_pixel_lead"],
    ["Aula experimental | Página", "Região", "Vídeo professora", 40, 19, .015, .80, .17, "actions:offsite_conversion.fb_pixel_lead"],
    ["Atendimento | WhatsApp", "Região", "Fale com a gente", 38, 17, .014, 0, .31, "actions:onsite_conversion.messaging_conversation_started_7d"],
    ["Atendimento | WhatsApp", "Visitou o site", "Tire sua dúvida", 22, 26, .021, 0, .36, "actions:onsite_conversion.messaging_conversation_started_7d"]
  ];
  let s = 7; const ale = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const L = [cab];
  for (let d = 15; d <= 21; d++) for (const a of A) {
    const dia = "2026-12-" + d, g = a[3] * (.85 + ale() * .3), imp = Math.round(g / a[4] * 1000), cl = Math.round(imp * a[5] * (.85 + ale() * .3));
    const vis = Math.round(cl * a[6]), res = Math.round((vis || cl) * a[7] * (.7 + ale() * .6));
    L.push(["2026-12-15", "2026-12-21", a[0], a[1], a[2], dia, g.toFixed(2), imp, Math.round(imp * .82), cl, vis || "", res || "", a[8]].join(","));
  }
  raiz.EXEMPLO_CSV = L.join("\n");
})(typeof self !== "undefined" ? self : globalThis);
