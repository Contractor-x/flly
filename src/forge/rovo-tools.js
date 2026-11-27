/**
 * Reusable Rovo tools for FLLY.
 *
 * These functions are exposed as Forge `action` modules, two `rovo:skill`
 * modules and an MCP server so other agents can call them as tools. They return
 * structured JSON, not invented prose, and state the limits of their data.
 *
 * Jira calls use api.asUser() so Atlassian enforces the invoking user's
 * permissions. The JevStation key is read only from a Forge environment
 * variable and never appears in a response.
 */

import api, { route } from '@forge/api';

const AIRCRAFT = [
  ['f22', 'F-22 Raptor', 'fighter', 18.9, 78.0, 19700, 'Pratt & Whitney F119'],
  ['f16', 'F-16 Fighting Falcon', 'fighter', 9.96, 27.87, 8573, 'Pratt & Whitney F100'],
  ['f35', 'F-35 Lightning II', 'fighter', 10.7, 42.7, 13100, 'Pratt & Whitney F135'],
  ['kfir', 'IAI Kfir / F-21', 'fighter', 8.22, 34.8, 7285, 'General Electric J79'],
  ['b737', 'Boeing 737', 'airliner', 35.79, 124.6, 41400, 'CFM56 / LEAP-1B'],
  ['b747', 'Boeing 747', 'airliner', 68.6, 541.0, 185000, 'GE CF6 / Rolls-Royce RB211'],
  ['a320', 'Airbus A320', 'airliner', 35.8, 122.6, 42400, 'CFM56 / PW1100G'],
  ['c172', 'Cessna 172', 'ga', 11.0, 16.2, 767, 'Lycoming O-320'],
  ['c130', 'Lockheed C-130 Hercules', 'transport', 40.4, 120.0, 34400, 'Rolls-Royce T56'],
  ['pc21', 'Pilatus PC-21', 'trainer', 11.23, 15.22, 2270, 'Pratt & Whitney Canada PT6A'],
  ['b2', 'Northrop Grumman B-2 Spirit', 'bomber', 52.4, 478.0, 71700, 'General Electric F118'],
  ['mig29', 'Mikoyan MiG-29', 'fighter', 11.4, 38.0, 11000, 'Klimov RD-33'],
  ['su27', 'Sukhoi Su-27', 'fighter', 14.7, 62.0, 17000, 'Lyulka AL-31F'],
  ['spitfire', 'Supermarine Spitfire', 'fighter', 11.2, 22.0, 2500, 'Rolls-Royce Merlin'],
  ['p51', 'North American P-51 Mustang', 'fighter', 11.3, 21.7, 3200, 'Packard V-1650']
];

const DIAGNOSTICS = {
  'DIAG-INPUT-01': {
    title: 'Simulation input unavailable', severity: 'error',
    meaning: 'A required engineering input was missing, so the flight run could not start.',
    investigate: 'Check the wing publishes surfaceArea, maxLiftCoefficient, zeroLiftDragCoefficient and aspectRatio, and the engine publishes thrust.'
  },
  'DIAG-LIFT-01': {
    title: 'Lift below weight at the nominal condition', severity: 'error',
    meaning: 'Modelled lift is lower than aircraft weight, so level flight is not supported.',
    investigate: 'Try a larger wing area, a higher-lift wing, or reduce mass; then rerun the flight test.'
  },
  'DIAG-LIFT-02': {
    title: 'Low lift margin', severity: 'warning',
    meaning: 'The required lift coefficient is close to the wing maximum.',
    investigate: 'Check airspeed, altitude and wing area; increase margin before relying on this build.'
  },
  'DIAG-STALL-01': {
    title: 'Stall entered', severity: 'error',
    meaning: 'The wing exhausted its lift margin and the model entered a stalled state.',
    investigate: 'Lower angle of attack, increase airspeed, or fit a wing with greater area.'
  },
  'DIAG-TAKEOFF-01': {
    title: 'Runway length exceeded', severity: 'error',
    meaning: 'The aircraft used the available runway before reaching a valid liftoff condition.',
    investigate: 'Increase thrust, reduce mass, use a longer runway setting, or improve wing area.'
  },
  'DIAG-MASS-01': {
    title: 'Mass concentrated in one component', severity: 'warning',
    meaning: 'One section carries a large share of the component mass and may disturb balance.',
    investigate: 'Swap that section for a lighter part and check the centre of gravity.'
  },
  'DIAG-CONFIG-01': {
    title: 'Attachment parent is missing', severity: 'error',
    meaning: 'A part is attached to a parent that is not present in the configuration.',
    investigate: 'Reattach the part to a fuselage interface or remove the orphaned attachment.'
  }
};

