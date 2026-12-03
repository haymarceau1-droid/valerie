/* Salle de jeux : onglets, chargement à la demande */
{
  const tabs = [...document.querySelectorAll('.tab')];
  const mounted = {};
  function show(name, focus) {
    tabs.forEach(t => {
      const on = t.dataset.g === name;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      document.getElementById('g-' + t.dataset.g).hidden = !on;
      if (on && focus) t.focus();
    });
    if (!mounted[name]) {
      try { mounted[name] = window.JEUX[name].mount(document.getElementById('g-' + name)); }
      catch (e) { document.getElementById('g-' + name).textContent = 'Oups, ce jeu ne s\'est pas chargé.'; console.error(e); }
    }
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.dataset.g));
    t.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); show(tabs[(i + d + tabs.length) % tabs.length].dataset.g, true); }
    });
  });
  window.JEUX_TEST = { show, mounted };
  const sec = document.getElementById('jeux');
  const start = () => { if (!mounted.match3) show('match3'); };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { start(); io.disconnect(); } }, { rootMargin: '400px' });
    io.observe(sec);
  } else start();
}
