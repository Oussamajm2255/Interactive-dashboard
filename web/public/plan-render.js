'use strict';
/* Plant renderer (web). Reads window.PLANDATA fresh on each build so an Excel
   import re-renders with new data. Same visual output as the desktop app. */
(function () {
  let P;
  const el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
  const inits = (n) => { const w = (n || '').trim().split(/\s+/); return (w.length > 1 ? w.slice(0, 2).map((x) => x[0]).join('') : w[0].slice(0, 3)).toUpperCase(); };

  function chip(l, m, vert, cb) {
    const k = l.id + '::' + m;
    const b = el('button', 'm' + (vert ? ' vert' : '') + (m.length > 6 ? ' wide' : ''));
    b.dataset.k = k; b.dataset.id = m; b.title = `${m} — ${l.label} (${l.project})`;
    b.innerHTML = P.GLYPH[l.type] + `<span class="mid">${m}</span>`;
    if (cb) b.addEventListener('click', () => cb(k));
    return b;
  }
  function lnHead(l, rotated) {
    const hd = el('div', rotated ? 'rl-lb' : 'ln-hd'), drop = el('div', 'ln-drop');
    drop.innerHTML = `<span class="ln-nm">${l.label}</span>`;
    if (rotated) drop.querySelector('.ln-nm').style.fontSize = '15px';
    hd.appendChild(drop);
    const n = el('span', 'ln-n'); n.textContent = l.machines.length; hd.appendChild(n);
    if (l.declared != null && l.declared !== l.machines.length) { const f = el('span', 'flag'); f.textContent = '▲'; f.title = `${l.declared} déclarées · ${l.machines.length} listées`; hd.appendChild(f); }
    return hd;
  }
  function vline(l, cb) {
    const w = el('div', 'ln'); w.dataset.line = l.id; if (l.accent) w.style.setProperty('--la', P.ACC[l.accent]);
    w.appendChild(lnHead(l)); const c = el('div', 'col'); l.machines.forEach((m) => c.appendChild(chip(l, m, false, cb))); w.appendChild(c); return w;
  }
  function hline(l, cb) {
    const w = el('div', 'ln rowline'); w.dataset.line = l.id; if (l.accent) w.style.setProperty('--la', P.ACC[l.accent]);
    w.appendChild(lnHead(l, true)); const r = el('div', 'row'); l.machines.forEach((m) => r.appendChild(chip(l, m, true, cb))); w.appendChild(r); return w;
  }
  const colGroup = (ls, cb) => { const g = el('div', 'gcols'); ls.forEach((l) => g.appendChild(vline(l, cb))); return g; };
  const rowGroup = (ls, cb) => { const g = el('div', 'grows'); ls.forEach((l) => g.appendChild(hline(l, cb))); return g; };
  const title = (z) => { const b = el('div', 'band'); const t = el('div'); t.innerHTML = `<div class="zone-nm">${z.label}</div>`; const n = z.blocks.flatMap((x) => x.lines); const s = el('div', 'zone-sub'); s.textContent = `${n.length} lignes · ${n.reduce((a, l) => a + l.machines.length, 0)} machines`; t.appendChild(s); b.appendChild(t); return b; };
  function place(n, [x, y, w, h]) { Object.assign(n.style, { left: P.px(x), top: P.px(y), width: P.px(w), height: P.px(h) }); }
  function unitBox(m, geo, kind, cb) {
    const lid = P.AMSLINE(m), k = lid + '::' + m, b = el('button', kind);
    b.dataset.k = k; b.dataset.id = m; place(b, geo);
    const t = el('span', 'mid'); t.textContent = m; b.appendChild(t);
    t.style.fontSize = kind === 'vbox' ? P.px(Math.min(15, geo[2] * 0.26)) : P.px(21);
    if (cb) b.addEventListener('click', () => cb(k));
    return b;
  }
  function zTitle(txt, colour, x, y, size, sub) { const t = el('div', 'ztitle'); t.textContent = txt; Object.assign(t.style, { left: P.px(x), top: P.px(y), fontSize: P.px(size), color: colour }); if (sub) { const s = el('small'); s.textContent = sub; s.style.fontSize = '9px'; t.appendChild(s); } return t; }
  function leftBlock(cb) {
    const G = P.GEO, W = el('div', 'leftwrap');
    W.style.width = P.px(G.ams.x + G.ams.w + 4); W.style.height = P.px(G.ams.y + G.ams.h + 4);
    const cut = el('div', 'cutbox'); place(cut, [G.cut.x, G.cut.y, G.cut.w, G.cut.h]);
    cut.appendChild(zTitle('Cutting Parc', P.ACC.cyan, G.cut.tx, G.cut.ty, G.cut.ts, '1 ligne · 6 machines'));
    G.lectra.forEach((g, i) => cut.appendChild(unitBox('lectra ' + (i + 1), g, 'vlabel', cb))); W.appendChild(cut);
    const ams = el('div', 'amsbox'); place(ams, [G.ams.x, G.ams.y, G.ams.w, G.ams.h]);
    ams.appendChild(zTitle('AMS Parc', P.ACC.red, G.ams.tx, G.ams.ty, G.ams.ts, '3 lignes · 19 machines'));
    Object.entries(G.boxes).forEach(([m, g]) => ams.appendChild(unitBox(m, g, 'vbox', cb))); W.appendChild(ams);
    return W;
  }
  const tagZone = (n, id, name, acc) => { n.dataset.zone = id; n.dataset.zname = name; n.dataset.acc = acc; return n; };

  function buildCanvas(c, cb) {
    P = window.PLANDATA;
    c.innerHTML = '';
    const pl = el('div', 'plan'); pl.id = 'plan'; c.appendChild(pl);
    const Z = (id) => P.DATA.zones.find((z) => z.id === id);
    pl.appendChild(leftBlock(cb));
    const x = Z('x82'), xz = tagZone(el('section', 'zone'), 'x82', 'X82 Project', P.ACC.orange); xz.style.setProperty('--acc', P.ACC.orange);
    xz.append(colGroup(x.blocks[0].lines, cb), title(x), colGroup(x.blocks[1].lines, cb)); pl.appendChild(xz);
    const st = Z('seat'), sz = tagZone(el('section', 'zone'), 'seat', 'SEAT / NEO', P.ACC.black); sz.style.setProperty('--acc', P.ACC.black);
    sz.append(colGroup(st.blocks[0].lines, cb), title(st), colGroup(st.blocks[1].lines, cb)); pl.appendChild(sz);
    const p = Z('ppe'), pz = tagZone(el('section', 'zone'), 'ppe', 'PPE Project', P.ACC.green); pz.style.setProperty('--acc', P.ACC.green);
    const top = el('div', 'split'), tl = el('div', 'gcols'); tl.appendChild(vline(p.blocks[0].lines[0], cb));
    const sp = el('div', 'spare'); sp.appendChild(vline(p.blocks[0].lines[1], cb)); tl.appendChild(sp);
    top.append(tl, rowGroup(p.blocks[1].lines, cb)); pz.appendChild(top);
    const bottom = el('div', 'split'); bottom.append(colGroup(p.blocks[2].lines, cb), rowGroup(p.blocks[3].lines, cb));
    pz.appendChild(title(p)); pz.appendChild(bottom); pl.appendChild(pz);
    tagZone(pl.querySelector('.cutbox'), 'cut', 'Cutting Parc', P.ACC.cyan);
    tagZone(pl.querySelector('.amsbox'), 'ams', 'AMS Parc', P.ACC.red);
    const layer = el('div', 'pinlayer'); layer.id = 'pinlayer'; c.appendChild(layer);
    return layer;
  }

  function renderPins(layer, pins, techs, handlers) {
    if (!layer) return; layer.innerHTML = ''; const interactive = !!handlers;
    pins.forEach((p) => {
      const t = techs.find((x) => x.id === p.tech); if (!t) return;
      const n = el('div', 'pin'); n.style.setProperty('--c', p.acc); n.style.left = p.x + 'px'; n.style.top = p.y + 'px';
      const a = el('div', 'pin-av'); const ph = window.PLANDATA.photoFor(t.n);
      if (ph) { a.classList.add('photo'); a.style.backgroundImage = `url("${ph}")`; } else { a.textContent = inits(t.n); }
      n.appendChild(a);
      const nm = el('div', 'pin-nm'); nm.textContent = t.n; n.appendChild(nm);
      const l = el('div', 'lbl'); const where = p.machine ? 'Machine ' + p.machine + ' — ' : (p.lineLevel ? 'Ligne entière — ' : '');
      l.innerHTML = `<b>Maintenance</b><br><i>${where}${p.line ? p.line.label + ' · ' + p.line.project : p.zname}</i>`; n.appendChild(l);
      if (interactive) {
        const rm = el('button', 'rm'); rm.textContent = '×'; rm.addEventListener('click', (ev) => { ev.stopPropagation(); handlers.onRemove(p); }); n.appendChild(rm);
      }
      layer.appendChild(n);
    });
  }
  function applyFocus(root, focusSet) { root.querySelectorAll('.m,.vbox,.vlabel').forEach((m) => m.classList.toggle('foc', focusSet.has(m.dataset.k))); }

  window.PLANRENDER = { buildCanvas, renderPins, applyFocus, inits };
})();
