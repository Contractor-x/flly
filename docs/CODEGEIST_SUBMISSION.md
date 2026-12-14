# Codegeist 2026 submission package

## Devpost form — paste-ready fields

- **Project title:** FLLY — Aerospace Engineering Workspace for Jira
- **Tagline:** Assemble real aircraft from 2,804 mixable parts, fly the build,
  and turn evidence-backed findings into Jira work items — inside Atlassian.
- **Category:** Apps for Specialized Industries
- **Bonus prizes to claim:** Best Agents — Rovo/Assignable agents; Best app
  with Atlassian MCP; Best Teamwork Graph integration
- **Preview link (demo site, production):**
  `https://one-atlas-pupy.atlassian.net/apps/full-page/6f213246-79f1-4867-9381-dd2ac893f199/hello-world`
- **Judge installation link:** generated in the Developer Console (see
  Installation link below) — paste that URL here, it is the primary link.
- **Code:** `https://github.com/Contractor-x/flly/pull/3` (53 commits)
- **MCP endpoint:** `https://mcp.atlassian.com/forge/434645b6-7c26-4dab-bd0a-8218f2d4b4fe`
- **Demo video:** upload `demo/flly-demo.mp4` (63 seconds, captioned) to
  YouTube as public and paste the URL. Recorded from the standalone preview
  build of the same Forge bundle; optionally re-record inside Jira using the
  script below (the Jira-panel scenes at 2:35–4:00 are not in this cut).

### Judge instructions (paste into "How to access" / testing notes)

1. Open the Forge installation link and install FLLY (production environment)
   on your site as a Jira app — you must be a site admin.
2. In Jira, open **Apps → FLLY** (or press `g f` command palette shortcut).
3. Click **Configurations → Load all sections** to load the F-22 preset.
4. In the parts library, search "Lightning II" and add the F-35 wing; toggle
   the cutaway tool to see internals.
5. Click **Run flight test**, then open **Diagnostics** — expected finding
   DIAG-LIFT-01 after the wing swap. Use the Jira view to create an
   investigation issue from the findings.
6. Open any issue and expand the **FLLY build dossier** panel for linked
   builds and Teamwork Graph context (Who · Decided · Next).

## Category

**Apps for Specialized Industries** — FLLY gives aerospace teams and educators
an evidence-backed aircraft configuration workspace inside Jira. It turns
aircraft parts, deterministic engineering, flight-test telemetry and Jev
decisions into work items, traceability and context that teams already use.

## Bonus prizes claimed

| Bonus | Qualifying implementation |
|---|---|
| **Best Agents — Rovo/Assignable** | `rovo:agent` (FLLY Aircraft Advisor with two skills), `rovo:skill` (`flly-aircraft-briefing`), and eleven reusable `action` modules in `manifest.yml`, with two open-source Agent Skills under `skills/` |
| **Best app with Atlassian MCP** | `rovo:mcp` (`flly-mcp`) exposing eleven tools at `https://mcp.atlassian.com/forge/434645b6-7c26-4dab-bd0a-8218f2d4b4fe` |
| **Best Teamwork Graph integration** | `fllyTeamworkContext` resolver consumes Teamwork Graph via `api.asUser().requestTeamworkGraph()` with curated queries `jiraWorkItem`, `jiraWorkItemComments`, `jiraWorkItemLinkedExternalBuilds` and `jiraWorkItemGoals`, surfaced as **Who · Decided · Next** in the Jira issue panel |
| Marketplace | Not claimed — submission link via Forge sharing, which Codegeist Resources state is sufficient |

## Main technology requirement

FLLY is built entirely on **Atlassian Forge**. The `manifest.yml` declares a
Custom UI `global:fullPage`, `jira:globalPage`, `jira:dashboardGadget`,
`jira:issuePanel`, `jira:issueContext`, `jira:command`, `jira:projectPage`, the
Rovo modules listed above, and a resolver `function`. It integrates with **Jira**
(issue creation, issue surfaces, project navigation, dashboard), **Teamwork
Graph** (curated GraphQL context) and **Rovo** (agent, skill, actions and MCP
tools). The app is installable through a Forge sharing link and runs on Forge's
serverless runtime with the original app ID preserved.

## Installation link

Production is deployed (**v3.6.0**, 2026-12-14) and the demo site is upgraded
to latest. The judge installation link is generated only in the Developer
Console (no Forge CLI command exists for it):

1. Open <https://developer.atlassian.com/console/myapps/434645b6-7c26-4dab-bd0a-8218f2d4b4fe/overview> → FLLY → **Distribution → Edit**
2. Set **Sharing** to "anyone with the link" (judges are outside the org)
3. Select **Jira** as the product
4. Copy the generated installation link and paste it into the Devpost form

The demo site already has both environments installed:

- Production full page (preview):
  `https://one-atlas-pupy.atlassian.net/apps/full-page/6f213246-79f1-4867-9381-dd2ac893f199/hello-world`
- Production Jira Apps page:
  `https://one-atlas-pupy.atlassian.net/jira/apps/434645b6-7c26-4dab-bd0a-8218f2d4b4fe/15d400ab-cdec-4827-a1c1-260b16302add`

## Demo video script (under 5 minutes)

