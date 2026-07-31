'use strict';
// Single source of truth. In-memory state persisted to a JSON file (DATA_DIR).
// Phase 3 swaps this for Postgres behind the same get/patch interface.
const fs = require('fs');
const path = require('path');
const seed = require('./seed');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

function blankShift(team) { return { techs: JSON.parse(JSON.stringify(team)), pins: [], focus: [] }; }
function defaultPlan() {
  const team = seed.defaultTeam();
  return { shift: 'matin', shifts: { matin: blankShift(team), apresmidi: blankShift(team), nuit: blankShift(team) } };
}
function defaultState() {
  return {
    planData: JSON.parse(JSON.stringify(seed.planData)),
    layout: JSON.parse(JSON.stringify(seed.layout)),
    plan: defaultPlan(),
    board: { announcement: { text: '', on: false }, breakUntil: 0, andon: { active: false, location: '', message: '', since: 0 } }
  };
}

let state = load();
function load() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    return Object.assign(defaultState(), saved);
  } catch { return defaultState(); }
}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(state)); }
    catch (e) { console.error('state save failed:', e.message); }
  }, 250);
}

module.exports = {
  get: () => state,
  patch: (obj) => { Object.assign(state, obj); save(); return state; },
  reset: () => { state = defaultState(); save(); return state; },
  DATA_DIR
};
