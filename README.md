# Geoguide 1 — HK GEO Retaining Wall Designer

A zero-build, offline-capable, bilingual (English / 繁體中文) geotechnical and structural retaining wall design web application complying with the **Hong Kong Geotechnical Engineering Office (GEO / CEDD) Geoguide 1: Guide to Retaining Wall Design (2nd Edition)** and **HKBD Code of Practice for the Structural Use of Concrete 2013**.

## 4 Integrated Design Modules
1. **RC Cantilever Retaining Wall (`Ch. 4, 6, 9, 10`)** — T/L-shaped reinforced concrete wall with battered stem, optional base shear key, sloped backfill, groundwater + weephole uplift reduction, Geoguide 1 Tables 6 & 7 ULS stability (Sliding, Overturning, Vesić Bearing), SLS Middle-Third (`e ≤ B/6`), Lumped FOS reference (`1.5 / 2.0 / 3.0`), and **HKBD CoP Concrete 2013** structural RC flexure & Table 6.3 one-way shear for Stem, Toe, and Heel.
2. **Mass Concrete / Masonry Gravity Wall (`Ch. 9`)** — Trapezoidal battered gravity wall with optional back-tilted base (`ω`), Coulomb / Caquot–Kerisel wall friction (`δ`), full Geoguide 1 ULS/SLS checks, and internal base compression / no-tension verification.
3. **Stepped Multi-Tier Gabion Wall (`Ch. 9 & Cl. 9.5`)** — 2 to 6 courses (front- or rear-stepped), optional `6°` back-tilt, external ULS/SLS checks, plus **internal inter-tier sliding & eccentricity checks at every basket joint**.
4. **Geoguide 1 Earth Pressure & Vesić Bearing Reference (`Ch. 6 & Ch. 9 / Fig. A2`)** — Side-by-side comparison of Rankine, Coulomb, Caquot–Kerisel (log-spiral safe `Kp`), and At-Rest `K0`, paired with a complete Vesić (1975) shallow foundation bearing capacity calculator.

## Key Capabilities
- **Native Live-Formula Excel Export (`.xlsx`)**: One-click export for all 4 modules with zero external libraries. Only blue-shaded input cells hold constants; every earth pressure coefficient, force, moment, Vesić factor, RC rebar/shear check, inter-tier check, and `PASS/FAIL` badge is a live Excel formula.
- **Parametric CAD SVG Cross-Sections**: Live scaled wall cross-sections with soil hatch, groundwater phreatic line, active earth pressure polygons, and trapezoidal base bearing pressure diagrams.
- **HKBD / GEO Submission Print Mode**: Clean A4 print / PDF layout with step-by-step symbolic equations and numeric substitutions.

## Running Locally
```bash
python3 -m http.server 8768
# Open http://localhost:8768
```

## Verification
```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m verify_geoguide1.mjs
```
