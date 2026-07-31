# Interactive Dashboard — Online migration plan

Goal: turn the single-PC Electron "Process KPI" app into an **online web app** so the
command panel can be opened and controlled from **any device, anywhere**, with the
plant data driven **dynamically from an Excel file** (no hardcoded data).

## Architecture

```
                 ┌──────────── CLOUD (Railway) ────────────┐
                 │  Node server (Express + ws)              │
                 │  · PIN auth  · WebSocket live-sync        │
                 │  · state store (JSON now → Postgres next) │
                 │  · Excel import (SheetJS)                 │
                 └───▲──────────────▲──────────────▲─────────┘
        internet     │              │              │
            ┌─────────┴──┐  ┌────────┴─────┐  ┌─────┴────────┐
            │ BIG SCREEN │  │ PANEL laptop │  │ PANEL phone… │
            │ /display   │  │ /panel   (any device, anywhere) │
            └────────────┘  └──────────────┘  └──────────────┘
```

- **One shared brain** (the server) holds live state; every client is a browser.
- **Real-time**: any panel edit → server → broadcast to the board and other panels over WebSocket.
- **Dynamic data**: upload `Lignes_Machines.xlsx` in the web UI → server parses it → the plan rebuilds everywhere. Falls back to a bundled seed if nothing is uploaded.
- **Offline-tolerant board**: the display caches the last state and shows a "hors-ligne" badge, auto-reconnecting.
- **Auth**: a shared PIN gates everything (phase 4 upgrades to named accounts + roles).

## Data model (server state)

```
state = {
  planData: { zones:[…], resolved:[…] },   // from Excel (or seed)
  layout:   { GEO },                        // traced plant geometry (config)
  plan:     { shift, shifts:{matin,apresmidi,nuit:{techs,pins,focus}} },
  board:    { announcement, breakUntil, andon }
}
```
The **machine/line/technician data** comes from Excel. The **plant geometry** (where each
zone/line sits on the drawing) can't be inferred from a machine list, so it lives in a
`layout` config (later: a `Layout` sheet in the same workbook).

### Expected Excel sheets
- **Machines** — `Zone · Ligne · Machine · Type` → builds zones → lines → machines.
- **Techniciens** *(optional)* — `Nom · Photo · Shift`.
- **Layout** *(optional)* — `Element · x · y · w · h · Accent` for positions.

## Status

### Shipped (v0.1 — this repo)
- Node server: Express + `ws`, PIN auth (signed cookie), WebSocket state sync, JSON persistence.
- Web **/panel** and **/display** for **Plan d'implantation**, reusing the plant renderer, live-synced across devices.
- **Excel upload → parse → live rebuild** (SheetJS), with a bundled seed fallback.
- Board overlays: announcement **ticker**, shift/break **countdown**, **Andon** alert — all synced.
- Railway-ready (`PORT`, `DATA_DIR`, `APP_PIN`, `SESSION_SECRET`).

### Phase 2 — port the remaining panels
- KPI **topics** board (image slots) with web upload for images.
- **Design Studio** (already web tech; swap IPC for the WS client + image upload).
- Screen-role by URL (`/display` vs `/panel`) replaces Electron screen detection.

### Phase 3 — Postgres + durability
- Move the JSON store to **Postgres** (tables: zones, lines, machines, technicians, layout, state).
- Excel import writes rows; history/audit of changes.

### Phase 4 — accounts, roles, ops
- Named accounts, roles (Admin / Operator / Viewer), "who's in control" indicator.
- Optional big-screen kiosk build; per-plant workspaces.

## Run locally
```
npm install
APP_PIN=1234 npm start          # http://localhost:3000
```
Open `/panel` on any device on the network, `/display` on the big screen.

## Deploy (Railway)
1. New project → Deploy from this GitHub repo.
2. Variables: `APP_PIN`, `SESSION_SECRET`, and (for persistence) attach a **Volume** mounted at `DATA_DIR` (e.g. `/data`).
3. Open the generated URL → `/panel`.
