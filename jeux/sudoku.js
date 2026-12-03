/* Sudoku : grilles générées à chaque partie, solution unique */
(function () {
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const row = i => (i / 9) | 0, col = i => i % 9, box = i => ((row(i) / 3) | 0) * 3 + ((col(i) / 3) | 0);
  const pc = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };

  // Solveur à masques de bits. mode 'count' : compte jusqu'à `limit` solutions ; mode 'fill' : une solution aléatoire.
  function solve(g, limit, random) {
    const R = new Int16Array(9), C = new Int16Array(9), B = new Int16Array(9);
    for (let i = 0; i < 81; i++) if (g[i]) { const m = 1 << (g[i] - 1); R[row(i)] |= m; C[col(i)] |= m; B[box(i)] |= m; }
    let count = 0;
    (function rec() {
      let best = -1, bm = 0, bn = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) {
        const m = ~(R[row(i)] | C[col(i)] | B[box(i)]) & 0x1ff, n = pc(m);
        if (n < bn) { best = i; bm = m; bn = n; if (n <= 1) break; }
      }
      if (best < 0) { count++; return; }
      if (bn === 0) return;
      const ds = []; for (let d = 0; d < 9; d++) if (bm & (1 << d)) ds.push(d);
      if (random) shuffle(ds);
      for (const d of ds) {
        const m = 1 << d, r = row(best), c = col(best), b = box(best);
        g[best] = d + 1; R[r] |= m; C[c] |= m; B[b] |= m;
        rec();
        if (count >= limit) return;                 // on garde la grille remplie en mode 'fill'
        g[best] = 0; R[r] &= ~m; C[c] &= ~m; B[b] &= ~m;
      }
    })();
    return count;
  }
  function makePuzzle(givens) {
    const sol = new Int8Array(81); solve(sol, 1, true);
    const pz = Int8Array.from(sol); let left = 81;
    for (const i of shuffle([...Array(81).keys()])) {
      if (left <= givens) break;
      const v = pz[i]; pz[i] = 0;
      if (solve(Int8Array.from(pz), 2, false) !== 1) pz[i] = v; else left--;
    }
    return { pz, sol };
  }

  const LEVELS = { easy: ['Facile', 42], mid: ['Moyen', 34], hard: ['Difficile', 28] };

  function mount(root) {
    root.innerHTML = `
<div class="g">
  <div class="g-top">
    <div><h3>Sudoku</h3><p>Chaque ligne, colonne et bloc de 3×3 contient les chiffres de 1 à 9.</p></div>
    <div class="stats">
      <div class="stat"><b data-s="time">0:00</b><span>Temps</span></div>
      <div class="stat"><b data-s="left">0</b><span>Restantes</span></div>
    </div>
  </div>
  <div class="lv" data-s="lv"></div>
  <div class="sd" data-s="grid" tabindex="0" role="grid" aria-label="Grille de sudoku"></div>
  <div class="pad" data-s="pad"></div>
  <p class="msg" data-s="msg" role="status"></p>
  <div class="g-btns">
    <button class="gbtn" data-a="notes" aria-pressed="false" type="button">Notes</button>
    <button class="gbtn" data-a="erase" type="button">Effacer</button>
    <button class="gbtn" data-a="hint" type="button">Indice</button>
    <button class="gbtn" data-a="check" type="button">Vérifier</button>
    <button class="gbtn main" data-a="new" type="button">Nouvelle grille</button>
  </div>
</div>`;
    const $ = k => root.querySelector(`[data-s="${k}"]`);
    const gridEl = $('grid'), padEl = $('pad'), lvEl = $('lv');
    let level = 'easy', given, cur, sol, notes, sel = -1, nMode = false, t0 = 0, timer = null, done = false, badSet = new Set(), hints = 0;

    const cells = [];
    for (let i = 0; i < 81; i++) {
      const d = document.createElement('div');
      d.setAttribute('role', 'gridcell'); d.tabIndex = -1; d.dataset.i = i;
      gridEl.appendChild(d); cells.push(d);
    }
    padEl.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-n="${n}" aria-label="Chiffre ${n}">${n}</button>`).join('');
    lvEl.innerHTML = Object.entries(LEVELS).map(([k, v]) => `<button class="gbtn" type="button" data-lv="${k}" aria-pressed="${k === level}">${v[0]}</button>`).join('');

    function say(t, cls) { const m = $('msg'); m.textContent = t; m.className = 'msg' + (cls ? ' ' + cls : ''); }
    function fmt(s) { return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0'); }

    function conflicts() {
      const bad = new Set();
      for (const get of [row, col, box]) {
        const seen = {};
        for (let i = 0; i < 81; i++) if (cur[i]) {
          const k = get(i) + '-' + cur[i];
          (seen[k] = seen[k] || []).push(i);
        }
        for (const k in seen) if (seen[k].length > 1) seen[k].forEach(i => bad.add(i));
      }
      return bad;
    }
    function render() {
      const sv = sel >= 0 ? cur[sel] : 0, conf = conflicts();
      let empty = 0; const count = Array(10).fill(0);
      for (let i = 0; i < 81; i++) {
        const el = cells[i], v = cur[i];
        if (!v) empty++; else count[v]++;
        let cls = 'c';
        if (given[i]) cls += ' g'; else if (v) cls += ' u';
        if (row(i) % 3 === 2 && row(i) < 8) cls += ' r2';
        if (col(i) % 3 === 2 && col(i) < 8) cls += ' c2';
        if (sel >= 0) {
          if (i === sel) cls += ' sel';
          else if (row(i) === row(sel) || col(i) === col(sel) || box(i) === box(sel)) cls += ' rel';
          if (i !== sel && sv && v === sv) cls += ' same';
        }
        if (v && !given[i] && (conf.has(i) || badSet.has(i))) cls += ' err';
        el.className = cls;
        if (v) el.textContent = v;
        else if (notes[i]) el.innerHTML = '<div class="n">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<span>' + (notes[i] & (1 << (n - 1)) ? n : '') + '</span>').join('') + '</div>';
        else el.textContent = '';
      }
      $('left').textContent = empty;
      padEl.querySelectorAll('button').forEach(b => { b.disabled = count[+b.dataset.n] >= 9; });
    }
    function win() {
      done = true; clearInterval(timer);
      say('Bravo Valérie ! Grille résolue en ' + fmt(Math.round((Date.now() - t0) / 1000)) + (hints ? ' (' + hints + ' indice' + (hints > 1 ? 's' : '') + ')' : '') + '.', 'win');
      if (window.festif) window.festif.burst(gridEl);
    }
    function checkWin() { for (let i = 0; i < 81; i++) if (cur[i] !== sol[i]) return; win(); }
    function setVal(i, d) {
      if (done || i < 0 || given[i]) return;
      badSet.clear();
      if (d && nMode && !cur[i]) { notes[i] ^= 1 << (d - 1); render(); return; }
      cur[i] = d; notes[i] = 0;
      if (d) for (let j = 0; j < 81; j++) if (j !== i && !cur[j] && (row(j) === row(i) || col(j) === col(i) || box(j) === box(i))) notes[j] &= ~(1 << (d - 1));
      render(); if (d) checkWin();
    }
    function newGame() {
      clearInterval(timer);
      say('Génération de la grille…');
      setTimeout(() => {
        const { pz, sol: s } = makePuzzle(LEVELS[level][1]);
        given = pz.map(v => v !== 0); cur = Int8Array.from(pz); sol = s; notes = new Uint16Array(81);
        sel = -1; done = false; hints = 0; badSet.clear(); t0 = Date.now();
        timer = setInterval(() => { $('time').textContent = fmt(Math.round((Date.now() - t0) / 1000)); }, 1000);
        $('time').textContent = '0:00'; say(''); render();
      }, 20);
    }

    gridEl.addEventListener('pointerdown', e => {
      const c = e.target.closest('[data-i]'); if (!c) return;
      sel = +c.dataset.i; render();
    });
    padEl.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) setVal(sel, +b.dataset.n); });
    lvEl.addEventListener('click', e => {
      const b = e.target.closest('[data-lv]'); if (!b) return;
      level = b.dataset.lv; lvEl.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); newGame();
    });
    gridEl.addEventListener('keydown', e => {
      const k = e.key;
      if (/^[1-9]$/.test(k)) { if (sel < 0) sel = 40; setVal(sel, +k); e.preventDefault(); }
      else if (k === 'Backspace' || k === 'Delete' || k === '0') { setVal(sel, 0); e.preventDefault(); }
      else if (k.startsWith('Arrow')) {
        if (sel < 0) sel = 40;
        const r = row(sel) + (k === 'ArrowDown') - (k === 'ArrowUp'), c = col(sel) + (k === 'ArrowRight') - (k === 'ArrowLeft');
        if (r >= 0 && r < 9 && c >= 0 && c < 9) sel = r * 9 + c;
        render(); e.preventDefault();
      } else if (k === 'n' || k === 'N') { toggleNotes(); }
    });
    function toggleNotes() { nMode = !nMode; root.querySelector('[data-a="notes"]').setAttribute('aria-pressed', nMode); }
    root.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      const act = a.dataset.a;
      if (act === 'new') newGame();
      else if (act === 'notes') toggleNotes();
      else if (act === 'erase') setVal(sel, 0);
      else if (act === 'hint' && !done) {
        let i = sel;
        if (i < 0 || given[i] || cur[i] === sol[i]) {
          const opts = []; for (let j = 0; j < 81; j++) if (cur[j] !== sol[j]) opts.push(j);
          if (!opts.length) return; i = opts[rnd(opts.length)];
        }
        sel = i; nMode = false; root.querySelector('[data-a="notes"]').setAttribute('aria-pressed', 'false');
        hints++; setVal(i, sol[i]); say('Indice : un chiffre a été placé.');
      } else if (act === 'check' && !done) {
        badSet = new Set(); for (let i = 0; i < 81; i++) if (cur[i] && !given[i] && cur[i] !== sol[i]) badSet.add(i);
        render(); say(badSet.size ? badSet.size + ' erreur' + (badSet.size > 1 ? 's' : '') + ' repérée' + (badSet.size > 1 ? 's' : '') + ' en rouge.' : 'Tout est correct pour l\'instant, continue !');
      }
    });
    newGame();
    return { sol: () => sol, cur: () => cur, setVal };
  }
  window.JEUX = window.JEUX || {};
  window.JEUX.sudoku = { mount };
})();