const CHECKLIST = {
  preflight: [
    'Confirm the airframe is complete: fuselage, wings, tail, engine, gear and canopy.',
    'Check the mass and centre of gravity against the reported limits.',
    'Confirm the flight condition and runway length are recorded.',
    'Verify no registered diagnostic is blocking the run.'
  ],
  'first-flight': [
    'Shakedown: low hover or short circuit, log all control responses.',
    'Prolonged hover: hold a stable condition and record current draw.',
    'Repeat in a stabilized configuration and compare telemetry.',
    'Extended envelope only after the first three checks pass.'
  ],
  abort: [
    'Uncommanded roll, yaw or pitch.',
    'Unexpected vibration or structural sound.',
    'Power loss or abnormal battery behaviour.',
    'Any finding escalated to error during the run.'
  ]
};

const TWG_QUERY = `
query FllIssueContext($issueAri: ID!) {
  jiraWorkItem(id: $issueAri) { id key summary dueAt webUrl status { name } assignee { name } }
  jiraWorkItemComments(id: $issueAri, since: "P30D", first: 25) {
    edges { node { __typename ... on JiraWorkItemComment { id content createdAt author { name } } } }
    pageInfo { hasNextPage endCursor }
  }
  jiraWorkItemLinkedExternalBuilds(id: $issueAri, first: 25) {
    edges { node { __typename ... on ExternalBuild { id displayName state buildNumber url createdBy { name } } } }
    pageInfo { hasNextPage endCursor }
  }
  jiraWorkItemGoals(id: $issueAri, first: 25) {
    edges { node { __typename ... on AtlassianGoal { id name key url } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

const NOTICES = {
  reference: 'Approximate public reference figures, not manufacturer data.',
  educational: 'Educational model; not an airworthiness determination.'
};

function cleanId(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function cleanKey(value) {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

function listAircraft(role) {
  const filter = cleanId(role);
  const items = AIRCRAFT.filter((row) => !filter || row[2] === filter).map(
    ([id, name, roleValue, span, wingArea, emptyMass, engine]) => ({
      id, name, role: roleValue, spanM: span, wingAreaM2: wingArea,
      emptyMassKg: emptyMass, engine
    })
  );
  return { count: items.length, aircraft: items, notice: NOTICES.reference };
}

function aircraftBrief(aircraftId) {
  const id = cleanId(aircraftId);
  const row = AIRCRAFT.find((entry) => entry[0] === id);
  if (!row) {
    return { found: false, aircraftId: id, message: 'No FLLY reference aircraft with that id.', availableIds: AIRCRAFT.map((entry) => entry[0]) };
  }
  return {
    found: true, id: row[0], name: row[1], role: row[2], spanM: row[3],
    wingAreaM2: row[4], emptyMassKg: row[5], engine: row[6],
    notice: `${NOTICES.reference} ${NOTICES.educational}`
  };
}

function explainFinding(code) {
  const key = cleanKey(code);
  const definition = DIAGNOSTICS[key];
  if (!definition) {
    return { found: false, code: key, message: 'No registered FLLY diagnostic with that code.', knownCodes: Object.keys(DIAGNOSTICS) };
  }
  return {
    found: true, code: key, ...definition,
    notice: 'Derived from the deterministic diagnostic registry, not generated by an AI model.'
  };
}

function compareAircraft(a, b) {
  const left = AIRCRAFT.find((row) => row[0] === cleanId(a));
  const right = AIRCRAFT.find((row) => row[0] === cleanId(b));
  if (!left || !right) {
    return { compared: false, message: 'Both aircraft ids must be valid FLLY ids.', availableIds: AIRCRAFT.map((row) => row[0]) };
  }
  const metrics = [
    { metric: 'spanM', a: left[3], b: right[3], unit: 'm' },
    { metric: 'wingAreaM2', a: left[4], b: right[4], unit: 'm²' },
    { metric: 'emptyMassKg', a: left[5], b: right[5], unit: 'kg' }
  ].map((row) => ({ ...row, delta: Math.round((row.a - row.b) * 100) / 100 }));
  return {
    compared: true, a: { id: left[0], name: left[1] }, b: { id: right[0], name: right[1] },
    metrics, notice: `${NOTICES.reference} Deltas are computed, not inferred.`
  };
}

function flightChecklist(phase) {
  const key = cleanId(phase);
  const sections = key && CHECKLIST[key] ? { [key]: CHECKLIST[key] } : CHECKLIST;
  return {
    phase: key || 'all', sections,
    notice: 'Every item is a gate. If a box cannot be checked, stop and resolve it before continuing.'
  };
}

function nodes(connection) {
  return Array.isArray(connection?.edges)
    ? connection.edges.map((edge) => edge?.node).filter(Boolean)
    : [];
}

async function graphContext(issueKey) {
  const key = cleanKey(issueKey);
  if (!/^[A-Z][A-Z0-9_]*-[1-9][0-9]{0,9}$/.test(key)) {
    return { available: false, reason: 'A valid Jira issue key is required.' };
  }
  const issue = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=id`);
  if (!issue.ok) {
    return { available: false, reason: `Jira returned HTTP ${issue.status} for ${key}.` };
  }
  const body = await issue.json();
  const cloudId = (await api.asUser().requestJira(route`/rest/api/3/serverInfo`)).ok
    ? (await (await api.asUser().requestJira(route`/rest/api/3/serverInfo`)).json()).id
    : undefined;
  if (!body?.id || !cloudId) {
    return { available: false, reason: 'The issue id or site cloud id was unavailable.' };
  }

  const response = await api.asUser().requestTeamworkGraph(TWG_QUERY, {
    issueAri: `ari:cloud:jira:${cloudId}:issue/${body.id}`
  });
  const json = await response.json();
  if (Array.isArray(json.errors) && json.errors.length > 0) {
    return { available: false, reason: json.errors.map((error) => error.message).join('; ').slice(0, 300) };
  }
  const data = json.data ?? {};
  const comments = nodes(data.jiraWorkItemComments);
  const builds = nodes(data.jiraWorkItemLinkedExternalBuilds);
  const goals = nodes(data.jiraWorkItemGoals);
  const item = data.jiraWorkItem ?? {};
  return {
    available: true,
    issue: { key: item.key ?? key, summary: item.summary, status: item.status?.name, dueAt: item.dueAt },
    who: {
      assignee: item.assignee?.name ?? null,
      buildAuthors: [...new Set(builds.map((build) => build.createdBy?.name).filter(Boolean))]
    },
    decided: comments
      .filter((comment) => /decid|approv|sign-?off|agreed|accepted|resolved/i.test(String(comment.content ?? '')))
      .slice(0, 5)
      .map((comment) => ({ author: comment.author?.name ?? 'Unknown', text: String(comment.content ?? '').slice(0, 250) })),
    goals: goals.map((goal) => ({ name: goal.name, key: goal.key })),
    next: [
      ...builds.filter((build) => String(build.state ?? '').toUpperCase() === 'FAILED')
        .map((build) => `Failed build: ${build.displayName ?? build.id}`),
      ...comments.filter((comment) => /next|todo|action|blocked|need/i.test(String(comment.content ?? '')))
        .slice(0, 5).map((comment) => String(comment.content ?? '').slice(0, 250))
    ],
    notice: 'Sourced from Jira and Teamwork Graph with the calling user’s permissions.'
  };
}

