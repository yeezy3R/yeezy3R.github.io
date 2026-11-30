// Página de privacidade: mostra o texto na língua escolhida (a mesma do portfólio)
// e troca entre PT e EN com os botões do topo.
(function () {
  var raiz = document.documentElement;
  var lang = "pt";
  try {
    var guardada = localStorage.getItem("lang");
    if (guardada === "pt" || guardada === "en") lang = guardada;
    else if ((navigator.language || "").slice(0, 2) !== "pt") lang = "en";
  } catch (e) {}
  // links do rodapé do portfólio apontam para #direitos; em inglês a secção chama-se #copyright
  var mapa = { direitos: "copyright", copyright: "direitos", privacidade: "privacy", privacy: "privacidade" };

  function aplicar(l, guardar) {
    lang = l;
    raiz.setAttribute("data-ver", l);
    raiz.lang = l === "pt" ? "pt-PT" : "en";
    document.title = l === "pt" ? "Privacidade e direitos de autor — Diogo Ferreira" : "Privacy and copyright — Diogo Ferreira";
    if (guardar) {
      try {
        localStorage.setItem("lang", l);
      } catch (e) {}
    }
    var bts = document.querySelectorAll(".lang button");
    for (var i = 0; i < bts.length; i++) bts[i].setAttribute("aria-pressed", bts[i].dataset.lang === l);
    // se o endereço tem #direitos mas estamos em inglês (ou o contrário), salta para a secção certa
    var h = location.hash.slice(1),
      atual = h && document.getElementById(h);
    if (atual && atual.closest("article").getAttribute("lang").slice(0, 2) !== l && mapa[h]) {
      var alvo = document.getElementById(mapa[h]);
      if (alvo) {
        history.replaceState(null, "", "#" + mapa[h]);
        alvo.scrollIntoView({ behavior: "instant" });
      }
    }
  }
  raiz.setAttribute("data-ver", lang);
  // vindo do rodapé (privacidade.html#direitos): depois de carregar, vai direto à secção
  addEventListener("load", function () {
    var h = location.hash.slice(1),
      el = h && document.getElementById(h);
    if (el && el.offsetParent !== null) el.scrollIntoView({ behavior: "instant" });
  });
  document.addEventListener("DOMContentLoaded", function () {
    aplicar(lang, false);
    var bts = document.querySelectorAll(".lang button");
    for (var i = 0; i < bts.length; i++)
      bts[i].addEventListener("click", function () {
        aplicar(this.dataset.lang, true);
      });
  });
})();
