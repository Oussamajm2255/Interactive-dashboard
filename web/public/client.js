'use strict';
// WebSocket client: connects, keeps a local copy of server state, emits events,
// and sends actions. Auto-reconnects and reports online/offline.
window.DASH = (function () {
  let ws = null, state = null;
  const listeners = {};
  const emit = (t, d) => (listeners[t] || []).forEach((f) => f(d));
  const on = (t, f) => { (listeners[t] = listeners[t] || []).push(f); };

  function connect() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => emit('status', { online: true });
    ws.onclose = () => { emit('status', { online: false }); setTimeout(connect, 1500); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'state') { state = m.data; emit('state', state); }
      else if (m.type === 'plan') { if (state) state.plan = m.data; emit('plan', m.data); }
      else if (m.type === 'board') { if (state) state.board = m.data; emit('board', m.data); }
      else if (m.type === 'planData') { if (state) state.planData = m.data; emit('planData', m.data); }
    };
  }
  const send = (type, data) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type, data })); };
  return { connect, on, send, getState: () => state };
})();
