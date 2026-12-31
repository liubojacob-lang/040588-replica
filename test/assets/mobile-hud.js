(function () {
  if (!window.matchMedia("(max-width: 960px)").matches) return;
  var hud = document.getElementById("region-hud");
  var btn = document.getElementById("btn-toggle-hud");
  if (hud) hud.classList.add("is-collapsed");
  if (btn) btn.textContent = "+";
})();
