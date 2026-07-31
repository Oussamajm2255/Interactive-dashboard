'use strict';
/* Command panel (web). Interactive plan + board tools, live-synced via WebSocket. */
(function () {
  const $ = (s) => document.querySelector(s);
  const studio = $('#studio');
  const canvasEl = $('#canvas');
  const vp = $('#vp');
  const SHIFT_LABEL = { matin: 'Matin', apresmidi: 'Après-midi', nuit: 'Nuit' };
  const shiftByClock = () => { const h = new Date().getHours(); return (h >= 6 && h < 14) ? 'matin' : (h >= 14 && h < 22) ? 'apresmidi' : 'nuit'; };

  let model = null;                 // server state
  let layer = null, built = false, dataKey = '';
  let armed = null;
  let zoom = 1, panX = 0, panY = 0, pseq = Date.now() % 1e6;

  const plan = () => model.plan;
  const shift = () => plan().shifts[plan().shift];
  const focusSet = () => new Set(shift().focus || []);

  // ---------- transforms ----------
  const applyT = () => { canvasEl.style.transform = `translate(${panX}px,${panY}px) scale(${zoom})`; };
  function fit() {
    const r = vp.getBoundingClientRect(), nw = canvasEl.offsetWidth, nh = canvasEl.offsetHeight;
    if (!nw) return; let z = Math.min((r.width - 24) / nw, (r.height - 24) / nh, 1);
    zoom = +z.toFixed(3); panX = (r.width - nw * zoom) / 2; panY = Math.max(12, (r.height - nh * zoom) / 2); applyT();
  }
  function zoomAt(nz, cx, cy) { const r = vp.getBoundingClientRect(), px = cx - r.left, py = cy - r.top; const bx = (px - panX) / zoom, by = (py - panY) / zoom; zoom = Math.min(2.4, Math.max(0.3, +nz.toFixed(3))); panX = px - bx * zoom; panY = py - by * zoom; applyT(); }

  // ---------- sync ----------
  const pushPlan = () => { DASH.send('plan', plan()); render(); };
  const pushBoard = () => DASH.send('board', model.board);

  function ensureCanvas() {
    const key = JSON.stringify(model.planData).length + ':' + (model.planData.zones || []).length;
    if (built && key === dataKey) return;
    window.PLANCONSTS.build(model.planData, model.layout);
    layer = window.PLANRENDER.buildCanvas(canvasEl, (k) => { if (!armed) toggleFocus(k); });
    built = true; dataKey = key; requestAnimationFrame(fit);
  }
  function render() {
    ensureCanvas();
    window.PLANRENDER.applyFocus(canvasEl, focusSet());
    window.PLANRENDER.renderPins(layer, shift().pins, shift().techs, { onRemove: (p) => { shift().pins = shift().pins.filter((q) => q.id !== p.id); pushPlan(); } });
    renderRail(); renderStats();
  }

  // ---------- placement ----------
  function probe(cx, cy) {
    studio.classList.add('probe'); const hit = document.elementFromPoint(cx, cy); studio.classList.remove('probe');
    if (!hit) return { acc: '#8494A2', zname: 'Hors zone' };
    const z = hit.closest('[data-zone]'), ln = hit.closest('.ln'), mc = hit.closest('.m,.vbox,.vlabel');
    const line = ln ? window.PLANDATA.lineOf(ln.dataset.line) : null;
    return { zone: z && z.dataset.zone, zname: z ? z.dataset.zname : 'Hors zone', acc: z ? z.dataset.acc : '#8494A2', line, machine: mc ? mc.dataset.id : null };
  }
  function placeAt(clientX, clientY) {
    if (!armed) return;
    const r = layer.getBoundingClientRect(), sc = r.width / (layer.offsetWidth || 1);
    const x = (clientX - r.left) / sc, y = (clientY - r.top) / sc, ctx = probe(clientX, clientY);
    shift().pins.push({ id: 'p' + (++pseq), tech: armed.id, x, y, ...ctx });
    pushPlan();
  }
  function toggleFocus(k) { const f = focusSet(); f.has(k) ? f.delete(k) : f.add(k); shift().focus = [...f]; pushPlan(); }

  // ---------- rail / stats ----------
  function renderRail() {
    const box = $('#techs'); box.innerHTML = ''; $('#tn').textContent = shift().techs.length;
    shift().techs.forEach((t) => {
      const n = shift().pins.filter((p) => p.tech === t.id).length;
      const r = document.createElement('div'); r.className = 'tech' + (armed && armed.id === t.id ? ' armed' : '');
      const a = document.createElement('div'); a.className = 'av big'; const ph = window.PLANDATA.photoFor(t.n);
      if (ph) { a.classList.add('photo'); a.style.backgroundImage = `url("${ph}")`; } else { a.style.setProperty('--c', window.PLANCONSTS.PAL[shift().techs.indexOf(t) % 14]); a.textContent = window.PLANRENDER.inits(t.n); }
      r.appendChild(a);
      const i = document.createElement('div'); i.className = 'tech-i'; i.innerHTML = `<b>${t.n}</b>`; r.appendChild(i);
      const c = document.createElement('span'); c.className = 'tech-n'; c.textContent = n ? n + (n > 1 ? ' postes' : ' poste') : 'libre'; r.appendChild(c);
      r.addEventListener('click', () => { armed = (armed && armed.id === t.id) ? null : t; studio.classList.toggle('dropmode', !!armed); renderRail(); });
      box.appendChild(r);
    });
  }
  function renderStats() {
    const on = new Set(shift().pins.map((p) => p.tech)).size;
    const s = [[window.PLANDATA.TOTM, 'Machines'], [window.PLANDATA.TOTL, 'Lignes'], [shift().techs.length, 'Équipe'], [shift().pins.length, 'Postes'], [on, 'Sur le plan'], [focusSet().size, 'Suivi', 1]];
    $('#stats').innerHTML = s.map(([v, l, h]) => `<div class="tb-stat${h ? ' hot' : ''}"><b>${v}</b><span>${l}</span></div>`).join('');
  }

  // ---------- shifts ----------
  function switchShift(sh) { if (sh === plan().shift) return; armed = null; studio.classList.remove('dropmode'); plan().shift = sh; for (const b of $('#shiftsel').children) b.classList.toggle('on', b.dataset.shift === sh); $('#shift-lbl').textContent = SHIFT_LABEL[sh]; pushPlan(); }

  // ---------- gestures ----------
  const pts = new Map(); let pinchDist = 0, pinchZoom = 1, panStart = null, moved = false;
  vp.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.pin .rm')) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const p = [...pts.values()]; pinchDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1; pinchZoom = zoom; }
    else if (!armed) panStart = { x: e.clientX, y: e.clientY, panX, panY };
    moved = false;
  });
  vp.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size >= 2) { const p = [...pts.values()]; const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1; zoomAt(pinchZoom * (d / pinchDist), (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2); moved = true; }
    else if (panStart) { const dx = e.clientX - panStart.x, dy = e.clientY - panStart.y; if (Math.abs(dx) + Math.abs(dy) > 6) { moved = true; try { vp.setPointerCapture(e.pointerId); } catch {} } if (moved) { panX = panStart.panX + dx; panY = panStart.panY + dy; applyT(); } }
  });
  function up(e) { const wasTap = !moved && pts.size === 1 && armed; const cx = e.clientX, cy = e.clientY; pts.delete(e.pointerId); if (pts.size === 0) panStart = null; if (wasTap && !e.target.closest('.m,.vbox,.vlabel,.pin')) placeAt(cx, cy); }
  vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); panStart = null; });
  vp.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(zoom * (e.deltaY < 0 ? 1.12 : 0.9), e.clientX, e.clientY); }, { passive: false });

  // ---------- board tools ----------
  $('#btn-annonce').addEventListener('click', () => { const t = prompt('Message du ticker (vide = masquer) :', model.board.announcement.text || ''); if (t === null) return; model.board.announcement = { text: t, on: !!t.trim() }; pushBoard(); });
  $('#btn-timer').addEventListener('click', () => { const m = prompt('Pause de combien de minutes ? (0 = arrêter)', '15'); if (m === null) return; const n = parseInt(m, 10) || 0; model.board.breakUntil = n > 0 ? Date.now() + n * 60000 : 0; pushBoard(); });
  $('#btn-andon').addEventListener('click', () => {
    if (model.board.andon.active) { if (confirm("Effacer l'alerte Andon ?")) { model.board.andon = { active: false, location: '', message: '', since: 0 }; pushBoard(); } return; }
    const loc = prompt('Emplacement (ex : Ligne 5 · RH3) :', ''); if (loc === null) return;
    const msg = prompt('Message (optionnel) :', '') || '';
    model.board.andon = { active: true, location: loc, message: msg, since: Date.now() }; pushBoard();
  });
  $('#btn-clear').addEventListener('click', () => { if (confirm('Vider le plan de ce shift ?')) { shift().pins = []; shift().focus = []; pushPlan(); } });
  $('#btn-excel').addEventListener('click', () => $('#excel-input').click());
  $('#excel-input').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const fd = new FormData(); fd.append('file', f);
    const r = await fetch('/api/excel', { method: 'POST', body: fd }).then((x) => x.json()).catch(() => ({ error: 'réseau' }));
    if (r.error) alert('Erreur : ' + r.error); else alert(`Excel importé — ${r.report.linesMatched}/${r.report.totalLines} lignes mises à jour, ${r.report.totalMachines} machines.`);
    e.target.value = '';
  });

  // ---------- boot ----------
  function boot() {
    plan().shift = shiftByClock();
    for (const b of $('#shiftsel').children) { b.classList.toggle('on', b.dataset.shift === plan().shift); b.addEventListener('click', () => switchShift(b.dataset.shift)); }
    $('#shift-lbl').textContent = SHIFT_LABEL[plan().shift];
    render();
  }
  DASH.on('state', (s) => { model = s; if (!built) boot(); else render(); });
  DASH.on('plan', () => render());
  DASH.on('planData', () => { built = false; render(); });
  DASH.on('status', (st) => $('#net').classList.toggle('off', !st.online));
  window.addEventListener('resize', () => { if (built) fit(); });
  DASH.connect();
})();
