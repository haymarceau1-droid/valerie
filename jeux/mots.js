/* Mots fléchés : grilles dans mots-data.js */
(function () {
  const clean = v => (v || '').normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase().slice(-1);

  function mount(root) {
    root.innerHTML = `
<div class="g">
  <div class="g-top">
    <div><h3>Mots fléchés</h3><p>Touche une case, écris la réponse. Touche-la encore pour changer de sens.</p></div>
    <div class="stats">
      <div class="stat"><b data-s="grid">1</b><span>Grille</span></div>
      <div class="stat"><b data-s="left">0</b><span>Restantes</span></div>
    </div>
  </div>
  <div class="mf-clue" data-s="clue" aria-live="polite">Choisis une case pour commencer.</div>
  <div class="mf" data-s="mf"></div>
  <p class="msg" data-s="msg" role="status"></p>
  <div class="g-btns">
    <button class="gbtn" data-a="hint" type="button">Indice</button>
    <button class="gbtn" data-a="word" type="button">Révéler le mot</button>
    <button class="gbtn" data-a="check" type="button">Vérifier</button>
    <button class="gbtn" data-a="clear" type="button">Effacer</button>
    <button class="gbtn main" data-a="next" type="button">Autre grille</button>
  </div>
</div>`;
    const $ = k => root.querySelector(`[data-s="${k}"]`);
    const mf = $('mf');
    let gi = 0, W, H, cells, slots, cellSlot, inputs, sol, act = null, wasCur = false, done = false;

    const say = (t, cls) => { const m = $('msg'); m.textContent = t; m.className = 'msg' + (cls ? ' ' + cls : ''); };
    const el = (r, c) => cells[r][c];
    const isL = (r, c) => r >= 0 && c >= 0 && r < H && c < W && inputs[r][c];

    function build() {
      const g = window.MOTS[gi]; W = g.w; H = g.h; done = false; act = null;
      cells = []; inputs = []; sol = []; slots = []; cellSlot = [];
      mf.style.gridTemplateColumns = `repeat(${W},1fr)`; mf.innerHTML = '';
      for (let r = 0; r < H; r++) { cells.push([]); inputs.push([]); sol.push([]); cellSlot.push(Array.from({ length: W }, () => ({ a: -1, d: -1 }))); }
      for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        const v = g.cells[r][c], d = document.createElement('div');
        if (typeof v === 'string' && v.length === 1) {
          d.className = 'l'; sol[r][c] = v;
          const i = document.createElement('input');
          i.maxLength = 2; i.autocomplete = 'off'; i.spellcheck = false; i.autocapitalize = 'characters';
          i.setAttribute('aria-label', 'Ligne ' + (r + 1) + ', colonne ' + (c + 1));
          i.dataset.r = r; i.dataset.c = c; d.appendChild(i); inputs[r][c] = i;
        } else if (Array.isArray(v)) {
          d.className = 'd'; inputs[r][c] = null;
          const two = v[0] && v[1];
          [[v[0], '→', 'a'], [v[1], '↓', 'd']].forEach(([txt, ar, dir]) => {
            if (!txt) return;
            const p = document.createElement('p'); if (two) p.className = 'two';
            p.innerHTML = '<span></span> <span class="ar">' + ar + '</span>'; p.firstChild.textContent = txt;
            d.appendChild(p);
            const cs = []; let rr = r + (dir === 'd' ? 1 : 0), cc = c + (dir === 'a' ? 1 : 0);
            while (rr < H && cc < W && typeof g.cells[rr][cc] === 'string' && g.cells[rr][cc].length === 1) { cs.push([rr, cc]); if (dir === 'a') cc++; else rr++; }
            slots.push({ dir, cells: cs, clue: txt, box: d });
            cs.forEach(([a, b]) => { cellSlot[a][b][dir] = slots.length - 1; });
          });
          d.dataset.r = r; d.dataset.c = c;
        } else { d.className = 'd deco'; d.textContent = 'Noël'; inputs[r][c] = null; }
        cells[r][c] = d; mf.appendChild(d);
      }
      $('grid').textContent = gi + 1; $('clue').innerHTML = 'Choisis une case pour commencer.'; say(''); count();
    }
    function count() {
      let left = 0; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (inputs[r][c] && !inputs[r][c].value) left++;
      $('left').textContent = left; return left;
    }
    function select(r, c, dir) {
      const cs = cellSlot[r][c];
      if (!dir || cs[dir] < 0) dir = (act && cs[act.dir] >= 0) ? act.dir : (cs.a >= 0 ? 'a' : 'd');
      if (cs[dir] < 0) return;
      act = { r, c, dir, slot: cs[dir] };
      mf.querySelectorAll('.cur,.hl,.on').forEach(x => x.classList.remove('cur', 'hl', 'on'));
      const s = slots[act.slot];
      s.cells.forEach(([a, b]) => el(a, b).classList.add('hl'));
      el(r, c).classList.add('cur'); s.box.classList.add('on');
      $('clue').innerHTML = '<span style="color:#d12a2f;font-weight:700">' + (dir === 'a' ? '→' : '↓') + '</span> <span></span>';
      $('clue').lastChild.textContent = s.clue + ' (' + s.cells.length + ' lettres)';
      if (document.activeElement !== inputs[r][c]) inputs[r][c].focus({ preventScroll: true });
    }
    function step(delta) {   // avance/recule dans le mot actif
      const s = slots[act.slot], i = s.cells.findIndex(([a, b]) => a === act.r && b === act.c) + delta;
      if (i >= 0 && i < s.cells.length) select(s.cells[i][0], s.cells[i][1], act.dir);
      return i >= 0 && i < s.cells.length;
    }
    function win() {
      done = true; say('Bravo Valérie ! Grille terminée.', 'win');
      if (window.festif) window.festif.burst(mf);
    }
    function checkWin() {
      if (count()) return;
      for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (inputs[r][c] && inputs[r][c].value !== sol[r][c]) { say('Toutes les cases sont remplies, mais il reste des erreurs : appuie sur « Vérifier ».'); return; }
      win();
    }
    function setLetter(r, c, v, given) {
      const i = inputs[r][c]; i.value = v; el(r, c).classList.remove('bad');
      if (given) el(r, c).classList.add('given');
    }

    mf.addEventListener('pointerdown', e => {
      const d = e.target.closest('.l'); wasCur = !!(d && d.classList.contains('cur'));
    });
    mf.addEventListener('click', e => {
      const clue = e.target.closest('.d');
      if (clue && clue.dataset.r !== undefined) {   // toucher une définition → première case du mot
        const r = +clue.dataset.r, c = +clue.dataset.c;
        const idx = slots.findIndex(s => s.box === clue && (act ? s.dir !== act.dir || s.box !== slots[act.slot].box : true));
        const s = slots[idx >= 0 ? idx : slots.findIndex(s => s.box === clue)];
        if (s) select(s.cells[0][0], s.cells[0][1], s.dir);
        return;
      }
      const d = e.target.closest('.l'); if (!d) return;
      const i = d.firstChild, r = +i.dataset.r, c = +i.dataset.c;
      if (wasCur && act) select(r, c, act.dir === 'a' ? 'd' : 'a'); else select(r, c);
      wasCur = false;
    });
    mf.addEventListener('focusin', e => {
      const i = e.target; if (i.tagName !== 'INPUT') return;
      const r = +i.dataset.r, c = +i.dataset.c;
      if (!act || act.r !== r || act.c !== c) select(r, c);
    });
    mf.addEventListener('input', e => {
      const i = e.target; if (i.tagName !== 'INPUT') return;
      const r = +i.dataset.r, c = +i.dataset.c, v = clean(i.value);
      i.value = v; el(r, c).classList.remove('bad'); el(r, c).classList.remove('given');
      count();
      if (v && act) step(1);
      checkWin();
    });
    mf.addEventListener('keydown', e => {
      const i = e.target; if (i.tagName !== 'INPUT' || !act) return;
      const r = +i.dataset.r, c = +i.dataset.c, k = e.key;
      if (k === 'Backspace') {
        e.preventDefault();
        if (i.value) { setLetter(r, c, ''); el(r, c).classList.remove('given'); count(); }
        else if (step(-1)) { const j = inputs[act.r][act.c]; setLetter(act.r, act.c, ''); el(act.r, act.c).classList.remove('given'); count(); }
      } else if (k === 'Delete') { e.preventDefault(); setLetter(r, c, ''); count(); }
      else if (k === ' ' || k === 'Enter') { e.preventDefault(); select(r, c, act.dir === 'a' ? 'd' : 'a'); }
      else if (k.startsWith('Arrow')) {
        e.preventDefault();
        const dr = (k === 'ArrowDown') - (k === 'ArrowUp'), dc = (k === 'ArrowRight') - (k === 'ArrowLeft');
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && cc >= 0 && rr < H && cc < W && !inputs[rr][cc]) { rr += dr; cc += dc; }
        if (isL(rr, cc)) select(rr, cc, dc ? 'a' : 'd');
      }
    });
    root.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      const act2 = a.dataset.a;
      if (act2 === 'next') { gi = (gi + 1) % window.MOTS.length; build(); }
      else if (act2 === 'clear') { mf.querySelectorAll('input').forEach(i => { i.value = ''; }); mf.querySelectorAll('.bad,.given').forEach(x => x.classList.remove('bad', 'given')); done = false; say(''); count(); }
      else if (act2 === 'check') {
        let bad = 0;
        for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
          const i = inputs[r][c]; if (!i) continue;
          const wrong = i.value && i.value !== sol[r][c]; el(r, c).classList.toggle('bad', !!wrong); if (wrong) bad++;
        }
        say(bad ? bad + ' lettre' + (bad > 1 ? 's' : '') + ' à corriger (en rouge).' : 'Aucune erreur pour l\'instant, continue !');
      }
      else if (act2 === 'hint' || act2 === 'word') {
        if (!act) { say('Choisis d\'abord une case.'); return; }
        const list = act2 === 'hint' ? [[act.r, act.c]] : slots[act.slot].cells;
        list.forEach(([r, c]) => setLetter(r, c, sol[r][c], true));
        count(); checkWin();
      }
    });
    build();
    return { solve: () => { for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (inputs[r][c]) setLetter(r, c, sol[r][c]); count(); checkWin(); }, count, state: () => ({ gi, done }) };
  }
  window.JEUX = window.JEUX || {};
  window.JEUX.mots = { mount };
})();
