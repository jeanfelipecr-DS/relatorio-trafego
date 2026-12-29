/* Leitor do export do Gerenciador de Anúncios. Sem rede e sem tela: recebe linhas, devolve dados limpos.
   Regra central: coluna ausente é "não sei" (null), nunca zero. */
(function (raiz, fab) {
  if (typeof module === "object" && module.exports) module.exports = fab();
  else raiz.Leitor = fab();
})(typeof self !== "undefined" ? self : this, function () {
  const COLUNAS = {
    campanha: ["nome da campanha", "campaign name"],
    conjunto: ["nome do conjunto de anuncios", "ad set name"],
    anuncio: ["nome do anuncio", "ad name"],
    dia: ["dia", "day"],
    inicio: ["inicio dos relatorios", "reporting starts"],
    fim: ["termino dos relatorios", "encerramento dos relatorios", "fim dos relatorios", "reporting ends"],
    gasto: ["valor usado", "valor gasto", "amount spent"],
    impressoes: ["impressoes", "impressions"],
    alcance: ["alcance", "reach"],
    cliques: ["cliques no link", "link clicks"],
    visitas: ["visualizacoes da pagina de destino", "visualizacoes de pagina de destino", "visualizacoes da pagina de destino do site", "website landing page views", "landing page views"],
    leads: ["leads", "cadastros"],
    conversas: ["conversas por mensagem iniciadas", "conversas iniciadas por mensagem", "messaging conversations started"],
    carrinho: ["adicoes ao carrinho", "adds to cart"],
    checkout: ["finalizacoes de compra iniciadas", "checkouts initiated"],
    compras: ["compras", "purchases"],
    receita: ["valor de conversao da compra", "valor de conversao de compra", "valor de conversao de compras", "purchases conversion value", "purchase conversion value"],
    resultados: ["resultados", "results"],
    custoResultado: ["custo por resultados", "custo por resultado", "cost per results", "cost per result"],
    indicador: ["indicador de resultados", "result indicator", "tipo de resultado", "result type"]
  };
  const TEXTO = new Set(["campanha", "conjunto", "anuncio", "indicador", "dia", "inicio", "fim"]);
  const DINHEIRO = new Set(["gasto", "receita", "custoResultado"]);
  const METRICAS = Object.keys(COLUNAS).filter(k => !TEXTO.has(k));

  const norm = s => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const INVERSO = new Map();
  for (const [k, nomes] of Object.entries(COLUNAS)) for (const n of nomes) INVERSO.set(n, k);

  function decodificar(buf) {
    const b = new Uint8Array(buf);
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b);
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b);
    try { return new TextDecoder("utf-8", { fatal: true }).decode(b); }
    catch (e) { return new TextDecoder("windows-1252").decode(b); }
  }

  function lerCsv(txt) {
    txt = txt.replace(/^\uFEFF/, "");
    const linha1 = txt.slice(0, (txt + "\n").indexOf("\n"));
    const sep = [",", ";", "\t"].map(s => [s, linha1.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const out = []; let lin = [], cel = "", asp = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (asp) {
        if (c === '"') { if (txt[i + 1] === '"') { cel += '"'; i++; } else asp = false; }
        else cel += c;
      } else if (c === '"') asp = true;
      else if (c === sep) { lin.push(cel); cel = ""; }
      else if (c === "\n") { lin.push(cel.replace(/\r$/, "")); out.push(lin); lin = []; cel = ""; }
      else cel += c;
    }
    if (cel || lin.length) { lin.push(cel.replace(/\r$/, "")); out.push(lin); }
    return out;
  }

  /* pontoMilhar: na coluna há número no formato 1.234,56, então "1.234" vale mil duzentos e trinta e quatro. */
  function numero(v, dinheiro, pontoMilhar) {
    if (typeof v === "number") return isFinite(v) ? v : 0;
    let s = String(v == null ? "" : v).replace(/[^\d.,-]/g, "");
    if (!/\d/.test(s)) return 0;
    const p = s.lastIndexOf("."), c = s.lastIndexOf(",");
    if (p >= 0 && c >= 0) s = p > c ? s.replace(/,/g, "") : s.replace(/\./g, "").replace(",", ".");
    else if (p >= 0 || c >= 0) {
      const sinal = p >= 0 ? "." : ",", partes = s.split(sinal), tres = partes[partes.length - 1].length === 3;
      const milhar = partes.length > 2 || (tres && (!dinheiro || sinal === "," || pontoMilhar));
      s = partes.join(milhar ? "" : ".");
    }
    return parseFloat(s) || 0;
  }

  function data(v) {
    if (typeof v === "number" && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
    const s = String(v == null ? "" : v).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
  }

  function tipoDoIndicador(ind) {
    const s = norm(ind);
    if (!s) return null;
    if (/messaging|conversa/.test(s)) return "conversas";
    if (/purchase|compra/.test(s)) return "compras";
    if (/lead_grouped|leadgen|formulario|on-facebook/.test(s)) return "lead_form";
    if (/lead|cadastro|complete_registration/.test(s)) return "lead_site";
    /* Evento próprio da conta (ex.: "Agendou"): é resultado, não tráfego. */
    if (/pixel_custom|conversion\.custom/.test(s)) return "proprio";
    return "outro";
  }

  /* Conversões personalizadas de lead têm nome livre ("lead_evento"). A coluna "Leads" da Meta não as inclui. */
  const ehLeadProprio = h => { const s = String(h).toLowerCase(); return /lead|cadastro|registration/.test(s) && !/custo|cost|cpl|taxa|rate|valor|value|%/.test(s); };

  function acharCabecalho(linhas) {
    let melhor = { n: 0 };
    for (let i = 0; i < Math.min(linhas.length, 15); i++) {
      const mapa = {}; let n = 0;
      (linhas[i] || []).forEach((c, j) => { const k = INVERSO.get(norm(c)); if (k && !(k in mapa)) { mapa[k] = j; n++; } });
      if (n > melhor.n) melhor = { i, mapa, n };
    }
    return melhor;
  }

  function interpretar(linhas) {
    const cab = acharCabecalho(linhas);
    if (cab.n < 2) throw new Error("Este arquivo não parece um export do Gerenciador de Anúncios. Exporte pela aba Campanhas, Conjuntos ou Anúncios.");
    const m = cab.mapa, tem = k => k in m;
    const nivel = ["campanha", "conjunto", "anuncio"].find(tem);
    const faltam = [];
    if (!nivel) faltam.push("Nome da campanha");
    if (!tem("gasto")) faltam.push("Valor usado");
    if (!tem("impressoes")) faltam.push("Impressões");
    if (faltam.length) throw new Error("Faltam colunas no arquivo: " + faltam.join(", ") + ". Inclua no Gerenciador, em Colunas > Personalizar colunas, e exporte de novo.");
    const corpo = linhas.slice(cab.i + 1), avisos = [];
    const pontoMilhar = {};
    for (const k of DINHEIRO) if (tem(k)) pontoMilhar[k] = corpo.some(l => /,\d{1,2}$/.test(String(l[m[k]] == null ? "" : l[m[k]]).trim()));
    const proprias = linhas[cab.i].map((h, j) => [String(h).trim(), j]).filter(([h]) => !INVERSO.has(norm(h)) && ehLeadProprio(h));
    const calcula = !tem("resultados") && tem("custoResultado");
    const registros = [], eventos = new Set(); let semNome = 0;
    for (const l of corpo) {
      if (!l || !l.some(c => String(c == null ? "" : c).trim())) continue;
      const nome = String(l[m[nivel]] == null ? "" : l[m[nivel]]).trim();
      if (!nome) { semNome++; continue; }
      const r = { nome };
      for (const k of METRICAS) r[k] = tem(k) ? numero(l[m[k]], DINHEIRO.has(k), pontoMilhar[k]) : null;
      r.anuncio = tem("anuncio") ? String(l[m.anuncio] || "").trim() : null;
      r.dia = tem("dia") ? data(l[m.dia]) : null;
      r.inicio = (tem("inicio") && data(l[m.inicio])) || r.dia;
      r.fim = (tem("fim") && data(l[m.fim])) || r.dia;
      r.tipo = tem("indicador") ? tipoDoIndicador(l[m.indicador]) : null;
      if (calcula) r.resultados = r.custoResultado > 0 ? Math.round(r.gasto / r.custoResultado) : 0;
      r.eventos = r.tipo === "proprio" ? r.resultados : null;
      if (r.eventos > 0) { const n = String(l[m.indicador]).match(/pixel_custom\.(.+)$/); if (n) eventos.add(n[1].trim()); }
      r.proprias = proprias.map(([h, j]) => [h, numero(l[j])]);
      registros.push(r);
    }
    const algumTipo = registros.some(r => r.tipo);
    for (const r of registros) {
      r.livre = !algumTipo;
      r.fontes = r.proprias.slice(); delete r.proprias;
      if (r.leads !== null) r.fontes.unshift(["Leads (coluna da Meta)", r.leads]);
      if (r.resultados !== null && (r.livre || RESULTADO[r.tipo] === "leads")) r.fontes.unshift(["Resultados de lead", r.resultados]);
    }
    const totais = new Map();
    for (const r of registros) for (const [n, v] of r.fontes) totais.set(n, (totais.get(n) || 0) + v);
    const fontesLead = [...totais].filter(([, v]) => v > 0).map(([nome, total]) => ({ nome, total }));
    if (calcula) avisos.push("A coluna Resultados não veio. A quantidade foi calculada por valor gasto ÷ custo por resultado.");
    if (!registros.length) throw new Error("O arquivo tem as colunas certas, mas nenhuma linha de campanha. Confira o período escolhido no Gerenciador.");
    if (semNome) avisos.push(semNome === 1 ? "Uma linha de total foi ignorada para não contar em dobro." : semNome + " linhas sem nome (totais) foram ignoradas para não contar em dobro.");
    if (nivel !== "campanha") {
      const chaves = registros.map(r => r.nome + "|" + r.dia);
      avisos.push("O arquivo não traz o nome da campanha, então a escolha será por " + (nivel === "conjunto" ? "conjunto" : "anúncio") + ". Para escolher por campanha, inclua a coluna Nome da campanha e exporte de novo.");
      if (new Set(chaves).size < chaves.length) avisos.push("Itens com o mesmo nome foram somados.");
    }
    const leadTipo = r => RESULTADO[r.tipo] === "leads";
    if (tem("indicador") && !tem("leads") && !proprias.length && registros.some(leadTipo) && registros.some(r => r.gasto > 0 && !leadTipo(r)))
      avisos.push("O arquivo só traz o resultado principal de cada linha. Se campanhas com outro objetivo também geram lead, inclua a coluna Leads e as suas conversões personalizadas, ou esses leads ficam de fora.");
    if ((tem("resultados") || calcula) && !tem("indicador") && !["leads", "conversas", "compras"].some(tem))
      avisos.push("O arquivo não diz o que é cada resultado. Confira o modelo de funil antes de enviar.");
    const moeda = (String(linhas[cab.i][m.gasto]).match(/\(([A-Z]{3})\)/) || [])[1] || "BRL";
    const ini = registros.map(r => r.inicio).filter(Boolean).sort(), fim = registros.map(r => r.fim).filter(Boolean).sort();
    return { nivel, moeda, avisos, fontesLead, eventos: [...eventos], registros, colunas: Object.keys(m), inicio: ini[0] || null, fim: fim[fim.length - 1] || null };
  }

  const RESULTADO = { lead_site: "leads", lead_form: "leads", conversas: "conversas", compras: "compras", proprio: "eventos" };

  /* O mesmo lead pode aparecer em mais de uma coluna. Vale a maior da linha, nunca a soma. */
  function leadDaLinha(r, fora) {
    let v = null;
    for (const [n, q] of r.fontes) if (!fora || !fora.has(n)) v = Math.max(v || 0, q);
    return v;
  }

  function agrupar(registros, chave) {
    const g = new Map();
    for (const r of registros) {
      const k = r[chave]; if (!k) continue;
      let a = g.get(k);
      if (!a) { a = { nome: k, linhas: 0, tipos: {} }; for (const x of METRICAS) a[x] = null; a.eventos = null; g.set(k, a); }
      a.linhas++;
      for (const x of METRICAS) if (r[x] !== null) a[x] = (a[x] || 0) + r[x];
      if (r.eventos !== null) a.eventos = (a.eventos || 0) + r.eventos;
      if (!r.livre) a.lead = (a.lead || 0) + leadDaLinha(r);
      if (r.tipo) a.tipoOutro = true;
      if (RESULTADO[r.tipo]) a.tipos[r.tipo] = (a.tipos[r.tipo] || 0) + r.gasto + 1e-6;
    }
    for (const a of g.values()) {
      const t = Object.entries(a.tipos).sort((x, y) => y[1] - x[1])[0];
      a.tipo = t ? t[0] : a.compras > 0 ? "compras" : a.conversas > 0 ? "conversas" : (a.lead || a.leads) > 0 ? (a.visitas > 0 ? "lead_site" : "lead_form") : a.tipoOutro ? "outro" : "sem";
    }
    return [...g.values()].sort((a, b) => b.gasto - a.gasto);
  }

  /* Valor de uma etapa num grupo. Compra e conversa usam a coluna própria ou o resultado da linha, o que for maior.
     Resultado sem tipo só entra quando o arquivo não informa tipo nenhum. */
  function etapa(registros, k, foraLead) {
    let soma = null;
    for (const r of registros) {
      let v = k === "leads" ? leadDaLinha(r, foraLead) : r[k];
      if ((k === "conversas" || k === "compras") && r.resultados !== null && (RESULTADO[r.tipo] === k || r.livre)) v = Math.max(v || 0, r.resultados);
      if (v !== null) soma = (soma || 0) + v;
    }
    return soma;
  }

  return { decodificar, lerCsv, numero, data, interpretar, acharCabecalho, agrupar, etapa, tipoDoIndicador };
});
