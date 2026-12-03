/* Trio de Noël : jeu d'alignement (3 identiques ou plus) */
(function () {
  const N = 8, KINDS = 6, MOVES = 25, GOAL = 1200;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = reduce ? 0 : 1;
  const sleep = ms => new Promise(r => setTimeout(r, ms * D));
  const rnd = n => Math.floor(Math.random() * n);

  function mount(root) {
    root.innerHTML = `
<div class="g">
  <div class="g-top">
    <div><h3>Trio de Noël</h3><p>Échange deux décorations voisines pour en aligner trois ou plus.</p></div>
    <div class="stats">
      <div class="stat"><b data-s="score">0</b><span>Score</span></div>
      <div class="stat"><b data-s="moves">${MOVES}</b><span>Coups</span></div>
      <div class="stat"><b data-s="best">0</b><span>Record</span></div>
    </div>
  </div>
  <div class="prog" title="Objectif : ${GOAL} points"><i data-s="bar" style="width:0%"></i></div>
  <div class="m3" data-s="board">
    <div class="in" data-s="in"><div class="bg">${'<i></i>'.repeat(N * N)}</div></div>
    <div class="over" data-s="over" hidden>
      <h4 data-s="otitle"></h4><p data-s="otext"></p>
      <button class="gbtn main" data-a="new" type="button">Rejouer</button>
    </div>
  </div>
  <p class="msg" data-s="msg" role="status">Objectif : ${GOAL} points en ${MOVES} coups.</p>
  <div class="g-btns">
    <button class="gbtn" data-a="hint" type="button">Un indice</button>
    <button class="gbtn main" data-a="new" type="button">Nouvelle partie</button>
  </div>
</div>`;
    const $ = k => root.querySelector(`[data-s="${k}"]`);
    const boardEl = $('board'), inEl = $('in');
    let b = [], score = 0, moves = MOVES, busy = false, ended = false, sel = null, drag = null, reached = false;
    let best = 0;
    try { best = +localStorage.getItem('valerie-m3-best') || 0; } catch (e) {}

    const place = o => { o.el.style.setProperty('--r', o.r); o.el.style.setProperty('--c', o.c); };
    function mk(t, r, c) {
      const el = document.createElement('div');
      el.className = 'tile';
      el.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#p${t}"/></svg>`;
      const o = { t, el, r, c }; el.__o = o; place(o); inEl.appendChild(el); return o;
    }
    function ui() {
      $('score').textContent = score; $('moves').textContent = moves;
      $('best').textContent = best; $('bar').style.width = Math.min(100, score / GOAL * 100) + '%';
    }
    function say(t, cls) { const m = $('msg'); m.textContent = t; m.className = 'msg' + (cls ? ' ' + cls : ''); }

    function fill() {
      inEl.querySelectorAll('.tile').forEach(e => e.remove());
      do {
        b = Array.from({ length: N }, () => Array(N).fill(null));
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          let t;
          do { t = rnd(KINDS); }
          while ((c >= 2 && b[r][c - 1].t === t && b[r][c - 2].t === t) || (r >= 2 && b[r - 1][c].t === t && b[r - 2][c].t === t));
          b[r][c] = { t, r, c };
        }
      } while (!findMove());
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) b[r][c] = mk(b[r][c].t, r, c);
    }
    function findMatches() {
      const s = new Set();
      for (let r = 0; r < N; r++) for (let c = 0; c < N;) {
        let k = c;
        while (k + 1 < N && b[r][c] && b[r][k + 1] && b[r][k + 1].t === b[r][c].t) k++;
        if (b[r][c] && k - c >= 2) for (let i = c; i <= k; i++) s.add(b[r][i]);
        c = k + 1;
      }
      for (let c = 0; c < N; c++) for (let r = 0; r < N;) {
        let k = r;
        while (k + 1 < N && b[r][c] && b[k + 1][c] && b[k + 1][c].t === b[r][c].t) k++;
        if (b[r][c] && k - r >= 2) for (let i = r; i <= k; i++) s.add(b[i][c]);
        r = k + 1;
      }
      return s;
    }
    function swapData(a, c2) {
      const { r: r1, c: c1 } = a, { r: r2, c: cc2 } = c2;
      b[r1][c1] = c2; b[r2][cc2] = a;
      a.r = r2; a.c = cc2; c2.r = r1; c2.c = c1;
    }
    function findMove() {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const r2 = r + dr, c2 = c + dc;
        if (r2 >= N || c2 >= N) continue;
        const A = b[r][c], B = b[r2][c2];
        const t = A.t; A.t = B.t; B.t = t;           // échange rapide des types seulement
        const ok = findMatches().size > 0;
        B.t = A.t; A.t = t;
        if (ok) return [A, B];
      }
      return null;
    }
    const clearHint = () => inEl.querySelectorAll('.hint').forEach(e => e.classList.remove('hint'));
    function unselect() { if (sel) sel.el.classList.remove('sel'); sel = null; }

    function floatText(txt, o) {
      const f = document.createElement('span');
      f.className = 'float'; f.textContent = txt;
      f.style.left = ((o.c + .3) / N * 100) + '%'; f.style.top = ((o.r + .2) / N * 100) + '%';
      inEl.appendChild(f); setTimeout(() => f.remove(), 950);
    }

    async function resolve() {
      let combo = 0;
      for (;;) {
        const m = findMatches(); if (!m.size) break;
        combo++;
        const gain = m.size * 10 * combo; score += gain;
        const first = [...m][0];
        floatText('+' + gain + (combo > 1 ? ' x' + combo : ''), first);
        m.forEach(o => { o.el.classList.add('pop'); b[o.r][o.c] = null; });
        ui(); await sleep(280);
        m.forEach(o => o.el.remove());
        const fresh = [];
        for (let c = 0; c < N; c++) {
          let w = N - 1;
          for (let r = N - 1; r >= 0; r--) if (b[r][c]) {
            if (r !== w) { const o = b[r][c]; b[w][c] = o; b[r][c] = null; o.r = w; place(o); }
            w--;
          }
          for (let k = 0; w >= 0; w--, k++) {
            const o = mk(rnd(KINDS), -1 - k, c); o.el.classList.add('drop'); b[w][c] = o; fresh.push([o, w]);
          }
        }
        void inEl.offsetWidth;
        fresh.forEach(([o, w]) => { o.r = w; place(o); });
        await sleep(360);
        fresh.forEach(([o]) => o.el.classList.remove('drop'));
      }
      return combo;
    }

    async function tryMove(a, c2) {
      if (busy || ended || moves <= 0) return;
      busy = true; unselect(); clearHint();
      swapData(a, c2); place(a); place(c2);
      await sleep(240);
      if (!findMatches().size) {
        swapData(a, c2); place(a); place(c2); await sleep(240);
        say('Pas d\'alignement ici, essaie autre chose.'); busy = false; return;
      }
      moves--; ui(); say('');
      await resolve();
      if (!reached && score >= GOAL) {
        reached = true; say('Objectif atteint ! Continue pour battre ton record.', 'win');
        if (window.festif) window.festif.burst($('bar'));
      }
      if (moves > 0 && !findMove()) {
        say('Plus de combinaison possible : je mélange tout !');
        await sleep(500); fill(); await sleep(100);
      }
      if (moves <= 0) finish();
      busy = false;
    }

    function finish() {
      ended = true;
      const win = score >= GOAL, rec = score > best;
      if (rec) { best = score; try { localStorage.setItem('valerie-m3-best', best); } catch (e) {} }
      ui();
      $('otitle').textContent = win ? 'Bravo Valérie !' : 'Presque !';
      $('otext').textContent = score + ' points' + (rec ? ' · nouveau record !' : '') + (win ? '' : ' (objectif : ' + GOAL + ')');
      $('over').hidden = false;
      if (win && window.festif) window.festif.burst($('over'));
    }

    function tap(o) {
      if (busy || ended) return;
      if (!sel) { sel = o; o.el.classList.add('sel'); return; }
      if (sel === o) { unselect(); return; }
      if (Math.abs(sel.r - o.r) + Math.abs(sel.c - o.c) === 1) { const a = sel; unselect(); tryMove(a, o); }
      else { unselect(); sel = o; o.el.classList.add('sel'); }
    }
    boardEl.addEventListener('pointerdown', e => {
      const el = e.target.closest('.tile'); if (!el || busy || ended) return;
      drag = { o: el.__o, x: e.clientX, y: e.clientY, moved: false };
      try { boardEl.setPointerCapture(e.pointerId); } catch (err) {}
    });
    boardEl.addEventListener('pointermove', e => {
      if (!drag || drag.moved || busy) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, cell = inEl.clientWidth / N;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * .4) return;
      drag.moved = true;
      let r = drag.o.r, c = drag.o.c;
      if (Math.abs(dx) > Math.abs(dy)) c += dx > 0 ? 1 : -1; else r += dy > 0 ? 1 : -1;
      const t = b[r] && b[r][c]; if (t) tryMove(drag.o, t);
    });
    boardEl.addEventListener('pointerup', () => { if (!drag) return; const d = drag; drag = null; if (!d.moved) tap(d.o); });
    boardEl.addEventListener('pointercancel', () => { drag = null; });

    function newGame() {
      if (busy) return;
      score = 0; moves = MOVES; ended = false; reached = false; unselect();
      $('over').hidden = true; fill(); ui(); say('Objectif : ' + GOAL + ' points en ' + MOVES + ' coups.');
    }
    root.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'new') newGame();
      if (a.dataset.a === 'hint' && !busy && !ended) {
        clearHint(); const m = findMove(); if (m) m.forEach(o => o.el.classList.add('hint'));
      }
    });
    fill(); ui();
    return { state: () => ({ score, moves, ended, busy }), board: () => b, tryMove, findMove, newGame };
  }
  window.JEUX = window.JEUX || {};
  window.JEUX.match3 = { mount };
})();
