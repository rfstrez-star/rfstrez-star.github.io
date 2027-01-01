// Affiche la version publiée sur GitHub. Sans réponse, la version écrite dans la page reste affichée.
document.querySelectorAll("[data-toc]").forEach(async (e) => {
  try {
    const r = await fetch(e.dataset.toc);
    const v = r.ok && (await r.text()).match(/^## Version:\s*([\d.]+)/m);
    if (v) e.textContent = v[1];
  } catch {}
});

// Referme les menus déroulants (addons, langues) au clic en dehors ou avec Échap.
document.querySelectorAll("details.lang").forEach((menu) => {
  addEventListener("click", (e) => { if (!menu.contains(e.target)) menu.open = false; });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); }
  });
});

// Bouton Compte du bandeau : affiche le nom de la personne connectée (gardé par l'espace membre).
const compte = document.querySelector("[data-compte]");
try {
  const nom = localStorage.getItem("strez_jeton") && localStorage.getItem("strez_nom");
  if (compte && nom) { compte.querySelector("span").textContent = nom; compte.classList.add("connecte"); }
} catch {}
