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
    try { ["strez_jeton", "strez_nom", "strez_avatar", "strez_couleur"].forEach((k) => localStorage.removeItem(k)); } catch { }
    $("#boite-secours")?.classList.add("cache");
    afficher(null);
    window.majCompteEntete?.();
  }

  // ------------------------------------------------------------ Connexion
  const ERREURS = { identifiants: "Identifiant ou mot de passe incorrect.", trop: "Trop d'essais. Réessayez dans 15 minutes.",
    ancien: "L'ancien mot de passe est incorrect.", court: "Le nouveau mot de passe doit faire au moins 10 caractères.",
    champs: "Vérifiez les champs (identifiant de 3 à 24 caractères, mot de passe d'au moins 10).", existe: "Cet identifiant est déjà pris. Choisissez-en un autre.",
    code: "Identifiant ou code de secours incorrect.", tropcomptes: "Trop de comptes créés depuis votre connexion aujourd'hui. Réessayez demain.", email: "Cette adresse e-mail n'est pas valide." };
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
  $("#f-creer")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    if (f.motdepasse.value !== f.confirme.value) return message($("#m-creer"), "Les deux mots de passe ne sont pas identiques.", true);
    const b = f.querySelector("button"); b.disabled = true;
    try {
      const r = await appel("/creer", { identifiant: f.identifiant.value.trim(), motdepasse: f.motdepasse.value, email: f.email.value.trim(), site: f.site.value });
      jeton = r.jeton;
      try { localStorage.setItem("strez_jeton", jeton); } catch { }
      f.reset(); message($("#m-creer"), "");
      afficher(r.compte);
      montrerCode(r.secours);
      message($("#m-bienvenue"), "Bienvenue ! Votre compte est créé. Complétez votre fiche ci-dessous, puis enregistrez.");
    } catch (e) { message($("#m-creer"), texteErreur(e), true); }
    b.disabled = false;
  });
  // ------------------------------------------------------------ Code de secours et mot de passe perdu
  function montrerCode(code) {
    const boite = $("#boite-secours");
    if (!boite || !code) return;
    $("#code-secours").textContent = code;
    boite.classList.remove("cache");
    boite.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  $("#b-copier")?.addEventListener("click", async (ev) => {
    try { await navigator.clipboard.writeText($("#code-secours").textContent); ev.target.textContent = "Copié ✓"; } catch { ev.target.textContent = "Copie impossible"; }
    setTimeout(() => { ev.target.textContent = "Copier"; }, 2000);
  });
  $("#b-telecharger")?.addEventListener("click", () => {
    const id = compte ? compte.identifiant : "";
    const texte = `Addons CoA by Strez — code de secours\n\nIdentifiant : ${id}\nCode de secours : ${$("#code-secours").textContent}\n\nMot de passe perdu : https://rfstrez-star.github.io/compte/ → « Mot de passe perdu ? »\nGardez ce fichier en lieu sûr.\n`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texte], { type: "text/plain;charset=utf-8" }));
    a.download = `code-secours-${id || "compte"}.txt`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("#b-note")?.addEventListener("click", () => { $("#boite-secours").classList.add("cache"); $("#code-secours").textContent = ""; });
  $("#b-perdu")?.addEventListener("click", () => { $("#f-recuperer").classList.toggle("cache"); });
  $("#f-recuperer")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    if (f.nouveau.value !== f.confirme.value) return message($("#m-recuperer"), "Les deux mots de passe ne sont pas identiques.", true);
    try {
      const r = await appel("/recuperer", { identifiant: f.identifiant.value.trim(), code: f.code.value, nouveau: f.nouveau.value });
      jeton = r.jeton;
      try { localStorage.setItem("strez_jeton", jeton); } catch { }
      f.reset(); f.classList.add("cache"); message($("#m-recuperer"), "");
      afficher(r.compte);
      montrerCode(r.secours);
      message($("#m-bienvenue"), "Mot de passe changé, vous êtes connecté. Votre ancien code de secours est remplacé par le nouveau, affiché plus haut.");
    } catch (e) { message($("#m-recuperer"), texteErreur(e), true); }
  });
  $("#b-secours")?.addEventListener("click", async () => {
    if (!confirm("Générer un nouveau code ? L'ancien ne fonctionnera plus.")) return;
    try { const r = await appel("/secours", {}); montrerCode(r.secours); message($("#m-secours"), ""); }
    catch (e) { message($("#m-secours"), texteErreur(e), true); }
  });
  $("#b-deconnexion")?.addEventListener("click", () => deconnecter());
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
    try {
      localStorage.setItem("strez_nom", c.pseudo || c.identifiant);
      localStorage.setItem("strez_couleur", c.couleur || "jade");
      if (c.avatar) localStorage.setItem("strez_avatar", c.avatar); else localStorage.removeItem("strez_avatar");
    } catch { }
    remplirProfil(c);
    window.majCompteEntete?.();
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
      zone.innerHTML = `<table><tr><th>Identifiant</th><th>Rôle</th><th>E-mail</th><th>Créé le</th><th></th></tr>${comptes.map((c) =>
        `<tr><td>${esc(c.identifiant)}</td><td>${esc(ROLE[c.role] || c.role)}</td><td>${esc(c.email)}</td><td>${esc(new Date(c.cree).toLocaleDateString("fr-FR"))}</td><td><button class="sec petit" data-reinit="${c.id}" data-nom="${esc(c.identifiant)}">Mot de passe provisoire</button></td></tr>`).join("")}</table>`;
    } catch (e) { message(zone, texteErreur(e), true); }
  }
  $("#l-comptes")?.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button[data-reinit]");
    if (!b || !confirm(`Donner un mot de passe provisoire à ${b.dataset.nom} ? Son mot de passe actuel ne fonctionnera plus et ses connexions en cours seront fermées.`)) return;
    try {
      const r = await appel("/comptes/reinitialiser", { id: Number(b.dataset.reinit) });
      message($("#m-reinit"), `Mot de passe provisoire de ${b.dataset.nom} : ${r.provisoire} — transmettez-le à la personne, elle pourra le changer dans son espace.`);
    } catch (e) { message($("#m-reinit"), texteErreur(e), true); }
  });
  $("#f-compte")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    try {
      await appel("/comptes", { identifiant: f.identifiant.value.trim(), email: f.email.value.trim(), role: f.role.value, motdepasse: f.motdepasse.value });
      f.reset(); message($("#m-compte"), "Compte créé. Communiquez le mot de passe à la personne : elle pourra le changer dans son espace.");
      chargerComptes();
    } catch (e) { message($("#m-compte"), texteErreur(e), true); }
  });


  // ------------------------------------------------------------ Fiche de joueur (aperçu, page des membres)
  const COULEUR = { jade: "#35d0a5", or: "#f5b942", azur: "#5a9cff", pourpre: "#b07cff", braise: "#ff7a45", givre: "#8fd8ff" };
  const NOM_ROLE = { tank: "Tank", soin: "Soins", degats: "Dégâts", soutien: "Soutien" };
  const ICONE_ROLE = {
    tank: '<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/>',
    soin: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    degats: '<path d="M20 2 9 13l-2-2-2 2 2.5 2.5L4 19l1 1 3.5-3.5L11 19l2-2-2-2L22 4V2z"/>',
    soutien: '<path d="m12 2 3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21l1.5-7L2 9.3l7-.8z"/>',
  };
  const NOM_LANGUE = { fr: "FR", en: "EN", de: "DE", es: "ES", ru: "RU", it: "IT", pt: "PT" };
  const initiales = (n) => (n || "?").trim().split(/\s+/).map((m) => m[0]).join("").slice(0, 2).toUpperCase();
  const siteSur = (u) => /^https?:\/\//i.test(u || "") ? u : "";
  const hote = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  window.ficheJoueur = function (m, { lien = false } = {}) {
    const nom = m.pseudo || m.identifiant;
    const c = COULEUR[m.couleur] || COULEUR.jade;
    const depuis = m.cree ? new Date(m.cree).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "";
    const av = /^(data:image\/jpeg;base64,[A-Za-z0-9+/=]+|https:\/\/[^"'<>\s]+)$/.test(m.avatar || "")
      ? `<img src="${esc(m.avatar)}" alt="">` : `<span>${esc(initiales(nom))}</span>`;
    const roles = (m.roles || []).map((r) => `<span class="role" title="${esc(NOM_ROLE[r] || r)}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONE_ROLE[r] || ""}</svg>${esc(NOM_ROLE[r] || r)}</span>`).join("");
    const site = siteSur(m.site);
    const titreNom = lien ? `<a href="/membres/?u=${encodeURIComponent(m.identifiant)}">${esc(nom)}</a>` : esc(nom);
    return `<article class="fiche f-${esc(m.faction || "neutre")}" style="--c:${c}">
<div class="bandeau"></div>
<div class="ava">${av}</div>
<h3>${titreNom}</h3>${m.titre ? `<p class="devise">« ${esc(m.titre)} »</p>` : ""}
<div class="ligne">${m.faction ? `<span class="fac">${m.faction === "horde" ? "Horde" : "Alliance"}</span>` : ""}${m.classe ? `<span class="cls">${esc(m.classe)}</span>` : ""}${m.role && m.role !== "membre" ? `<span class="rang">${esc(ROLE[m.role] || m.role)}</span>` : ""}</div>
${roles ? `<div class="roles">${roles}</div>` : ""}
${m.bio ? `<p class="bio">${esc(m.bio)}</p>` : ""}
<dl>${m.guilde ? `<dt>Guilde</dt><dd>${esc(m.guilde)}</dd>` : ""}${(m.langues || []).length ? `<dt>Langues</dt><dd>${m.langues.map((l) => `<b>${esc(NOM_LANGUE[l] || l)}</b>`).join(" ")}</dd>` : ""}${m.discord ? `<dt>Discord</dt><dd>${esc(m.discord)}</dd>` : ""}${site ? `<dt>Site</dt><dd><a href="${esc(site)}" target="_blank" rel="noopener nofollow ugc">${esc(hote(site))}</a></dd>` : ""}</dl>
${depuis ? `<p class="depuis">Membre depuis ${esc(depuis)}</p>` : ""}
</article>`;
  };

  // ------------------------------------------------------------ Mon profil (formulaire + aperçu en direct)
  const fp = $("#f-profil");
  let avatar; // undefined = inchangé, "" = retiré, data URL = nouveau
  let avatarActuel = "";
  function valeursProfil() {
    const choix = (champ) => [...fp.querySelectorAll(`[data-champ=${champ}] button.ici`)].map((b) => b.dataset.v);
    return {
      pseudo: fp.pseudo.value, titre: fp.titre.value, bio: fp.bio.value, classe: fp.classe.value, guilde: fp.guilde.value,
      site: fp.site.value.trim(), discord: fp.discord.value, email: fp.email.value, public: fp.public.checked,
      faction: choix("faction")[0] || "", roles: choix("roles"), langues: choix("langues"), couleur: choix("couleur")[0] || "jade",
    };
  }
  function apercu() {
    if (!fp || !compte) return;
    const v = valeursProfil();
    const a = avatar === undefined ? avatarActuel : avatar;
    $("#apercu-fiche").innerHTML = ficheJoueur({ ...compte, ...v, avatar: a });
    $("#avatar-zone").innerHTML = a ? `<img src="${esc(a)}" alt="Votre avatar">` : `<span>${esc(initiales(v.pseudo || compte.identifiant))}</span>`;
    $("#avatar-zone").style.setProperty("--c", COULEUR[v.couleur]);
    $("#b-avatar-retirer").hidden = !a;
    $("#lien-public").innerHTML = v.public
      ? `Votre fiche est visible par tous : <a href="/membres/?u=${encodeURIComponent(compte.identifiant)}">voir ma fiche publique →</a>`
      : "Votre fiche est privée : elle n'apparaît pas dans la page des membres.";
  }
  function remplirProfil(c) {
    if (!fp) return;
    for (const k of ["pseudo", "titre", "bio", "classe", "guilde", "site", "discord", "email"]) fp[k].value = c[k] || "";
    fp.public.checked = !!c.public;
    const coche = (champ, vals) => fp.querySelectorAll(`[data-champ=${champ}] button`).forEach((b) => b.classList.toggle("ici", vals.includes(b.dataset.v)));
    coche("faction", [c.faction]); coche("roles", c.roles || []); coche("langues", c.langues || []); coche("couleur", [c.couleur || "jade"]);
    avatarActuel = c.avatar || ""; avatar = undefined;
    apercu();
  }
  if (fp) {
    fp.querySelectorAll("[data-champ] button").forEach((b) => b.addEventListener("click", () => {
      const groupe = b.parentElement;
      const unique = groupe.hasAttribute("data-unique") || groupe.classList.contains("couleurs");
      if (unique) groupe.querySelectorAll("button").forEach((x) => x !== b && x.classList.remove("ici"));
      b.classList.toggle("ici", groupe.classList.contains("couleurs") ? true : !b.classList.contains("ici"));
      apercu();
    }));
    fp.addEventListener("input", apercu);
    fp.fichier.addEventListener("change", async () => {
      const f = fp.fichier.files[0];
      if (!f) return;
      try {
        const bmp = await createImageBitmap(f);
        const cote = Math.min(bmp.width, bmp.height), cv = document.createElement("canvas");
        cv.width = cv.height = 256;
        const ctx = cv.getContext("2d");
        ctx.fillStyle = "#1a2430"; ctx.fillRect(0, 0, 256, 256);
        ctx.drawImage(bmp, (bmp.width - cote) / 2, (bmp.height - cote) / 2, cote, cote, 0, 0, 256, 256);
        avatar = cv.toDataURL("image/jpeg", 0.85);
        message($("#m-profil"), "");
      } catch { message($("#m-profil"), "Cette image ne peut pas être lue. Essayez un autre fichier.", true); }
      fp.fichier.value = "";
      apercu();
    });
    $("#b-avatar-retirer").addEventListener("click", () => { avatar = ""; apercu(); });
    fp.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const d = valeursProfil();
      if (avatar !== undefined) d.avatar = avatar;
      const b = fp.querySelector("button[type=submit]");
      b.disabled = true;
      try { const r = await appel("/profil", d); afficher(r.compte); message($("#m-profil"), "Profil enregistré."); }
      catch (e) {
        const t = { email: "Cette adresse e-mail n'est pas valide.", site: "L'adresse du site doit commencer par https:// ou http://.", avatar: "Cet avatar n'a pas pu être enregistré." }[e.code];
        message($("#m-profil"), t || texteErreur(e), true);
      }
      b.disabled = false;
    });
  }

  // ------------------------------------------------------------ Page des membres
  const galerie = $("#membres");
  if (galerie) {
    const u = new URLSearchParams(location.search).get("u");
    const vide = (t) => { galerie.innerHTML = `<p class="aide">${esc(t)}</p>`; };
    if (u) {
      galerie.classList.add("seule");
      appel("/membre?u=" + encodeURIComponent(u)).then((r) => {
        galerie.innerHTML = ficheJoueur(r.membre) + `<p><a href="/membres/">← Tous les membres</a></p>`;
        document.title = `${r.membre.pseudo || r.membre.identifiant} — Membres — Addons CoA by Strez`;
      }).catch((e) => vide(e.code === "introuvable" ? "Cette fiche n'existe pas ou n'est pas publique." : texteErreur(e)));
    } else {
      appel("/membres").then((r) => {
        if (!r.membres.length) return vide("Aucune fiche publique pour l'instant. Soyez le premier !");
        galerie.innerHTML = r.membres.map((m) => ficheJoueur(m, { lien: true })).join("");
      }).catch((e) => vide(texteErreur(e)));
    }
  }

  // ------------------------------------------------------------ Démarrage
  if (jeton) appel("/moi").then((r) => afficher(r.compte)).catch(() => afficher(null));
  else afficher(null);
})();
