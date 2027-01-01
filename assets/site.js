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

// Bouton Compte du bandeau : nom et avatar de la personne connectée (gardés par l'espace membre).
window.majCompteEntete = () => {
  const compte = document.querySelector("[data-compte]");
  if (!compte) return;
  let nom = null, av = null, coul = null;
  try { nom = localStorage.getItem("strez_jeton") && localStorage.getItem("strez_nom"); av = localStorage.getItem("strez_avatar"); coul = localStorage.getItem("strez_couleur"); } catch {}
  compte.classList.toggle("connecte", !!nom);
  compte.querySelector("span").textContent = nom || compte.dataset.libelle;
  compte.querySelector("img.mini")?.remove();
  const icone = compte.querySelector("svg");
  if (nom && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(av || "")) {
    const im = document.createElement("img");
    im.className = "mini"; im.src = av; im.alt = "";
    const c = { jade: "#35d0a5", or: "#f5b942", azur: "#5a9cff", pourpre: "#b07cff", braise: "#ff7a45", givre: "#8fd8ff" }[coul];
    if (c) im.style.setProperty("--c", c);
    icone.style.display = "none"; icone.after(im);
  } else icone.style.display = "";
};
(() => { const c = document.querySelector("[data-compte]"); if (c) c.dataset.libelle = c.querySelector("span").textContent; window.majCompteEntete(); })();

// Recherche de guilde : liste des guildes validées, filtrée par faction, langue et style (comme dans le lanceur).
const zone = document.querySelector("[data-guildes]");
if (zone) {
  const T = JSON.parse(zone.dataset.textes);
  // Choix multiples : dans un même filtre, la guilde passe si elle correspond à l'un des choix (aucun choix = toutes).
  const filtres = { faction: new Set(), langue: new Set(), style: new Set() };
  const compteur = document.querySelector(".compteur");
  let toutes = [];
  const el = (tag, cls, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; return e; };
  const garde = (g) => (!filtres.faction.size || filtres.faction.has(g.faction) || g.faction === "deux")
    && (!filtres.langue.size || filtres.langue.has(g.langue))
    && (!filtres.style.size || (g.styles || []).some((s) => filtres.style.has(s)));
  const afficher = () => {
    const vues = toutes.filter(garde);
    zone.replaceChildren();
    compteur.textContent = toutes.length ? T.n.replace("{a}", vues.length).replace("{b}", toutes.length) : "";
    if (!vues.length) { zone.append(el("p", "vide", T.aucune)); return; }
    for (const g of vues) {
      const c = el("article", "guilde f-" + g.faction);
      if (g.image) { const im = el("img", "blason"); im.src = g.image; im.alt = ""; im.loading = "lazy"; im.width = im.height = 96; c.append(im); c.classList.add("avec-image"); }
      const tete = el("div", "tete");
      tete.append(el("h2", null, g.nom), el("span", "fac", g.faction === "deux" ? T.deux : g.faction === "horde" ? "Horde" : "Alliance"));
      const puces = el("div", "puces");
      puces.append(el("span", "lg", T.langues[g.langue] || g.langue));
      for (const s of g.styles || []) puces.append(el("span", null, T.styles[s] || s));
      c.append(tete, puces);
      if (g.description) c.append(el("p", "desc", g.description));
      const pied = el("div", "pied");
      if (g.recruteur) { const p = el("p", null, T.contact + " : "); p.append(el("b", null, g.recruteur)); pied.append(p); }
      if (/^https:\/\/(discord\.gg|discord\.com\/invite)\//.test(g.discord || "")) {
        const a = el("a", "discord", "Discord"); a.href = g.discord; a.target = "_blank"; a.rel = "noopener nofollow"; pied.append(a);
      }
      c.append(pied);
      zone.append(c);
    }
  };
  document.querySelectorAll(".filtre button").forEach((b) => b.addEventListener("click", () => {
    const choix = filtres[b.dataset.f];
    if (!b.dataset.v) choix.clear();
    else if (choix.has(b.dataset.v)) choix.delete(b.dataset.v);
    else choix.add(b.dataset.v);
    b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.v ? choix.has(x.dataset.v) : !choix.size));
    afficher();
  }));
  fetch(zone.dataset.guildes).then((r) => r.ok ? r.json() : Promise.reject())
    .then((d) => {
      toutes = (d.guildes || []).map((g) => ({ ...g, styles: Array.isArray(g.styles) ? g.styles : String(g.styles || "").split(",").filter(Boolean) }));
      afficher();
    })
    .catch(() => zone.replaceChildren(el("p", "vide", T.erreur)));
}

