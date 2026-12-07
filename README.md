# Water Pressure — G0405

A single-screen hydraulic puzzle platformer built with plain HTML, CSS, and Canvas 2D. Balance pressure, route shared reservoirs, move weighted floats and pistons, avoid timed jets, and reach the exit hatch in ten chambers.

## Run locally

Open `index.html` in a modern browser. No build step, package installation, server, or external runtime dependency is required. The Google Fonts link is optional; the game falls back to system fonts when offline.

## Controls

| Action | Keyboard | Touch / pointer |
| --- | --- | --- |
| Move | `A` / `D` or `←` / `→` | Left / right buttons |
| Jump | `Space`, `W`, or `↑` | Jump button |
| Increase pressure | Hold `E` | `+ PSI` button |
| Vent pressure | Hold `Q` | `− PSI` button |
| Use nearby valve | `F` or `Enter` | Use button |
| Restart chamber | `R` | — |
| Restore checkpoint snapshot | `Z` | — |
| Pause / controls | `P` or `Esc` | Controls button |
| Toggle sound | `M` | Sound control in the header |
| Debug overlay / PSI setter | `F1` | Click the debug PSI bar |
| Level selector | `L` or double-click the HUD | — |

## Systems

- **Pressure:** Pump and vent continuously, with pressure clamped to 0–100 PSI. The HUD marks level-specific safe bands.
- **Buoyancy:** Floating rafts rise with water pressure. Crates add weight and lower their effective lift.
- **Hydraulics:** Pistons extend along their travel track after reaching their PSI threshold.
- **Switches and gates:** The operator and crates can activate floor switches; connected barriers show a visual link. Pressure gates open only inside their configured PSI range.
- **Shared reservoirs:** Dual-tank chambers balance supply. Interact with a nearby valve console to route the active manifold.
- **Hazards:** Pipe jets telegraph their firing cycle. Over-pressure can trigger a burst and return the operator to the safe spawn.
- **Recovery and progression:** `Z` restores the latest snapshot; each chamber begins with a spawn checkpoint. Unlocks, completion, best chamber times, and settings persist in `localStorage`.
- **Audio and settings:** Procedural Web Audio effects are optional. Pause with `P` or `Esc` to adjust sound, screen shake, and hitbox display.
- **Debug:** `F1` displays FPS, fixed-step `dt`, coordinates, hitboxes, and a clickable direct PSI control.

## Campaign

1. **Intake** — learn buoyancy and raft timing.
2. **Counterweight** — move a crate off a weighted float.
3. **Piston One** — reach the hydraulic activation threshold.
4. **Pressure Door** — maintain a safe pressure band.
5. **Switchyard** — route a crate onto a gate switch.
6. **Twin Reservoir** — balance dual chambers and route the east tank.
7. **Jet Gallery** — cross timed pipe hazards.
8. **Safe Window** — combine a narrow pressure band, piston, and gate.
9. **Manifold** — route two chambers, operate a switch, and avoid a jet.
10. **Master Manifold** — combine buoyancy, crate weight, valves, threshold gate, and hazards.

## Development phases

The implementation covers the supplied 30-phase roadmap in one playable campaign:

Each phase has its own ordered `Phase NN` commit. Phase 30 integrates the final campaign build and release hardening.

| Phases | Included systems |
| --- | --- |
| 1–4 | Canvas, fixed-step loop, keyboard state, chamber physics, pressure controls, HUD |
| 5–10 | Buoyant platforms, hydraulic pistons, platform carry, animated water, exit/win flow, ten data-driven levels |
| 11–15 | Pushable weighted crates, floor switches/gates, PSI-band gates, pressure/jet hazards, out-of-bounds recovery |
| 16–20 | Dual reservoirs, local valve consoles, pooled particles, synthesized sound, illustrated industrial sprites |
| 21–24 | Ten campaign chambers, level selection, saved unlocks/completions/best times |
| 25–30 | Touch controls, telegraphing and signifiers, pause/help/settings, checkpoint recovery, debug sandbox, responsive and defensive polish |

## Project files

- `index.html` — accessible shell, canvas, touch controls, and modal UI.
- `style.css` — responsive Deepwell control-room interface.
- `script.js` — campaign data, physics, pressure systems, rendering, input, audio, and persistence.

## Notes

The canvas simulation uses a fixed $1/60$ second update step with frame time clamped to $0.05$ seconds. The logical playfield is 960×540; CSS scales it responsively while preserving its 16:9 aspect ratio.
