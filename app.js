(function () {
  "use strict";
  const $ = id => document.getElementById(id), L = window.Leitor;
  const NOMES = { impressoes: "Impressões", cliques: "Cliques no link", visitas: "Visitas à página", leads: "Leads", conversas: "Conversas iniciadas", carrinho: "Adições ao carrinho", checkout: "Checkouts iniciados", compras: "Compras", eventos: "Conversões" };
  const UM = { cliques: "clique", visitas: "visita", leads: "lead", conversas: "conversa", carrinho: "adição", checkout: "checkout", compras: "compra", eventos: "conversão" };
  const MODELOS = {
    lead_site: ["Lead na página", ["impressoes", "cliques", "visitas", "leads"]],
    lead_form: ["Formulário da Meta", ["impressoes", "cliques", "leads"]],
    conversas: ["WhatsApp", ["impressoes", "cliques", "conversas"]],
    compras: ["E-commerce", ["impressoes", "cliques", "visitas", "carrinho", "checkout", "compras"]],
    proprio: ["Conversão personalizada", ["impressoes", "cliques", "visitas", "leads", "eventos"]],
    outro: ["Tráfego e alcance", ["impressoes", "cliques", "visitas"]],
    sem: ["Sem resultado no período", ["impressoes", "cliques", "visitas"]]
  };
  const ITEM = { campanha: ["campanha", "campanhas"], conjunto: ["conjunto", "conjuntos"], anuncio: ["anúncio", "anúncios"] };
  let foraLead = new Set(), foraEtapa = {};
  let dados = null, grupos = [], marcadas = new Set(), cfg = {}, logo = null;
  /* Marca de quem faz o relatório: fica neste navegador. Cliente e logo do cliente nunca são guardados. */
  let marca = { logo: null, principal: null, destaque: null };
  try { marca = Object.assign(marca, JSON.parse(localStorage.getItem("relatorio_marca"))); } catch (e) { /* navegador sem armazenamento: vale só nesta visita */ }
  const tema = () => Tema.criar(marca.principal, marca.destaque);
  const assinatura = (t, fundo) => marca.logo || (fundo === t.capa ? Tema.logotipo(t.sobreCapa, t.acentoCapa) : Tema.logotipo(t.texto, t.acento));

  $("logotipo").src = Tema.logotipo("#F7F4EE", "#D4AF37").src;
  const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const int = n => Math.round(n).toLocaleString("pt-BR");
  const din = n => n === null ? "–" : n.toLocaleString("pt-BR", { style: "currency", currency: dados.moeda });
  const pct = n => n > 0 && n < .0001 ? "< 0,01%" : (n * 100).toLocaleString("pt-BR", { minimumFractionDigits: !n ? 0 : n < .1 ? 2 : 1, maximumFractionDigits: n < .1 ? 2 : 1 }) + "%";
  const dt = s => s ? s.split("-").reverse().join("/") : "";
  const custo = (g, n) => n > 0 ? g / n : null;
  const val = (r, k) => L.etapa(r, k, foraLead);
  const itens = n => `${n} ${ITEM[dados.nivel][n === 1 ? 0 : 1]}`;
  const maius = s => s[0].toUpperCase() + s.slice(1);

  /* Diz qual é o evento próprio da conta, com o nome que está no arquivo. */
  const evento = () => dados.eventos.length ? ` (${dados.eventos.join(", ")})` : "";

  const nomeArquivo = () => [$("cliente").value.trim().replace(/[\\/:*?"<>|]/g, " ") || "Relatório", dados.inicio, dados.fim].filter(Boolean).join(" ");

  function periodo() {
    if (!dados.inicio || !dados.fim) return ["Relatório de tráfego", "Período não informado no arquivo"];
    const n = Math.round((Date.parse(dados.fim) - Date.parse(dados.inicio)) / 864e5) + 1;
    const t = n === 7 ? "Relatório semanal" : n >= 28 && n <= 31 ? "Relatório mensal" : "Relatório de tráfego";
    return [t, dados.inicio === dados.fim ? dt(dados.inicio) : `${dt(dados.inicio)} a ${dt(dados.fim)}`];
  }

  /* Um funil por objetivo: lead e compra nunca se somam. */
  function objetivos() {
    const m = new Map();
    /* cfg[tipo] = modelo escolhido. Dois tipos no mesmo modelo viram um funil só. */
    for (const g of grupos) if (marcadas.has(g.nome)) { const k = cfg[g.tipo] || g.tipo; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(g.nome); }
    const ordem = Object.keys(MODELOS);
    return [...m].sort((a, b) => ordem.indexOf(a[0]) - ordem.indexOf(b[0])).map(([modelo, nomes]) => {
      const fora = foraEtapa[modelo] || (foraEtapa[modelo] = new Set());
      const regs = dados.registros.filter(r => nomes.has(r.nome));
      const etapas = MODELOS[modelo][1].map(k => ({ k, v: val(regs, k) }));
      const ativas = etapas.filter(e => e.v !== null && !fora.has(e.k));
      /* Tráfego e alcance não prometem visita: etapa final zerada sai do desenho. */
      if (modelo === "outro" || modelo === "sem") while (ativas.length > 1 && !ativas[ativas.length - 1].v) ativas.pop();
      if (modelo === "proprio") { const i = ativas.findIndex(e => e.k === "leads" && !e.v); if (i >= 0) ativas.splice(i, 1); }
      return { modelo, nomes, regs, fora, etapas, ativas, gasto: val(regs, "gasto") };
    });
  }

  const TAXA = { "impressoes>cliques": "Taxa de cliques (CTR)", "cliques>visitas": "Taxa de conexão", "visitas>leads": "Conversão da página", "cliques>leads": "Conversão em lead", "cliques>conversas": "Conversão em conversa", "visitas>carrinho": "Adições por visita", "carrinho>checkout": "Checkouts por adição", "checkout>compras": "Compras por checkout", "cliques>eventos": "Conversões por clique", "visitas>eventos": "Conversões por visita", "leads>eventos": "Conversões por lead" };
  const META = { "impressoes>cliques": "m-ctr", "cliques>visitas": "m-conexao", "visitas>leads": "m-pagina" };
  /* Meta em branco some do relatório. Sem dado, não há julgamento. */
  function meta(par, taxa) {
    const v = META[par] ? parseFloat($(META[par]).value) : NaN;
    return v > 0 && taxa !== null ? { txt: `meta ≥ ${v.toLocaleString("pt-BR")}%`, ok: taxa * 100 >= v } : null;
  }
  const razao = (a, b) => a !== null && b > 0 ? a / b : null;

  /* Alcance não é comprado para gerar clique: ali a meta de CTR não julga.
     Do volume para a taxa e dela para o próximo volume, como no funil do painel. */
  function linhasFunil(o) {
    const l = [];
    o.ativas.forEach((e, i) => {
      const ant = o.ativas[i - 1], c = custo(o.gasto, e.v);
      if (ant) {
        const par = ant.k + ">" + e.k, t = razao(e.v, ant.v);
        l.push({ rotulo: TAXA[par] || `${NOMES[e.k]} sobre ${NOMES[ant.k].toLowerCase()}`, valor: t === null ? "–" : pct(t), extra: "", meta: o.modelo === "outro" ? null : meta(par, t) });
      }
      l.push({ rotulo: NOMES[e.k], valor: int(e.v), extra: !c ? "" : e.k === "impressoes" ? `${din(c * 1000)} por mil` : `${din(c)} por ${UM[e.k]}`, meta: null });
    });
    /* Volume é bloco alto e escuro; a taxa entre dois volumes é a faixa clara que os liga. O perfil afunila por igual até o fim. */
    l.forEach((x, i) => { x.taxa = i % 2 === 1; x.fim = i === l.length - 1; x.alt = x.taxa ? 30 : 46; });
    const toda = l.reduce((t, x) => t + x.alt + 3, -3); let y = 0;
    l.forEach(x => { x.topo = 1 - .56 * y / toda; x.base = 1 - .56 * (y + x.alt) / toda; y += x.alt + 3; });
    return l;
  }

  function porChave(regs, chave, k) {
    const m = new Map();
    for (const r of regs) if (r[chave]) { if (!m.has(r[chave])) m.set(r[chave], []); m.get(r[chave]).push(r); }
    return [...m].map(([nome, rs]) => medir(nome, rs, k));
  }
  const medir = (nome, rs, k) => ({ nome, g: val(rs, "gasto"), v: val(rs, k), imp: val(rs, "impressoes"), cli: val(rs, "cliques"), rec: val(rs, "receita") });

  function tabela(titulo, rotulo, itens, regs, k, max) {
    const total = medir("Total", regs, k), venda = k === "compras" && total.rec > 0;
    itens = itens.filter(i => i.g > 0 || i.v > 0).sort((a, b) => b.g - a.g);
    if (itens.length > max + 1) {
      const r = itens.slice(max), s = c => r.reduce((t, i) => i[c] === null ? t : (t || 0) + i[c], null);
      itens = itens.slice(0, max).concat({ nome: `Outros ${r.length}`, g: s("g"), v: s("v"), imp: s("imp"), cli: s("cli"), rec: s("rec") });
    }
    const num = v => v === null ? "–" : int(v), cols = [["Investido", i => din(i.g)]];
    if (!venda) cols.push(["Impressões", i => num(i.imp)]);
    if (!venda && total.cli !== null) cols.push(["Cliques", i => num(i.cli)]);
    if (total.cli !== null) cols.push(["CTR", i => { const t = razao(i.cli, i.imp); return t === null ? "–" : pct(t); }]);
    if (k !== "impressoes" && k !== "cliques") cols.push([{ visitas: "Visitas", conversas: "Conversas" }[k] || NOMES[k], i => num(i.v)]);
    cols.push(k === "impressoes" ? ["Custo por mil", i => { const c = custo(i.g, i.v); return din(c === null ? null : c * 1000); }] : [`Custo por ${UM[k]}`, i => din(custo(i.g, i.v))]);
    if (venda) cols.push(["Faturamento", i => din(i.rec)], ["ROAS", i => vezes(razao(i.rec, i.g))]);
    const linha = i => [i.nome, ...cols.map(c => c[1](i))];
    const maior = Math.max(...itens.map(i => i.g)) || 1;
    return { titulo, cab: [rotulo, ...cols.map(c => c[0])], linhas: itens.map(linha), partes: itens.map(i => i.g / maior), total: itens.length > 1 ? linha(total) : null };
  }
  const vezes = n => n === null ? "–" : n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "x";

  /* Um modelo só para a folha e para os slides: o número não tem como divergir entre os dois. */
  function modelo() {
    const os = objetivos(), [titulo, quando] = periodo(), cliente = $("cliente").value.trim();
    const m = { titulo, quando, cliente, moeda: dados.moeda, comentario: $("comentario").value.trim(), cartoes: [], notas: [], funis: [] };
    if (!os.length) return m;
    const regs = os.flatMap(o => o.regs), g = val(regs, "gasto"), imp = val(regs, "impressoes"), cli = val(regs, "cliques"), ctr = razao(cli, imp);
    const semMeta = o => o.modelo === "outro" || o.modelo === "sem", cada = c => c === null ? "" : `${din(c)} cada`;
    m.cartoes.push({ nome: "Investido", valor: din(g), pe: itens(marcadas.size), capa: true });
    m.cartoes.push({ nome: "Impressões", valor: int(imp), pe: imp > 0 ? `${din(g / imp * 1000)} por mil` : "" });
    if (cli !== null) {
      m.cartoes.push({ nome: "Cliques no link", valor: int(cli), pe: cada(custo(g, cli)) });
      if (ctr !== null) { const t = meta("impressoes>cliques", ctr); m.cartoes.push({ nome: "CTR", valor: pct(ctr), pe: t ? t.txt : "cliques por impressão", meta: t }); }
    }
    const doisLeads = os.filter(o => o.modelo.startsWith("lead")).length > 1, onde = { lead_site: " na página", lead_form: " no formulário" };
    for (const o of os) if (o.ativas.length && !semMeta(o)) {
      const e = o.ativas[o.ativas.length - 1], rec = o.modelo === "compras" ? val(o.regs, "receita") : null;
      m.cartoes.push({ nome: NOMES[e.k] + (doisLeads && e.k === "leads" ? onde[o.modelo] : ""), valor: int(e.v), pe: cada(custo(o.gasto, e.v)), res: true, capa: true });
      if (rec > 0) m.cartoes.push({ nome: "Faturamento", valor: din(rec), pe: "atribuído pela Meta", res: true, capa: true }, { nome: "ROAS", valor: vezes(razao(rec, o.gasto)), pe: "sobre o investido", res: true, capa: true });
    }
    if (os.some(o => !semMeta(o))) for (const o of os.filter(semMeta)) m.notas.push(`${din(o.gasto)} foram para ${itens(o.nomes.size)} ${o.modelo === "sem" ? "sem resultado no período" : "de tráfego e alcance"}.`);
    const uma = marcadas.size === 1 && grupos.find(x => marcadas.has(x.nome));
    if (uma && uma.linhas === 1 && uma.alcance > 0) m.notas.push(`Alcance de ${int(uma.alcance)} pessoas, com frequência de ${(uma.impressoes / uma.alcance).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}.`);
    for (const o of os) {
      const f = { nome: MODELOS[o.modelo][0] + (o.modelo === "proprio" ? evento() : ""), secundario: semMeta(o), linhas: linhasFunil(o), dias: null, tabelas: [] };
      const fim = o.ativas[o.ativas.length - 1];
      if (fim) {
        const k = fim.k, dias = porChave(o.regs, "dia", k).sort((a, b) => a.nome < b.nome ? -1 : 1);
        if (dias.length > 1) {
          let ga = 0, va = 0; const mil = k === "impressoes" ? 1000 : 1;
          f.dias = { nome: mil > 1 ? "Custo por mil impressões" : `Custo por ${UM[k]}`, rotulos: dias.map(d => dt(d.nome).slice(0, 5)), gasto: dias.map(d => d.g), custo: dias.map(d => { ga += d.g; va += d.v || 0; const c = custo(ga, va); return c === null ? null : c * mil; }) };
        }
        const [um, varios] = ITEM[dados.nivel].map(maius);
        f.tabelas.push(tabela(varios, um, porChave(o.regs, "nome", k), o.regs, k, 12));
        if (dados.nivel !== "anuncio") { const ads = porChave(o.regs, "anuncio", k); if (ads.length > 1) f.tabelas.push(tabela("Anúncios", "Anúncio", ads, o.regs, k, 6)); }
      }
      m.funis.push(f);
    }
    return m;
  }

  const etiqueta = t => t ? `<em class="${t.ok ? "ok" : "ruim"}">${t.txt}</em>` : "";
  const LF = 290;
  function bloco(l) {
    const d = Tema.trapezio(LF, LF * l.topo, LF * l.base, l.alt, l.taxa ? 6 : 10).map((p, i) => `${i ? "L" : "M"}${p.de.map(v => v.toFixed(1))}Q${p.canto.map(v => v.toFixed(1))} ${p.ate.map(v => v.toFixed(1))}`).join("");
    return `<svg class="${l.fim ? "fim" : l.taxa ? "taxa" : "vol"}" viewBox="0 0 ${LF} ${l.alt}" style="width:${LF}px;height:${l.alt}px" aria-hidden="true"><path d="${d}Z"/></svg>`;
  }
  const htmlFunil = ls => `<div class="funil">` + ls.map(l => `<div class="et${l.taxa ? " tx" : ""}${l.fim ? " fim" : ""}"><span>${l.rotulo}</span><div class="forma">${bloco(l)}<b>${l.valor}</b></div><div>${l.meta ? etiqueta(l.meta) : l.extra}</div></div>`).join("") + `</div>`;

  const W = 295, H = 130;
  const eixoX = (rot, x) => { const cada = Math.ceil(rot.length / 7); return rot.map((r, i) => i % cada ? "" : `<text x="${Math.min(Math.max(x(i), 19), W - 19)}" y="${H + 18}" text-anchor="middle">${r}</text>`).join(""); };
  function barras(rot, vs) {
    const max = Math.max(...vs) || 1, w = W / vs.length, topo = vs.indexOf(Math.max(...vs));
    return `<svg viewBox="0 0 ${W} ${H + 24}" role="img">` + vs.map((v, i) => {
      const h = v / max * (H - 24), x = i * w, tx = Math.min(Math.max(x + w / 2, 22), W - 22);
      return `<rect class="barra" x="${x + w * .12}" y="${H - h}" width="${w * .76}" height="${h}" rx="${Math.min(6, w * .22, h / 2)}"/>` + (vs.length <= 8 || i === topo ? `<text x="${vs.length <= 8 ? x + w / 2 : tx}" y="${H - h - 6}" text-anchor="middle">${int(v)}</text>` : "");
    }).join("") + eixoX(rot, i => i * w + w / 2) + `</svg>`;
  }
  /* Custo acumulado: começa quando sai o primeiro resultado. */
  function linha(rot, vs) {
    const max = Math.max(...vs.map(v => v || 0)) || 1, w = W / vs.length, x = i => i * w + w / 2, y = v => H - v / max * (H - 24);
    const ps = vs.map((v, i) => [i, v]).filter(p => p[1] !== null); if (!ps.length) return "<p>Sem resultado no período.</p>";
    const poucos = vs.length <= 8, ult = ps[ps.length - 1][0];
    return `<svg viewBox="0 0 ${W} ${H + 24}" role="img"><path class="area" d="M${x(ps[0][0])},${H}L${ps.map(p => `${x(p[0])},${y(p[1])}`).join("L")}L${x(ult)},${H}Z"/><polyline class="risco" points="${ps.map(p => `${x(p[0])},${y(p[1])}`).join(" ")}"/>` +
      ps.map(([i, v]) => (poucos || i === ult ? `<circle cx="${x(i)}" cy="${y(v)}" r="${i === ult ? 5.5 : 4}" class="ponto${i === ult ? " ult" : ""}"/>` : "") + (poucos || i === ult || i === ps[0][0] ? `<text x="${Math.min(Math.max(x(i), 20), W - 20)}" y="${y(v) + (!poucos && i !== ult && vs[ult] > v ? 20 : -9)}" text-anchor="middle">${v.toLocaleString("pt-BR", { maximumFractionDigits: v < 100 && !poucos ? 2 : v < 10 ? 2 : 0 })}</text>` : "")).join("") + eixoX(rot, x) + `</svg>`;
  }
  const tr = (c, l, parte) => `<tr>${l.map((x, i) => `<${c}>${esc(x)}${parte >= 0 && !i ? `<i style="width:${Math.max(parte * 100, 1).toFixed(1)}%"></i>` : ""}</${c}>`).join("")}</tr>`;
  const htmlTabela = t => `<div class="quadro${t.linhas.length <= 4 ? " bloco" : ""}"><h3>${t.titulo}</h3><table><thead>${tr("th", t.cab)}</thead><tbody>${t.linhas.map((l, i) => tr("td", l, t.linhas.length > 1 ? t.partes[i] : -1)).join("")}${t.total ? tr("td", t.total).replace("<tr", '<tr class="total"') : ""}</tbody></table></div>`;

  /* Os tons viram variáveis --r-* da folha: trocar a cor não refaz conta nenhuma. */
  const vestir = (alvo, t) => Object.entries(t).forEach(([k, v]) => alvo.style.setProperty("--r-" + k, v));
  function htmlLogo(l, fundo, alt) {
    const p = Tema.placa(l, fundo);
    return `<span class="lg${p ? " placa" : ""}"${p ? ` style="background:${p}"` : ""}><img src="${l.src}" alt="${alt}"></span>`;
  }
  const NUM = "zero um dois tres quatro cinco seis sete oito".split(" ");

  function relatorio(alvo) {
    const m = modelo(), t = tema();
    vestir(alvo, t); if (alvo.id === "folha") vestir(document.documentElement, t);
    $("pdf").disabled = $("pptx").disabled = !m.funis.length;
    const topo = m.cartoes.filter(c => c.capa), base = m.cartoes.filter(c => !c.capa);
    let h = `<header class="capa"><div class="marcas"><span class="assin">${htmlLogo(assinatura(t, t.capa), t.capa, marca.logo ? "Logo" : "Jean Felipe")}</span>${logo ? htmlLogo(logo, t.capa, "Logo do cliente") : ""}</div><h1>${esc(m.cliente || m.titulo)}</h1><p>${m.cliente ? m.titulo + ", " : ""}${m.quando}</p>`;
    if (!m.funis.length) { alvo.innerHTML = h + `</header><p class="vazio">Marque pelo menos uma campanha para montar o relatório.</p>`; return; }
    h += `<div class="numeros ${NUM[Math.min(topo.length, 8)]}">${topo.map(c => `<div class="cartao${c.res ? " res" : ""}"><span>${c.nome}</span><b class="${c.valor.length > 11 ? "longo" : ""}">${c.valor}</b><small>${c.pe}</small></div>`).join("")}</div></header>`;
    h += `<div class="base">${base.map(c => `<div class="cartao"><span>${c.nome}</span><b>${c.valor}</b>${c.meta ? etiqueta(c.meta) : `<small>${c.pe}</small>`}</div>`).join("")}</div>`;
    if (m.notas.length) h += `<p class="notas">${m.notas.join(" ")}</p>`;
    if (m.comentario) h += `<section class="bloco"><h2>Comentário</h2><p class="coment">${esc(m.comentario)}</p></section>`;
    for (const f of m.funis) {
      h += `<section><div class="bloco"><h2>${esc(f.nome)}</h2><div class="quadro">${f.linhas.length ? htmlFunil(f.linhas) : "<p>Nenhuma etapa deste funil está no arquivo ou marcada.</p>"}</div></div>`;
      if (f.dias) h += `<div class="bloco duplo"><div class="quadro"><h3>Investido por dia (${m.moeda})</h3>${barras(f.dias.rotulos, f.dias.gasto)}</div><div class="quadro"><h3>${f.dias.nome}, acumulado (${m.moeda})</h3>${linha(f.dias.rotulos, f.dias.custo)}</div></div>`;
      h += f.tabelas.map(htmlTabela).join("") + `</section>`;
    }
    alvo.innerHTML = h + `<p class="rodape">Fonte: Gerenciador de Anúncios da Meta. O desenho do funil é ilustrativo. A barra embaixo de cada nome compara o investimento.</p>`;
  }

  const visiveis = () => { const q = $("busca").value.trim().toLowerCase(); return grupos.filter(g => g.nome.toLowerCase().includes(q)); };
  /* Item sem gasto não impede a lista de estar cheia. */
  const cheios = v => v.some(g => marcadas.has(g.nome)) && v.every(g => marcadas.has(g.nome) || !g.gasto);
  function rotuloTodas() {
    const v = visiveis(), f = dados.nivel === "campanha";
    $("todas").textContent = (cheios(v) ? "Desmarcar " : "Marcar ") + (v.length < grupos.length ? `${f ? "estas" : "estes"} ${v.length}` : f ? "todas" : "todos");
    $("todas").hidden = !v.length;
  }
  function listar() {
    $("campanhas").innerHTML = visiveis().map(g =>
      `<label><input type="checkbox" value="${esc(g.nome)}" ${marcadas.has(g.nome) ? "checked" : ""}><span><b>${esc(g.nome)}</b><small>${MODELOS[g.tipo][0]}</small></span><span>${din(g.gasto)}</span></label>`).join("") || "<p>Nada com esse nome.</p>";
    rotuloTodas();
  }

  /* Anúncio de mesmo nome em campanhas de objetivos diferentes: o que não cabe no funil é avisado, nunca some calado. */
  function sobra(o) {
    const f = ["leads", "conversas", "compras", "eventos"].filter(k => !MODELOS[o.modelo][1].includes(k)).map(k => [k, val(o.regs, k)]).filter(x => x[1] > 0);
    return f.length ? `<small>Fora deste funil: ${f.map(([k, v]) => `${int(v)} ${v === 1 ? UM[k] : NOMES[k].toLowerCase()}`).join(" e ")} destes ${ITEM[dados.nivel][1]}.</small>` : "";
  }

  function configurar() {
    const tipos = new Map(), os = objetivos();
    for (const g of grupos) if (marcadas.has(g.nome)) { const t = tipos.get(g.tipo) || { n: 0, g: 0 }; t.n++; t.g += g.gasto; tipos.set(g.tipo, t); }
    $("funis").innerHTML = os.map(o => `<div class="cfg" data-m="${o.modelo}">` + [...tipos].filter(([t]) => (cfg[t] || t) === o.modelo).map(([t, x]) =>
      `<label><p>${itens(x.n)}: ${MODELOS[t][0]}, ${din(x.g)}</p><select data-t="${t}">${Object.entries(MODELOS).map(([k, m]) => `<option value="${k}" ${k === o.modelo ? "selected" : ""}>${m[0]}</option>`).join("")}</select></label>`).join("") +
      `<div class="etapas">${o.etapas.map(e => `<label class="${e.v === null ? "sem" : ""}"><input type="checkbox" value="${e.k}" ${e.v === null ? "disabled" : o.fora.has(e.k) ? "" : "checked"}>${NOMES[e.k]}${e.v === null ? " (não veio no arquivo)" : ""}</label>`).join("")}</div>${sobra(o)}</div>`).join("") || "<p>Marque um item da lista para escolher o funil.</p>";
    $("leads").hidden = dados.fontesLead.length < 2 || !os.some(o => o.modelo.startsWith("lead"));
  }
  const desenhar = () => relatorio($("folha"));
  const tudo = () => { listar(); configurar(); desenhar(); };

  function carregar(linhas, nome) {
    dados = L.interpretar(linhas); grupos = L.agrupar(dados.registros, "nome");
    marcadas = new Set(grupos.filter(g => g.gasto > 0).map(g => g.nome)); cfg = {}; foraEtapa = {}; foraLead = new Set();
    $("titulo-lista").textContent = maius(ITEM[dados.nivel][1]); $("busca").placeholder = "Buscar pelo nome";
    $("fontes").innerHTML = dados.fontesLead.map(f => `<label><input type="checkbox" value="${esc(f.nome)}" checked><span>${esc(f.nome)}: ${int(f.total)}</span></label>`).join(""); $("busca").value = "";
    $("resumo-arquivo").textContent = `${nome}: ${periodo()[1]}, ${itens(grupos.length)}, ${din(val(dados.registros, "gasto"))} investidos.`;
    $("avisos").innerHTML = dados.avisos.map(a => `<li>${esc(a)}</li>`).join("");
  }
  function abrir(linhas, nome) {
    carregar(linhas, nome); tudo();
    $("lp").hidden = true; $("montar").hidden = $("recomecar").hidden = false; window.scrollTo(0, 0);
  }

  /* Leitor de Excel (280 KB) e gerador de slides (470 KB) só carregam quando alguém usa. */
  const pedidos = {};
  const script = (src, falha) => pedidos[src] || (pedidos[src] = new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = src; s.onload = ok;
    s.onerror = () => { delete pedidos[src]; s.remove(); no(new Error(falha)); };
    document.head.append(s);
  }));

  async function receber(f) {
    if (!f) return;
    $("erro").hidden = true;
    try {
      if (f.size > 30 * 1048576) throw new Error("O arquivo passa de 30 MB. Exporte um período menor.");
      const buf = await f.arrayBuffer(), b = new Uint8Array(buf);
      let linhas;
      if ((b[0] === 0x50 && b[1] === 0x4b) || (b[0] === 0xd0 && b[1] === 0xcf)) {
        await script("vendor/xlsx.mini.min.js", "O leitor de Excel não carregou. Atualize a página ou exporte em CSV.");
        let wb; try { wb = XLSX.read(buf); } catch (e) { throw new Error("Não foi possível abrir este Excel. Exporte de novo ou use CSV."); }
        /* Só uma aba entra: o export pode repetir os mesmos dados em outra. */
        linhas = wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" }))
          .sort((x, y) => L.acharCabecalho(y).n - L.acharCabecalho(x).n)[0];
      } else linhas = L.lerCsv(L.decodificar(buf));
      abrir(linhas, f.name);
    } catch (e) { $("erro").textContent = e.message; $("erro").hidden = false; }
    $("arquivo").value = "";
  }

  const usarExemplo = () => abrir(L.lerCsv(window.EXEMPLO_CSV), "Dados de exemplo");
  $("arquivo").onchange = e => receber(e.target.files[0]);
  $("exemplo").onclick = usarExemplo;
  const s = $("solta");
  s.ondragover = e => { e.preventDefault(); s.classList.add("sobre"); };
  s.ondragleave = () => s.classList.remove("sobre");
  s.ondrop = e => { e.preventDefault(); s.classList.remove("sobre"); receber(e.dataTransfer.files[0]); };
  /* Trocar arquivo limpa cliente e logo: evita mandar o relatório de um com o nome do outro. */
  $("recomecar").onclick = () => location.reload();
  $("campanhas").onchange = e => { e.target.checked ? marcadas.add(e.target.value) : marcadas.delete(e.target.value); rotuloTodas(); configurar(); desenhar(); };
  $("todas").onclick = () => { const v = visiveis(), cheio = cheios(v); v.forEach(g => cheio ? marcadas.delete(g.nome) : marcadas.add(g.nome)); tudo(); };
  $("fontes").onchange = e => { e.target.checked ? foraLead.delete(e.target.value) : foraLead.add(e.target.value); configurar(); desenhar(); };
  $("busca").oninput = listar;
  $("funis").onchange = e => {
    if (e.target.tagName === "SELECT") { cfg[e.target.dataset.t] = e.target.value; configurar(); }
    else { const f = foraEtapa[e.target.closest(".cfg").dataset.m]; e.target.checked ? f.delete(e.target.value) : f.add(e.target.value); }
    desenhar();
  };
  let t; $("cliente").oninput = $("comentario").oninput = () => { clearTimeout(t); t = setTimeout(desenhar, 150); };
  /* Lê o arquivo de logo escolhido; devolve null e avisa se não abrir. */
  async function lerImagem(e, aviso) {
    const f = e.target.files[0]; e.target.value = ""; $(aviso).hidden = true;
    if (!f) return null;
    const u = URL.createObjectURL(f);
    try { return await Tema.lerLogo(u, f.type === "image/svg+xml"); }
    catch (x) { $(aviso).textContent = x.message; $(aviso).hidden = false; return null; }
    finally { URL.revokeObjectURL(u); }
  }
  function mostrarLogos() {
    const t = tema(), ver = (id, l, fundo) => { $(id).innerHTML = l ? htmlLogo(l, fundo, "") : ""; $(id).style.background = fundo; };
    ver("ver-logo", assinatura(t, t.capa), t.capa); ver("ver-cliente", logo, t.capa);
    $("tirar-logo").hidden = !marca.logo; $("tirar-cliente").hidden = $("ver-cliente").hidden = !logo;
    $("cor-p").value = t.principal; $("cor-d").value = t.destaque;
    $("cores-logo").hidden = !(marca.logo && marca.logo.cores); $("cores-padrao").hidden = !marca.principal && !marca.destaque;
  }
  function guardar() {
    $("erro-marca").hidden = true;
    try { localStorage.setItem("relatorio_marca", JSON.stringify(marca)); }
    catch (e) { $("erro-marca").textContent = "O navegador não deixou guardar. A sua marca vale só até fechar a página."; $("erro-marca").hidden = false; }
    mostrarLogos(); desenhar();
  }
  $("minha-logo").onchange = async e => { const l = await lerImagem(e, "erro-marca"); if (l) { marca.logo = l; guardar(); } };
  $("tirar-logo").onclick = () => { marca.logo = null; guardar(); };
  $("cor-p").oninput = $("cor-d").oninput = () => { marca.principal = $("cor-p").value; marca.destaque = $("cor-d").value; clearTimeout(t); t = setTimeout(guardar, 80); };
  $("cores-logo").onclick = () => { [marca.principal, marca.destaque] = marca.logo.cores; guardar(); };
  $("cores-padrao").onclick = () => { marca.principal = marca.destaque = null; guardar(); };
  $("logo").onchange = async e => { const l = await lerImagem(e, "erro-cliente"); if (l) { logo = l; mostrarLogos(); desenhar(); } };
  $("tirar-cliente").onclick = () => { logo = null; mostrarLogos(); desenhar(); };
  $("pdf").onclick = () => {
    clearTimeout(t); desenhar(); const antes = document.title;
    document.title = nomeArquivo(); window.print(); document.title = antes;
  };
  $("m-ctr").oninput = $("m-conexao").oninput = $("m-pagina").oninput = desenhar;

  /* O logotipo padrão é SVG; o PowerPoint recebe PNG. */
  const emPng = async l => l && l.proprio ? Object.assign(await Tema.lerLogo(l.src, true), { proprio: true }) : l;
  $("pptx").onclick = async () => {
    const b = $("pptx"), rotulo = b.textContent; b.disabled = true; b.textContent = "Gerando os slides"; $("erro-slides").hidden = true;
    try {
      const falha = "O gerador de slides não carregou. Atualize a página e tente de novo.";
      await script("vendor/pptxgen.bundle.js", falha); await script("slides.js", falha);
      const t = tema(), [capa, miolo, cliente] = await Promise.all([assinatura(t, t.capa), assinatura(t, t.papel), logo].map(emPng));
      await Slides.gerar(modelo(), t, { capa, miolo, cliente }).writeFile({ fileName: nomeArquivo() + ".pptx" });
    } catch (e) { $("erro-slides").textContent = e.message; $("erro-slides").hidden = false; }
    b.textContent = rotulo; b.disabled = false;
  };

  carregar(L.lerCsv(window.EXEMPLO_CSV), "Exemplo"); $("cliente").value = "Escola Exemplo"; relatorio($("mini")); $("cliente").value = "";
  mostrarLogos();
  /* Na página inicial, cada bolinha mostra o mesmo relatório com outra marca. */
  $("provar").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    const [p, d] = (b.dataset.c || "").split(","), t = p ? Tema.criar(p, d) : tema();
    vestir($("mini"), t); for (const x of $("provar").children) x.setAttribute("aria-pressed", x === b);
    $("mini").querySelector(".assin").innerHTML = p ? `<strong>${b.dataset.n}</strong>` : htmlLogo(assinatura(t, t.capa), t.capa, "");
  };
  if (location.hash === "#exemplo") usarExemplo();
})();
