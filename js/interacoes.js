// Interações do redesign: eclipse de entrada, nome que reage ao rato, frase que
// acende com o scroll, palavras que se tocam, constelação de skills, lista de projetos,
// percurso, rodapé com lanterna, cursor, botões magnéticos e modo efeitos (ESC).
(function () {
  "use strict";
  var D = document.documentElement,
    calmo = matchMedia("(prefers-reduced-motion: reduce)").matches,
    fino = matchMedia("(hover:hover) and (pointer:fine)").matches;
  function $(s, c) {
    return (c || document).querySelector(s);
  }
  function $$(s, c) {
    return [].slice.call((c || document).querySelectorAll(s));
  }
  function tr(k, alt) {
    var v = window.PF ? window.PF.t(k) : undefined;
    return v === undefined ? alt : v;
  }
  function limitar(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }
  // desempenho: as medidas dos blocos só mudam com scroll, resize ou mudanças de layout;
  // guardam-se aqui em vez de se medir tudo em cada imagem (cada medida obrigava o browser a recalcular a página)
  var GEO = new Map(),
    GV = 0;
  function invalidar() {
    GEO.clear();
    GV++;
  }
  addEventListener("scroll", invalidar, { passive: true });
  addEventListener("resize", invalidar);
  setInterval(invalidar, 700);
  function ret(el) {
    var r = GEO.get(el);
    if (!r) {
      r = el.getBoundingClientRect();
      GEO.set(el, r);
    }
    return r;
  }
  function visivel(el, margem) {
    var r = ret(el);
    margem = margem || 0;
    return r.bottom > -margem && r.top < innerHeight + margem;
  }

  // efeitos que seguem o rato desligados (cometa, letras que fogem, botões magnéticos,
  // pré-visualização, lanterna, paralaxe, estrelas ao clicar). Para voltar a ligar: RATO = true
  var RATO = false;
  // posição do rato (partilhada por tudo)
  var mx = innerWidth / 2,
    my = innerHeight / 2;
  addEventListener(
    "pointermove",
    function (e) {
      mx = e.clientX;
      my = e.clientY;
    },
    { passive: true },
  );

  // um só ciclo de animação para tudo
  var tarefas = [];
  function cadaFrame(fn) {
    tarefas.push(fn);
  }
  (function ciclo(ts) {
    for (var i = 0; i < tarefas.length; i++) tarefas[i](ts);
    requestAnimationFrame(ciclo);
  })(performance.now());

  // quando a língua muda, o main.js reescreve os textos: refazemos o que partimos em palavras
  var aoMudarLingua = [];
  $$(".lang button").forEach(function (b) {
    b.addEventListener("click", function () {
      aoMudarLingua.forEach(function (f) {
        f();
      });
    });
  });

  // adiciona "in" quando o elemento aparece no ecrã
  function quandoAparece(els, fn, limiar) {
    if (!("IntersectionObserver" in window) || calmo) {
      els.forEach(fn);
      return;
    }
    var io = new IntersectionObserver(
      function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            fn(e.target);
            io.unobserve(e.target);
          }
        });
      },
      { threshold: limiar || 0.25 },
    );
    els.forEach(function (el) {
      io.observe(el);
    });
  }

  /* =========================================================
     1. Eclipse de entrada (só na 1.ª visita da sessão)
     ========================================================= */
  var introFeita = Promise.resolve(); // (a loading page do eclipse foi retirada)

  /* =========================================================
     2. O nome: letras que sobem na entrada e fogem do rato
     ========================================================= */
  var nome = $(".nome"),
    letras = [];
  if (nome) {
    var texto = nome.textContent.replace(/\s+/g, " ").trim(),
      palavras = texto.split(" "),
      n = 0;
    nome.setAttribute("aria-label", texto);
    nome.textContent = "";
    palavras.forEach(function (p, wi) {
      var w = document.createElement("span");
      w.className = "w";
      w.setAttribute("aria-hidden", "true");
      p.split("").forEach(function (c) {
        var s = document.createElement("span");
        s.className = "ch";
        s.style.setProperty("--i", n++);
        s.textContent = c;
        w.appendChild(s);
        letras.push({ el: s, x: 0, y: 0, s: 1, g: 0 });
      });
      nome.appendChild(w);
      if (wi < palavras.length - 1) nome.appendChild(document.createTextNode(" "));
    });
    introFeita.then(function () {
      requestAnimationFrame(function () {
        nome.classList.add("ja");
        setTimeout(function () {
          nome.classList.add("vivo");
        }, calmo ? 0 : 1500);
      });
    });
    // as letras do nome voltam a fugir do rato (só aqui; os outros efeitos do rato continuam desligados)
    if (fino && !calmo) {
      var baseV = -1;
      cadaFrame(function () {
        if (!nome.classList.contains("vivo") || !visivel(nome)) return;
        var R = Math.max(150, innerWidth * 0.13);
        // centro de cada letra sem o desvio: medido de uma vez, só quando a página mexeu
        if (baseV !== GV) {
          baseV = GV;
          letras.forEach(function (c) {
            var r = c.el.getBoundingClientRect();
            c.bx = r.left + r.width / 2 - c.x;
            c.by = r.top + r.height / 2 - c.y;
          });
        }
        letras.forEach(function (c) {
          var cx = c.bx,
            cy = c.by,
            dx = mx - cx,
            dy = my - cy,
            d = Math.hypot(dx, dy) || 1,
            f = d < R ? 1 - d / R : 0;
          f = f * f * (3 - 2 * f);
          var tx = (-dx / d) * f * 22,
            ty = (-dy / d) * f * 22 - f * 10;
          var nx = c.x + (tx - c.x) * 0.14,
            ny = c.y + (ty - c.y) * 0.14,
            ns = c.s + (1 + f * 0.2 - c.s) * 0.14,
            ng = c.g + (f - c.g) * 0.14;
          // letra parada: não escreve nada
          if (Math.abs(nx - c.x) < 0.005 && Math.abs(ny - c.y) < 0.005 && Math.abs(ns - c.s) < 0.0005 && Math.abs(ng - c.g) < 0.0005) return;
          c.x = nx;
          c.y = ny;
          c.s = ns;
          c.g = ng;
          c.el.style.setProperty("--ax", c.x.toFixed(2) + "px");
          c.el.style.setProperty("--ay", c.y.toFixed(2) + "px");
          c.el.style.setProperty("--as", c.s.toFixed(3));
          // o brilho só é aplicado enquanto a letra está perto do rato (um filtro sempre ligado custava muito)
          c.el.style.filter = c.g > 0.01 ? "brightness(" + (1 + c.g * 0.6).toFixed(3) + ")" : "";
        });
      });
    }
  }

  /* =========================================================
     2b. Reflexo de luz nos olhos: copia a direção do olhar da íris
         (o CSS faz o reflexo andar só 40% — efeito de córnea)
     ========================================================= */
  var reflexos = $$(".olho-brilho").map(function (b) {
    var olhos = b.closest(".eyes");
    // as íris do mesmo olho (no contacto há duas: versão sol e versão lua)
    var cand = $$(".iris", olhos).filter(function (i) {
      return i.style.left === b.style.left;
    });
    return { el: b, olhos: olhos, cand: cand, x: "", y: "" };
  });
  if (reflexos.length && !calmo) {
    cadaFrame(function () {
      reflexos.forEach(function (o) {
        if (!visivel(o.olhos)) return;
        var iris = null,
          lua = D.getAttribute("data-tema") === "lua";
        for (var k = 0; k < o.cand.length; k++) {
          var cl = o.cand[k].classList;
          if (cl.contains("so-lua") ? lua : cl.contains("so-sol") ? !lua : true) {
            iris = o.cand[k];
            break;
          }
        }
        if (!iris) return;
        var x = iris.style.getPropertyValue("--dx") || "0",
          y = iris.style.getPropertyValue("--dy") || "0";
        if (x !== o.x) o.el.style.setProperty("--bx", (o.x = x));
        if (y !== o.y) o.el.style.setProperty("--by", (o.y = y));
      });
    });
  }

  /* =========================================================
     3. Títulos das secções sobem de uma máscara
     ========================================================= */
  quandoAparece(
    $$(".sec-head, h2.giant"),
    function (el) {
      el.classList.add("in");
    },
    0.3,
  );

  /* =========================================================
     4. A frase do "Sobre" acende palavra a palavra com o scroll
     ========================================================= */
  var frase = $(".statement");
  // texto todo branco; só estas palavras ficam a amarelo (cor do sol), em PT e em EN
  var DESTAQUES = [["programo"], ["gosto", "de"], ["web"], ["programming"], ["i", "like"]];
  function limpa(w) {
    return w.toLowerCase().replace(/[.,;:!?]+$/, "");
  }
  function partirFrase() {
    if (!frase) return;
    var ws = frase.textContent.trim().split(/\s+/),
      marca = ws.map(function () {
        return false;
      });
    DESTAQUES.forEach(function (d) {
      for (var i = 0; i + d.length <= ws.length; i++) {
        var ok = d.every(function (x, j) {
          return limpa(ws[i + j]) === x;
        });
        if (ok) for (var j = 0; j < d.length; j++) marca[i + j] = true;
      }
    });
    frase.textContent = "";
    ws.forEach(function (w, i) {
      var s = document.createElement("span");
      s.className = "w" + (marca[i] ? " dest" : "");
      s.textContent = w;
      frase.appendChild(s);
      if (i < ws.length - 1) frase.appendChild(document.createTextNode(" "));
    });
  }
  partirFrase();
  aoMudarLingua.push(partirFrase);

  /* =========================================================
     5. Contagem do ano nos números do "Sobre"
     ========================================================= */
  quandoAparece(
    $$("[data-count]"),
    function (el) {
      if (calmo) return;
      var fim = +el.dataset.count,
        ini = fim - 25,
        t0 = performance.now();
      (function conta(t) {
        var p = Math.min(1, (t - t0) / 1600),
          e = 1 - Math.pow(1 - p, 4);
        el.textContent = Math.round(ini + (fim - ini) * e);
        if (p < 1) requestAnimationFrame(conta);
      })(t0);
    },
    0.6,
  );

  /* =========================================================
     6. Marquee: acelera e muda de sentido com o scroll
     ========================================================= */
  // (a faixa que corria foi trocada por palavras que se tocam: não anima sozinha)
  var palavras = $("#palavras");
  if (palavras) {
    var FACTOS = {
      pt: {
        dica: "// toca numa palavra",
        fim: "// ✦ descobriste as 7 estrelas — obrigado por explorares!",
        cs: "C# — a minha primeira linguagem: comecei em 2025 com um RPG de consola.",
        net: ".NET — é onde vivem o NOX e o Caos Programado.",
        soft: "software — é o que mais me puxa. Web faço quando é preciso.",
        api: "APIs — a STAP tem uma API própria para guardar e servir os dados.",
        mongo: "MongoDB — a base de dados por trás do marketplace STAP.",
        games: "games — tenho um tower defense em Unity a caminho.",
        unity: "Unity — C# a sério, mas com física, níveis e inimigos.",
      },
      en: {
        dica: "// tap a word",
        fim: "// ✦ you found all 7 stars — thanks for exploring!",
        cs: "C# — my first language: I started in 2025 with a console RPG.",
        net: ".NET — home of NOX and Caos Programado.",
        soft: "software — what pulls me most. I do web when needed.",
        api: "APIs — STAP has its own API to store and serve its data.",
        mongo: "MongoDB — the database behind the STAP marketplace.",
        games: "games — I have a tower defense game in Unity on the way.",
        unity: "Unity — real C#, but with physics, levels and enemies.",
      },
    };
    var dicaEl = $(".palavras-dica", palavras),
      outEl = $(".palavras-out", palavras),
      txtEl = $(".txt", outEl),
      botoes = $$(".pw", palavras),
      vistas = {},
      atualF = null,
      escrever = null;
    function lingua() {
      return /^en/.test(D.getAttribute("lang") || "") ? "en" : "pt";
    }
    function dica() {
      var L = FACTOS[lingua()];
      var todas = Object.keys(vistas).length === botoes.length;
      dicaEl.textContent = todas ? L.fim : L.dica;
      dicaEl.classList.toggle("feito", todas);
    }
    // escreve a frase letra a letra (uma vez, ~1 s), como no terminal
    function mostrar(f, instantaneo) {
      var t = FACTOS[lingua()][f] || "";
      clearTimeout(escrever);
      if (calmo || instantaneo) {
        txtEl.textContent = t;
        outEl.classList.remove("a-escrever");
        return;
      }
      var i = 0;
      outEl.classList.add("a-escrever");
      (function passo() {
        i += 2;
        txtEl.textContent = t.slice(0, i);
        if (i < t.length) escrever = setTimeout(passo, 22);
        else outEl.classList.remove("a-escrever");
      })();
    }
    function faiscas(el) {
      if (calmo) return;
      var r = el.getBoundingClientRect(),
        cx = r.left + r.width / 2,
        cy = r.top + r.height / 2;
      for (var i = 0; i < 7; i++) {
        var ang = (Math.PI * 2 * i) / 7 + Math.random() * 0.5,
          d = 40 + Math.random() * 45;
        estrelinha(
          cx,
          cy,
          8 + Math.random() * 9,
          Math.random() < 0.6 ? "#f2c14e" : "#8fa6ff",
          [
            { transform: "translate(-50%,-50%) scale(.4)", opacity: 1 },
            {
              transform:
                "translate(calc(-50% + " + (Math.cos(ang) * d).toFixed(1) + "px),calc(-50% + " +
                (Math.sin(ang) * d).toFixed(1) + "px)) scale(1) rotate(120deg)",
              opacity: 0,
            },
          ],
          650 + Math.random() * 300,
        );
      }
    }
    botoes.forEach(function (b) {
      b.addEventListener("click", function () {
        var f = b.dataset.f;
        botoes.forEach(function (o) {
          o.classList.toggle("ativa", o === b);
        });
        b.classList.add("vista");
        b.classList.remove("salta");
        void b.offsetWidth;
        if (!calmo) b.classList.add("salta");
        vistas[f] = 1;
        atualF = f;
        mostrar(f);
        faiscas(b);
        dica();
      });
      b.addEventListener("animationend", function () {
        b.classList.remove("salta");
      });
    });
    dica();
    aoMudarLingua.push(function () {
      dica();
      if (atualF) mostrar(atualF, true);
    });
  }

  /* =========================================================
     7. Constelação das skills: estrelas que se arrastam,
        linhas com impulsos de luz, paralaxe com o rato
     ========================================================= */
  var ceu = $("#sky");
  if (ceu) {
    var svg = $(".sky-lines", ceu),
      NS = "http://www.w3.org/2000/svg";
    // [x%, y%] no computador e no telemóvel
    var POS = {
      html: [[9, 30], [14, 9]],
      css: [[20, 52], [40, 17]],
      figma: [[10, 75], [15, 27]],
      cs: [[44, 26], [24, 44]],
      net: [[56, 47], [56, 50]],
      vs: [[42, 70], [19, 63]],
      api: [[68, 32], [74, 37]],
      mongo: [[82, 50], [72, 66]],
      git: [[69, 78], [46, 79]],
      unity: [[31, 13], [72, 10]],
      cpp: [[93, 40], [86, 23]],
      bp: [[28, 88], [14, 91]],
      kt: [[93, 66], [66, 92]],
    };
    var LIG = [
      ["html", "css", "sol"],
      ["css", "figma", "sol"],
      ["figma", "html", "sol"],
      ["cs", "net"],
      ["net", "vs"],
      ["net", "api"],
      ["cs", "api"],
      ["api", "mongo"],
      ["mongo", "git"],
      ["git", "vs"],
      ["unity", "cs", "next"],
      ["cpp", "api", "next"],
      ["bp", "vs", "next"],
      ["kt", "git", "next"],
    ];
    var estrelas = {},
      linhas = [];
    $$(".star", ceu).forEach(function (el, i) {
      var k = el.dataset.k;
      el.style.setProperty("--d", i * 70 + "ms");
      estrelas[k] = {
        el: el,
        k: k,
        hx: 0,
        hy: 0,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        prof: 0.35 + ((i * 37) % 10) / 15,
        fase: i * 1.7,
        viz: [],
      };
    });
    LIG.forEach(function (l, i) {
      var a = estrelas[l[0]],
        b = estrelas[l[1]];
      if (!a || !b) return;
      var ln = document.createElementNS(NS, "line");
      ln.setAttribute("pathLength", "1");
      if (l[2]) ln.setAttribute("class", l[2]);
      ln.style.transitionDelay = l[2] === "next" ? "900ms" : 300 + i * 90 + "ms";
      svg.appendChild(ln);
      var pulso = null;
      if (l[2] !== "next") {
        pulso = document.createElementNS(NS, "circle");
        pulso.setAttribute("r", "2");
        if (l[2]) pulso.setAttribute("class", l[2]);
        svg.appendChild(pulso);
      }
      var o = { a: a, b: b, el: ln, pulso: pulso, off: (i * 0.37) % 1 };
      linhas.push(o);
      a.viz.push(o);
      b.viz.push(o);
    });

    var W = 0,
      H = 0,
      movel = false,
      ceuVisivel = false;
    function medir() {
      W = ceu.clientWidth;
      H = ceu.clientHeight;
      movel = W < 700;
      Object.keys(estrelas).forEach(function (k) {
        var s = estrelas[k],
          p = POS[k][movel ? 1 : 0];
        s.hx = (p[0] / 100) * W;
        s.hy = (p[1] / 100) * H;
        if (!s.x && !s.y) {
          s.x = s.hx;
          s.y = s.hy;
        }
        s.el.classList.toggle("left", p[0] > 72);
      });
    }
    medir();
    addEventListener("resize", medir);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        ceuVisivel = es[0].isIntersecting;
        if (ceuVisivel) ceu.classList.add("in");
      }).observe(ceu);
    } else {
      ceuVisivel = true;
      ceu.classList.add("in");
    }

    // destacar uma estrela e as suas ligações
    function acender(s, sim) {
      ceu.classList.toggle("focus", sim);
      // enche o "Sol" ou a "Lua" grande da constelação a que a estrela pertence
      if (s.el.classList.contains("sol")) ceu.classList.toggle("foco-sol", sim);
      if (s.el.classList.contains("lua")) ceu.classList.toggle("foco-lua", sim);
      s.el.classList.toggle("hot", sim);
      s.viz.forEach(function (l) {
        l.el.classList.toggle("hot", sim);
        (l.a === s ? l.b : l.a).el.classList.toggle("hot", sim);
      });
    }
    var agarrada = null,
      ox = 0,
      oy = 0;
    Object.keys(estrelas).forEach(function (k) {
      var s = estrelas[k];
      s.el.addEventListener("pointerenter", function () {
        if (!agarrada) acender(s, true);
      });
      s.el.addEventListener("pointerleave", function () {
        if (agarrada !== s) acender(s, false);
      });
      s.el.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        var r = ceu.getBoundingClientRect();
        agarrada = s;
        ox = e.clientX - r.left - s.x;
        oy = e.clientY - r.top - s.y;
        ceu.classList.add("drag");
        acender(s, true);
        try {
          e.target.setPointerCapture(e.pointerId);
        } catch (x) {}
      });
    });
    addEventListener("pointermove", function (e) {
      if (!agarrada) return;
      var r = ceu.getBoundingClientRect();
      agarrada.x = limitar(e.clientX - r.left - ox, 10, W - 10);
      agarrada.y = limitar(e.clientY - r.top - oy, 10, H - 10);
      agarrada.vx = agarrada.vy = 0;
    });
    function largar() {
      if (!agarrada) return;
      acender(agarrada, false);
      agarrada = null;
      ceu.classList.remove("drag");
    }
    addEventListener("pointerup", largar);
    addEventListener("pointercancel", largar);

    cadaFrame(function (ts) {
      if (!ceuVisivel || !W) return;
      var r = ret(ceu),
        rx = RATO && fino && !calmo ? (mx - (r.left + W / 2)) / W : 0,
        ry = RATO && fino && !calmo ? (my - (r.top + H / 2)) / H : 0;
      Object.keys(estrelas).forEach(function (k) {
        var s = estrelas[k];
        if (s !== agarrada) {
          var deriva = calmo ? 0 : 1,
            tx = s.hx - rx * 40 * s.prof + Math.sin(ts / 1700 + s.fase) * 5 * deriva,
            ty = s.hy - ry * 30 * s.prof + Math.cos(ts / 2100 + s.fase) * 5 * deriva;
          // mola: a estrela volta ao seu sítio com um pequeno balanço
          s.vx = (s.vx + (tx - s.x) * 0.06) * 0.84;
          s.vy = (s.vy + (ty - s.y) * 0.06) * 0.84;
          s.x += s.vx;
          s.y += s.vy;
        }
        s.el.style.setProperty("--x", s.x.toFixed(1) + "px");
        s.el.style.setProperty("--y", s.y.toFixed(1) + "px");
      });
      linhas.forEach(function (l) {
        l.el.setAttribute("x1", l.a.x.toFixed(1));
        l.el.setAttribute("y1", l.a.y.toFixed(1));
        l.el.setAttribute("x2", l.b.x.toFixed(1));
        l.el.setAttribute("y2", l.b.y.toFixed(1));
        if (l.pulso) {
          if (calmo) {
            l.pulso.setAttribute("r", "0");
            return;
          }
          var t = (ts / 2600 + l.off) % 1;
          l.pulso.setAttribute("cx", (l.a.x + (l.b.x - l.a.x) * t).toFixed(1));
          l.pulso.setAttribute("cy", (l.a.y + (l.b.y - l.a.y) * t).toFixed(1));
          l.pulso.setAttribute("opacity", Math.sin(t * Math.PI).toFixed(2));
        }
      });
    });
  }

  /* =========================================================
     8. Projetos: abrir/fechar, pré-visualização que segue o rato,
        texto que baralha e o céu que muda de cor
     ========================================================= */
  var SIMB = "!<>-_\\/[]{}=+*^?#01✦";
  function baralhar(el) {
    if (!el || el._a || calmo) return;
    var orig = el.textContent,
      f = 0,
      total = 16;
    el._a = true;
    (function passo() {
      var s = "";
      for (var i = 0; i < orig.length; i++)
        s += orig[i] === " " || i < (f / total) * orig.length ? orig[i] : SIMB[(Math.random() * SIMB.length) | 0];
      el.textContent = s;
      if (++f <= total) setTimeout(passo, 30);
      else {
        el.textContent = orig;
        el._a = false;
      }
    })();
  }

  var lavagem = document.createElement("div");
  lavagem.className = "wash";
  lavagem.setAttribute("aria-hidden", "true");
  document.body.insertBefore(lavagem, document.body.firstChild);

  var espreita = document.createElement("div");
  espreita.className = "peek";
  espreita.setAttribute("aria-hidden", "true");
  document.body.appendChild(espreita);
  var ex = mx,
    ey = my,
    er = 0,
    projAtual = null;
  function mostrarEspreita(p) {
    if (!RATO || !fino || $(".proj.open")) return esconderEspreita();
    if (projAtual !== p) {
      espreita.innerHTML = $(".win", p).outerHTML;
      espreita.dataset.tone = p.dataset.tone;
      projAtual = p;
    }
    espreita.classList.add("on");
    espreitaAte = Infinity;
  }
  var espreitaAte = 0;
  function esconderEspreita() {
    espreita.classList.remove("on");
    // continua a seguir o rato enquanto desaparece
    espreitaAte = performance.now() + 900;
  }
  if (fino) {
    cadaFrame(function () {
      if (!espreita.classList.contains("on") && performance.now() > espreitaAte) return;
      var nx = ex + (mx - ex) * 0.13,
        ny = ey + (my - ey) * 0.13;
      er += (limitar((nx - ex) * 0.6, -7, 7) - er) * 0.15;
      ex = nx;
      ey = ny;
      if (espreita._v !== GV || !espreita._w) {
        espreita._v = GV;
        espreita._w = espreita.offsetWidth;
        espreita._h = espreita.offsetHeight;
      }
      var w = espreita._w,
        h = espreita._h,
        x = ex + 40 + w > innerWidth ? ex - w - 40 : ex + 40;
      espreita.style.transform =
        "translate3d(" + x.toFixed(1) + "px," + (ey - h / 2).toFixed(1) + "px,0) rotate(" + er.toFixed(2) + "deg)";
    });
  }

  var projs = $$(".proj");
  function alturaTopo() {
    var h = $("header");
    return (h ? h.offsetHeight : 80) + 12;
  }
  function fechar(p) {
    p.classList.remove("open");
    $(".proj-row", p).setAttribute("aria-expanded", "false");
    $(".proj-body", p).setAttribute("inert", "");
  }
  // abre um projeto e leva o ecrã até ele (descontando o que fecha por cima)
  function abrirProj(p, focar) {
    var aberto = $(".proj.open"),
      encolhe = 0;
    if (aberto && aberto !== p && aberto.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING)
      encolhe = $(".proj-body", aberto).offsetHeight;
    var alvo = p.getBoundingClientRect().top + scrollY - encolhe - alturaTopo();
    projs.forEach(function (o) {
      if (o !== p) fechar(o);
    });
    p.classList.add("open");
    $(".proj-row", p).setAttribute("aria-expanded", "true");
    $(".proj-body", p).removeAttribute("inert");
    esconderEspreita();
    lavagem.dataset.tone = p.dataset.tone;
    lavagem.classList.add("on");
    if (Math.abs(alvo - scrollY) > 40) scrollTo({ top: alvo, behavior: calmo ? "auto" : "smooth" });
    if (focar) $(".proj-row", p).focus({ preventScroll: true });
  }
  projs.forEach(function (p, i) {
    var linha = $(".proj-row", p),
      nomeP = $(".name", p);
    linha.addEventListener("click", function () {
      if (p.classList.contains("open")) {
        fechar(p);
        lavagem.classList.remove("on");
        if (fino) mostrarEspreita(p);
      } else abrirProj(p);
      atualizarCursor(linha);
    });
    var seguinte = $(".case-next", p),
      fecha = $(".case-close", p);
    if (seguinte)
      seguinte.addEventListener("click", function () {
        abrirProj(projs[(i + 1) % projs.length], true);
      });
    if (fecha)
      fecha.addEventListener("click", function () {
        fechar(p);
        lavagem.classList.remove("on");
        linha.focus({ preventScroll: true });
        var t = p.getBoundingClientRect().top;
        if (t < 0) scrollTo({ top: t + scrollY - alturaTopo(), behavior: calmo ? "auto" : "smooth" });
      });
    linha.addEventListener("pointerenter", function () {
      baralhar(nomeP);
      mostrarEspreita(p);
      lavagem.dataset.tone = p.dataset.tone;
      lavagem.classList.add("on");
    });
    linha.addEventListener("pointerleave", function () {
      esconderEspreita();
      if (!p.classList.contains("open")) lavagem.classList.remove("on");
    });
  });

  /* =========================================================
     9. Percurso: a linha enche-se com o scroll e acende cada ano
     ========================================================= */
  var orbita = $("#orbit");
  if (orbita) {
    var itens = $$(".tl", orbita);
    if (calmo) {
      orbita.style.setProperty("--tp", 1);
      itens.forEach(function (it) {
        it.classList.add("lit");
      });
    } else {
      cadaFrame(function () {
        if (!visivel(orbita, 100)) return;
        if (orbita._v === GV) return; // nada mexeu desde a última vez
        orbita._v = GV;
        var r = ret(orbita),
          linhaY = innerHeight * 0.62;
        orbita.style.setProperty("--tp", limitar((linhaY - r.top) / r.height, 0, 1).toFixed(3));
        itens.forEach(function (it) {
          it.classList.toggle("lit", ret(it).top + 50 < linhaY);
        });
      });
    }
  }

  /* =========================================================
     10. Rodapé: uma lanterna acende o nome gigante
     ========================================================= */
  var palavra = $(".foot-word");
  if (RATO && palavra && fino) {
    var rAlvo = 0,
      rAt = 0,
      fx2 = 0,
      fy2 = 0;
    palavra.addEventListener("pointerenter", function () {
      rAlvo = Math.max(120, palavra.offsetHeight * 0.75);
    });
    palavra.addEventListener("pointerleave", function () {
      rAlvo = 0;
    });
    cadaFrame(function () {
      if (!visivel(palavra) || (rAlvo === 0 && rAt < 0.5)) return;
      var r = ret(palavra);
      rAt += (rAlvo - rAt) * 0.1;
      fx2 += (mx - r.left - fx2) * 0.18;
      fy2 += (my - r.top - fy2) * 0.18;
      palavra.style.setProperty("--r", rAt.toFixed(1) + "px");
      palavra.style.setProperty("--x", fx2.toFixed(1) + "px");
      palavra.style.setProperty("--y", fy2.toFixed(1) + "px");
    });
  }

  /* =========================================================
     11. Relógio de Portugal ao segundo
     ========================================================= */
  var relogio = $("#relogio");
  if (relogio) {
    var fmt = null;
    try {
      fmt = new Intl.DateTimeFormat("pt-PT", {
        timeZone: "Europe/Lisbon",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
    } catch (e) {}
    var tic = function () {
      relogio.textContent = fmt ? fmt.format(new Date()) : new Date().toLocaleTimeString();
    };
    tic();
    setInterval(tic, 1000);
  }

  /* =========================================================
     12. Texto que baralha no menu e no logo
     ========================================================= */
  if (fino) {
    $$("header nav a span, .logo b, .totop span").forEach(function (el) {
      var alvo = el.closest("a");
      alvo.addEventListener("pointerenter", function () {
        baralhar(el);
      });
    });
  }

  /* =========================================================
     13. Cursor: um cometa — estrela de 4 pontas que roda com
         o movimento, cauda de luz, e uma etiqueta pequena
     ========================================================= */
  var cometa = null,
    rotulo = null;
  function atualizarCursor(t) {
    if (!cometa || !t || !t.closest) return;
    var proj = t.closest(".proj-row"),
      estrela = t.closest(".star"),
      texto = t.closest("input, textarea"),
      link = t.closest("a, button, label");
    var txt = proj
      ? proj.getAttribute("aria-expanded") === "true"
        ? tr("cur_close", "fechar") + " ✕"
        : tr("cur_open", "abrir") + " ↗"
      : estrela
        ? tr("cur_drag", "arrasta") + " ✥"
        : "";
    rotulo.textContent = txt;
    D.classList.toggle("cur-label", !!txt);
    D.classList.toggle("cur-link", !!link || !!estrela);
    D.classList.toggle("cur-text", !!texto);
  }
  if (RATO && fino && !calmo) {
    cometa = document.createElement("div");
    cometa.className = "cur";
    cometa.setAttribute("aria-hidden", "true");
    cometa.innerHTML =
      '<div class="cur-star"><svg viewBox="0 0 24 24"><path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z"/></svg></div><span class="cur-tag"></span>';
    document.body.appendChild(cometa);
    rotulo = $(".cur-tag", cometa);
    var estrelaCur = $(".cur-star", cometa);
    // a cauda: pontos que seguem o anterior, cada vez mais pequenos
    var cauda = [];
    for (var ci = 0; ci < 10; ci++) {
      var pt = document.createElement("div"),
        tam = 6 - ci * 0.5;
      pt.className = "cur-tail";
      pt.setAttribute("aria-hidden", "true");
      pt.style.width = pt.style.height = tam + "px";
      pt.style.margin = -tam / 2 + "px 0 0 " + -tam / 2 + "px";
      pt.style.setProperty("--o", (0.6 - ci * 0.055).toFixed(2));
      document.body.appendChild(pt);
      cauda.push({ el: pt, x: mx, y: my });
    }
    var rot = 0,
      ux = mx,
      uy = my;
    var curParado = 0;
    cadaFrame(function () {
      var vel = Math.hypot(mx - ux, my - uy);
      // rato parado e cauda já recolhida: não há nada para redesenhar
      curParado = vel ? 0 : curParado + 1;
      ux = mx;
      uy = my;
      rot += 0.6 + Math.min(vel, 60) * 0.9;
      if (curParado > 40) {
        // só a estrela continua a rodar devagar
        estrelaCur.style.rotate = (rot % 360).toFixed(1) + "deg";
        return;
      }
      cometa.style.transform = "translate(" + mx + "px," + my + "px)";
      estrelaCur.style.rotate = (rot % 360).toFixed(1) + "deg";
      var px = mx,
        py = my;
      cauda.forEach(function (c) {
        c.x += (px - c.x) * 0.42;
        c.y += (py - c.y) * 0.42;
        c.el.style.transform = "translate(" + c.x.toFixed(1) + "px," + c.y.toFixed(1) + "px)";
        px = c.x;
        py = c.y;
      });
    });
    addEventListener("pointerover", function (e) {
      atualizarCursor(e.target);
    });
    addEventListener("pointerdown", function () {
      D.classList.add("cur-down");
    });
    addEventListener("pointerup", function () {
      D.classList.remove("cur-down");
    });
    addEventListener("pointermove", function () {
      D.classList.add("cur-on");
    }, { passive: true });
    document.addEventListener("pointerleave", function () {
      D.classList.remove("cur-on");
    });
  }

  /* =========================================================
     14. Botões magnéticos
     ========================================================= */
  if (RATO && fino && !calmo) {
    $$(".btn, .go a, .lang button, .scroll-cue b, .fx-btn").forEach(function (el) {
      el.classList.add("mag");
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect(),
          x = (e.clientX - (r.left + r.width / 2)) * 0.3,
          y = (e.clientY - (r.top + r.height / 2)) * 0.4;
        el.classList.add("mag-live");
        el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
      });
      el.addEventListener("pointerleave", function () {
        el.classList.remove("mag-live");
        el.style.transform = "";
      });
    });
  }

  /* =========================================================
     15. Modo efeitos (ESC ou botão): linhas de ecrã antigo,
         cores separadas e um rasto de estrelas atrás do rato
     ========================================================= */
  function estrelinha(x, y, tam, cor, frames, dur) {
    var s = document.createElement("span");
    s.className = "burst";
    s.textContent = "✦";
    s.setAttribute("aria-hidden", "true");
    s.style.left = x + "px";
    s.style.top = y + "px";
    s.style.fontSize = tam + "px";
    if (cor) s.style.color = cor;
    document.body.appendChild(s);
    s.animate(frames, { duration: dur, easing: "cubic-bezier(.16,1,.3,1)" }).onfinish = function () {
      s.remove();
    };
  }
  if (!calmo) {
    var botaoFx = document.createElement("button");
    botaoFx.type = "button";
    botaoFx.className = "fx-btn";
    botaoFx.setAttribute("aria-pressed", "false");
    botaoFx.innerHTML = "<kbd>esc</kbd><span></span>";
    document.body.appendChild(botaoFx);
    var fxLigado = false;
    var rotuloFx = function () {
      $("span", botaoFx).textContent = tr(fxLigado ? "fx_on" : "fx", fxLigado ? "efeitos ligados" : "efeitos");
    };
    var mudarFx = function (on) {
      fxLigado = on;
      D.classList.toggle("fx", on);
      botaoFx.setAttribute("aria-pressed", on);
      rotuloFx();
    };
    rotuloFx();
    aoMudarLingua.push(rotuloFx);
    botaoFx.addEventListener("click", function () {
      mudarFx(!fxLigado);
    });
    addEventListener("keydown", function (e) {
      if (e.key === "Escape") mudarFx(!fxLigado);
    });
    if (RATO && fino) {
      var ultimo = 0;
      addEventListener(
        "pointermove",
        function (e) {
          if (!fxLigado || performance.now() - ultimo < 40) return;
          ultimo = performance.now();
          estrelinha(
            e.clientX,
            e.clientY,
            8 + Math.random() * 8,
            Math.random() < 0.5 ? "#f2c14e" : "#8fa6ff",
            [
              { transform: "translate(-50%,-50%) scale(1)", opacity: 0.9 },
              { transform: "translate(-50%,calc(-50% + 34px)) scale(0)", opacity: 0 },
            ],
            900,
          );
        },
        { passive: true },
      );
    }

    /* 16. Clicar no céu (fora de botões e links) solta estrelas */
    addEventListener("pointerdown", function (e) {
      if (!RATO) return;
      if (e.button !== 0 || (e.target.closest && e.target.closest("a, button, input, textarea, label, .star, .proj")))
        return;
      for (var i = 0; i < 9; i++) {
        var ang = (Math.PI * 2 * i) / 9 + Math.random() * 0.6,
          d = 50 + Math.random() * 70;
        estrelinha(
          e.clientX,
          e.clientY,
          8 + Math.random() * 12,
          Math.random() < 0.5 ? "#f2c14e" : "#8fa6ff",
          [
            { transform: "translate(-50%,-50%) scale(1) rotate(0deg)", opacity: 1 },
            {
              transform:
                "translate(calc(-50% + " + (Math.cos(ang) * d).toFixed(1) + "px),calc(-50% + " +
                (Math.sin(ang) * d).toFixed(1) + "px)) scale(.2) rotate(180deg)",
              opacity: 0,
            },
          ],
          700 + Math.random() * 400,
        );
      }
    });
  }
})();
