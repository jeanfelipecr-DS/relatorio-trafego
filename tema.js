/* Visual do relatório: duas cores escolhidas viram todos os tons, com contraste conferido.
   A folha, os gráficos e os slides leem o mesmo tema. */
(function (raiz) {
  "use strict";
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  const mistura = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lumDe = c => { const [r, g, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const lum = h => lumDe(rgb(h));
  const razao = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const contraste = (a, b) => razao(lum(a), lum(b));
  /* Anda até o preto ou o branco, o que estiver mais longe do fundo, só o quanto o contraste pede. */
  function garantir(cor, fundo, min) {
    const alvo = contraste("#000000", fundo) > contraste("#FFFFFF", fundo) ? "#000000" : "#FFFFFF";
    for (let t = 0; t < 1; t += .04) { const c = mistura(cor, alvo, t); if (contraste(c, fundo) >= min) return c; }
    return alvo;
  }
  const legivel = (fundo, claro, escuro) => contraste(claro, fundo) >= contraste(escuro, fundo) ? claro : escuro;

  /* Identidade do Jean: ouro só no escuro, ouro fosco no claro. */
  const PADRAO = { principal: "#16140F", destaque: "#D4AF37", capa: "#16140F", sobreCapa: "#F7F4EE", apoioCapa: "#B9B1A2", acentoCapa: "#D4AF37", bloco: "#2A2722", papel: "#F7F4EE", faixa: "#ECE5D6", linha: "#E3DBCB", texto: "#16140F", apoio: "#5E574B", forma: "#16140F", sobreForma: "#F7F4EE", acento: "#A9842A", sobreAcento: "#16140F" };

  function criar(principal, destaque) {
    if (!principal && !destaque) return PADRAO;
    const P = (principal || PADRAO.principal).toUpperCase(), D = (destaque || PADRAO.destaque).toUpperCase();
    if (P === PADRAO.principal && D === PADRAO.destaque) return PADRAO;
    const papel = mistura("#FFFFFF", P, .045), faixa = mistura("#FFFFFF", P, .13);
    const texto = garantir(P, papel, 9), sobreCapa = legivel(P, "#FFFFFF", garantir(garantir(P, "#FFFFFF", 14), P, 4.5));
    /* Cor clara demais vira tom sujo se escurecida: nas formas entra o texto escuro da mesma família. */
    const forma = contraste(P, "#FFFFFF") < 2 ? texto : garantir(P, "#FFFFFF", 3), acento = garantir(D, "#FFFFFF", 3);
    return {
      principal: P, destaque: D, capa: P, sobreCapa, apoioCapa: garantir(mistura(sobreCapa, P, .28), P, 4.5), acentoCapa: garantir(D, P, 3), bloco: mistura(P, sobreCapa, .1),
      papel, faixa, linha: mistura("#FFFFFF", P, .17), texto, apoio: garantir(mistura(texto, "#FFFFFF", .32), faixa, 4.5),
      forma, sobreForma: legivel(forma, "#FFFFFF", "#111111"), acento, sobreAcento: legivel(acento, "#FFFFFF", "#111111")
    };
  }

  /* Bloco do funil com cantos arredondados, centrado em "larg". Serve ao SVG da folha e à forma nativa do slide. */
  function trapezio(larg, topo, base, alt, r) {
    const c = larg / 2, v = [[c - topo / 2, 0], [c + topo / 2, 0], [c + base / 2, alt], [c - base / 2, alt]], pts = [];
    v.forEach((p, i) => {
      const rumo = q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * r / d, p[1] + (q[1] - p[1]) * r / d]; };
      pts.push({ de: rumo(v[(i + 3) % 4]), canto: p, ate: rumo(v[(i + 1) % 4]) });
    });
    return pts;
  }

  /* O logotipo vai em texto: aberto por duplo clique, o navegador não deixa converter um SVG lido do disco. */
  const LOGOTIPO = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='-64.5 -780 4737 1001.5' width='4737' height='1002' role='img' aria-label='Jean Felipe'><path d='M-14.0 221.5Q-27.0 221.5 -41.0 220.1Q-55.0 218.7 -64.5 216.7V103.5Q-46.5 106.5 -28.5 106.5Q14.0 106.5 37.2 86.7Q60.5 67.0 60.5 27.5V-543.5H191.7V27.5Q191.7 89.2 166.6 132.8Q141.5 176.5 95.2 199.0Q49.0 221.5 -14.0 221.5Z M555.7 12.0Q471.7 12.0 408.6 -26.0Q345.5 -64.0 310.5 -128.7Q275.5 -193.5 275.5 -273.0Q275.5 -354.7 311.3 -418.3Q347.2 -482.0 408.3 -518.7Q469.5 -555.5 546.2 -555.5Q609.5 -555.5 658.3 -534.7Q707.2 -514.0 741.1 -477.1Q775.0 -440.2 792.7 -392.5Q810.5 -344.7 810.5 -290.0Q810.5 -275.5 809.1 -260.7Q807.7 -246.0 804.2 -234.5H384.2V-334.5H729.7L667.5 -288.0Q677.2 -334.0 663.6 -370.0Q650.0 -406.0 619.3 -427.0Q588.7 -448.0 546.2 -448.0Q504.5 -448.0 472.8 -427.2Q441.2 -406.5 424.7 -367.1Q408.2 -327.7 411.7 -272.0Q407.5 -221.5 425.1 -183.3Q442.7 -145.2 477.1 -124.1Q511.5 -103.0 557.2 -103.0Q602.0 -103.0 633.3 -122.0Q664.7 -141.0 683.0 -172.5L789.0 -121.2Q773.0 -82.2 738.8 -52.1Q704.7 -22.0 658.1 -5.0Q611.5 12.0 555.7 12.0Z M1058.0 12.0Q1001.0 12.0 958.7 -7.1Q916.5 -26.2 893.5 -61.3Q870.5 -96.5 870.5 -144.2Q870.5 -189.2 890.7 -224.5Q911.0 -259.7 953.1 -283.7Q995.2 -307.7 1058.7 -317.7L1236.5 -346.7V-247.2L1083.5 -220.5Q1045.0 -213.5 1025.8 -195.8Q1006.7 -178.2 1006.7 -148.7Q1006.7 -121.0 1028.1 -104.2Q1049.5 -87.5 1081.7 -87.5Q1123.2 -87.5 1154.5 -105.3Q1185.7 -123.2 1203.1 -153.8Q1220.5 -184.5 1220.5 -221.5V-362.0Q1220.5 -397.2 1193.3 -420.5Q1166.2 -443.7 1120.7 -443.7Q1078.5 -443.7 1046.3 -421.1Q1014.2 -398.5 999.2 -361.7L892.2 -413.7Q908.0 -456.7 942.3 -488.5Q976.7 -520.2 1024.0 -537.8Q1071.2 -555.5 1126.0 -555.5Q1192.5 -555.5 1243.6 -531.0Q1294.7 -506.5 1323.2 -463.0Q1351.7 -419.5 1351.7 -362.0V0.0H1228.0V-92.7L1256.2 -94.5Q1234.7 -60.0 1205.6 -36.2Q1176.5 -12.5 1139.6 -0.2Q1102.7 12.0 1058.0 12.0Z M1457.5 0.0V-543.5H1581.2V-436.5L1571.0 -455.5Q1590.2 -505.2 1633.5 -530.3Q1676.7 -555.5 1734.5 -555.5Q1795.2 -555.5 1841.5 -529.5Q1887.7 -503.5 1913.8 -457.2Q1940.0 -411.0 1940.0 -350.0V0.0H1808.7V-319.0Q1808.7 -355.2 1795.0 -381.0Q1781.2 -406.7 1756.4 -421.1Q1731.6 -435.5 1699.3 -435.5Q1667.0 -435.5 1641.7 -421.1Q1616.5 -406.7 1602.6 -380.8Q1588.7 -355.0 1588.7 -319.0V0.0Z M2147.5 0.0V-473.5H2039.5V-531.0H2147.5V-581.5Q2147.5 -637.5 2170.2 -676.7Q2193.0 -716.0 2231.7 -736.5Q2270.5 -757.0 2318.0 -757.0Q2329.0 -757.0 2340.5 -755.5Q2352.0 -754.0 2359.5 -752.0V-697.5Q2352.0 -699.5 2341.0 -700.0Q2330.0 -700.5 2323.5 -700.5Q2271.5 -700.5 2239.5 -671.2Q2207.5 -642.0 2207.5 -581.5V-531.0H2339.5V-473.5H2207.5V0.0Z M2696.0 12.0Q2621.0 12.0 2560.7 -24.5Q2500.5 -61.0 2465.5 -124.2Q2430.5 -187.5 2430.5 -266.5Q2430.5 -346.0 2464.5 -408.5Q2498.5 -471.0 2556.5 -507.0Q2614.5 -543.0 2687.0 -543.0Q2741.5 -543.0 2786.2 -522.7Q2831.0 -502.5 2863.2 -467.2Q2895.5 -432.0 2913.0 -386.5Q2930.5 -341.0 2930.5 -290.5Q2930.5 -280.5 2929.7 -269.7Q2929.0 -259.0 2927.0 -247.0H2466.0V-302.0H2892.5L2866.0 -280.5Q2872.0 -339.0 2848.7 -385.5Q2825.5 -432.0 2783.0 -459.5Q2740.5 -487.0 2687.0 -487.0Q2632.5 -487.0 2587.5 -458.5Q2542.5 -430.0 2516.5 -380.5Q2490.5 -331.0 2493.0 -266.0Q2490.5 -201.0 2517.7 -150.7Q2545.0 -100.5 2592.0 -72.2Q2639.0 -44.0 2696.0 -44.0Q2754.0 -44.0 2797.0 -71.5Q2840.0 -99.0 2866.5 -144.5L2917.5 -117.5Q2900.0 -80.5 2867.0 -51.0Q2834.0 -21.5 2790.5 -4.7Q2747.0 12.0 2696.0 12.0Z M3073.5 0.0V-757.0H3133.5V0.0Z M3298.5 0.0V-531.0H3358.5V0.0ZM3298.5 -635.0V-745.0H3358.5V-635.0Z M3523.5 200.0V-531.0H3583.5V-396.5L3573.5 -415.5Q3604.0 -473.5 3660.3 -508.2Q3716.7 -543.0 3789.5 -543.0Q3864.7 -543.0 3923.6 -506.7Q3982.5 -470.5 4016.7 -407.7Q4051.0 -345.0 4051.0 -265.2Q4051.0 -186.5 4016.7 -123.7Q3982.5 -61.0 3923.6 -24.5Q3864.7 12.0 3789.5 12.0Q3717.0 12.0 3659.5 -23.5Q3602.0 -59.0 3573.5 -120.5L3583.5 -134.5V200.0ZM3787.5 -48.0Q3844.8 -48.0 3889.9 -76.5Q3935.0 -105.1 3961.0 -154.3Q3987.0 -203.5 3987.0 -265.5Q3987.0 -328.2 3961.0 -377.1Q3935.0 -426.0 3889.9 -454.5Q3844.9 -483.0 3787.7 -483.0Q3730.5 -483.0 3684.5 -454.5Q3638.5 -426.0 3611.7 -377.0Q3585.0 -328.0 3585.0 -265.7Q3585.0 -203.5 3611.7 -154.2Q3638.5 -105.0 3684.4 -76.5Q3730.4 -48.0 3787.5 -48.0Z M4438.0 12.0Q4363.0 12.0 4302.7 -24.5Q4242.5 -61.0 4207.5 -124.2Q4172.5 -187.5 4172.5 -266.5Q4172.5 -346.0 4206.5 -408.5Q4240.5 -471.0 4298.5 -507.0Q4356.5 -543.0 4429.0 -543.0Q4483.5 -543.0 4528.2 -522.7Q4573.0 -502.5 4605.2 -467.2Q4637.5 -432.0 4655.0 -386.5Q4672.5 -341.0 4672.5 -290.5Q4672.5 -280.5 4671.7 -269.7Q4671.0 -259.0 4669.0 -247.0H4208.0V-302.0H4634.5L4608.0 -280.5Q4614.0 -339.0 4590.7 -385.5Q4567.5 -432.0 4525.0 -459.5Q4482.5 -487.0 4429.0 -487.0Q4374.5 -487.0 4329.5 -458.5Q4284.5 -430.0 4258.5 -380.5Q4232.5 -331.0 4235.0 -266.0Q4232.5 -201.0 4259.7 -150.7Q4287.0 -100.5 4334.0 -72.2Q4381.0 -44.0 4438.0 -44.0Q4496.0 -44.0 4539.0 -71.5Q4582.0 -99.0 4608.5 -144.5L4659.5 -117.5Q4642.0 -80.5 4609.0 -51.0Q4576.0 -21.5 4532.5 -4.7Q4489.0 12.0 4438.0 12.0Z' fill='#F7F4EE'/><path d='M78 -780 H174.2 A39.3 39.3 0 0 1 213.6 -740.6 V-644.3 A39.3 39.3 0 0 1 174.2 -605 H78 A39.3 39.3 0 0 1 38.6 -644.3 V-740.6 A39.3 39.3 0 0 1 78 -780 Z' fill='#D4AF37'/></svg>";
  const logotipo = (letra, dado) => ({ src: "data:image/svg+xml," + encodeURIComponent(LOGOTIPO.replaceAll("#F7F4EE", letra).replaceAll("#D4AF37", dado)), w: 4737, h: 1002, proprio: true });

  /* Lê o logo uma vez: PNG (o PowerPoint não aceita WebP), cor da borda, claridade e cores principais. */
  function lerLogo(src, svg) {
    return new Promise((ok, no) => {
      const i = new Image();
      i.onerror = () => no(new Error("O logo não abriu. Troque o arquivo por PNG ou JPG."));
      i.onload = () => {
        const w0 = i.naturalWidth || 400, h0 = i.naturalHeight || 200, m = 900 / Math.max(w0, h0), k = svg ? m : Math.min(1, m);
        const c = document.createElement("canvas"), w = c.width = Math.max(1, Math.round(w0 * k)), h = c.height = Math.max(1, Math.round(h0 * k));
        const x = c.getContext("2d"); x.drawImage(i, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data; let e = w, t = h, r = -1, b = -1;
        for (let n = 0; n < w * h; n++) if (d[n * 4 + 3] > 12) { const px = n % w, py = (n - px) / w; e = Math.min(e, px); r = Math.max(r, px); t = Math.min(t, py); b = py; }
        if (r < 0) return no(new Error("O logo está vazio. Troque o arquivo por outro PNG ou JPG."));
        /* Tira a sobra transparente em volta, senão o logo sai pequeno e desalinhado. */
        const lw = r - e + 1, lh = b - t + 1, corte = x.getImageData(e, t, lw, lh);
        c.width = lw; c.height = lh; x.putImageData(corte, 0, 0);
        ok(Object.assign({ src: c.toDataURL("image/png"), w: lw, h: lh }, analisar(corte.data, lw, lh)));
      };
      i.src = src;
    });
  }
  function analisar(d, w, h) {
    const lums = [], cont = new Map(), passo = Math.max(1, Math.floor(w * h / 20000));
    let vazios = 0, total = 0;
    for (let n = 0; n < w * h; n += passo) {
      total++; const c = [d[n * 4], d[n * 4 + 1], d[n * 4 + 2]];
      if (d[n * 4 + 3] < 160) { vazios++; continue; }
      if (total % 20 === 0 || lums.length < 60) lums.push(+lumDe(c).toFixed(3));
      const k = c.map(v => v >> 4).join(), g = cont.get(k) || [0, 0, 0, 0];
      g[0]++; c.forEach((v, j) => g[j + 1] += v); cont.set(k, g);
    }
    const canto = [0, w - 1, (h - 1) * w, h * w - 1].every(n => d[n * 4 + 3] > 250) && vazios < total * .02;
    const cores = [...cont.values()].map(g => ({ n: g[0], c: g.slice(1).map(v => v / g[0]) })).sort((a, b) => b.n - a.n);
    const vivo = c => Math.max(...c) - Math.min(...c) > 45, longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])) > 90;
    const min = (total - vazios) * .01, vivas = cores.filter(c => c.n > min && vivo(c.c)), escura = cores.find(c => c.n > min && !vivo(c.c) && lumDe(c.c) < .12);
    const um = vivas[0], dois = um && vivas.find(c => longe(c.c, um.c));
    let par = null;
    if (um) {
      const a = [um, dois || escura].filter(Boolean).map(c => hex(c.c)).sort((p, q) => lum(p) - lum(q));
      par = a.length > 1 ? a : contraste(a[0], "#FFFFFF") >= 3 ? [a[0], a[0]] : ["#1C1C1C", a[0]];
    } else if (escura) par = [hex(escura.c), hex(escura.c)];
    return { lums, borda: canto ? hex([d[0], d[1], d[2]]) : null, cores: par };
  }
  /* Logo que some no fundo ganha uma placa atrás; o que já aparece vai direto. */
  function placa(logo, fundo) {
    if (logo.proprio) return null;
    if (logo.borda) return logo.borda;
    const ve = f => logo.lums.filter(l => razao(l, lum(f)) >= 2).length / (logo.lums.length || 1);
    return ve(fundo) >= .85 ? null : ve("#FFFFFF") >= Math.min(.85, ve("#16140F")) ? "#FFFFFF" : "#16140F";
  }

  const T = { criar, PADRAO, contraste, trapezio, logotipo, lerLogo, analisar, placa };
  if (typeof module !== "undefined") module.exports = T; else raiz.Tema = T;
})(typeof window === "undefined" ? globalThis : window);
