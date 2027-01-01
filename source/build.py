#!/usr/bin/env python3
"""Fabrique le site. Usage : python3 source/build.py            (pages du site, à la racine du dépôt)
                             python3 source/build.py apercu DIR  (aperçu en une seule page)"""
import json, re, shutil, sys
from datetime import date
from html import escape
from pathlib import Path
from contenu import *
from referencement import SEO
from dessins import medaillon, minimap, symboles
sys.path.insert(0, str(Path(__file__).resolve().parent / "espace"))
from textes import T as TE, COMPTE, MEMBRES

BASE = "https://rfstrez-star.github.io"
GOOGLE = "-RAC4kMC3Vtgqbz3Pczw_GjWkUYKaE8n0fF6MWDYagg"  # validation Google Search Console, à garder en place
ICI = Path(__file__).resolve().parent
RACINE = ICI.parent
APERCU = len(sys.argv) > 2 and sys.argv[1] == "apercu"
CL = json.loads((ICI / "classes.json").read_text("utf8"))
TOUTES = range(len(LG))
OG = ("fr_FR", "en_US", "de_DE", "es_ES", "ru_RU", "it_IT", "pt_BR")
TRAD_LG = {c: json.loads((ICI / "langues" / (c + ".json")).read_text("utf8")) for c in LG[2:]}
MANQUE = set()


