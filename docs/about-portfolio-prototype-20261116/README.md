# About proposal — 16 November 2026

Research/plan only. [Plan](../about-portfolio-plan.md). Static HTML prototype; not an application route or deployed site. No app/DB/API imports. No credentials or private screenshots.

- Open the retained preview: http://127.0.0.1:4196/ . EN/RU and theme controls are in the unchanged shared-shell position.
- Reopen later with existing Python: `python3 -m http.server 4196 --bind 127.0.0.1 --directory docs/about-portfolio-prototype-20261116` from the repo root. Stop this separate server with Ctrl+C; it does not control working3000.
- `index.html`, `prototype.css`, `prototype.js`, `copy.json`: one responsive proposal. Python builder only assembles these local files; no app build or external calls. No dependency install.
- `assets`: frozen public Research styles/fonts and one public Daily DEMO crop (captured16Nov2026, 1280x560). Styles' font URLs are local. This is not a screenshot of the private AI app. Full image is linked from the thumbnail.
- `shell.json`: public markup captured from16Nov; no app modification. Prototype-only controls do not persist settings, issue fetch calls, or hydrate React. Clock is frozen. Existing shared translations were aligned after the main visual pass; this text-only synchronization has not had another browser pass.
- `browser-matrix*.json`, `interaction-checks.json`, `details-final.json`, screenshots and `verification.json`: checks and their scope. The raw closed-details bounding box is retained and distinguished from visible overflow.
- `unchanged-baseline.json`:604 source/config fingerprints, preserved WIP. No application or production restart/build, Refresh, AI/provider/translation/upload/Git actions.

This folder and saved compiled styles are review artifacts; do not copy them wholesale into production. Implement only the About source/CSS/copy/image slice after the owner accepts the plan. No new backend or project system.
