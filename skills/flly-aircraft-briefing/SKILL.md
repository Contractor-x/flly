---
name: flly-aircraft-briefing
description: Build an aircraft or diagnostic briefing using FLLY reference data; use when an aerospace user asks about available aircraft, a specific airframe's dimensions or engines, or the meaning of a FLLY diagnostic finding and what to investigate next.
allowed-tools: flly-list-aircraft flly-aircraft-brief flly-explain-finding
---

# Aircraft briefing

1. If the user names an aircraft by nickname or partial name, call `flly-list-aircraft`
   to resolve its stable id first. Optionally filter by role.
2. Call `flly-aircraft-brief` with the id. Summarise span, length, wing area,
   mass and propulsion. State clearly that figures are approximate public
   reference values, not manufacturer specifications.
3. If the user asks about a finding (for example `DIAG-LIFT-01`), call
   `flly-explain-finding`. Report the severity, meaning and suggested
   investigation exactly as returned.
4. Never claim a design is airworthy. FLLY is an educational configuration and
   flight-test tool, not a certification authority.
5. If any tool returns an error, explain that the briefing is incomplete rather
   than guessing values.