async function buildTrace(issueKey) {
  const context = await graphContext(issueKey);
  if (!context.available) return context;
  const key = cleanKey(issueKey);
  const dossierResponse = await api.asUser().invoke('fllyIssueDossier', { issueKey: key });
  const dossier = dossierResponse?.body ?? dossierResponse;
  return {
    issueKey: key,
    issue: context.issue,
    fllDossier: dossier?.data ?? { found: false },
    builds: context.who?.buildAuthors ?? [],
    decided: context.decided,
    goals: context.goals,
    next: context.next,
    notice: `${context.notice} A FLLY report is not engineering authority.`
  };
}

async function jevExplain(findingCode) {
  const finding = explainFinding(findingCode);
  if (!finding.found) return finding;
  const key = process.env.JEVSTATION_API_KEY?.trim();
  if (!key) {
    return { ...finding, live: false, reason: 'JEVSTATION_API_KEY is not configured; deterministic explanation only.' };
  }
  const criteria = {
    'lift-driver': 'Wing loading as the likely driver',
    'maintenance': 'A configuration or condition problem as the likely driver'
  };
  try {
    const response = await fetch(
      process.env.JEVSTATION_BASE_URL?.trim() || 'https://jevstation.com/api/v1/systemone',
      {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          state: `${finding.title}. ${finding.meaning}`,
          questions: {
            driver: {
              type: 'choice',
              instructions: 'Which supplied concept most plausibly explains this finding?',
              criteria
            }
          },
          model: process.env.JEVSTATION_MODEL?.trim() || 'jev'
        })
      }
    );
    if (!response.ok) {
      return { ...finding, live: false, reason: `The decision provider returned HTTP ${response.status}.` };
    }
    const envelope = await response.json();
    const answer = envelope?.data?.answers?.driver;
    return {
      ...finding,
      live: true,
      jev: {
        model: envelope?.data?.model,
        choice: answer?.choice ?? null,
        confidence: typeof answer?.confidence === 'number' ? answer.confidence : null
      },
      notice: 'Jev selected a supplied concept. FLLY composed this explanation; no engineering value was calculated.'
    };
  } catch {
    return { ...finding, live: false, reason: 'The decision provider could not be reached.' };
  }
}

