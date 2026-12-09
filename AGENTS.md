# AGENTS.md — HK GEO Geoguide 1 Retaining Wall Designer

## Project Overview
Zero-build, offline-capable bilingual (EN / 繁體中文) static web application for retaining wall geotechnical and structural design complying with **Hong Kong Geotechnical Engineering Office (GEO / CEDD) Geoguide 1: Guide to Retaining Wall Design (2nd Edition, Continuously Updated)** and **HKBD Code of Practice for the Structural Use of Concrete 2013**.

## Tech Stack
- Pure HTML5, CSS3 (geotechnical slate-teal theme `--brand: #0f766e`), ES Modules JavaScript (`type="module"`), parametric CAD SVG, and zero-dependency native OOXML `.xlsx` export.
- No build tools, no npm packages, no external CDNs.

## Architecture
- `index.html`, `styles.css` — Topbar navigation (4 modules), bilingual toggle, Export Excel button, A4 HKBD/GEO Print layout.
- `js/geoCore.js` — Shared Geoguide 1 core:
  - Tables 6 & 7 Partial Factors (`γf_dead=1.0`, `γf_water=1.0`, `γf_surcharge=1.5` adverse / `0.0` favorable, `γm=1.2` for `tan φ'`, `c'`, `tan δ_b`).
  - Chapter 6 Lateral Earth Pressures: Rankine, Coulomb, Caquot–Kerisel / Lancellotta log-spiral (`Ka`, `Kp`), At-Rest `K0`, piecewise positive active pressure + hydrostatic water integration.
  - Chapter 9 / Fig. A2 Vesić (1975) Ultimate Bearing Capacity (`Nc, Nq, Nγ`, `sc/sq/sγ`, `ic/iq/iγ`, `gc/gq/gγ`, `tc/tq/tγ`, effective width `B' = B − 2|e|`).
  - HKBD CoP Concrete 2013 Structural RC Flexure (`K' = 0.156`, `0.87·fy`) & One-Way Shear (`Table 6.3 vc`, depth factor `>= 0.67`).
- `js/cantileverEngine.js` — RC Cantilever Wall (T/L-wall, battered stem, shear key, weephole uplift reduction, ULS Partial Factors, SLS Middle-Third, Lumped FOS `1.5/2.0/3.0`, and Stem/Toe/Heel CoP 2013 RC design).
- `js/gravityEngine.js` — Mass Concrete / Masonry Gravity Wall (battered rear face `α`, base tilt `ω`, ULS Partial Factors, SLS Middle-Third no-tension, body compressive check).
- `js/gabionEngine.js` — Stepped Multi-Tier Gabion Wall (2–6 courses, front/rear step, back-tilt, external ULS/SLS + Cl. 9.5 internal inter-tier sliding & eccentricity at every horizontal basket joint).
- `js/referenceEngine.js` — Chapter 6 Earth Pressure Theory Comparison & Chapter 9 Vesić Bearing Toolbox.
- `js/geoSvg.js` — Parametric CAD SVG cross-sections, pressure polygons, and bearing pressure diagrams.
- `js/exportExcel.js` — Zero-dependency native `.xlsx` exporter (**100% live Excel formulas** on every calculated cell; only blue-shaded input cells hold constants; Gabion Sheet 2 computes live inter-tier joint checks).
- `js/app.js`, `js/i18n.js` — Interactive controller, 12 HK geotechnical presets, EN / 繁體中文 dictionary.

## Key Geoguide 1 Invariants (Do Not Regress!)
1. **Tables 6 & 7 Partial Factors**: `γm = 1.2` divides `tan φ'`, `c'`, and `tan δ_b`; adverse surcharge uses `γf,q = 1.5`, while favorable stabilizing surcharge over the cantilever heel is set to **`0.0` at ULS**.
2. **Minimum Surcharge (Cl. 5.5)**: Warn whenever uniform surcharge `q < 10 kPa`.
3. **Caquot–Kerisel Passive Safety**: Log-spiral passive `Kp` must stay safely below Coulomb planar-wedge `Kp` at high wall friction (`δ > φ'/3`).
4. **Vesić (1975) Bearing Capacity**: Always evaluate on effective width `B' = B − 2|e|` with inclination (`ic/iq/iγ`), ground slope (`gc/gq/gγ`), and base tilt (`tc/tq/tγ`) factors.
5. **SLS & Lumped FOS Benchmarks**: Always report SLS Middle-Third (`|e_SLS| ≤ B/6`) alongside traditional Lumped FOS (`Sliding ≥ 1.5`, `Overturning ≥ 2.0`, `Bearing ≥ 3.0`).

## Verification Commands
```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_geoguide1.mjs
```
