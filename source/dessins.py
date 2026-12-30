"""Dessins SVG : médaillons des addons et minimap de l'accueil."""
import math


def _arc(r, a, b):
    p = lambda t: f"{32 + r * math.cos(math.radians(t)):.2f} {32 + r * math.sin(math.radians(t)):.2f}"
    return f"M{p(a)}A{r} {r} 0 0 1 {p(b)}"


GLYPHES = {
    "traduction": '<path d="M17 20h30a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H28l-7 7v-7h-4a3 3 0 0 1-3-3V23a3 3 0 0 1 3-3z" fill="#5aa9f5"/><path d="M23 38V25h8M23 31.500h7M36 38V25h4.500a3.700 3.700 0 0 1 0 7.400H36m4 0 4 5.600" fill="none" stroke="#0d131b" stroke-width="3"/>',
    "codex": '<path d="M13 27q10-3 18 2v20q-8-5-18-2z" fill="#eef3f6"/><path d="M51 27q-10-3-18 2v20q8-5 18-2z" fill="#cbd8e0"/><path d="M16.500 32q6-1 11 1.500M16.500 37q6-1 11 1.500M16.500 42q6-1 11 1.500M47.500 32q-6-1-11 1.500M47.500 37q-6-1-11 1.500M47.500 42q-6-1-11 1.500" stroke="#7d92a3" stroke-width="1.600" fill="none"/><path d="M32 12l2 5.500 5.500 2-5.500 2-2 5.500-2-5.500-5.500-2 5.500-2z" fill="#f5b942"/>',
    "buffs": '<path d="M32 15 47 30v8L32 24 17 38v-8z" fill="#ff6f6b"/><path d="M32 30 47 45v8L32 39 17 53v-8z" fill="#ffb9b3" transform="translate(0 -3)"/>',
    "jetons": '<path d="M32 13l16.500 9.500v19L32 51l-16.500-9.500v-19z" fill="#f5b942"/><path d="M32 18.500l11.500 6.700v13.600L32 45.500l-11.500-6.700V25.200z" fill="none" stroke="#0d131b" stroke-width="2.400"/><path d="M32 23.500l5.500 8.500-5.500 8.500-5.500-8.500z" fill="#0d131b"/>',
    "pierres": '<rect x="19" y="14" width="26" height="36" rx="10" fill="#9cc0f0"/><path d="M19 40v0a10 10 0 0 0 10 10h6a10 10 0 0 0 10-10q-13 7-26 0z" fill="#7199d0"/><path d="M32 43V22m-7 8 7-8 7 8m-14 7 7-7 7 7" fill="none" stroke="#0d131b" stroke-width="3.200"/>',
    "stats": '<rect x="19" y="33" width="7.500" height="10" rx="1.200" fill="#c4a5ff"/><rect x="28.250" y="27" width="7.500" height="16" rx="1.200" fill="#9b72f2"/><rect x="37.500" y="20" width="7.500" height="23" rx="1.200" fill="#f5b942"/>',
    "heritage": '<path d="M32 13l15 6v14q0 12-15 19-15-7-15-19V19z" fill="#f7d37a"/><path d="M32 18l10.500 4.200V33q0 8.500-10.500 13.700Q21.500 41.500 21.500 33V22.200z" fill="none" stroke="#0d131b" stroke-width="2"/><path d="M27.500 25v13M36.500 25v13M27.500 31.500h9" fill="none" stroke="#0d131b" stroke-width="3.200"/>',
}


def symboles(langue="fr"):
    """Le médaillon de CoA Translate porte le code de la langue, comme en jeu."""
    code = "FR" if langue in ("fr", "en") else langue.upper()
    s = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'
    for n, g in GLYPHES.items():
        if n == "traduction" and code != "FR":
            g = g.split("<path", 2)
            g = "<path" + g[1] + f'<text x="32" y="38" text-anchor="middle" font-family="Alegreya Sans,Segoe UI,sans-serif" font-size="19" font-weight="700" fill="#0d131b">{code}</text>'
        s += (f'<symbol id="m-{n}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="#0a0f16"/><circle cx="32" cy="32" r="24" fill="#121b26"/>'
              f'<path d="{_arc(27.5, -35, 122)}" fill="none" stroke="#35d0a5" stroke-width="5"/><path d="{_arc(27.5, 145, 302)}" fill="none" stroke="#1f9482" stroke-width="5"/>{g}</symbol>')
    return s + "</defs></svg>"


def medaillon(n):
    return f'<svg class="med" viewBox="0 0 64 64" aria-hidden="true"><use href="#m-{n}"/></svg>'


