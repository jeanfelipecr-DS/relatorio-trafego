/* Slides editáveis (.pptx): formas, tabelas e gráficos nativos. Recebe o mesmo modelo que desenha a folha.
   Letra de 16 pt para cima: o que não cabe vira outro slide. */
window.Slides = (function () {
  "use strict";
  /* Fonte que vem com o Office no Windows e no Mac: a Plus Jakarta não estaria na máquina do cliente. */
  const F = "Century Gothic", OK = ["DDF3E4", "146C36"], RUIM = ["FBE3E0", "A3271B"];
  const corta = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;

  /* Largura estimada na Century Gothic, em "em": serve para caber e para o sublinhado. */
  const larg = v => [...v].reduce((t, x) => t + (/[\d$]/.test(x) ? .57 : /[.,\s|\[\]()ilj-]/.test(x) ? .3 : /[A-ZÀ-Ú_]/.test(x) ? .7 : .58), 0);
  /* Corta o nome no que cabe em duas linhas de 16 pt, quebrando por palavra como o PowerPoint quebra. */
  function duasLinhas(s, pol) {
    const max = pol * 72 / 16 * .97, cabe = t => { let n = 1, x = 0; for (const q of t.split(/(?<=\s)/)) { const l = larg(q.trimEnd()); if (x && x + l > max) { n++; x = 0; } n += Math.max(0, Math.ceil(l / max) - 1); x += larg(q); } return n <= 2; };
    if (cabe(s)) return s;
    let k = s.length - 1; while (k > 1 && !cabe(s.slice(0, k).trimEnd() + "…")) k--;
    return s.slice(0, k).trimEnd() + "…";
  }

  function gerar(m, tema, logos) {
    const c = Object.fromEntries(Object.entries(tema).map(([k, v]) => [k, v.slice(1)])), T = c.texto, AP = c.apoio;
    const p = new PptxGenJS(); p.layout = "LAYOUT_WIDE"; p.title = [m.cliente, m.titulo].filter(Boolean).join(", "); p.theme = { headFontFace: F, bodyFontFace: F };
    const txt = (s, t, x, y, w, h, o) => s.addText(t, Object.assign({ x, y, w, h, fontFace: F, fontSize: 16, color: T, margin: 0, valign: "middle" }, o));
    const caixa = (s, x, y, w, h, cor, r) => s.addShape(p.ShapeType.roundRect, { x, y, w, h, rectRadius: r || .25, fill: { color: cor } });
    /* Encosta o logo à esquerda (x) ou à direita (x com dir) e põe placa só quando ele sumiria no fundo. */
    function por(s, l, fundo, x, y, lm, am, dir) {
      const k = Math.min(lm / l.w, am / l.h), w = l.w * k, h = l.h * k, pl = Tema.placa(l, fundo), px = pl ? .15 : 0, xi = dir ? x - w - px : x + px;
      if (pl) caixa(s, xi - px, y - .1, w + px * 2, h + .2, pl.slice(1), .1);
      s.addImage({ data: l.src, x: xi, y, w, h });
    }
    const novo = titulo => { const s = p.addSlide(); s.background = { color: c.papel }; txt(s, corta(titulo, 54), .6, .4, 9.6, .7, { fontSize: titulo.length > 42 ? 22 : 28, bold: true }); por(s, logos.miolo, tema.papel, 12.73, .56, 2, .38, true); return s; };
    const etiqueta = (s, t, x, y) => s.addText(t.txt, { shape: p.ShapeType.roundRect, rectRadius: .2, x, y, w: 1.8, h: .4, margin: 0, align: "center", valign: "middle", fontFace: F, fontSize: 16, bold: true, fill: { color: (t.ok ? OK : RUIM)[0] }, color: (t.ok ? OK : RUIM)[1] });
    /* Bloco do funil como forma nativa, com os mesmos cantos da folha. */
    function bloco(s, x, y, larg, l, h, cor, r) {
      const pts = [];
      Tema.trapezio(larg, larg * l.topo, larg * l.base, h, r).forEach((q, i) => pts.push(i ? { x: q.de[0], y: q.de[1] } : { x: q.de[0], y: q.de[1], moveTo: true }, { x: q.ate[0], y: q.ate[1], curve: { type: "quadratic", x1: q.canto[0], y1: q.canto[1] } }));
      s.addShape(p.ShapeType.custGeom, { x, y, w: larg, h, fill: { color: cor }, points: pts.concat({ close: true }) });
    }
    const corDe = l => l.fim ? c.acento : l.taxa ? c.faixa : c.forma;

    const capa = p.addSlide(), nome = m.cliente || m.titulo, fc = m.funis.find(f => f.linhas.length); capa.background = { color: c.capa };
    if (fc) { const e = 6.2 / fc.linhas.reduce((t, l) => t + l.alt + 3, -3); let y = .65; for (const l of fc.linhas) { bloco(capa, 8.5, y, 4.2, l, l.alt * e, l.fim ? c.acentoCapa : c.bloco, .1); y += (l.alt + 3) * e; } }
    por(capa, logos.capa, tema.capa, .9, .8, 3.2, .75);
    txt(capa, nome, .9, 2.2, 7.3, 2.2, { fontSize: nome.length > 40 ? 32 : nome.length > 22 ? 40 : 54, bold: true, color: c.sobreCapa, valign: "bottom" });
    txt(capa, (m.cliente ? m.titulo + "\n" : "") + m.quando, .9, 4.6, 7.3, .95, { fontSize: 22, color: c.apoioCapa, valign: "top" });
    if (logos.cliente) por(capa, logos.cliente, tema.capa, .9, 6.05, 2.6, .75);

    /* Mesmo desenho da folha: o que saiu e o que voltou no bloco escuro; o caminho até lá, embaixo. */
    const res = novo("Resumo do período"), topo = m.cartoes.filter(x => x.capa), base = m.cartoes.filter(x => !x.capa);
    const dupla = topo.length === 5 || topo.length === 7, nc = topo.length <= 4 ? topo.length : topo.length <= 6 ? 3 : 4, nl = Math.ceil((topo.length + dupla) / nc), hp = nl > 1 ? 3.55 : 3, hl = (hp - .4) / nl;
    caixa(res, .6, 1.35, 12.13, hp, c.capa);
    const cabe = Math.floor(Math.min(...topo.map(k => (11.5 / nc - .25) * 72 / larg(k.valor))));
    topo.forEach((k, i) => {
      const pos = i && dupla ? i + 1 : i, lc = 11.5 / nc, x = .95 + (pos % nc) * lc, y = 1.55 + Math.floor(pos / nc) * hl, w = lc * (!i && dupla ? 2 : 1) - .2;
      const fs = Math.min(nl === 1 ? 40 : 32, !i && dupla ? 99 : cabe), lt = Math.min(w, larg(k.valor) * fs / 72);
      const hv = fs / 72 * 1.25, yv = y + (hl - hv - .86) / 2 + .34;
      txt(res, k.nome, x, yv - .34, w, .32, { color: c.apoioCapa });
      txt(res, k.valor, x, yv, w, hv, { fontSize: fs, bold: true, color: c.sobreCapa });
      if (k.res) for (const d of [.02, .1]) res.addShape(p.ShapeType.roundRect, { x, y: yv + hv + d, w: lt, h: .035, rectRadius: .017, fill: { color: c.acentoCapa } });
      txt(res, k.pe, x, yv + hv + .2, w, .32, { color: c.apoioCapa });
    });
    const yb = 1.35 + hp + .2, hb = 1.5; caixa(res, .6, yb, 12.13, hb, "FFFFFF");
    base.forEach((k, i) => {
      const w = 11.5 / base.length, x = .95 + i * w;
      txt(res, k.nome, x, yb + .13, w - .2, .32, { color: AP }); txt(res, k.valor, x, yb + .45, w - .2, .5, { fontSize: 26, bold: true });
      if (k.meta) etiqueta(res, k.meta, x, yb + .98); else txt(res, k.pe, x, yb + 1, w - .2, .32, { color: AP });
    });
    if (m.notas.length) txt(res, m.notas.join(" "), .6, 6.65, 12.13, .6, { color: AP });

    if (m.comentario) txt(novo("Comentário"), m.comentario, .6, 1.5, 11, 5.4, { fontSize: m.comentario.length > 600 ? 18 : 22, valign: "top", lineSpacingMultiple: 1.15 });

    for (const f of m.funis) {
      if (!f.linhas.length) continue;
      const [princ] = f.tabelas, soTabela = f.secundario && princ && princ.linhas.length > 1;
      if (!soTabela) {
        const s = novo(f.nome), soma = f.linhas.reduce((t, l) => t + l.alt + 3, -3), e = Math.min(5.1 / soma, .0165), L = 5.4, X = 4.35; let y = 1.6;
        caixa(s, .6, 1.35, 12.13, soma * e + .5, "FFFFFF");
        for (const l of f.linhas) {
          const h = l.alt * e; bloco(s, X, y, L, l, h, corDe(l), l.taxa ? .07 : .11);
          txt(s, l.rotulo, .95, y, 3.3, h, { bold: !l.taxa, fontSize: l.taxa ? 16 : 18, color: l.taxa ? AP : T });
          txt(s, l.valor, X, y, L, h, { align: "center", bold: true, fontSize: l.taxa ? 16 : 24, color: l.fim ? c.sobreAcento : l.taxa ? T : c.sobreForma });
          if (l.meta) etiqueta(s, l.meta, 10, y + (h - .4) / 2); else if (l.extra) txt(s, l.extra, 10, y, 2.6, h, { color: AP });
          y += (l.alt + 3) * e;
        }
      }
      if (f.dias) {
        const s = novo("Linha do tempo: " + f.nome), poucos = f.dias.rotulos.length <= 8; caixa(s, .6, 1.35, 5.96, 5.55, "FFFFFF"); caixa(s, 6.77, 1.35, 5.96, 5.55, "FFFFFF");
        const base = { y: 2.15, h: 4.6, w: 5.6, catAxisLabelFontFace: F, valAxisLabelFontFace: F, catAxisLabelFontSize: 14, valAxisLabelFontSize: 14, catAxisLabelColor: AP, valAxisLabelColor: AP, valAxisHidden: poucos, valGridLine: poucos ? { style: "none" } : { color: c.linha, size: .5 }, catGridLine: { style: "none" }, valAxisMinVal: 0, valAxisLabelFormatCode: "#,##0", catAxisLabelFrequency: Math.ceil(f.dias.rotulos.length / 7), showLegend: false, showValue: poucos, dataLabelFontSize: 14, dataLabelFontFace: F, dataLabelColor: T };
        txt(s, `Investido por dia (${m.moeda})`, .9, 1.6, 5.4, .45, { fontSize: 18, bold: true });
        txt(s, `${f.dias.nome}, acumulado (${m.moeda})`, 7.07, 1.6, 5.4, .45, { fontSize: 18, bold: true });
        s.addChart(p.ChartType.bar, [{ name: "Investido", labels: f.dias.rotulos, values: f.dias.gasto }], Object.assign({}, base, { x: .78, chartColors: [c.forma], barGapWidthPct: 30, dataLabelFormatCode: "#,##0", dataLabelPosition: "outEnd" }));
        s.addChart(p.ChartType.line, [{ name: f.dias.nome, labels: f.dias.rotulos, values: f.dias.custo }], Object.assign({}, base, { x: 6.95, chartColors: [c.forma], lineSize: 3, lineDataSymbolSize: 8, lineDataSymbol: poucos ? "circle" : "none", dataLabelFormatCode: "#,##0.00", dataLabelPosition: "t" }));
      }
      /* Tabela de uma linha só repetiria o funil. */
      for (const t of f.tabelas) if (t.linhas.length > 1) {
        const pg = Math.ceil(t.linhas.length / 7), por = Math.ceil(t.linhas.length / pg), nc = t.cab.length - 1;
        /* Coluna do tamanho do maior número dela; o nome fica com o resto. */
        const todas = [...t.linhas, t.total || []], maior = (v, n) => Math.max(n, ...String(v || "").split(" ").map(x => x.length));
        let ws = t.cab.slice(1).map((c, j) => Math.max(1, .26 + .128 * todas.reduce((n, l) => Math.max(n, String(l[j + 1] || "").length), maior(c, 0))));
        const soma = ws.reduce((a, b) => a + b, 0), wn = Math.min(5.4, Math.max(2.9, 11.5 - soma)), k = (11.5 - wn) / soma; ws = ws.map(w => w * k);
        for (let i = 0; i < pg; i++) {
          const s = novo(`${t.titulo}: ${f.nome}${pg > 1 ? ` (${i + 1}/${pg})` : ""}`), ult = i === pg - 1;
          const cel = (l, o) => l.map((v, j) => ({ text: j ? v : duasLinhas(v, wn - .1), options: Object.assign({ align: j ? "right" : "left", valign: "middle", fontFace: F, fontSize: 16, color: T, margin: [2, j ? 0 : 6, 2, 0], border: [{ type: "none" }, { type: "none" }, { type: "solid", color: c.linha, pt: .75 }, { type: "none" }] }, o) }));
          const linhas = [cel(t.cab, { color: AP, valign: "bottom" }), ...t.linhas.slice(i * por, (i + 1) * por).map(l => cel(l))];
          if (ult && t.total) linhas.push(cel(t.total, { bold: true, border: [{ type: "solid", color: T, pt: 1.5 }, { type: "none" }, { type: "none" }, { type: "none" }] }));
          caixa(s, .6, 1.35, 12.13, linhas.length * .58 + .3, "FFFFFF");
          s.addTable(linhas, { x: .92, y: 1.45, w: 11.5, colW: [wn, ...ws], rowH: linhas.map(() => .58) });
        }
      }
    }
    return p;
  }
  return { gerar };
})();