// Inscription d'une guilde : envoi au service des guildes, réponse affichée sous le formulaire.
const formGuilde = document.querySelector("[data-inscription]");
if (formGuilde) {
  const T = JSON.parse(formGuilde.dataset.textes);
  const msg = formGuilde.querySelector(".msg");
  const bouton = formGuilde.querySelector("button[type=submit]");
  const dire = (texte, ok) => { msg.textContent = texte; msg.hidden = false; msg.classList.toggle("err", !ok); };
  // Image : recadrée en carré 256 × 256 et convertie en JPEG dans le navigateur avant l'envoi.
  const fichier = formGuilde.querySelector("input[name=fichier]");
  const apercu = formGuilde.querySelector(".apercu");
  let image = "";
  const retirer = () => { image = ""; fichier.value = ""; apercu.hidden = true; };
  apercu.querySelector("button").addEventListener("click", retirer);
  fichier.addEventListener("change", async () => {
    const f = fichier.files[0];
    if (!f) { retirer(); return; }
    try {
      const bmp = await createImageBitmap(f);
      const cote = Math.min(bmp.width, bmp.height), c = document.createElement("canvas");
      c.width = c.height = 256;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#1a2430"; ctx.fillRect(0, 0, 256, 256);
      ctx.drawImage(bmp, (bmp.width - cote) / 2, (bmp.height - cote) / 2, cote, cote, 0, 0, 256, 256);
      image = c.toDataURL("image/jpeg", 0.85);
      apercu.querySelector("img").src = image; apercu.hidden = false; msg.hidden = true;
    } catch { retirer(); dire(T.imageerreur, false); }
  });
  formGuilde.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(formGuilde);
    f.delete("fichier");
    const d = { ...Object.fromEntries(f), styles: f.getAll("styles"), image };
    if (!d.styles.length) { dire(T.erreur, false); return; }
    bouton.disabled = true;
    try {
      const r = await fetch(formGuilde.dataset.inscription, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { formGuilde.reset(); retirer(); dire(T.merci, true); }
      else dire(j.erreur === "trop" ? T.trop : T.erreur, false);
    } catch { dire(T.reseau, false); }
    bouton.disabled = false;
  });
}

// Formulaire de contact : envoyé au service, qui garde le message et le transmet par e-mail à Strez.
document.querySelectorAll("[data-contact]").forEach((form) => {
  const T = JSON.parse(form.dataset.textes);
  const msg = form.querySelector(".msg");
  const bouton = form.querySelector("button[type=submit]");
  const dire = (texte, ok) => { msg.textContent = texte; msg.hidden = false; msg.classList.toggle("err", !ok); };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = { ...Object.fromEntries(new FormData(form)), langue: form.dataset.lang, page: location.pathname };
    bouton.disabled = true;
    try {
      const r = await fetch(form.dataset.contact, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { form.reset(); dire(T.ok, true); }
      else dire(j.erreur === "tropmessages" ? T.trop : T.erreur, false);
    } catch { dire(T.reseau, false); }
    bouton.disabled = false;
  });
});

// Téléchargements : +1 pour le fichier cliqué (launcher ou zip d'un addon). Anonyme : seul le nom du fichier est envoyé.
addEventListener("click", (e) => {
  const lien = e.target.closest?.('a[href*="/raw/"]');
  const fichier = lien?.getAttribute("href").match(/\/([A-Za-z_]+)\.(?:zip|exe)$/)?.[1];
  if (!fichier) return;
  try { navigator.sendBeacon("https://coa-guildes.cartoparcours.workers.dev/api/telecharge", fichier === "CoA_Translate_Installateur" ? "launcher" : fichier); } catch {}
});