def etendre(o):
    """Complète chaque couple (français, anglais) avec les autres langues."""
    if isinstance(o, tuple) and len(o) == 2 and all(isinstance(x, str) for x in o):
        for c in LG[2:]:
            if o[1] not in TRAD_LG[c]:
                MANQUE.add((c, o[1]))
        return o + tuple(TRAD_LG[c].get(o[1], o[1]) for c in LG[2:])
    if isinstance(o, dict):
        return {k: etendre(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return type(o)(etendre(v) for v in o)
    return o


ADDONS, UI, EXE_NOTE = etendre(ADDONS), etendre(UI), etendre(EXE_NOTE)
# Titres et descriptions pour les moteurs de recherche : ils remplacent ceux de contenu.py.
for cle, champs in SEO.items():
    if cle == "accueil":
        UI["home_titre"], UI["home_meta"] = champs["titre"], champs["meta"]
    else:
        next(a for a in ADDONS if a["id"] == cle).update(champs)
for c, x in sorted(MANQUE):
    print(f"À traduire dans langues/{c}.json (anglais affiché en attendant) : {x}", file=sys.stderr)


def chemin(a, l):
    return ("/" if l == 0 else f"/{LG[l]}/") + (a["slug"][l] + "/" if a else "")


def url(a, l):
    return f"#{LG[l]}-{a['id'] if a else 'accueil'}" if APERCU else chemin(a, l)


def fichier(p):
    return ("" if APERCU else "/") + "assets/" + p


def img(i, l, attr='loading="lazy"'):
    n = i[0] if isinstance(i[0], str) else i[0][l]
    return f'<img src="{fichier("images/" + n + ".webp")}" width="{i[1]}" height="{i[2]}" alt="{escape(i[3][l])}" {attr}>'


def t(k, l):
    return UI[k][l]


def alpha(a, l):
    return f' <span class="alpha">{t("alpha", l)}</span>' if a.get("alpha") else ""


def liste(l, sauf):
    return '<div class="liste">' + "".join(
        f'<a href="{url(a, l)}">{medaillon(a["icone"])}<div><h3>{a["nom"][l]}{alpha(a, l)}</h3><p>{a["court"][l]}</p></div></a>'
        for a in ADDONS if a["id"] not in sauf) + "</div>"


def etapes(e, l):
    return '<ol class="et">' + "".join(f"<li>{x[l]}</li>" for x in e) + "</ol>"


# Formulaire de contact (envoyé au service, qui le transmet par e-mail à Strez).
TC = {
    "nom": ("Votre nom ou pseudo", "Your name or nickname", "Euer Name oder Spielername", "Tu nombre o apodo", "Ваше имя или ник", "Il tuo nome o nickname", "Seu nome ou apelido"),
    "email": ("Votre adresse e-mail (pour vous répondre)", "Your email address (so we can reply)", "Eure E-Mail-Adresse (für die Antwort)", "Tu correo electrónico (para responderte)", "Ваша почта (для ответа)", "Il tuo indirizzo e-mail (per risponderti)", "Seu e-mail (para responder)"),
    "sujet": ("Sujet", "Subject", "Betreff", "Asunto", "Тема", "Oggetto", "Assunto"),
    "s_question": ("Question", "Question", "Frage", "Pregunta", "Вопрос", "Domanda", "Pergunta"),
    "s_traduction": ("Traduction ou bug", "Translation or bug", "Übersetzung oder Fehler", "Traducción o error", "Перевод или ошибка", "Traduzione o bug", "Tradução ou bug"),
    "s_guilde": ("Recherche de guilde", "Guild search", "Gildensuche", "Búsqueda de hermandad", "Поиск гильдии", "Ricerca di gilde", "Busca de guildas"),
    "s_autre": ("Autre", "Other", "Sonstiges", "Otro", "Другое", "Altro", "Outro"),
    "message": ("Votre message", "Your message", "Eure Nachricht", "Tu mensaje", "Ваше сообщение", "Il tuo messaggio", "Sua mensagem"),
    "envoyer": ("Envoyer", "Send", "Senden", "Enviar", "Отправить", "Invia", "Enviar"),
    "ok": ("Merci ! Votre message a bien été envoyé. Strez vous répondra par e-mail.", "Thank you! Your message has been sent. Strez will reply by email.", "Danke! Eure Nachricht wurde gesendet. Strez antwortet per E-Mail.", "¡Gracias! Tu mensaje se ha enviado. Strez te responderá por correo.", "Спасибо! Сообщение отправлено. Strez ответит по почте.", "Grazie! Il tuo messaggio è stato inviato. Strez ti risponderà via e-mail.", "Obrigado! Sua mensagem foi enviada. O Strez responderá por e-mail."),
    "erreur": ("Vérifiez les champs : nom, adresse e-mail valide et message d'au moins 10 caractères.", "Check the fields: name, a valid email address and a message of at least 10 characters.", "Prüft die Felder: Name, gültige E-Mail-Adresse und eine Nachricht mit mindestens 10 Zeichen.", "Revisa los campos: nombre, correo válido y un mensaje de al menos 10 caracteres.", "Проверьте поля: имя, правильная почта и сообщение не короче 10 символов.", "Controlla i campi: nome, indirizzo e-mail valido e messaggio di almeno 10 caratteri.", "Verifique os campos: nome, e-mail válido e mensagem com pelo menos 10 caracteres."),
    "trop": ("Vous avez déjà envoyé plusieurs messages aujourd'hui. Réessayez demain ou écrivez directement à l'adresse ci-contre.", "You've already sent several messages today. Try again tomorrow or write directly to the address shown.", "Ihr habt heute schon mehrere Nachrichten gesendet. Versucht es morgen oder schreibt direkt an die angegebene Adresse.", "Ya has enviado varios mensajes hoy. Inténtalo mañana o escribe directamente a la dirección indicada.", "Сегодня вы уже отправили несколько сообщений. Попробуйте завтра или напишите прямо на указанный адрес.", "Hai già inviato diversi messaggi oggi. Riprova domani o scrivi direttamente all'indirizzo indicato.", "Você já enviou várias mensagens hoje. Tente amanhã ou escreva diretamente para o endereço indicado."),
    "reseau": ("L'envoi n'a pas abouti. Réessayez, ou écrivez directement à l'adresse ci-contre.", "Sending failed. Try again, or write directly to the address shown.", "Das Senden ist fehlgeschlagen. Versucht es erneut oder schreibt direkt an die angegebene Adresse.", "El envío ha fallado. Inténtalo de nuevo o escribe directamente a la dirección indicada.", "Не удалось отправить. Попробуйте ещё раз или напишите прямо на указанный адрес.", "Invio non riuscito. Riprova o scrivi direttamente all'indirizzo indicato.", "O envio falhou. Tente novamente ou escreva diretamente para o endereço indicado."),
    "ou": ("Ou écrivez directement à :", "Or write directly to:", "Oder schreibt direkt an:", "O escribe directamente a:", "Или напишите прямо на:", "Oppure scrivi direttamente a:", "Ou escreva diretamente para:"),
}


def contact(l):
    c = lambda k: escape(TC[k][l])
    js = {k: TC[k][l] for k in ("ok", "erreur", "trop", "reseau")}
    sujets = "".join(f'<option value="{k}">{c("s_" + k)}</option>' for k in ("question", "traduction", "guilde", "autre"))
    return f'''<section class="b jad contact" id="contact"><div class="l"><div><h2>{t("contact", l)}</h2><p style="margin:.5rem 0 1rem">{t("contact_txt", l)}</p>
<p class="ou">{c("ou")}</p><a class="mail" href="mailto:{MAIL}">{MAIL}</a></div>
<form class="formcontact" data-contact="{SERVICE_GUILDES}/api/contact" data-lang="{LG[l]}" data-textes="{escape(json.dumps(js, ensure_ascii=False))}">
<div class="deuxc"><label>{c("nom")}<input name="nom" maxlength="60" required autocomplete="name"></label><label>{c("email")}<input name="email" type="email" maxlength="120" required autocomplete="email"></label></div>
<label>{c("sujet")}<select name="sujet">{sujets}</select></label>
<label>{c("message")}<textarea name="message" rows="5" minlength="10" maxlength="3000" required></textarea></label>
<label class="cache" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
<p class="msg" role="status" hidden></p><button class="btn" type="submit">{c("envoyer")}</button></form></div></section>'''


# Lien vers le jeu lui-même (client de Conquest of Azeroth).
JEU = "https://coa-core.org/"
TJ = {
    "question": ("Pas encore le jeu ?", "Don't have the game yet?", "Noch kein Spiel?", "¿Aún no tienes el juego?", "Ещё нет игры?", "Non hai ancora il gioco?", "Ainda não tem o jogo?"),
    "texte": ("Conquest of Azeroth se télécharge gratuitement sur coa-core.org.", "Download Conquest of Azeroth for free on coa-core.org.", "Conquest of Azeroth gibt es kostenlos auf coa-core.org.", "Conquest of Azeroth se descarga gratis en coa-core.org.", "Conquest of Azeroth можно бесплатно скачать на coa-core.org.", "Conquest of Azeroth si scarica gratis da coa-core.org.", "Conquest of Azeroth pode ser baixado gratuitamente em coa-core.org."),
    "bouton": ("Télécharger le jeu", "Download the game", "Spiel herunterladen", "Descargar el juego", "Скачать игру", "Scarica il gioco", "Baixar o jogo"),
}


def lien_jeu(l, classe=""):
    return f'<a{classe} href="{JEU}" target="_blank" rel="noopener">{TJ["bouton"][l]}</a>'


def accueil(l):
    ordre = [ADDONS[i] for i in (0, 1, 2, 5, 6, 4, 3)]
    tr = ADDONS[0]
    return f'''<section class="hero accueil b"><div class="l"><div><h1>{t("home_h1", l)}</h1><p class="i">{t("home_intro", l)}</p>
<div class="bt"><a class="btn" href="{EXE}">{t("telech_exe", l)}</a><a class="btn s" href="{url(tr, l)}">{t("voir_trad", l)}</a></div>
<div class="jeu"><p><b>{TJ["question"][l]}</b> {TJ["texte"][l].replace("coa-core.org", "<span>coa-core.org</span>")}</p>{lien_jeu(l, ' class="btn or"')}</div></div>
{minimap([(a["icone"], a["nom"][l], url(a, l)) for a in ordre], t("carte", l))}</div></section>
{vitrine_guildes(l)}
<section class="b ard phare"><div class="l"><div class="duo">{medaillon("traduction")}<div><h2>{tr["h1"][l]}</h2><p>{tr["court"][l]}</p></div><a class="btn" href="{url(tr, l)}">{t("voir", l)}</a></div><div class="defile" tabindex="0">{img(tr["large"], l)}</div></div></section>
<section class="b"><div class="l"><h2>{t("autres", l)}</h2>{liste(l, ["traduction"])}</div></section>
<section class="b ard"><div class="l deux"><div><h2>{t("inst_titre", l)}</h2><p>{t("inst", l)}</p><div class="bt"><a class="btn" href="{EXE}">{t("telech_exe", l)}</a></div><p class="n">{EXE_NOTE[l]}</p></div>
<div><h2>{t("main_titre", l)}</h2>{etapes(UI["main"], l)}<p class="n">{t("main_note", l)}</p></div></div></section>{contact(l)}'''


def dessin(a, l):
    m, ok = UI["buffs"][l][0], "✓"
    lig = [("Aelwyn", "o", "o", "4:12", "o"), ("Brannoc", "o", "x", "o", "o"), ("Caldris", "1:38", "o", "o", "x"), ("Maelis", "o", "o", "o", "o"), ("Torvek", "x", "o", "3:05", "o")]
    cel = lambda v: f'<span class="ok">{ok}</span>' if v == "o" else f'<span class="no">{m}</span>' if v == "x" else f'<span class="ex">{v}</span>'
    tete = UI["buffs"][l][1:]
    c = '<div class="gr"><b></b>' + "".join(f"<small>{x}</small>" for x in tete) + "".join(f"<b>{r[0]}</b>" + "".join(map(cel, r[1:])) for r in lig) + "</div>"
    nom = "CoA Buff Tracker"
    return f'<figure class="vue"><div class="fen"><div class="t"><svg viewBox="0 0 64 64" aria-hidden="true"><use href="#m-{a["icone"]}"/></svg><span>{nom} by <b>Strez</b></span></div><div class="c">{c}</div></div><figcaption>{t("illus", l)}</figcaption></figure>'


def classes(l):
    m = lambda x: MOTS[x][l]
    th = UI["cl"][l]
    rang = sorted(CL, key=lambda c: CLASSES_FR[c["en"]] if l == 0 else c["en"])
    r = "".join(f'<tr><th scope="row">{CLASSES_FR[c["en"]] + " <small>(" + c["en"] + ")</small>" if l == 0 else c["en"]}</th><td data-l="{th[1]}">{", ".join(map(m, c["roles"]))}</td><td data-l="{th[2]}">{", ".join(map(m, c["arm"]))}</td><td data-l="{th[3]}">{", ".join(c["ten"])}</td></tr>' for c in rang)
    return f'<section class="b"><div class="l"><h2>{t("cl_titre", l)}</h2><p style="margin-top:.6rem">{t("cl_intro", l)}</p><table class="classes"><thead><tr>{"".join(f"<th>{x}</th>" for x in th)}</tr></thead><tbody>{r}</tbody></table></div></section>'


def page_addon(a, l):
    vue = dessin(a, l) if "dessin" in a else f'<figure class="vue">{img(a["image"], l, 'fetchpriority="high"')}</figure>'
    bt = "".join(f'<a class="btn{" s" if i else ""}" href="{u}">{n[l]}</a>' for i, (u, n) in enumerate(a["tel"]))
    fiche = f'<dl class="f"><dt>{t("version", l)}</dt><dd><span data-toc="{a["toc"]}">{a["version"]}</span>{" (Alpha)" if a.get("alpha") else ""}</dd><dt>{t("langues", l)}</dt><dd>{a["langues"][l]}</dd><dt>{t("jeu", l)}</dt><dd>Ascension, Conquest of Azeroth (3.3.5a)<br>{lien_jeu(l)}</dd><dt>{t("prix", l)}</dt><dd>{t("gratuit", l)}</dd></dl>'
    blocs = []
    if "large" in a:
        blocs.append(f'<h2>{a["large_titre"][l]}</h2><div class="phare"><div class="defile" tabindex="0">{img(a["large"], l)}</div></div>')
    if "vue2" in a and (isinstance(a["vue2"][0], str) or a["vue2"][0][l]):  # None : pas d'image dans cette langue
        blocs.append(f'<h2>{a["vue2_titre"][l]}</h2><figure class="vue">{img(a["vue2"], l)}</figure>')
    grand = f'<section class="b ard grand"><div class="l">{"".join(blocs)}</div></section>' if blocs else ""
    note = f'<p class="n">{a["note"][l]}</p>' if "note" in a else f'<p class="n">{t("main_note", l)}</p>'
    avis = f'<p class="avis"><b>{t("alpha", l)}.</b> {t("alpha_txt", l)} <a href="mailto:{MAIL}">{MAIL}</a></p>' if a.get("alpha") else ""
    return f'''<section class="hero ard b"><div class="l"><div><p class="fil"><a href="{url(None, l)}">{t("accueil", l)}</a> / {a["nom"][l]}</p><div class="tt">{medaillon(a["icone"])}<span>{a["nom"][l]} by Strez</span>{alpha(a, l)}</div><h1>{a["h1"][l]}</h1><p class="i">{a["intro"][l]}</p>{avis}<div class="bt">{bt}</div>{fiche}</div>{vue}</div></section>
<section class="b"><div class="l"><h2>{t("faire", l)}</h2><div class="pts">{"".join(f"<div><h3>{x[l]}</h3><p>{y[l]}</p></div>" for x, y in a["points"])}</div></div></section>{grand}{classes(l) if a.get("classes") else ""}
<section class="b{"" if grand else " ard"}"><div class="l deux"><div><h2>{t("installer", l)}</h2>{etapes(a["etapes"], l)}{note}</div>
<div><h2>{t("commandes", l)}</h2><table><tbody>{"".join(f"<tr><td><code>{escape(c)}</code></td><td>{d[l]}</td></tr>" for c, d in a["cmds"])}</tbody></table><div class="qr"><h2 style="margin-top:2.2rem">{t("savoir", l)}</h2>{"".join(f"<h3>{x[l]}</h3><p>{y[l]}</p>" for x, y in a["savoir"])}</div><p class="n"><a href="{a["depot"]}">{t("code", l)}</a></p></div></div></section>
<section class="b"><div class="l"><h2>{t("autres", l)}</h2>{liste(l, [a["id"]])}</div></section>{contact(l)}'''


# Recherche de guilde : page qui affiche les guildes inscrites (même liste que dans le lanceur).
SERVICE_GUILDES = "https://coa-guildes.cartoparcours.workers.dev"
GUILDE = {
    "id": "guildes",
    "slug": ("guildes", "guilds", "gilden", "hermandades", "gildii", "gilde", "guildas"),
    "nom": ("Guildes", "Guilds", "Gilden", "Hermandades", "Гильдии", "Gilde", "Guildas"),
    "titre": ("Recherche de guilde sur Conquest of Azeroth", "Find a guild on Conquest of Azeroth", "Gildensuche für Conquest of Azeroth", "Buscar hermandad en Conquest of Azeroth", "Поиск гильдии на Conquest of Azeroth", "Cerca una gilda su Conquest of Azeroth", "Buscar guilda no Conquest of Azeroth"),
    "meta": ("Trouvez une guilde sur Conquest of Azeroth (Ascension) : filtrez par faction, langue et style de jeu, puis contactez son recruteur.",
             "Find a guild on Conquest of Azeroth (Ascension): filter by faction, language and play style, then contact its recruiter.",
             "Findet eine Gilde auf Conquest of Azeroth (Ascension): nach Fraktion, Sprache und Spielstil filtern und den Rekrutierer anschreiben.",
             "Encuentra una hermandad en Conquest of Azeroth (Ascension): filtra por facción, idioma y estilo de juego y contacta con su reclutador.",
             "Найдите гильдию на Conquest of Azeroth (Ascension): фильтр по фракции, языку и стилю игры, затем напишите рекрутеру.",
             "Trova una gilda su Conquest of Azeroth (Ascension): filtra per fazione, lingua e stile di gioco, poi contatta il reclutatore.",
             "Encontre uma guilda no Conquest of Azeroth (Ascension): filtre por facção, idioma e estilo de jogo e fale com o recrutador."),
}
TG = {
    "intro": ("Les guildes s'inscrivent elles-mêmes avec le formulaire ; chaque inscription est vérifiée avant d'apparaître ici et dans le lanceur CoA Translate.",
              "Guilds register themselves with the form; every entry is checked before it appears here and in the CoA Translate launcher.",
              "Gilden tragen sich selbst über das Formular ein; jeder Eintrag wird geprüft, bevor er hier und im CoA-Translate-Starter erscheint.",
              "Las hermandades se inscriben ellas mismas con el formulario; cada inscripción se revisa antes de aparecer aquí y en el lanzador de CoA Translate.",
              "Гильдии сами добавляют себя через форму; каждая заявка проверяется, прежде чем появится здесь и в лаунчере CoA Translate.",
              "Le gilde si iscrivono da sole con il modulo; ogni iscrizione viene verificata prima di apparire qui e nel launcher di CoA Translate.",
              "As guildas se inscrevem pelo formulário; cada inscrição é verificada antes de aparecer aqui e no lançador do CoA Translate."),
    "faction": ("Faction", "Faction", "Fraktion", "Facción", "Фракция", "Fazione", "Facção"),
    "langue": ("Langue parlée", "Language", "Sprache", "Idioma", "Язык", "Lingua", "Idioma"),
    "style": ("Style de jeu", "Play style", "Spielstil", "Estilo de juego", "Стиль игры", "Stile di gioco", "Estilo de jogo"),
    "toutes": ("Toutes", "All", "Alle", "Todas", "Все", "Tutte", "Todas"),
    "deux": ("Les deux factions", "Both factions", "Beide Fraktionen", "Ambas facciones", "Обе фракции", "Entrambe le fazioni", "Ambas as facções"),
    "s_pve": ("JcE", "PvE", "PvE", "JcE", "PvE", "PvE", "PvE"),
    "s_pvp": ("JcJ", "PvP", "PvP", "JcJ", "PvP", "PvP", "PvP"),
    "s_rp": ("Jeu de rôle", "Roleplay", "Rollenspiel", "Rol", "Ролевая игра", "Gioco di ruolo", "Roleplay"),
    "s_raid": ("Raids", "Raids", "Schlachtzüge", "Bandas", "Рейды", "Incursioni", "Raides"),
    "s_detente": ("Détente", "Casual", "Entspannt", "Relajado", "Без напряга", "Rilassato", "Casual"),
    "s_hardcore": ("Hardcore", "Hardcore", "Hardcore", "Hardcore", "Хардкор", "Hardcore", "Hardcore"),
    "contact": ("Contact en jeu", "In-game contact", "Kontakt im Spiel", "Contacto en el juego", "Связь в игре", "Contatto in gioco", "Contato no jogo"),
    "aucune": ("Aucune guilde ne correspond pour l'instant. Inscrivez la vôtre !", "No matching guild yet. Register yours!", "Noch keine passende Gilde. Tragt Eure ein!", "Aún no hay ninguna hermandad que coincida. ¡Inscribe la tuya!", "Пока нет подходящих гильдий. Добавьте свою!", "Ancora nessuna gilda corrispondente. Iscrivi la tua!", "Nenhuma guilda corresponde por enquanto. Inscreva a sua!"),
    "charge": ("Chargement des guildes…", "Loading guilds…", "Gilden werden geladen…", "Cargando hermandades…", "Загрузка гильдий…", "Caricamento delle gilde…", "Carregando guildas…"),
    "erreur": ("La liste des guildes ne répond pas. Réessayez dans un instant.", "The guild list is not responding. Try again in a moment.", "Die Gildenliste antwortet nicht. Versucht es gleich noch einmal.", "La lista de hermandades no responde. Inténtalo de nuevo en un momento.", "Список гильдий не отвечает. Попробуйте чуть позже.", "L'elenco delle gilde non risponde. Riprova tra poco.", "A lista de guildas não está respondendo. Tente novamente em instantes."),
    "n": ("{a} guilde(s) affichée(s) sur {b}", "{a} of {b} guilds shown", "{a} von {b} Gilden angezeigt", "{a} de {b} hermandades mostradas", "Показано гильдий: {a} из {b}", "{a} gilde mostrate su {b}", "{a} de {b} guildas exibidas"),
    "inscrire": ("Inscrire ma guilde", "Register my guild", "Meine Gilde eintragen", "Inscribir mi hermandad", "Добавить мою гильдию", "Iscrivi la mia gilda", "Inscrever minha guilda"),
}
INSCRIPTION = {
    "id": "inscription",
    "slug": ("guildes/inscription", "guilds/register", "gilden/eintragen", "hermandades/inscripcion", "gildii/zayavka", "gilde/iscrizione", "guildas/inscricao"),
    "nom": TG["inscrire"],
    "titre": ("Inscrire ma guilde – Conquest of Azeroth", "Register my guild – Conquest of Azeroth", "Meine Gilde eintragen – Conquest of Azeroth", "Inscribir mi hermandad – Conquest of Azeroth", "Добавить мою гильдию – Conquest of Azeroth", "Iscrivi la mia gilda – Conquest of Azeroth", "Inscrever minha guilda – Conquest of Azeroth"),
    "meta": ("Inscrivez votre guilde de Conquest of Azeroth : elle apparaîtra sur le site et dans le lanceur CoA Translate après vérification.",
             "Register your Conquest of Azeroth guild: it will appear on the site and in the CoA Translate launcher once checked.",
             "Tragt Eure Gilde für Conquest of Azeroth ein: Nach der Prüfung erscheint sie auf der Website und im CoA-Translate-Starter.",
             "Inscribe tu hermandad de Conquest of Azeroth: aparecerá en el sitio y en el lanzador de CoA Translate tras la revisión.",
             "Добавьте свою гильдию Conquest of Azeroth: после проверки она появится на сайте и в лаунчере CoA Translate.",
             "Iscrivi la tua gilda di Conquest of Azeroth: apparirà sul sito e nel launcher di CoA Translate dopo la verifica.",
             "Inscreva sua guilda do Conquest of Azeroth: ela aparecerá no site e no lançador do CoA Translate após a verificação."),
}
TF = {
    "intro": ("Remplissez ce formulaire : votre guilde apparaîtra dans la liste du site et dans le lanceur CoA Translate dès qu'elle aura été vérifiée.",
              "Fill in this form: your guild will appear in the site's list and in the CoA Translate launcher as soon as it has been checked.",
              "Füllt dieses Formular aus: Eure Gilde erscheint in der Liste der Website und im CoA-Translate-Starter, sobald sie geprüft wurde.",
              "Rellena este formulario: tu hermandad aparecerá en la lista del sitio y en el lanzador de CoA Translate en cuanto se revise.",
              "Заполните форму: гильдия появится в списке на сайте и в лаунчере CoA Translate сразу после проверки.",
              "Compila questo modulo: la tua gilda apparirà nell'elenco del sito e nel launcher di CoA Translate appena verificata.",
              "Preencha este formulário: sua guilda aparecerá na lista do site e no lançador do CoA Translate assim que for verificada."),
    "nom": ("Nom de la guilde", "Guild name", "Name der Gilde", "Nombre de la hermandad", "Название гильдии", "Nome della gilda", "Nome da guilda"),
    "desc": ("Présentation (500 caractères max.)", "Description (500 characters max.)", "Beschreibung (max. 500 Zeichen)", "Presentación (máx. 500 caracteres)", "Описание (до 500 символов)", "Presentazione (max 500 caratteri)", "Apresentação (máx. 500 caracteres)"),
    "recruteur": ("Personnage à contacter en jeu", "Character to contact in game", "Ansprechpartner im Spiel", "Personaje de contacto en el juego", "Персонаж для связи в игре", "Personaggio da contattare in gioco", "Personagem para contato no jogo"),
    "discord": ("Lien d'invitation Discord (facultatif)", "Discord invite link (optional)", "Discord-Einladungslink (optional)", "Enlace de invitación de Discord (opcional)", "Ссылка-приглашение в Discord (необязательно)", "Link di invito Discord (facoltativo)", "Link de convite do Discord (opcional)"),
    "image": ("Image ou blason de la guilde (facultatif)", "Guild image or emblem (optional)", "Bild oder Wappen der Gilde (optional)", "Imagen o emblema de la hermandad (opcional)", "Изображение или герб гильдии (необязательно)", "Immagine o stemma della gilda (facoltativo)", "Imagem ou brasão da guilda (opcional)"),
    "imageaide": ("JPEG, PNG ou WebP. L'image est recadrée en carré et réduite automatiquement.", "JPEG, PNG or WebP. The image is cropped to a square and resized automatically.", "JPEG, PNG oder WebP. Das Bild wird automatisch quadratisch zugeschnitten und verkleinert.", "JPEG, PNG o WebP. La imagen se recorta en cuadrado y se reduce automáticamente.", "JPEG, PNG или WebP. Изображение автоматически обрезается до квадрата и уменьшается.", "JPEG, PNG o WebP. L'immagine viene ritagliata a quadrato e ridotta automaticamente.", "JPEG, PNG ou WebP. A imagem é cortada em quadrado e reduzida automaticamente."),
    "imageretirer": ("Retirer l'image", "Remove image", "Bild entfernen", "Quitar la imagen", "Убрать изображение", "Rimuovi immagine", "Remover imagem"),
    "imageerreur": ("Cette image ne peut pas être lue. Essayez un autre fichier.", "This image can't be read. Try another file.", "Dieses Bild kann nicht gelesen werden. Versucht eine andere Datei.", "No se puede leer esta imagen. Prueba con otro archivo.", "Не удаётся прочитать изображение. Попробуйте другой файл.", "Impossibile leggere questa immagine. Prova un altro file.", "Não foi possível ler esta imagem. Tente outro arquivo."),
    "unstyle": ("(au moins un)", "(at least one)", "(mindestens einer)", "(al menos uno)", "(хотя бы один)", "(almeno uno)", "(pelo menos um)"),
    "envoyer": ("Envoyer l'inscription", "Send registration", "Eintrag senden", "Enviar inscripción", "Отправить заявку", "Invia iscrizione", "Enviar inscrição"),
    "merci": ("Merci ! Votre guilde apparaîtra dans la liste dès qu'elle aura été vérifiée.", "Thank you! Your guild will appear in the list as soon as it has been checked.", "Danke! Eure Gilde erscheint in der Liste, sobald sie geprüft wurde.", "¡Gracias! Tu hermandad aparecerá en la lista en cuanto se revise.", "Спасибо! Гильдия появится в списке сразу после проверки.", "Grazie! La tua gilda apparirà nell'elenco appena verificata.", "Obrigado! Sua guilda aparecerá na lista assim que for verificada."),
    "erreur": ("Il manque une information (nom, faction, langue, au moins un style, contact), un champ est trop long ou le lien Discord n'est pas une invitation valide.",
               "Something is missing (name, faction, language, at least one style, contact), a field is too long or the Discord link is not a valid invite.",
               "Es fehlt eine Angabe (Name, Fraktion, Sprache, mindestens ein Stil, Kontakt), ein Feld ist zu lang oder der Discord-Link ist keine gültige Einladung.",
               "Falta un dato (nombre, facción, idioma, al menos un estilo, contacto), un campo es demasiado largo o el enlace de Discord no es una invitación válida.",
               "Не хватает данных (название, фракция, язык, хотя бы один стиль, контакт), поле слишком длинное или ссылка Discord не является приглашением.",
               "Manca un'informazione (nome, fazione, lingua, almeno uno stile, contatto), un campo è troppo lungo o il link Discord non è un invito valido.",
               "Falta uma informação (nome, facção, idioma, pelo menos um estilo, contato), um campo é longo demais ou o link do Discord não é um convite válido."),
    "trop": ("Trop d'inscriptions envoyées depuis votre connexion aujourd'hui. Réessayez demain.", "Too many registrations sent from your connection today. Try again tomorrow.", "Heute wurden zu viele Einträge von Eurer Verbindung gesendet. Versucht es morgen erneut.", "Se han enviado demasiadas inscripciones desde tu conexión hoy. Inténtalo mañana.", "Сегодня с вашего подключения отправлено слишком много заявок. Попробуйте завтра.", "Troppe iscrizioni inviate oggi dalla tua connessione. Riprova domani.", "Muitas inscrições enviadas da sua conexão hoje. Tente amanhã."),
    "reseau": ("L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez.", "Sending failed. Check your connection and try again.", "Das Senden ist fehlgeschlagen. Prüft Eure Verbindung und versucht es erneut.", "El envío ha fallado. Comprueba tu conexión e inténtalo de nuevo.", "Не удалось отправить. Проверьте подключение и попробуйте снова.", "Invio non riuscito. Controlla la connessione e riprova.", "O envio falhou. Verifique sua conexão e tente novamente."),
    "retour": ("Voir la liste des guildes", "See the guild list", "Zur Gildenliste", "Ver la lista de hermandades", "К списку гильдий", "Vedi l'elenco delle gilde", "Ver a lista de guildas"),
}


def page_inscription(l):
    g, f = (lambda k: escape(TG[k][l])), (lambda k: escape(TF[k][l]))
    styles = ("pve", "pvp", "rp", "raid", "detente", "hardcore")
    radio = lambda v, x, coche=False: f'<label><input type="radio" name="faction" value="{v}" required{" checked" if coche else ""}> {x}</label>'
    js = {k: TF[k][l] for k in ("merci", "erreur", "trop", "reseau", "imageerreur")}
    return f'''<section class="b accueil"><div class="l guildes inscription"><p class="fil"><a href="{url(None, l)}">{t("accueil", l)}</a> › <a href="{url(GUILDE, l)}">{GUILDE["nom"][l]}</a> › {g("inscrire")}</p>
<h1>{g("inscrire")}</h1><p class="i">{f("intro")}</p>
<form class="formguilde" data-inscription="{SERVICE_GUILDES}/api/inscrire" data-textes="{escape(json.dumps(js, ensure_ascii=False))}">
<label>{f("nom")}<input name="nom" maxlength="40" required autocomplete="off"></label>
<fieldset><legend>{g("faction")}</legend><div class="choix">{radio("alliance", "Alliance")}{radio("horde", "Horde")}{radio("deux", g("deux"))}</div></fieldset>
<label>{g("langue")}<select name="langue" required>{"".join(f'<option value="{c}"{" selected" if c == LG[l] else ""}>{n}</option>' for c, n in NOMS_PARLEES.items())}</select></label>
<fieldset><legend>{g("style")} <small>{f("unstyle")}</small></legend><div class="choix">{"".join(f'<label><input type="checkbox" name="styles" value="{s}"> {g("s_" + s)}</label>' for s in styles)}</div></fieldset>
<label>{f("desc")}<textarea name="description" maxlength="500" rows="4"></textarea></label>
<div class="champimage"><label>{f("image")}<input name="fichier" type="file" accept="image/jpeg,image/png,image/webp"></label><small>{f("imageaide")}</small>
<div class="apercu" hidden><img alt=""><button type="button" class="btn s">{f("imageretirer")}</button></div></div>
<label>{f("recruteur")}<input name="recruteur" maxlength="40" required autocomplete="off"></label>
<label>{f("discord")}<input name="discord" type="url" maxlength="120" placeholder="https://discord.gg/…" autocomplete="off"></label>
<label class="cache" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
<p class="msg" role="status" hidden></p>
<div class="bt"><button class="btn" type="submit">{f("envoyer")}</button><a class="btn s" href="{url(GUILDE, l)}">{f("retour")}</a></div>
</form></div></section>'''


NOMS_PARLEES = {"fr": "Français", "en": "English", "de": "Deutsch", "es": "Español", "ru": "Русский", "it": "Italiano", "pt": "Português"}


# Mise en avant de la recherche de guilde sur l'accueil.
TA = {
    "nouveau": ("Nouveau", "New", "Neu", "Novedad", "Новое", "Novità", "Novidade"),
    "titre": ("Trouvez votre guilde", "Find your guild", "Findet Eure Gilde", "Encuentra tu hermandad", "Найдите свою гильдию", "Trova la tua gilda", "Encontre sua guilda"),
    "texte": ("La recherche de guilde rassemble les guildes de Conquest of Azeroth qui recrutent, dans toutes les langues. Filtrez par faction, langue et style de jeu, puis contactez leur recruteur.",
              "Guild search brings together the Conquest of Azeroth guilds that are recruiting, in every language. Filter by faction, language and play style, then contact their recruiter.",
              "Die Gildensuche sammelt die Gilden von Conquest of Azeroth, die Mitglieder suchen, in allen Sprachen. Filtert nach Fraktion, Sprache und Spielstil und schreibt dann ihren Rekrutierer an.",
              "La búsqueda de hermandad reúne las hermandades de Conquest of Azeroth que reclutan, en todos los idiomas. Filtra por facción, idioma y estilo de juego y contacta con su reclutador.",
              "Поиск гильдии собирает гильдии Conquest of Azeroth, которые набирают игроков, на всех языках. Фильтруйте по фракции, языку и стилю игры и пишите рекрутеру.",
              "La ricerca di gilde riunisce le gilde di Conquest of Azeroth che reclutano, in tutte le lingue. Filtra per fazione, lingua e stile di gioco, poi contatta il reclutatore.",
              "A busca de guildas reúne as guildas do Conquest of Azeroth que estão recrutando, em todos os idiomas. Filtre por facção, idioma e estilo de jogo e fale com o recrutador."),
    "p1": ("Filtres combinables : JcJ, raids, jeu de rôle, détente…", "Combine filters: PvP, raids, roleplay, casual…", "Kombinierbare Filter: PvP, Schlachtzüge, Rollenspiel, entspannt…", "Filtros combinables: JcJ, bandas, rol, relajado…", "Сочетаемые фильтры: PvP, рейды, ролевая игра, без напряга…", "Filtri combinabili: PvP, incursioni, gioco di ruolo, rilassato…", "Filtros combináveis: PvP, raides, roleplay, casual…"),
    "p2": ("Chaque guilde avec son blason, sa présentation et son Discord", "Every guild with its emblem, description and Discord", "Jede Gilde mit Wappen, Beschreibung und Discord", "Cada hermandad con su emblema, su presentación y su Discord", "У каждой гильдии — герб, описание и Discord", "Ogni gilda con il suo stemma, la presentazione e il Discord", "Cada guilda com seu brasão, sua apresentação e seu Discord"),
    "p3": ("Aussi dans le lanceur CoA Translate", "Also in the CoA Translate launcher", "Auch im CoA-Translate-Starter", "También en el lanzador de CoA Translate", "Также в лаунчере CoA Translate", "Anche nel launcher di CoA Translate", "Também no lançador do CoA Translate"),
    "chercher": ("Chercher une guilde", "Find a guild", "Gilde suchen", "Buscar hermandad", "Найти гильдию", "Cerca una gilda", "Buscar guilda"),
}


def vitrine_guildes(l):
    a = lambda k: escape(TA[k][l])
    g = lambda k: escape(TG[k][l])
    puces = "".join(f'<span class="{"on" if i in (1, 3) else ""}">{g("s_" + s)}</span>' for i, s in enumerate(("pve", "pvp", "rp", "raid", "detente")))
    cartes = "".join(f'<div class="mc {c}"><i></i><div><b style="width:{w}%"></b><u></u><u style="width:{v}%"></u></div></div>' for c, w, v in (("al", 62, 80), ("ho", 48, 66), ("nz", 70, 54)))
    return f'''<section class="b vitrine"><div class="l"><div class="vt"><span class="badge">{a("nouveau")}</span><h2>{a("titre")}</h2><p>{a("texte")}</p>
<ul class="coches">{"".join(f"<li>{a(k)}</li>" for k in ("p1", "p2", "p3"))}</ul>
<div class="bt"><a class="btn" href="{url(GUILDE, l)}">{a("chercher")}</a><a class="btn s" href="{url(INSCRIPTION, l)}">{g("inscrire")}</a></div></div>
<a class="maquette" href="{url(GUILDE, l)}" aria-hidden="true" tabindex="-1"><div class="mf">{puces}</div>{cartes}</a></div></section>'''


def page_guildes(l):
    g = lambda k: TG[k][l]
    puce = lambda filtre, v, texte, actif=False: f'<button type="button" data-f="{filtre}" data-v="{v}"{" aria-pressed=true" if actif else " aria-pressed=false"}>{escape(texte)}</button>'
    ligne = lambda filtre, titre, choix: f'<div class="filtre"><span>{escape(titre)}</span>{puce(filtre, "", g("toutes"), True)}{"".join(puce(filtre, v, x) for v, x in choix)}</div>'
    styles = ("pve", "pvp", "rp", "raid", "detente", "hardcore")
    js = {"deux": g("deux"), "contact": g("contact"), "aucune": g("aucune"), "erreur": g("erreur"), "n": g("n"),
          "styles": {s: g("s_" + s) for s in styles}, "langues": NOMS_PARLEES}
    form = url(INSCRIPTION, l)
    return f'''<section class="b accueil"><div class="l guildes"><p class="fil"><a href="{url(None, l)}">{t("accueil", l)}</a> › {GUILDE["nom"][l]}</p>
<h1>{GUILDE["titre"][l]}</h1><p class="i">{escape(g("intro"))}</p>
<div class="bt"><a class="btn" href="{form}">{escape(g("inscrire"))}</a></div>
<div class="filtres">{ligne("faction", g("faction"), [("alliance", "Alliance"), ("horde", "Horde")])}{ligne("langue", g("langue"), list(NOMS_PARLEES.items()))}{ligne("style", g("style"), [(s, g("s_" + s)) for s in styles])}</div>
<p class="compteur" aria-live="polite"></p>
<div class="cartes-guildes" data-guildes="{SERVICE_GUILDES}/guildes" data-textes="{escape(json.dumps(js, ensure_ascii=False))}"><p class="vide">{escape(g("charge"))}</p></div>
</div></section>'''


def entete(a, l):
    nav = f'<details class="lang addons"><summary>{t("addons", l)}</summary><ul>' + "".join(f'<li><a href="{url(x, l)}"{" aria-current=page" if x is a else ""}>{x["nom"][l]}</a></li>' for x in ADDONS) + "</ul></details>"
    marque = t("site", l).replace("Strez", "<i>Strez</i>")
    menu = f'<details class="lang"><summary aria-label="{t("langues", l)} : {NOMS[l]}">{LG[l].upper()}</summary><ul>' + "".join(f'<li><a href="{url(a, i)}" hreflang="{LG[i]}" lang="{LG[i]}"{" aria-current=true" if i == l else ""}>{NOMS[i]}</a></li>' for i in TOUTES) + "</ul></details>"
    compte = f'<a class="compte" href="{chemin(COMPTE, l)}" data-compte><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg><span>{t("compte", l)}</span></a>'
    return f'<header class="site"><div class="l"><a class="marque" href="{url(None, l)}">{marque}</a><div class="outils"><a class="rub" href="{url(GUILDE, l)}"{" aria-current=page" if a in (GUILDE, INSCRIPTION) else ""}>{GUILDE["nom"][l]}</a><nav aria-label="{t("addons", l)}">{nav}</nav>{compte}{menu}</div></div></header>'


def pied(l):
    return f'<footer><div class="l"><nav>{"".join(f"""<a href="{url(x, l)}">{x["nom"][l]}</a>""" for x in ADDONS)}<a href="{url(GUILDE, l)}">{GUILDE["nom"][l]}</a>{lien_jeu(l)}<a href="{GH.rstrip("/")}">GitHub</a><a href="{chemin(MEMBRES, l)}">{t("membres", l)}</a><a href="{chemin(COMPTE, l)}">{t("espace", l)}</a></nav><p>{t("legal", l)}</p></div></footer>'


def corps(a, l):
    return entete(a, l) + '<main id="contenu">' + (page_guildes(l) if a is GUILDE else page_inscription(l) if a is INSCRIPTION else page_addon(a, l) if a else accueil(l)) + "</main>" + pied(l)


def partage(a, l):
    """Image montrée quand la page est partagée (1200 x 630)."""
    return f'{BASE}/assets/partage/{LG[l]}-{a["id"] if a and a not in (GUILDE, INSCRIPTION) else "accueil"}.jpg'


def donnees(a, l):
    """Données structurées (schema.org) : ce que la page présente, écrit pour les moteurs de recherche."""
    u, racine = BASE + chemin(a, l), BASE + chemin(None, l)
    strez = {"@type": "Person", "@id": BASE + "/#strez", "name": "Strez", "url": BASE + "/", "sameAs": [GH.rstrip("/")]}
    site = {"@type": "WebSite", "@id": BASE + "/#site", "name": "Addons CoA by Strez", "alternateName": ["CoA addons by Strez", "Addons Conquest of Azeroth"],
            "url": BASE + "/", "inLanguage": list(LG), "publisher": {"@id": BASE + "/#strez"}}
    titre, meta = (a["titre"][l], a["meta"][l]) if a else (t("home_titre", l), t("home_meta", l))
    page = {"@type": "WebPage", "@id": u, "url": u, "name": titre, "description": meta, "inLanguage": LG[l],
            "isPartOf": {"@id": BASE + "/#site"}, "primaryImageOfPage": {"@type": "ImageObject", "url": partage(a, l), "width": 1200, "height": 630}}
    g = [site, strez, page]
    if not a:
        page["mainEntity"] = {"@type": "ItemList", "numberOfItems": len(ADDONS), "itemListElement": [
            {"@type": "ListItem", "position": n, "name": x["nom"][l], "url": BASE + chemin(x, l)} for n, x in enumerate(ADDONS, 1)]}
        return {"@context": "https://schema.org", "@graph": g}
    etapes_fil = [(t("accueil", l), racine)] + ([(GUILDE["nom"][l], BASE + chemin(GUILDE, l))] if a is INSCRIPTION else [])
    etapes_fil.append((TG["inscrire"][l] if a is INSCRIPTION else a["nom"][l], u))
    page["breadcrumb"] = {"@id": u + "#fil"}
    g.append({"@type": "BreadcrumbList", "@id": u + "#fil", "itemListElement": [{"@type": "ListItem", "position": n, "name": x, "item": y} for n, (x, y) in enumerate(etapes_fil, 1)]})
    if a not in (GUILDE, INSCRIPTION):
        page["mainEntity"] = {"@id": u + "#addon"}
        app = {"@type": "SoftwareApplication", "@id": u + "#addon", "name": a["nom"][l] + " by Strez", "url": u, "description": meta, "inLanguage": LG[l],
               "applicationCategory": "GameApplication", "operatingSystem": "Windows", "softwareRequirements": "World of Warcraft 3.3.5a (Ascension, Conquest of Azeroth)",
               "featureList": [re.sub("<[^>]+>", "", x[l]) for x, _ in a["points"]], "downloadUrl": a["tel"][0][0], "image": partage(a, l), "sameAs": a["depot"],
               "isAccessibleForFree": True, "author": {"@id": BASE + "/#strez"}, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}}
        vue = a.get("large") or a.get("image") or a.get("vue2")
        if vue:
            n = vue[0] if isinstance(vue[0], str) else vue[0][l]
            if n:
                app["screenshot"] = {"@type": "ImageObject", "url": f"{BASE}/assets/images/{n}.webp", "width": vue[1], "height": vue[2], "caption": vue[3][l]}
        g.append(app)
    return {"@context": "https://schema.org", "@graph": g}


import hashlib
VERSION_CSS = hashlib.sha256((ICI / "style.css").read_bytes()).hexdigest()[:8]
VERSION_JS = hashlib.sha256((ICI / "site.js").read_bytes()).hexdigest()[:8]


def html(a, l):
    titre, meta = (a["titre"][l], a["meta"][l]) if a else (t("home_titre", l), t("home_meta", l))
    u = BASE + chemin(a, l)
    og, ecriture = partage(a, l), "cyrillic" if LG[l] == "ru" else "latin"
    autres = "".join(f'<meta property="og:locale:alternate" content="{OG[i]}">\n' for i in TOUTES if i != l)
    alt = "".join(f'<link rel="alternate" hreflang="{h}" href="{BASE}{chemin(a, i)}">\n' for h, i in [*((LG[i], i) for i in TOUTES), ("x-default", 1)])
    return f'''<!DOCTYPE html>
<html lang="{LG[l]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(titre)}</title>
<meta name="description" content="{escape(meta)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<meta name="google-site-verification" content="{GOOGLE}">
<link rel="canonical" href="{u}">
{alt}<meta property="og:type" content="website">
<meta property="og:site_name" content="{t("site", l)}">
<meta property="og:title" content="{escape(titre)}">
<meta property="og:description" content="{escape(meta)}">
<meta property="og:url" content="{u}">
<meta property="og:locale" content="{OG[l]}">
{autres}<meta property="og:image" content="{og}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:alt" content="{escape(titre)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1a2430">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/icones/icone-180.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/polices/philosopher-{ecriture}-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/polices/alegreya-sans-{ecriture}-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/style.css?v={VERSION_CSS}">
<script type="application/ld+json">{json.dumps(donnees(a, l), ensure_ascii=False)}</script>
</head>
<body>
<a class="saut" href="#contenu">{t("aller", l)}</a>
{symboles(LG[l])}
{corps(a, l)}
<script src="/assets/site.js?v={VERSION_JS}" defer></script>
</body>
</html>
'''


def site():
    urls = []
    # Une page garde sa date dans le plan du site tant que son contenu ne change pas.
    plan = RACINE / "sitemap.xml"
    dates = dict(re.findall(r"<loc>([^<]+)</loc><lastmod>([^<]+)</lastmod>", plan.read_text("utf8"))) if plan.exists() else {}
    for l in TOUTES:
        for a in [None, *ADDONS, GUILDE, INSCRIPTION]:
            f = RACINE / chemin(a, l).strip("/") / "index.html"
            f.parent.mkdir(parents=True, exist_ok=True)
            page, u = html(a, l), BASE + chemin(a, l)
            if u not in dates or not f.exists() or f.read_text("utf8") != page:
                dates[u] = date.today().isoformat()
            f.write_text(page, "utf8")
            urls.append((a, l, u, list(dict.fromkeys(re.findall(r'<img src="(/assets/images/[^"]+)"', page)))))
    shutil.copy(ICI / "style.css", RACINE / "assets/style.css")
    shutil.copy(ICI / "site.js", RACINE / "assets/site.js")
    # Espace membre et back-office (pages fixes, en français, non référencées).
    for n in ("espace.css", "espace.js"):
        shutil.copy(ICI / "espace" / n, RACINE / "assets" / n)
    # Espace membre : pages du compte et des membres dans chaque langue ; back-office en français.
    v = {f: hashlib.sha256((ICI / d / f).read_bytes()).hexdigest()[:8] for d, f in (("", "style.css"), ("espace", "espace.css"), ("espace", "espace.js"))}
    v["site.js"] = VERSION_JS
    nom_classe = lambda c, l: CLASSES_FR[c["en"]] if l == 0 else c["en"]

    def espace(modele, a, l):
        page = (ICI / "espace" / modele).read_text("utf8")
        for f, h in v.items():
            page = page.replace(f'/assets/{f}"', f'/assets/{f}?v={h}"')
        rang = sorted(CL, key=lambda c: nom_classe(c, l))
        classes = "".join(f'<option value="{escape(c["en"])}">{escape(nom_classe(c, l))}</option>' for c in rang)
        esp = {"t": {k: x[l] for k, x in TE.items()}, "lang": LG[l], "membres": chemin(MEMBRES, l), "compte": chemin(COMPTE, l),
               "classes": {c["en"]: nom_classe(c, l) for c in CL}, "classesFr": {c["en"]: CLASSES_FR[c["en"]] for c in CL}}
        page = page.replace("<!--ENTETE-->", entete(a, l)).replace("<!--CLASSES-->", classes)
        page = page.replace("{{ESP}}", "<script>window.ESP=" + json.dumps(esp, ensure_ascii=False).replace("</", "<\\/") + "</script>")
        page = page.replace("{{LANG}}", LG[l]).replace("{{SITE}}", t("site", l)).replace("{{URL_COMPTE}}", chemin(COMPTE, l))
        page = re.sub(r"\{\{(\w+)\}\}", lambda m: TE[m.group(1)][l], page)
        return page

    for l in TOUTES:
        for a, modele in ((COMPTE, "compte.html"), (MEMBRES, "membres.html")):
            d = RACINE / chemin(a, l).strip("/")
            d.mkdir(parents=True, exist_ok=True)
            (d / "index.html").write_text(espace(modele, a, l), "utf8")
    (RACINE / "backoffice").mkdir(exist_ok=True)
    (RACINE / "backoffice" / "index.html").write_text(espace("backoffice.html", None, 0), "utf8")
    from dessins import GLYPHES
    s = symboles()
    un = s.split('<symbol id="m-codex" viewBox="0 0 64 64">')[1].split("</symbol>")[0]
    (RACINE / "favicon.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{un}</svg>', "utf8")
    x = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
    for a, l, u, images in urls:
        x += f"<url><loc>{u}</loc><lastmod>{dates[u]}</lastmod>" + "".join(f'<xhtml:link rel="alternate" hreflang="{LG[i]}" href="{BASE}{chemin(a, i)}"/>' for i in TOUTES)
        x += f'<xhtml:link rel="alternate" hreflang="x-default" href="{BASE}{chemin(a, 1)}"/>' + "".join(f"<image:image><image:loc>{BASE}{i}</image:loc></image:image>" for i in images) + "</url>\n"
    plan.write_text(x + "</urlset>\n", "utf8")
    # Les pages de compte ne sont pas bloquées ici : elles portent « noindex », que Google doit pouvoir lire pour les écarter.
    (RACINE / "robots.txt").write_text(f"User-agent: *\nAllow: /\nDisallow: /source/\n\nSitemap: {BASE}/sitemap.xml\n", "utf8")
    (RACINE / "site.webmanifest").write_text(json.dumps({"name": "Addons CoA by Strez", "short_name": "Addons CoA", "start_url": "/", "display": "browser",
        "background_color": "#0e131b", "theme_color": "#1a2430", "icons": [{"src": f"/assets/icones/icone-{n}.png", "sizes": f"{n}x{n}", "type": "image/png"} for n in (192, 512)]}, ensure_ascii=False, indent=1), "utf8")
    (RACINE / ".nojekyll").write_text("")
    (RACINE / "404.html").write_text(f'''<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>{UI["p404"][0]}</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/assets/style.css"></head>
<body>{symboles()}<main class="b"><div class="l"><h1>{UI["p404"][0]}</h1>{liste(0, [])}<ul class="n">{"".join(f'<li lang="{LG[i]}">{UI["p404"][i]}. <a href="{chemin(None, i)}">{UI["site"][i]}</a></li>' for i in TOUTES if i)}</ul></div></main></body></html>
''', "utf8")


def apercu(d):
    d = Path(d)
    shutil.copytree(RACINE / "assets", d / "assets", dirs_exist_ok=True)
    css = (ICI / "style.css").read_text("utf8").replace("url(polices/", "url(assets/polices/")
    pages = ""
    for l in TOUTES:
        for a in [None, *ADDONS]:
            pages += f'<div class="page" data-p="{LG[l]}-{a["id"] if a else "accueil"}" lang="{LG[l]}" hidden>{corps(a, l).replace(" id=\"contenu\"", "")}</div>\n'
    # Chaque dessin de minimap a ses propres dégradés : une page cachée ne peut pas les fournir.
    pages = pages.split('<svg class="carte"')
    pages = pages[0] + "".join('<svg class="carte"' + (p.replace('id="rond"', f'id="rond{i}"').replace("#rond)", f"#rond{i})").replace('id="mer"', f'id="mer{i}"').replace("#mer)", f"#mer{i})").replace('id="terre"', f'id="terre{i}"').replace("#terre)", f"#terre{i})").replace('id="ombre"', f'id="ombre{i}"').replace("#ombre)", f"#ombre{i})")) for i, p in enumerate(pages[1:]))
    (d / "index.html").write_text(f'''<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Aperçu du site Addons CoA</title>
<meta name="claude:search" content="Preview of a French and English website that promotes seven free World of Warcraft Ascension, Conquest of Azeroth addons. Browse the home page and one page per addon with screenshots, installation steps and commands. Dark slate and jade look with an illustrated minimap.">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>{css}</style></head>
<body>{symboles()}{pages}
<script>{{
const pages=[...document.querySelectorAll('.page')];
const montre=()=>{{const h=location.hash.slice(1);const p=pages.find(x=>x.dataset.p===h)||pages[0];pages.forEach(x=>x.hidden=x!==p);document.documentElement.lang=p.lang;scrollTo(0,0)}};
addEventListener('hashchange',montre);montre();
}}</script></body></html>''', "utf8")


if APERCU:
    apercu(sys.argv[2])
else:
    site()
