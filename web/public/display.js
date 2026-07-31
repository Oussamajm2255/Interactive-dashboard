'use strict';
/* Big-screen board (web). Read-only live mirror of the plan + board overlays. */
(function () {
  const $ = (s) => document.querySelector(s);
  const canvasEl = $('#board-canvas'), vp = $('#board-vp');
  const SHIFT_LABEL = { matin: 'Matin', apresmidi: 'Après-midi', nuit: 'Nuit' };
  let model = null, layer = null, built = false, dataKey = '';

  const plan = () => model.plan, shift = () => plan().shifts[plan().shift];

  function fit() {
    const nw = canvasEl.offsetWidth, nh = canvasEl.offsetHeight, vw = vp.clientWidth, vh = vp.clientHeight;
    if (!nw) return; let z = Math.min((vw - 24) / nw, (vh - 24) / nh, 1.6); if (!isFinite(z) || z <= 0) z = 1;
    canvasEl.style.transform = `translate(${(vw - nw * z) / 2}px,${(vh - nh * z) / 2}px) scale(${z})`;
  }
  function ensureCanvas() {
    const key = JSON.stringify(model.planData).length + ':' + (model.planData.zones || []).length;
    if (built && key === dataKey) return;
    window.PLANCONSTS.build(model.planData, model.layout);
    layer = window.PLANRENDER.buildCanvas(canvasEl, null); built = true; dataKey = key; requestAnimationFrame(fit);
  }
  function render() {
    ensureCanvas();
    window.PLANRENDER.applyFocus(canvasEl, new Set(shift().focus || []));
    window.PLANRENDER.renderPins(layer, shift().pins, shift().techs, null);
    $('#board-shift').textContent = SHIFT_LABEL[plan().shift];
    const on = new Set(shift().pins.map((p) => p.tech)).size;
    $('#board-kpis').innerHTML = [[shift().techs.length, 'Équipe'], [on, 'Sur le plan'], [shift().pins.length, 'Postes'], [(shift().focus || []).length, 'Suivi']]
      .map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`).join('');
    fit();
  }

  // ---------- overlays ----------
  const btLabel = $('#bt-label'), btTime = $('#bt-time'), boardTimer = $('#board-timer');
  const ticker = $('#ticker'), tickerTrack = $('#ticker-track');
  const andonEl = $('#andon'), andonLoc = $('#andon-loc'), andonMsg = $('#andon-msg'), andonSince = $('#andon-since');
  function shiftEnd(now) { const h = now.getHours(), e = new Date(now); e.setMinutes(0, 0, 0); if (h >= 6 && h < 14) e.setHours(14); else if (h >= 14 && h < 22) e.setHours(22); else { if (h >= 22) e.setDate(e.getDate() + 1); e.setHours(6); } return e; }
  function fmt(ms) { if (ms < 0) ms = 0; const s = Math.floor(ms / 1000), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60; return (hh ? String(hh).padStart(2, '0') + ':' : '') + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'); }
  let audioCtx = null, beepTimer = null;
  function beep() { try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime; o.type = 'square'; o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); o.start(t); o.stop(t + 0.35); } catch {} }
  function tick() {
    if (!model) return; const b = model.board, now = Date.now();
    if (b.breakUntil && b.breakUntil > now) { boardTimer.classList.add('break'); boardTimer.classList.remove('soon'); btLabel.textContent = 'Pause'; btTime.textContent = fmt(b.breakUntil - now); }
    else { boardTimer.classList.remove('break'); const rem = shiftEnd(new Date()).getTime() - now; boardTimer.classList.toggle('soon', rem < 6e5); btLabel.textContent = 'Fin de poste'; btTime.textContent = fmt(rem); }
    if (b.andon && b.andon.active && b.andon.since) andonSince.textContent = 'Depuis ' + fmt(now - b.andon.since);
  }
  function applyBoard() {
    const b = model.board, a = b.announcement || {};
    if (a.on && a.text && a.text.trim()) { tickerTrack.textContent = a.text.trim(); ticker.hidden = false; tickerTrack.style.animation = 'none'; void tickerTrack.offsetWidth; tickerTrack.style.animation = ''; } else ticker.hidden = true;
    const an = b.andon || {};
    if (an.active) { andonLoc.textContent = an.location || ''; andonMsg.textContent = an.message || ''; andonEl.hidden = false; if (!beepTimer) { beep(); beepTimer = setInterval(beep, 1600); } }
    else { andonEl.hidden = true; if (beepTimer) { clearInterval(beepTimer); beepTimer = null; } }
    tick();
  }

  DASH.on('state', (s) => { model = s; render(); applyBoard(); });
  DASH.on('plan', () => render());
  DASH.on('planData', () => { built = false; render(); });
  DASH.on('board', () => applyBoard());
  DASH.on('status', (st) => $('#net').classList.toggle('off', !st.online));
  window.addEventListener('resize', () => { if (built) fit(); });
  setInterval(tick, 1000);
  DASH.connect();
})();
