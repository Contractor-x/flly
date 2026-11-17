import { MockDecisionModel } from '../src/adapters/mock.adapter.js';
import { InterpretationService } from '../src/services/interpretation.service.js';
import type {
  AllowedConcept,
  EvidenceItem,
  EvidenceSubject,
  ExplainDiagnosticsRequest
} from '../src/domain/contracts.js';

/**
 * Offline demonstration of the FLLY AI gateway in labelled mock mode.
 *
 * The mock is deterministic and never calls the network. Running this script
 * needs no API key, and every printed answer says `provider: mock`.
 */

const subject: EvidenceSubject = {
  configurationId: 'cfg-demo-01',
  configurationName: 'Demo high-wing trainer',
  engineeringModel: 'flly-engineering-1',
  flightModel: 'flly-flight-1',
  condition: 'Sea level, ISA, mass 1 050 kg'
};

const evidence: EvidenceItem[] = [
  {
    id: 'diag-wing-loading',
    kind: 'diagnostic',
    label: 'Wing loading above reference',
    text: 'Wing loading is 74 kg/m² against a 62 kg/m² reference for this class.'
  },
  {
    id: 'diag-climb',
    kind: 'diagnostic',
    label: 'Climb rate shortfall',
    text: 'Best climb rate is 4.1 m/s against a 5.0 m/s target at the supplied condition.'
  },
  {
    id: 'diag-balance',
    kind: 'diagnostic',
    label: 'Balance near aft limit',
    text: 'Centre of gravity is at 31% MAC; the permitted range ends at 32% MAC.'
  }
];

const concepts: AllowedConcept[] = [
  { id: 'wing-loading', label: 'Wing loading', description: 'Mass per unit wing area.' },
  {
    id: 'thrust-margin',
    label: 'Thrust margin',
    description: 'Available thrust relative to required thrust.'
  },
  {
    id: 'cg-envelope',
    label: 'Centre-of-gravity envelope',
    description: 'Longitudinal balance within the permitted range.'
  }
];

async function main(): Promise<void> {
  const service = new InterpretationService({
    mode: 'mock',
    mock: new MockDecisionModel()
  });

  const request: ExplainDiagnosticsRequest = {
    subject,
    evidence,
    concepts
  };

  const result = await service.explainDiagnostics(request);
  process.stdout.write('FLLY AI gateway demo — labelled mock mode\n');
  process.stdout.write('='.repeat(52) + '\n');

  if (!result.ok) {
    process.stdout.write(`Request failed: ${result.error.code} — ${result.error.message}\n`);
    process.exitCode = 1;
    return;
  }

  const { meta, explanations, summary, ungrounded } = result.value;
  process.stdout.write(`provider:   ${meta.provider}\n`);
  process.stdout.write(`mode:       ${meta.mode}\n`);
  process.stdout.write(`model:      ${meta.model ?? '(none — mock)'}\n`);
  process.stdout.write(`capability: ${meta.capability}\n`);
  process.stdout.write(`warnings:   ${meta.warnings.map((warning) => warning.code).join(', ')}\n`);
  process.stdout.write(`\nsummary: ${summary}\n`);
  process.stdout.write(`ungrounded identifiers: ${ungrounded.length === 0 ? 'none' : ungrounded.join(', ')}\n`);

  process.stdout.write('\nexplanations\n');
  for (const explanation of explanations) {
    process.stdout.write(
      `  ${explanation.diagnosticId}: ${explanation.driverLabel ?? 'no supplied concept selected'}` +
        ` (confidence ${Math.round(explanation.confidence * 100)}%` +
        `, review ${explanation.reviewRequired ? 'required' : 'not required'})\n`
    );
    for (const line of explanation.uncertainty.slice(0, 2)) {
      process.stdout.write(`    - ${line}\n`);
    }
  }

  process.stdout.write(`\n${meta.disclaimer}\n`);
}

await main();