| Time | Scene | Narration |
|---|---|---|
| 0:00–0:25 | Jira issue with the FLLY panel open | "Aircraft decisions get lost between spreadsheets, chat and issue trackers. FLLY brings the build, the test and the decision into Jira." |
| 0:25–0:55 | Apps → FLLY → Configurations → load F-22 preset | "We start from 334 real reference aircraft and 2,828 mixable parts. One click loads a complete airframe." |
| 0:55–1:25 | Assembly: swap wing to F-35, engine to Kfir; cutaway toggle | "Every section can be replaced. The 3D view fuses the parts into a plane, and cutaway reveals the internals." |
| 1:25–2:00 | Flight test: set runway, run, play animated profile | "Any build can be flown. The run records telemetry, events and findings — then replays them." |
| 2:00–2:35 | Diagnostics → Explain findings (live Jev) | "Jev selects a grounded driver from supplied concepts; FLLY writes the explanation. Suggested actions are deterministic." |
| 2:35–3:05 | Flight view → Send findings to Jira | "One click creates an investigation issue with the report checksum and findings." |
| 3:05–3:40 | Jira issue panel: Who · Decided · Next from Teamwork Graph | "Teamwork Graph tells us who is doing what, what was decided, and what needs next — with the viewer's Jira permissions." |
| 3:40–4:15 | Rovo agent prompt + MCP tool call | "The FLLY Aircraft Advisor and MCP tools let any Rovo agent query reference aircraft and diagnostic meanings." |
| 4:15–4:45 | Dashboard gadget + command palette `g f` | "A dashboard gadget and command palette entry keep the build one keystroke away." |
| 4:45–5:00 | Recap | "FLLY: aerospace context, in the flow of work." |

Upload publicly to YouTube and paste the URL in Devpost.

## Devpost field: "Explain how your project meets the main technology requirement"

FLLY is built entirely on Atlassian Forge (app ID
`ari:cloud:ecosystem::app/434645b6-7c26-4dab-bd0a-8218f2d4b4fe`, serverless
Node.js 24 runtime) and integrates four Atlassian products/capabilities:

**Jira** — the primary host product. FLLY ships one Custom UI bundle mounted
as a `jira:globalPage` and a `global:fullPage` (the full 3D aircraft workspace
in the Apps navigation), a `jira:dashboardGadget` summarising the current
build, a `jira:issuePanel` showing the linked build dossier, a
`jira:issueContext` lozenge on every issue, a `jira:command` entry (`g f`) that
opens the workspace from anywhere, and a `jira:projectPage` per programme.
All Jira data access runs in Forge resolver functions via
`api.asUser().requestJira(...)`, so Jira enforces the calling user's own
permissions; resolvers list issue types, associate configurations with
projects, create investigation issues from diagnostic findings (with the
report checksum in the description), link reports to issues, and search
issues by JQL. Scopes are least-privilege: `read:jira-work`,
`write:jira-work`, `storage:app` (build records in Forge KVS).

**Teamwork Graph** — the issue panel's "Who · Decided · Next" section is
powered by curated Teamwork Graph queries (`jiraWorkItem`,
`jiraWorkItemComments`, `jiraWorkItemLinkedExternalBuilds`, `jiraWorkItemGoals`)
fetched server-side with `api.asUser().requestTeamworkGraph(...)`, answering
who is involved, what was decided, and what happens next for the issue the
panel sits on — including external build links that tie a Jira issue back to
the exact FLLY configuration and report checksum that produced it.

**Rovo** — three module types make the same knowledge available to agents:
eleven reusable `action` tools (list/search aircraft, brief a build, explain
a diagnostic code, compare aircraft, flight-test checklist, Jira issue
context, build trace, parts search, issue creation); two `rovo:skill` packs
(`flly-aircraft-briefing`, `flly-jira-investigation`) teaching agents when to
call which action; a `rovo:agent` ("FLLY Aircraft Advisor") with grounded
instructions and conversation starters; and a `rovo:mcp` server exposing the
same eleven tools over MCP at
`https://mcp.atlassian.com/forge/434645b6-7c26-4dab-bd0a-8218f2d4b4fe`, so any
MCP client — not just Rovo — can query the catalogue.

**Atlassian Forge platform itself** — Custom UI static resources hosted by
Forge with the `@forge/bridge` invoke channel (no credentials ever reach the
browser), Forge functions as the resolver/action backend, KVS storage for
build records, and declared egress only to JevStation for one optional,
credit-metered AI explanation feature. The engineering and flight models are
deterministic TypeScript running in the browser; AI only selects among
supplied concepts and never changes a computed value.

In short: Jira hosts the experience, Teamwork Graph supplies cross-product
context, Rovo/MCP make the data agent-accessible, and Forge provides the
runtime, hosting, identity and permission model underneath all of it.

## Explanation for judges

FLLY solves a specialized-industry problem: aircraft configuration decisions are
normally made in disconnected tools, so engineering teams lose the link between
a part change, a flight-test result and the Jira issue that tracks the work.
FLLY connects those steps inside Atlassian:

- Forge Custom UI gives an interactive 3D workspace that runs on Forge, not a
  separate website.
- Jira modules place that workspace in the Apps navigation, dashboards, issue
  panels, issue context, project pages and the command palette.
- Jira resolvers perform all Jira and Jev calls server-side; permissions are
  enforced with `api.asUser()`, and the JevStation key is a Forge environment
  variable, never frontend code.
- Teamwork Graph curated queries answer the challenge's core question — who,
  decided, next — directly in the Jira issue.
- Rovo actions, a skill, an agent and an MCP server make the same knowledge
  reusable by other agents.
- The engineering model stays deterministic and authoritative; AI only selects
  among supplied concepts and never changes a computed value.

## Known limitations for judges

- The 3D models are parametric educational geometry from public reference
  dimensions, not CAD or type-certificated designs.
- JevStation credits are limited; live AI calls consume one credit each.
- Third-party reference sites (Arrowair, AeroCommons, Nurbly) were studied for
  interaction patterns only; no copyrighted content is redistributed.
