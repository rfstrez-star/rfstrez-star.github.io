// Espace membre et back-office : compte, connexion, gestion des inscriptions de guildes et des comptes.
// Le jeton de connexion est gardé dans le navigateur (localStorage) et envoyé à l'API Cloudflare.
(() => {
  const API = "https://coa-guildes.cartoparcours.workers.dev/api";
  const NIVEAU = { membre: 1, moderateur: 2, admin: 3 };
  // Textes dans la langue de la page (injectés par build.py ; le back-office reçoit le français).
  const ESP = window.ESP || { t: {}, lang: "fr", classes: {}, membres: "/membres/", compte: "/compte/" };
  const T = (k) => ESP.t[k] ?? k;
  const ROLE = { membre: T("js_role_membre"), moderateur: T("js_role_moderateur"), admin: T("js_role_admin") };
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
  const ERREURS = Object.fromEntries(["identifiants", "trop", "ancien", "court", "champs", "existe", "tropcomptes", "email", "code"].map((k) => [k, T("js_e_" + k)]));
  const texteErreur = (e) => ERREURS[e.code] || T("js_e_service");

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
    if (f.motdepasse.value !== f.confirme.value) return message($("#m-creer"), T("js_differents"), true);
    const b = f.querySelector("button"); b.disabled = true;
    try {
      const r = await appel("/creer", { identifiant: f.identifiant.value.trim(), motdepasse: f.motdepasse.value, email: f.email.value.trim(), site: f.site.value });
      jeton = r.jeton;
      try { localStorage.setItem("strez_jeton", jeton); } catch { }
      f.reset(); message($("#m-creer"), "");
      afficher(r.compte);
      montrerCode(r.secours);
      message($("#m-bienvenue"), T("js_bienvenue"));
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
    try { await navigator.clipboard.writeText($("#code-secours").textContent); ev.target.textContent = T("js_copie"); } catch { ev.target.textContent = T("js_copie_ko"); }
    setTimeout(() => { ev.target.textContent = T("copier"); }, 2000);
  });
  $("#b-telecharger")?.addEventListener("click", () => {
    const id = compte ? compte.identifiant : "";
    const texte = T("js_fichier").replace("{id}", id).replace("{code}", $("#code-secours").textContent).replace("{url}", location.origin + ESP.compte);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texte], { type: "text/plain;charset=utf-8" }));
    a.download = `${T("js_fichier_nom")}-${id || "compte"}.txt`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("#b-note")?.addEventListener("click", () => { $("#boite-secours").classList.add("cache"); $("#code-secours").textContent = ""; });
  $("#b-perdu")?.addEventListener("click", () => { $("#f-recuperer").classList.toggle("cache"); });
  $("#f-recuperer")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    if (f.nouveau.value !== f.confirme.value) return message($("#m-recuperer"), T("js_differents"), true);
    try {
      const r = await appel("/recuperer", { identifiant: f.identifiant.value.trim(), code: f.code.value, nouveau: f.nouveau.value });
      jeton = r.jeton;
      try { localStorage.setItem("strez_jeton", jeton); } catch { }
      f.reset(); f.classList.add("cache"); message($("#m-recuperer"), "");
      afficher(r.compte);
      montrerCode(r.secours);
      message($("#m-bienvenue"), T("js_recupere"));
    } catch (e) { message($("#m-recuperer"), texteErreur(e), true); }
  });
  $("#b-secours")?.addEventListener("click", async () => {
    if (!confirm(T("js_confirme_code"))) return;
    try { const r = await appel("/secours", {}); montrerCode(r.secours); message($("#m-secours"), ""); }
    catch (e) { message($("#m-secours"), texteErreur(e), true); }
  });
  $("#b-deconnexion")?.addEventListener("click", () => deconnecter());
  $("#f-motdepasse")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    if (f.nouveau.value !== f.confirme.value) return message($("#m-motdepasse"), T("js_differents"), true);
    try { await appel("/motdepasse", { ancien: f.ancien.value, nouveau: f.nouveau.value }); f.reset(); message($("#m-motdepasse"), T("js_mdp_ok")); }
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
    if ($("#n-messages") && NIVEAU[c.role] >= 3) appel("/messages").then((r) => { $("#n-messages").textContent = r.messages.filter((m) => !m.lu).length; }).catch(() => { });
  }

  // ------------------------------------------------------------ Back-office
  let ongletActif = null;
  function ouvrirOnglet(nom) {
    ongletActif = nom;
    document.querySelectorAll("[data-onglet]").forEach((b) => b.classList.toggle("ici", b.dataset.onglet === nom));
    document.querySelectorAll("[data-panneau]").forEach((p) => p.classList.toggle("cache", p.dataset.panneau !== nom));
    if (nom === "guildes") chargerGuildes();
    if (nom === "comptes") chargerComptes();
    if (nom === "messages") chargerMessages();
    if (nom === "stats") chargerStats();
  }
  document.querySelectorAll("[data-onglet]").forEach((b) => b.addEventListener("click", () => ouvrirOnglet(b.dataset.onglet)));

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

  // Messages du formulaire de contact (aussi envoyés par e-mail).
  const SUJET = { question: "Question", traduction: "Traduction / bug", guilde: "Recherche de guilde", autre: "Autre" };
  async function chargerMessages() {
    const zone = $("#l-messages");
    try {
      const { messages } = await appel("/messages");
      $("#n-messages").textContent = messages.filter((m) => !m.lu).length;
      zone.innerHTML = messages.length ? messages.map((m) => `<div class="g${m.lu ? " lu" : ""}">
<h3>${esc(m.nom)}<span class="tag">${esc(SUJET[m.sujet] || m.sujet)}</span><span class="tag">${esc((m.langue || "").toUpperCase())}</span>${m.lu ? "" : '<span class="tag attente">Non lu</span>'}</h3>
<p><a href="mailto:${esc(m.email)}?subject=${encodeURIComponent("Re: Addons CoA — " + (SUJET[m.sujet] || ""))}">${esc(m.email)}</a> — <small>${esc(new Date(m.cree).toLocaleString("fr-FR"))} — page ${esc(m.page)}</small></p>
<p class="texte">${esc(m.message)}</p>
<div class="actions"><button class="sec" data-id="${m.id}" data-msg="${m.lu ? "nonlu" : "lu"}">${m.lu ? "Marquer non lu" : "Marquer lu"}</button><button class="dang" data-id="${m.id}" data-msg="suppr">Supprimer</button></div></div>`).join("")
        : "<p>Aucun message pour l'instant.</p>";
    } catch (e) { message(zone, texteErreur(e), true); }
  }
  $("#l-messages")?.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button[data-msg]");
    if (!b || (b.dataset.msg === "suppr" && !confirm("Supprimer définitivement ce message ?"))) return;
    try { await appel("/messages", { id: Number(b.dataset.id), action: b.dataset.msg }); chargerMessages(); } catch (e) { alert(texteErreur(e)); }
  });

  // Statistiques des addons (administrateurs) : ajouts par jour, semaine et mois.
  let stats = null, grain = "jour", mesure = "tout";
  const nb = (n) => n.toLocaleString("fr-FR");
  const compte3 = (v, m = mesure) => !v ? 0 : m === "tout" ? v[0] + v[1] + v[2] : v[Number(m)];
  async function chargerStats() {
    const zone = $("#st-cartes");
    if (!stats) zone.innerHTML = "<p>Chargement…</p>";
    try { stats = await appel("/stats"); } catch (e) { if (!stats) message(zone, texteErreur(e), true); return; }
    const choix = $("#st-addon");
    if (choix.options.length === 1) stats.addons.forEach((a) => choix.add(new Option(a.nom, a.id)));
    dessinerStats();
  }
  function dessinerStats() {
    const s = stats, P = s.periodes, seul = $("#st-addon").value;
    const dernier = (g) => P[g][P[g].length - 1].v;
    // Le launcher n'est pas un addon : il a sa ligne, mais n'entre pas dans les totaux.
    const ids = seul ? [seul] : s.addons.map((a) => a.id).filter((i) => i !== "launcher");
    const somme = (v) => ids.reduce((t, i) => (v[i] || [0, 0, 0]).map((n, k) => n + t[k]), [0, 0, 0]);
    const detail = (v) => seul === "launcher" ? `${nb(v[0])} premiers lancements · ${nb(v[2])} téléchargements` : `${nb(v[0])} installations · ${nb(v[1])} mises à jour · ${nb(v[2])} zips`;
    $("#st-cartes").innerHTML = [["Aujourd'hui", dernier("jour")], ["Cette semaine", dernier("semaine")], ["Ce mois-ci", dernier("mois")], ["Depuis le début", s.total]].map(([nom, x]) => {
      const v = somme(x);
      return `<div><span>${nom}</span><b>${nb(v[0] + v[1] + v[2])}</b><small>${detail(v)}</small></div>`;
    }).join("");
    const date = (d, o) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", o);
    const court = (d) => grain === "mois" ? date(d, { month: "short" }) : date(d, { day: "numeric", month: "numeric" });
    const long = (d) => grain === "mois" ? date(d, { month: "long", year: "numeric" }) : (grain === "semaine" ? "Semaine du " : "") + date(d, { weekday: grain === "jour" ? "long" : undefined, day: "numeric", month: "long" });
    const L = P[grain].map((p) => ({ debut: p.debut, v: somme(p.v) }));
    const max = Math.max(1, ...L.map((p) => p.v[0] + p.v[1] + p.v[2]));
    const noms = seul === "launcher" ? ["Premiers lancements", "", "Téléchargements du site"] : ["Installations", "Mises à jour", "Zips du site"];
    $("#st-graphe").innerHTML = `<p class="st-legende">${noms.map((n, k) => n ? `<span class="s${k}">${n}</span>` : "").join("")}</p><div class="st-barres">${L.map((p) => {
      const t = p.v[0] + p.v[1] + p.v[2], txt = `${long(p.debut)} : ${nb(t)} (${detail(p.v)})`;
      return `<div class="st-col" tabindex="0" role="img" aria-label="${esc(txt)}" title="${esc(txt)}"><em>${t ? nb(t) : ""}</em><div class="st-pile">${p.v.map((n, k) => n ? `<i class="s${k}" style="height:${(n / max * 100).toFixed(2)}%"></i>` : "").join("")}</div><small>${esc(court(p.debut))}</small></div>`;
    }).join("")}</div>`;
    const ligne = (nom, f, c = "") => `<tr${c}><th scope="row">${esc(nom)}</th>${[dernier("jour"), dernier("semaine"), dernier("mois"), s.total].map((v) => `<td>${nb(f(v))}</td>`).join("")}</tr>`;
    const addons = s.addons.filter((a) => a.id !== "launcher");
    $("#st-table").innerHTML = `<table class="st-t"><thead><tr><th>Addon</th><th>Jour</th><th>Semaine</th><th>Mois</th><th>Total</th></tr></thead><tbody>${addons.map((a) => ligne(a.nom, (v) => compte3(v[a.id]))).join("")}${ligne("Tous les addons", (v) => addons.reduce((t, a) => t + compte3(v[a.id]), 0), ' class="st-tot"')}${mesure === "1" ? "" : ligne("Launcher (à part)", (v) => compte3(v.launcher))}</tbody></table>`;
    // Langue choisie à l'installation de CoA Translate, de la plus installée à la moins installée.
    const LANGUES = { fr: "Français", de: "Allemand", es: "Espagnol", ru: "Russe", it: "Italien", pt: "Portugais" };
    const lg = (g) => P[g][P[g].length - 1].lg || {}, colonnes = [lg("jour"), lg("semaine"), lg("mois"), s.langues];
    const tot = (v) => Object.values(v).reduce((a, n) => a + n, 0), total = tot(s.langues);
    const rang = (nom, f, part, c = "") => `<tr${c}><th scope="row">${esc(nom)}</th>${colonnes.map((v) => `<td>${nb(f(v))}</td>`).join("")}<td>${part}</td></tr>`;
    $("#st-langues").innerHTML = `<table class="st-t"><thead><tr><th>Langue</th><th>Jour</th><th>Semaine</th><th>Mois</th><th>Total</th><th>Part</th></tr></thead><tbody>${[...new Set([...Object.keys(LANGUES), ...Object.keys(s.langues)])]
      .sort((a, b) => (s.langues[b] || 0) - (s.langues[a] || 0)).map((c) => rang(LANGUES[c] || c.toUpperCase(), (v) => v[c] || 0, total ? Math.round((s.langues[c] || 0) / total * 100) + " %" : "—")).join("")}${rang("Toutes les langues", tot, total ? "100 %" : "—", ' class="st-tot"')}</tbody></table>`;
    const jourFr = (d) => date(d, { day: "numeric", month: "long", year: "numeric" });
    $("#st-note").textContent = (s.debut ? `Le détail par jour commence le ${jourFr(s.debut)} ; les chiffres d'avant sont seulement dans le total. ` : "")
      + `Semaine : du lundi au dimanche. ` + (s.releve ? `Dernier relevé : ${new Date(s.releve).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}.` : "Aucun relevé pour l'instant.")
      + (s.souci ? " Le relevé de maintenant a échoué (GitHub ne répond pas), il sera refait automatiquement." : "");
  }
  for (const [nom, pose] of [["grain", (v) => { grain = v; }], ["mesure", (v) => { mesure = v; }]])
    document.querySelectorAll(`[data-${nom}]`).forEach((b) => b.addEventListener("click", () => {
      pose(b.dataset[nom]);
      document.querySelectorAll(`[data-${nom}]`).forEach((x) => x.classList.toggle("ici", x === b));
      if (stats) dessinerStats();
    }));
  $("#st-addon")?.addEventListener("change", () => stats && dessinerStats());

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
  const NOM_ROLE = { tank: T("r_tank"), soin: T("r_soin"), degats: T("r_degats"), soutien: T("r_soutien") };
  const ICONE_ROLE = {
    tank: '<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/>',
    soin: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    degats: '<path d="M20 2 9 13l-2-2-2 2 2.5 2.5L4 19l1 1 3.5-3.5L11 19l2-2-2-2L22 4V2z"/>',
    soutien: '<path d="m12 2 3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21l1.5-7L2 9.3l7-.8z"/>',
  };
  // Classe : enregistrée sous son nom anglais, affichée dans la langue de la page (les anciens noms français sont reconnus).
  const versAnglais = (c) => Object.keys(ESP.classes).find((en) => en === c || ESP.classesFr?.[en] === c) || c;
  const nomClasse = (c) => ESP.classes[versAnglais(c)] || c;
  const NOM_LANGUE = { fr: "FR", en: "EN", de: "DE", es: "ES", ru: "RU", it: "IT", pt: "PT" };
  const initiales = (n) => (n || "?").trim().split(/\s+/).map((m) => m[0]).join("").slice(0, 2).toUpperCase();
  const siteSur = (u) => /^https?:\/\//i.test(u || "") ? u : "";
  const hote = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  window.ficheJoueur = function (m, { lien = false } = {}) {
    const nom = m.pseudo || m.identifiant;
    const c = COULEUR[m.couleur] || COULEUR.jade;
    const depuis = m.cree ? new Date(m.cree).toLocaleDateString(ESP.lang, ESP.lang === "ru" ? { month: "2-digit", year: "numeric" } : { month: "long", year: "numeric" }) : "";
    const av = /^(data:image\/jpeg;base64,[A-Za-z0-9+/=]+|https:\/\/[^"'<>\s]+)$/.test(m.avatar || "")
      ? `<img src="${esc(m.avatar)}" alt="">` : `<span>${esc(initiales(nom))}</span>`;
    const roles = (m.roles || []).map((r) => `<span class="role" title="${esc(NOM_ROLE[r] || r)}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONE_ROLE[r] || ""}</svg>${esc(NOM_ROLE[r] || r)}</span>`).join("");
    const site = siteSur(m.site);
    const titreNom = lien ? `<a href="${ESP.membres}?u=${encodeURIComponent(m.identifiant)}">${esc(nom)}</a>` : esc(nom);
    return `<article class="fiche f-${esc(m.faction || "neutre")}" style="--c:${c}">
<div class="bandeau"></div>
<div class="ava">${av}</div>
<h3>${titreNom}</h3>${m.titre ? `<p class="devise">« ${esc(m.titre)} »</p>` : ""}
<div class="ligne">${m.faction ? `<span class="fac">${m.faction === "horde" ? "Horde" : "Alliance"}</span>` : ""}${m.classe ? `<span class="cls">${esc(nomClasse(m.classe))}</span>` : ""}${m.role && m.role !== "membre" ? `<span class="rang">${esc(ROLE[m.role] || m.role)}</span>` : ""}</div>
${roles ? `<div class="roles">${roles}</div>` : ""}
${m.bio ? `<p class="bio">${esc(m.bio)}</p>` : ""}
<dl>${m.guilde ? `<dt>${esc(T("guilde"))}</dt><dd>${esc(m.guilde)}</dd>` : ""}${(m.langues || []).length ? `<dt>${esc(T("js_langues_dt"))}</dt><dd>${m.langues.map((l) => `<b>${esc(NOM_LANGUE[l] || l)}</b>`).join(" ")}</dd>` : ""}${m.discord ? `<dt>Discord</dt><dd>${esc(m.discord)}</dd>` : ""}${site ? `<dt>${esc(T("js_site_dt"))}</dt><dd><a href="${esc(site)}" target="_blank" rel="noopener nofollow ugc">${esc(hote(site))}</a></dd>` : ""}</dl>
${depuis ? `<p class="depuis">${esc(T("js_depuis").replace("{d}", depuis))}</p>` : ""}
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
    $("#avatar-zone").innerHTML = a ? `<img src="${esc(a)}" alt="${esc(T("js_votre_avatar"))}">` : `<span>${esc(initiales(v.pseudo || compte.identifiant))}</span>`;
    $("#avatar-zone").style.setProperty("--c", COULEUR[v.couleur]);
    $("#b-avatar-retirer").hidden = !a;
    $("#lien-public").innerHTML = v.public
      ? `${esc(T("js_fiche_publique"))} <a href="${ESP.membres}?u=${encodeURIComponent(compte.identifiant)}">${esc(T("js_voir_fiche"))}</a>`
      : esc(T("js_fiche_privee"));
  }
  function remplirProfil(c) {
    if (!fp) return;
    for (const k of ["pseudo", "titre", "bio", "guilde", "site", "discord", "email"]) fp[k].value = c[k] || "";
    fp.classe.value = c.classe ? versAnglais(c.classe) : "";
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
      } catch { message($("#m-profil"), T("js_image"), true); }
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
      try { const r = await appel("/profil", d); afficher(r.compte); message($("#m-profil"), T("js_profil_ok")); }
      catch (e) {
        const t = { email: T("js_e_email"), site: T("js_e_site"), avatar: T("js_e_avatar") }[e.code];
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
        galerie.innerHTML = ficheJoueur(r.membre) + `<p><a href="${ESP.membres}">${esc(T("js_tous"))}</a></p>`;
        document.title = `${r.membre.pseudo || r.membre.identifiant} — ${document.title}`;
      }).catch((e) => vide(e.code === "introuvable" ? T("js_introuvable") : texteErreur(e)));
    } else {
      appel("/membres").then((r) => {
        if (!r.membres.length) return vide(T("js_aucune"));
        galerie.innerHTML = r.membres.map((m) => ficheJoueur(m, { lien: true })).join("");
      }).catch((e) => vide(texteErreur(e)));
    }
  }

  // ------------------------------------------------------------ Démarrage
  if (jeton) appel("/moi").then((r) => afficher(r.compte)).catch(() => afficher(null));
  else afficher(null);
})();
