---
name: flly-aircraft-briefing
description: Build an aircraft or diagnostic briefing using FLLY reference data; use when an aerospace user asks about available aircraft, a specific airframe's dimensions or engines, or the meaning of a FLLY diagnostic finding and what to investigate next.
allowed-tools: flly-list-aircraft flly-aircraft-brief flly-explain-finding flly-compare-aircraft flly-flight-test-checklist flly-search-parts
---

# Aircraft briefing

1. If the user names an aircraft by nickname or partial name, call `flly-list-aircraft` to resolve its stable id. Pass an optional `role` to narrow the list.
2. Call `flly-aircraft-brief` with the resolved id. Summarise span, length, wing area, mass and propulsion. State clearly that figures are approximate public reference values, not manufacturer specifications.
3. For a diagnostic question, call `flly-explain-finding` with the code. Report its title, severity, meaning and suggested investigation exactly as returned.
4. For a comparison, call `flly-compare-aircraft` with two ids and present the numeric deltas, not a qualitative guess.
5. Before any test discussion, call `flly-flight-test-checklist` with the relevant `phase` (preflight, first-flight or abort) and present gates as gates, not suggestions.
6. Call `flly-search-parts` with a query and optional category to find mixable part ids before recommending a swap; report the exact part ids returned.
7. Never claim a design is airworthy. FLLY is an educational configuration and flight-test tool, not a certification authority.
7. If any tool returns an error, say the briefing is incomplete rather than guessing values.
