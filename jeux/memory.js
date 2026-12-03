/* Memory : retrouve les 8 paires de décorations */
(function () {
  const NAMES = ['Boule rouge', 'Étoile', 'Sapin', 'Cadeau', 'Bonbon', 'Flocon', 'Cloche', 'Sucre d\'orge'];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmt = s => ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0');

  function mount(root) {
    root.innerHTML = `
<div class="g">
  <div class="g-top">
    <div><h3>Memory</h3><p>Retourne deux cartes à la fois et retrouve les paires, en un minimum de coups.</p></div>
    <div class="stats">
      <div class="stat"><b data-s="moves">0</b><span>Coups</span></div>
      <div class="stat"><b data-s="time">0:00</b><span>Temps</span></div>
      <div class="stat"><b data-s="best">–</b><span>Record</span></div>
    </div>
  </div>
  <div class="mm" data-s="grid"></div>
  <p class="msg" data-s="msg" role="status"></p>
  <div class="g-btns"><button class="gbtn main" data-a="new" type="button">Nouvelle partie</button></div>
</div>`;
    const $ = k => root.querySelector(`[data-s="${k}"]`);
    const grid = $('grid');
    let first = null, lock = false, moves = 0, found = 0, t0 = 0, timer = null, best = 0;
    try { best = +localStorage.getItem('valerie-mm-best') || 0; } catch (e) {}
    const showBest = () => { $('best').textContent = best || '–'; };

    function newGame() {
      clearInterval(timer); timer = null; first = null; lock = false; moves = 0; found = 0; t0 = 0;
      $('moves').textContent = 0; $('time').textContent = '0:00'; $('msg').textContent = ''; $('msg').className = 'msg'; showBest();
      const deck = shuffle([...Array(16).keys()].map(i => i % 8));
      grid.innerHTML = deck.map((k, i) => `
<button type="button" class="card2" data-k="${k}" aria-label="Carte ${i + 1}, face cachée">
  <span class="f back"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#pb"/></svg></span>
  <span class="f face"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#p${k}"/></svg></span>
</button>`).join('');
    }
    function flip(c, up) {
      c.classList.toggle('up', up);
      const i = [...grid.children].indexOf(c) + 1;
      c.setAttribute('aria-label', up ? 'Carte ' + i + ' : ' + NAMES[+c.dataset.k] : 'Carte ' + i + ', face cachée');
    }
    grid.addEventListener('click', e => {
      const c = e.target.closest('.card2');
      if (!c || lock || c === first || c.classList.contains('up')) return;
      if (!timer) { t0 = Date.now(); timer = setInterval(() => { $('time').textContent = fmt(Math.round((Date.now() - t0) / 1000)); }, 1000); }
      flip(c, true);
      if (!first) { first = c; return; }
      moves++; $('moves').textContent = moves;
      const a = first; first = null;
      if (a.dataset.k === c.dataset.k) {
        a.classList.add('done'); c.classList.add('done'); found++;
        if (found === 8) {
          clearInterval(timer);
          const rec = !best || moves < best;
          if (rec) { best = moves; try { localStorage.setItem('valerie-mm-best', best); } catch (err) {} showBest(); }
          const m = $('msg'); m.className = 'msg win';
          m.textContent = 'Bravo Valérie ! ' + moves + ' coups en ' + fmt(Math.round((Date.now() - t0) / 1000)) + (rec ? ' · nouveau record !' : '');
          if (window.festif) window.festif.burst(grid);
        }
      } else {
        lock = true;
        setTimeout(() => { flip(a, false); flip(c, false); lock = false; }, 850);
      }
    });
    root.addEventListener('click', e => { if (e.target.closest('[data-a="new"]')) newGame(); });
    newGame();
    return { newGame, found: () => found };
  }
  window.JEUX = window.JEUX || {};
  window.JEUX.memory = { mount };
})();