async function createInvestigation(payload) {
  const projectKey = cleanKey(payload?.projectKey);
  const summary = typeof payload?.summary === 'string' ? payload.summary.trim().slice(0, 200) : '';
  const findingCode = cleanKey(payload?.findingCode);
  if (!projectKey || !summary || !findingCode) {
    throw new Error('projectKey, summary and findingCode are required.');
  }
  const types = await api.asUser().requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  if (!types.ok) {
    throw new Error(`Jira returned HTTP ${types.status} when listing issue types.`);
  }
  const typeBody = await types.json();
  const issueType = (Array.isArray(typeBody.values) ? typeBody.values : [])
    .find((entry) => entry.subtask !== true);
  if (!issueType?.id) {
    throw new Error('No usable issue type is available in that project.');
  }
  const finding = explainFinding(findingCode);
  const description = {
    type: 'doc', version: 1,
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'FLLY investigation' }] },
      { type: 'paragraph', content: [{ type: 'text', text: `${findingCode}: ${finding.title ?? 'Registered finding'}` }] },
      { type: 'paragraph', content: [{ type: 'text', text: finding.meaning ?? 'See the FLLY diagnostics view.' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Educational model; not an airworthiness determination.' }] }
    ]
  };
  const created = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        issuetype: { id: issueType.id },
        summary,
        description,
        labels: ['flly', 'fll-investigation']
      }
    })
  });
  if (!created.ok) {
    throw new Error(`Jira returned HTTP ${created.status} when creating the issue.`);
  }
  const body = await created.json();
  return {
    created: true, issueKey: body.key, issueId: body.id,
    projectKey, findingCode,
    notice: 'Created through Jira with the calling user’s permissions.'
  };
}

