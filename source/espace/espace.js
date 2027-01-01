// Espace membre et back-office : compte, connexion, gestion des inscriptions de guildes et des comptes.
// Le jeton de connexion est gardé dans le navigateur (localStorage) et envoyé à l'API Cloudflare.
(() => {
  const API = "https://coa-guildes.cartoparcours.workers.dev/api";
  const NIVEAU = { membre: 1, moderateur: 2, admin: 3 };
  const ROLE = { membre: "Membre", moderateur: "Modérateur", admin: "Administrateur" };
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let jeton = null;
  try { jeton = localStorage.getItem("strez_jeton"); } catch { }

  async function appel(chemin, donnees) {
    const r = await fetch(API + chemin, {
      method: donnees ? "POST" : "GET",
      headers: { ...(jeton ? { authorization: "Bearer " + jeton } : {}), ...(donnees ? { "content-type": "application/json" } : {}) },
      body: donnees ? JSON.stringify(donnees) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && chemin !== "/connexion") deconnecter(false);
    if (!r.ok) throw Object.assign(new Error(j.erreur || r.status), { code: j.erreur });
    return j;
  }
  function message(el, texte, erreur) { el.innerHTML = texte ? `<p class="msg${erreur ? " err" : ""}">${esc(texte)}</p>` : ""; }
  function deconnecter(serveur = true) {
    if (serveur && jeton) appel("/deconnexion", {}).catch(() => { });
    jeton = null;
    try { localStorage.removeItem("strez_jeton"); localStorage.removeItem("strez_nom"); } catch { }
    afficher(null);
  }

  // ------------------------------------------------------------ Connexion
  const ERREURS = { identifiants: "Identifiant ou mot de passe incorrect.", trop: "Trop d'essais. Réessayez dans 15 minutes.",
    ancien: "L'ancien mot de passe est incorrect.", court: "Le nouveau mot de passe doit faire au moins 10 caractères.",
    champs: "Vérifiez les champs (identifiant de 3 à 24 caractères, mot de passe d'au moins 10).", existe: "Cet identifiant existe déjà." };
  const texteErreur = (e) => ERREURS[e.code] || "Le service ne répond pas, réessayez dans un instant.";

  $("#f-connexion")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    try {
      const r = await appel("/connexion", { identifiant: f.identifiant.value, motdepasse: f.motdepasse.value });
      jeton = r.jeton;
      try { localStorage.setItem("strez_jeton", jeton); } catch { }
      f.reset();
      afficher(r.compte);
    } catch (e) { message($("#m-connexion"), texteErreur(e), true); }
  });
  $("#b-deconnexion")?.addEventListener("click", () => deconnecter());
  $("#f-profil")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    try { const r = await appel("/profil", { pseudo: f.pseudo.value, email: f.email.value }); afficher(r.compte); message($("#m-profil"), "Profil enregistré."); }
    catch (e) { message($("#m-profil"), e.code === "email" ? "Cette adresse e-mail n'est pas valide." : texteErreur(e), true); }
  });
  $("#f-motdepasse")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    if (f.nouveau.value !== f.confirme.value) return message($("#m-motdepasse"), "Les deux nouveaux mots de passe ne sont pas identiques.", true);
    try { await appel("/motdepasse", { ancien: f.ancien.value, nouveau: f.nouveau.value }); f.reset(); message($("#m-motdepasse"), "Mot de passe changé."); }
    catch (e) { message($("#m-motdepasse"), texteErreur(e), true); }
  });

  // ------------------------------------------------------------ Affichage selon le compte
  let compte = null;
  function afficher(c) {
    compte = c;
    document.querySelectorAll("[data-connecte]").forEach((el) => el.classList.toggle("cache", !c));
    document.querySelectorAll("[data-deconnecte]").forEach((el) => el.classList.toggle("cache", !!c));
    document.querySelectorAll("[data-niveau]").forEach((el) => el.classList.toggle("cache", !c || NIVEAU[c.role] < Number(el.dataset.niveau)));
    document.querySelectorAll("[data-sous]").forEach((el) => el.classList.toggle("cache", !c || NIVEAU[c.role] >= Number(el.dataset.sous)));
    if (!c) return;
    try { localStorage.setItem("strez_nom", c.pseudo || c.identifiant); } catch { }
    const f = $("#f-profil");
    if (f) { f.pseudo.value = c.pseudo || ""; f.email.value = c.email || ""; }
    $("#qui") && ($("#qui").textContent = `${c.identifiant} — ${ROLE[c.role] || c.role}`);
    if ($("#bo") && NIVEAU[c.role] >= 2) ouvrirOnglet(ongletActif || "guildes");
  }

  // ------------------------------------------------------------ Back-office
  let ongletActif = null;
  function ouvrirOnglet(nom) {
    ongletActif = nom;
    document.querySelectorAll("nav.onglets button").forEach((b) => b.classList.toggle("ici", b.dataset.onglet === nom));
    document.querySelectorAll("[data-panneau]").forEach((p) => p.classList.toggle("cache", p.dataset.panneau !== nom));
    if (nom === "guildes") chargerGuildes();
    if (nom === "comptes") chargerComptes();
  }
  document.querySelectorAll("nav.onglets button").forEach((b) => b.addEventListener("click", () => ouvrirOnglet(b.dataset.onglet)));

  const FACTION = { alliance: "Alliance", horde: "Horde", deux: "Les deux factions" };
  const STATUT = { attente: "En attente", ok: "Validée", refus: "Refusée" };
  let filtre = "attente";
  document.querySelectorAll("[data-filtre]").forEach((b) => b.addEventListener("click", () => {
    filtre = b.dataset.filtre;
    document.querySelectorAll("[data-filtre]").forEach((x) => x.classList.toggle("ici", x === b));
    chargerGuildes();
  }));
  async function chargerGuildes() {
    const zone = $("#l-guildes");
    zone.innerHTML = "<p>Chargement…</p>";
    try {
      const { guildes } = await appel("/guildes");
      const l = guildes.filter((g) => filtre === "toutes" || g.statut === filtre);
      const n = (s) => guildes.filter((g) => g.statut === s).length;
      $("#n-attente").textContent = n("attente");
      zone.innerHTML = l.length ? l.map((g) => `<div class="g">${/^[A-Za-z0-9+/=]+$/.test(g.image || "") ? `<img class="blason" src="data:image/jpeg;base64,${g.image}" alt="Image de la guilde" width="96" height="96">` : ""}
<h3>${esc(g.nom)}<span class="tag ${esc(g.faction)}">${esc(FACTION[g.faction] || g.faction)}</span><span class="tag">${esc(g.langue.toUpperCase())}</span><span class="tag ${esc(g.statut)}">${esc(STATUT[g.statut] || g.statut)}</span></h3>
<p>${esc(g.styles.split(",").join(" · "))}</p><p>${esc(g.description)}</p>
<p>Contact : <b>${esc(g.recruteur)}</b>${g.discord ? ` — <a href="${esc(g.discord)}" target="_blank" rel="noopener">${esc(g.discord)}</a>` : ""} — <small>${esc(new Date(g.cree).toLocaleString("fr-FR"))}</small></p>
<div class="actions">${g.statut !== "ok" ? `<button data-id="${g.id}" data-action="ok">Valider</button>` : ""}${g.statut !== "refus" ? `<button class="sec" data-id="${g.id}" data-action="refus">Refuser</button>` : ""}${g.statut !== "attente" ? `<button class="sec" data-id="${g.id}" data-action="attente">Remettre en attente</button>` : ""}<button class="dang" data-id="${g.id}" data-action="suppr">Supprimer</button></div></div>`).join("")
        : "<p>Aucune inscription dans cette catégorie.</p>";
    } catch (e) { message(zone, texteErreur(e), true); }
  }
  $("#l-guildes")?.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button[data-action]");
    if (!b) return;
    if (b.dataset.action === "suppr" && !confirm("Supprimer définitivement cette inscription ?")) return;
    b.disabled = true;
    try { await appel("/guildes/action", { id: Number(b.dataset.id), action: b.dataset.action }); chargerGuildes(); }
    catch (e) { b.disabled = false; alert(texteErreur(e)); }
  });

  async function chargerComptes() {
    const zone = $("#l-comptes");
    try {
      const { comptes } = await appel("/comptes");
      zone.innerHTML = `<table><tr><th>Identifiant</th><th>Rôle</th><th>E-mail</th><th>Créé le</th></tr>${comptes.map((c) =>
        `<tr><td>${esc(c.identifiant)}</td><td>${esc(ROLE[c.role] || c.role)}</td><td>${esc(c.email)}</td><td>${esc(new Date(c.cree).toLocaleDateString("fr-FR"))}</td></tr>`).join("")}</table>`;
    } catch (e) { message(zone, texteErreur(e), true); }
  }
  $("#f-compte")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    try {
      await appel("/comptes", { identifiant: f.identifiant.value.trim(), email: f.email.value.trim(), role: f.role.value, motdepasse: f.motdepasse.value });
      f.reset(); message($("#m-compte"), "Compte créé. Communiquez le mot de passe à la personne : elle pourra le changer dans son espace.");
      chargerComptes();
    } catch (e) { message($("#m-compte"), texteErreur(e), true); }
  });

  // ------------------------------------------------------------ Démarrage
  if (jeton) appel("/moi").then((r) => afficher(r.compte)).catch(() => afficher(null));
  else afficher(null);
})();
