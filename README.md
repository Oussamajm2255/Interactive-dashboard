# Interactive Dashboard

Online, real-time **Process KPI / Plan d'implantation** dashboard for the shop floor.
Open the **command panel from any device**, and everyone's changes appear **live** on the
big screen — with the plant data driven **dynamically from an Excel file**.

Built as the web/cloud successor to the desktop (Electron) app. See **[PLAN.md](PLAN.md)** for the full roadmap.

## Features (v0.1)
- **Live plan** — place technicians, follow machines, switch shift; every change syncs in real time to the board and other panels over WebSocket.
- **Excel-driven data** — upload `Lignes_Machines.xlsx` in the panel; the plan rebuilds everywhere. Bundled seed data as a fallback.
- **Real technician photos**, pinch-zoom / drag-pan, per-shift teams.
- **Board overlays** — announcement **ticker**, shift/break **countdown**, industrial **Andon** alert.
- **PIN login**, offline-tolerant board (auto-reconnect + "hors-ligne" badge).

## Run locally
```bash
npm install
APP_PIN=1234 npm start
```
- Panel: <http://localhost:3000/panel>
- Big screen: <http://localhost:3000/display>
- Any other device on the network: `http://<this-machine-ip>:3000/panel`

## Deploy on Railway
1. **New Project → Deploy from GitHub repo** (this repo).
2. Set variables: `APP_PIN`, `SESSION_SECRET`.
3. For persistence across deploys, attach a **Volume** and set `DATA_DIR` to its mount path (e.g. `/data`).
4. Open the generated domain → `/panel`. Share the URL + PIN with any device.

## Layout / structure
```
server/   index.js (Express + ws + auth)  store.js (state+persistence)  excel.js (SheetJS)  seed.js (fallback data + geometry)
web/
  pages/  login.html  panel.html  display.html
  public/ client.js (WS)  plan-consts.js  plan-render.js  panel.js  display.js  app.css  plan.css  assets/
```

## Environment
| Var | Default | Purpose |
|-----|---------|---------|
| `PORT` | 3000 | HTTP port |
| `APP_PIN` | 1234 | Access code (change it!) |
| `SESSION_SECRET` | dev value | Signs the session cookie |
| `DATA_DIR` | ./data | Where `state.json` is stored |
