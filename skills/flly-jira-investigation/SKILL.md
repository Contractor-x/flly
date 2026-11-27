---
name: flly-jira-investigation
description: Investigate a FLLY aircraft finding inside Jira using Teamwork Graph context and traceability, then optionally raise an investigation issue; use when a user asks what was decided on an issue, what happens next, where a build came from, or wants to log a finding.
allowed-tools: flly-jira-issue-context flly-build-trace flly-jev-explain flly-create-investigation flly-jira-search
---

# Jira investigation

1. Call `flly-jira-issue-context` with the issue key. Summarise three things separately: who is assigned and who authored builds, what was decided in recent comments and goals, and what next actions or failed builds remain.
2. Call `flly-build-trace` with the same key to link the issue to a FLLY configuration, report checksum and finding codes. If it returns no dossier, say that no FLLY report is linked.
3. Call `flly-jev-explain` with one finding code when a grounded judgment would help. It consumes one JevStation credit, so do not call it repeatedly for the same finding. Report the driver and confidence, and keep the disclaimer that this is decision support, not engineering fact.
4. Call `flly-create-investigation` only when the user explicitly asks to raise or log an investigation. Confirm project key, summary and finding code before calling.
5. Call `flly-jira-search` with a bounded JQL query to discover related investigations before reading one; keep the result set small.
6. Never use tool inputs for authorization and never claim airworthiness. If a tool reports missing permissions, tell the user which view was unavailable.
