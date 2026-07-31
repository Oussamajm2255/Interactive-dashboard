'use strict';
// Excel importer (SheetJS). v0.1: reads a "Machines" sheet (columns Zone · Ligne ·
// Machine · Type) and updates the machine lists on the matching lines of the current
// plan, keeping the traced geometry. Unmatched lines are reported.
const XLSX = require('xlsx');

const norm = (s) => String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ');

function pick(row, keys) {
  for (const k of Object.keys(row)) {
    if (keys.some((want) => norm(k) === norm(want))) return row[k];
  }
  return '';
}

function parseWorkbook(buffer, planData) {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = wb.SheetNames.find((n) => /machine|ligne|line/i.test(n)) || wb.SheetNames[0];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });

  // group Excel machines by (project/zone + line label)
  const byLine = new Map();
  for (const r of rows) {
    const zone = pick(r, ['Zone', 'Projet', 'Project']);
    const line = pick(r, ['Ligne', 'Line', 'Poste']);
    const machine = pick(r, ['Machine', 'N°', 'No', 'Numero', 'Numéro', 'Ref', 'Référence']);
    if (!String(machine).trim() || !String(line).trim()) continue;
    const key = norm(zone) + '¦' + norm(line);
    if (!byLine.has(key)) byLine.set(key, []);
    byLine.get(key).push(String(machine).trim());
  }

  // apply onto the existing lines (match by project + label, then by label only)
  const data = JSON.parse(JSON.stringify(planData));
  const allLines = data.zones.flatMap((z) => z.blocks.flatMap((b) => b.lines));
  let matched = 0;
  const usedKeys = new Set();
  for (const l of allLines) {
    const k1 = norm(l.project) + '¦' + norm(l.label);
    const k2 = '¦' + norm(l.label);
    let list = byLine.get(k1) || byLine.get(k2);
    // also try matching label ignoring separators (FIX · FH -> fix fh)
    if (!list) {
      for (const [k, v] of byLine) { if (k.split('¦')[1] && norm(l.label).includes(k.split('¦')[1])) { list = v; break; } }
    }
    if (list && list.length) {
      l.machines = list.slice();
      l.declared = list.length;
      matched++;
      usedKeys.add(k1); usedKeys.add(k2);
    }
  }

  const totalMachines = allLines.reduce((a, l) => a + l.machines.length, 0);
  return { data, report: { sheet: sheetName, rows: rows.length, linesMatched: matched, totalLines: allLines.length, totalMachines } };
}

module.exports = { parseWorkbook };