function searchParts(query, category) {
  const needle = cleanId(query);
  const section = cleanId(category);
  if (!needle) {
    return { found: false, message: 'A search query is required.' };
  }
  const suffixes = {
    wing: ['wing'], wings: ['wing'], fuselage: ['fuselage'], body: ['fuselage'],
    engine: ['engine'], engines: ['engine'], gear: ['gear'], 'landing-gear': ['gear'],
    tail: ['tail'], cockpit: ['cockpit'], canopy: ['cockpit'],
    fuel: ['fuel'], avionics: ['avionics'], prop: ['prop'], propeller: ['prop']
  };
  const wanted = section && suffixes[section] ? suffixes[section] : null;
  const parts = [];
  for (const row of AIRCRAFT) {
    const matches = row[0].includes(needle) || row[1].toLowerCase().includes(needle);
    if (!matches) continue;
    for (const suffix of ['wing', 'fuselage', 'engine', 'gear', 'tail', 'cockpit', 'fuel', 'avionics']) {
      if (wanted && !wanted.includes(suffix)) continue;
      parts.push({
        id: `${row[0]}-${suffix}`,
        category: suffix,
        aircraft: row[1],
        source: row[0]
      });
    }
  }
  return {
    found: parts.length > 0,
    count: parts.length,
    parts: parts.slice(0, 25),
    notice: 'Part ids are generated from public reference aircraft. Derived masses are labelled estimates.'
  };
}

async function jiraSearch(jql) {
  const text = typeof jql === 'string' ? jql.trim().slice(0, 500) : '';
  if (!text) {
    return { found: false, message: 'A JQL query is required.' };
  }
  const params = new URLSearchParams({ jql: text, maxResults: '20', fields: 'summary,status' });
  const response = await api.asUser().requestJira(route`/rest/api/3/search?jql=${params.get('jql')}&maxResults=${params.get('maxResults')}&fields=${params.get('fields')}`);
  if (!response.ok) {
    return { found: false, message: `Jira returned HTTP ${response.status}.` };
  }
  const body = await response.json();
  const issues = (Array.isArray(body.issues) ? body.issues : []).map((issue) => ({
    key: issue.key,
    summary: issue.fields?.summary ?? '',
    status: issue.fields?.status?.name ?? ''
  }));
  return {
    found: issues.length > 0,
    count: issues.length,
    issues,
    notice: `Searched Jira with the calling user's permissions. Results limited to ${issues.length}.`
  };
}

async function routeAction(payload, context) {
  const moduleKey =
    payload?.context?.moduleKey ?? context?.moduleKey ?? payload?.moduleKey ?? '';
  switch (moduleKey) {
    case 'flly-list-aircraft': return listAircraft(payload?.role);
    case 'flly-aircraft-brief': return aircraftBrief(payload?.aircraftId);
    case 'flly-explain-finding': return explainFinding(payload?.code);
    case 'flly-compare-aircraft': return compareAircraft(payload?.aircraftA, payload?.aircraftB);
    case 'flly-flight-test-checklist': return flightChecklist(payload?.phase);
    case 'flly-jira-issue-context': return await graphContext(payload?.issueKey);
    case 'flly-build-trace': return await buildTrace(payload?.issueKey);
    case 'flly-jev-explain': return await jevExplain(payload?.findingCode);
    case 'flly-create-investigation': return await createInvestigation(payload);
    case 'flly-search-parts': return searchParts(payload?.query, payload?.category);
    case 'flly-jira-search': return await jiraSearch(payload?.jql);
    default: throw new Error(`Unsupported Rovo action: ${moduleKey}`);
  }
}

export async function runRovoAction(payload, context) {
  return await routeAction(payload, context);
}
