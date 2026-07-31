'use strict';
// Visual constants + a builder that assembles window.PLANDATA from server data.
window.PLANCONSTS = (function () {
  const ACC = { cyan: '#29ABE2', red: '#ED1C24', orange: '#F7941E', black: '#111820', green: '#00A651', indigo: '#2E3192', steel: '#111820' };
  const PAL = ['#E8590C', '#1C7ED6', '#2F9E44', '#7048E8', '#C2255C', '#0CA678', '#D6336C', '#4263EB', '#F76707', '#087F5B', '#5F3DC4', '#A61E4D', '#1864AB', '#5C940D'];
  const GLYPH = {
    post: '<svg class="gl" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 21h18M6 21V4h8a4 4 0 0 1 4 4v2M18 12.5V16M13 17.5h5"/></svg>',
    flat: '<svg class="gl" width="14" height="12" viewBox="0 0 26 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 19h22M5 19v-5h7l3-4h4a3 3 0 0 1 3 3v6M8 14v-2.5"/></svg>',
    rot: '<svg class="gl" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="6"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    cutter: '<svg class="gl" width="14" height="12" viewBox="0 0 26 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="2" y="8" width="22" height="9" rx="1.5"/><path d="M8 8V3h10v5M13 11v3"/></svg>',
    box: '<svg class="gl" width="13" height="12" viewBox="0 0 24 22" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="4" width="20" height="14" rx="1.5"/><path d="M2 11h20"/></svg>'
  };
  const PHOTOS = { arbi: 'Arbi', bechir: 'Bachir', bachir: 'Bachir', hichem: 'Hichem', lamjed: 'Lamjed', marwen: 'Marwen', nabil: 'Nabil', saif: 'Saif', sami: 'Sami' };
  const photoFor = (name) => { const k = (name || '').trim().toLowerCase(); return PHOTOS[k] ? `/static/assets/Technicians/${PHOTOS[k]}.png` : null; };
  const S = 0.9, px = (v) => (v * S).toFixed(1) + 'px';
  const AMSLINE = (m) => /^lectra/i.test(m) ? 'cut-lectra' : m === 'Glassage' ? 'ams-gls' : m[0] === 'F' ? 'ams-fh' : 'ams-rh';

  function build(planData, layout) {
    const DATA = planData, GEO = layout.GEO;
    const allLines = () => DATA.zones.flatMap((z) => z.blocks.flatMap((b) => b.lines));
    const lineOf = (id) => allLines().find((l) => l.id === id);
    window.PLANDATA = {
      DATA, GEO, ACC, PAL, GLYPH, S, px, AMSLINE, photoFor,
      allLines, lineOf, TOTL: allLines().length, TOTM: allLines().reduce((a, l) => a + l.machines.length, 0)
    };
    return window.PLANDATA;
  }
  return { ACC, PAL, GLYPH, photoFor, build };
})();
