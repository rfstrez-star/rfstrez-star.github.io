// Affiche la version publiée sur GitHub. Sans réponse, la version écrite dans la page reste affichée.
document.querySelectorAll("[data-toc]").forEach(async (e) => {
  try {
    const r = await fetch(e.dataset.toc);
    const v = r.ok && (await r.text()).match(/^## Version:\s*([\d.]+)/m);
    if (v) e.textContent = v[1];
  } catch {}
});
