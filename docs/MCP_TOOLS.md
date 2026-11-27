# FLLY Atlassian MCP server

FLLY exposes eleven tools through Atlassian MCP. They are declared as Forge
`action` modules and published by the single `rovo:mcp` module in `manifest.yml`.

Endpoint:

```
https://mcp.atlassian.com/forge/434645b6-7c26-4dab-bd0a-8218f2d4b4fe
```

External exposure is disabled by default. A site admin enables it under
**Atlassian Administration → Apps → Sites → <site> → Connected apps → FLLY →
Tools**, then turns on individual tools. Clients use OAuth 2.1 and the invoking
user's Jira permissions apply.

## Tool catalog

| Tool | Verb | Purpose | Key inputs |
|---|---|---|---|
| `flly-list-aircraft` | GET | List the reference aircraft catalogue | `role` (optional) |
| `flly-aircraft-brief` | GET | Dimensions, mass and engine for one aircraft | `aircraftId` |
| `flly-explain-finding` | GET | Deterministic meaning and investigation for a diagnostic code | `code` |
| `flly-compare-aircraft` | GET | Numeric A/B deltas for span, area and mass | `aircraftA`, `aircraftB` |
| `flly-flight-test-checklist` | GET | Gated preflight, first-flight and abort criteria | `phase` (optional) |
| `flly-jira-issue-context` | GET | Jira issue plus Teamwork Graph Who / Decided / Next | `issueKey` |
| `flly-build-trace` | GET | Trace an issue to a FLLY report, builds and goals | `issueKey` |
| `flly-jev-explain` | GET | Grounded Jev judgment on one finding (1 credit) | `findingCode` |
| `flly-search-parts` | GET | Find mixable parts by aircraft or section | `query`, `category` (optional) |
| `flly-jira-search` | GET | Bounded JQL search of Jira work items | `jql` |
| `flly-create-investigation` | CREATE | Raise a Jira investigation issue with evidence | `projectKey`, `summary`, `findingCode` |

All results are JSON with an explicit `notice` describing provenance and limits.
No tool returns a fabricated engineering value or an airworthiness claim.

## Open-source skills

Two Agent Skills are included and declared as `rovo:skill` modules:

- `skills/flly-aircraft-briefing/SKILL.md` — aircraft lookup, briefs, diagnostic
  explanations, comparisons and checklists
- `skills/flly-jira-investigation/SKILL.md` — Jira/Teamwork Graph investigation,
  build traceability, grounded Jev explanation and issue creation

Both use the Agent Skills frontmatter format (`name`, `description`,
`allowed-tools`) and document every tool they depend on.

## Example client setup

```bash
claude mcp add --transport http flly https://mcp.atlassian.com/forge/434645b6-7c26-4dab-bd0a-8218f2d4b4fe
```

Example prompts:

- "List the trainer aircraft in FLLY, then compare the PC-21 and T-38."
- "What does DIAG-LIFT-01 mean and what should I check next?"
- "For ENG-42, tell me who is assigned, what was decided, and what needs next."
- "Trace the FLLY build behind ENG-42."
- "Get the first-flight checklist and the abort criteria."
- "Explain DIAG-MASS-01 with Jev, then create an investigation in ENG."

## Implementation notes

- `src/forge/rovo-tools.js` is the shared handler for all nine actions.
- Jira calls use `api.asUser().requestJira(route\`...\`)`, so Atlassian enforces
  the caller's permissions and no Jira credential is stored by FLLY.
- Teamwork Graph calls use curated queries via
  `api.asUser().requestTeamworkGraph()`. Missing scopes silently omit rows, so
  the tools report their own availability instead of inferring.
- `flly-jev-explain` reads `JEVSTATION_API_KEY` from the Forge environment and
  consumes at most one credit per call.
- `flly-create-investigation` is a CREATE action; Automation rules only invoke
  GET actions, but Rovo agents and MCP clients can use it.

## Limits observed

- One `rovo:mcp` module per app; eleven tools used of fifty allowed.
- Action descriptions limited to 255 characters.
- Skill names limited to 55 characters and must match their directory name.
- Manifest limit 200 KB.