def minimap(liens, titre):
    """liens : liste de (icone, nom, url), dans l'ordre des aiguilles d'une montre, en partant du haut."""
    pin = lambda x, y, k=1: f'<g transform="translate({x} {y}) scale({k})"><path d="M0-26 13 4H-13z" fill="#1c6b57"/><path d="M0-26 13 4H0z" fill="#14503f"/><path d="M0-12 16 18H-16z" fill="#23806a"/><path d="M0-12 16 18H0z" fill="#185c4a"/><path d="M-3 18h6v7h-6z" fill="#3d2c22"/></g>'
    mont = lambda x, y, k: f'<g transform="translate({x} {y}) scale({k})"><path d="M-60 40-14-42 8-14 22-32 66 40z" fill="#8795a3"/><path d="M-14-42 8-14 4 40H66L22-32 8-14z" fill="#5d6b7a"/><path d="M-14-42-30-14l9 5 8-8 9 7 5-6z" fill="#eef3f6"/><path d="M22-32 11-17l8 5 6-5 8 3z" fill="#d3dee6"/></g>'
    s = f'<svg class="carte" viewBox="0 0 700 640" role="group" aria-label="{titre}">'
    s += '<defs><clipPath id="rond"><circle cx="350" cy="318" r="212"/></clipPath><linearGradient id="mer" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b6f86"/><stop offset="1" stop-color="#0e3a55"/></linearGradient><linearGradient id="terre" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5aa874"/><stop offset="1" stop-color="#2b6f5c"/></linearGradient><radialGradient id="ombre"><stop offset=".72" stop-color="#0e131b" stop-opacity="0"/><stop offset="1" stop-color="#0e131b" stop-opacity=".6"/></radialGradient></defs>'
    s += '<g clip-path="url(#rond)"><rect x="130" y="100" width="440" height="440" fill="url(#mer)"/>'
    s += '<path d="M160 60q60 90 30 150t30 110q50 40 30 110t80 140h300V60z" fill="#d8c48c"/><path d="M182 60q58 92 30 150t30 104q50 42 32 112t82 144h300V60z" fill="url(#terre)"/>'
    s += '<path d="M600 250q-90 0-120 50t-80 40-70 50-60 20" fill="none" stroke="#1b6f86" stroke-width="15" stroke-linecap="round"/><path d="M330 90q-10 90 40 130t30 120 70 110 20 110" fill="none" stroke="#e2cd94" stroke-width="9" stroke-dasharray="1 0"/><path d="M388 322l34 22" stroke="#6b4a30" stroke-width="22"/><path d="M392 318l34 22M384 330l34 22" stroke="#a87c52" stroke-width="4"/>'
    s += mont(470, 190, 1.05) + mont(410, 160, .7) + mont(530, 235, .7)
    for x, y, k in [(280, 190, 1), (305, 215, 1.1), (262, 228, .9), (292, 252, 1), (330, 262, .8), (330, 440, 1), (362, 462, 1.1), (322, 478, 1), (395, 490, .9), (356, 505, 1), (520, 380, 1), (545, 405, 1), (512, 415, 1.1)]:
        s += pin(x, y, k)
    s += '<g transform="translate(446 392)"><path d="M-26 22V-8h52v30z" fill="#c9b893"/><path d="M6 22V-8h20v30z" fill="#9c8b6a"/><path d="M-32-6 0-30 32-6z" fill="#b5473f"/><path d="M0-30 32-6H6z" fill="#8a302c"/><path d="M-14 22V6h12v16z" fill="#3d2c22"/><path d="M12 2h8v8h-8z" fill="#f5b942"/></g>'
    s += '<g stroke="#9fd6e2" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"><path d="M160 300q9-7 18 0t18 0M176 380q9-7 18 0t18 0M206 452q9-7 18 0t18 0M150 230q9-7 18 0"/></g>'
    s += '<circle cx="350" cy="318" r="212" fill="url(#ombre)"/><path d="M372 292l15 36-15-9-15 9z" fill="#ffe27a" stroke="#4b3a08" stroke-width="3" stroke-linejoin="round"/></g>'
    s += '<circle cx="350" cy="318" r="219" fill="none" stroke="#0a0f16" stroke-width="20"/><circle cx="350" cy="318" r="219" fill="none" stroke="#344656" stroke-width="12"/><circle cx="350" cy="318" r="211" fill="none" stroke="#35d0a5" stroke-width="3"/>'
    for (ic, nom, url), a in zip(liens, (-90, -42, 8, 58, 122, 172, 222)):
        x, y = 350 + 222 * math.cos(math.radians(a)), 318 + 222 * math.sin(math.radians(a))
        s += f'<a href="{url}"><g class="m"><use href="#m-{ic}" x="{x - 50:.0f}" y="{y - 50:.0f}" width="100" height="100"/></g><text x="{x:.0f}" y="{y + 74:.0f}" text-anchor="middle">{nom}</text></a>'
    return s + "</svg>"
