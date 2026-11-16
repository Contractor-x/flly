import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AerospaceServices } from '../services/index.js';

/**
 * MCP prompt registration.
 *
 * Prompts are evidence-first workflows, not personality wrappers. Each one
 * names the tools to call, the order to call them in, and the epistemic limits
 * of the answer. Client applications can surface them as reusable actions.
 */

const EVIDENCE_RULES = [
  'Call the MCP tools before asserting a value; do not invent missing data.',
  'Quote the record id and verification status for every numeric claim.',
  'Distinguish manufacturer-published data, secondary sources, and FLLY estimates.',
  'Report absent metrics as missing. Never substitute zero or a plausible guess.',
  'Cite the source references returned with the record, and respect their licence.',
  'State clearly that this service is an engineering aid, not an airworthiness determination.'
].join('\n- ');

function promptText(
  role: 'user' | 'assistant',
  text: string
): { role: 'user' | 'assistant'; content: { type: 'text'; text: string } } {
  return { role, content: { type: 'text', text } };
}

export function registerPrompts(
  server: McpServer,
  services: AerospaceServices
): void {
  server.registerPrompt(
    'explain_aerodynamic_equation',
    {
      title: 'Explain an aerodynamic equation',
      description:
        'Walk through one equation: variables, units, assumptions, applicability, limitations, and a worked example with unit checks.',
      argsSchema: {
        equationId: z
          .string()
          .min(2)
          .max(120)
          .optional()
          .describe('Equation id, such as eq-dynamic-pressure.'),
        question: z
          .string()
          .min(2)
          .max(500)
          .optional()
          .describe('Optional question or scenario to apply the equation to.')
      }
    },
    async ({ equationId, question }) => {
      const target = equationId ?? 'eq-dynamic-pressure';
      const equation = services.equations.get(target);

      return {
        description: `Explain ${equation.title} with units and limits.`,
        messages: [
          promptText(
            'assistant',
            [
              `You are an aerospace engineering tutor working from the FLLY equation record "${equation.id}".`,
              '',
              'Evidence rules:',
              `- ${EVIDENCE_RULES}`,
              '',
              'Equation record:',
              '```json',
              JSON.stringify(equation, null, 2),
              '```',
              '',
              'Produce the answer in this order:',
              '1. State the equation and what each symbol means, including its unit.',
              '2. Explain the physical meaning in one short paragraph.',
              '3. List the assumptions and the conditions where the equation stops being valid.',
              '4. Work one example. Show every substitution and carry units through the arithmetic.',
              '5. Name one common misuse of this equation.',
              '6. Close with the record ids you used and their verification status.'
            ].join('\n')
          ),
          promptText(
            'user',
            question ??
              `Explain ${equation.title} and show one worked example with explicit units.`
          )
        ]
      };
    }
  );

  server.registerPrompt(
    'analyze_aircraft_configuration',
    {
      title: 'Analyze an aircraft configuration',
      description:
        'Assemble a configuration summary from aircraft, component, and engine records, separating recorded values from gaps.',
      argsSchema: {
        aircraftId: z
          .string()
          .min(2)
          .max(120)
          .describe('Aircraft id, such as flly-alpha-1.'),
        focus: z
          .string()
          .min(2)
          .max(200)
          .optional()
          .describe('Optional analysis focus, such as wing loading or propulsion.')
      }
    },
    async ({ aircraftId, focus }) => {
      const aircraft = services.aircraft.lookup({ aircraftId });
      const record = aircraft.matches[0];
      const components = record
        ? record.componentIds
            .map((id) => services.repository.getComponent(id))
            .filter((entry) => entry !== undefined)
        : [];
      const engines = record
        ? record.engineIds
            .map((id) => services.repository.getEngine(id))
            .filter((entry) => entry !== undefined)
        : [];

      return {
        description: `Configuration analysis for ${aircraftId}.`,
        messages: [
          promptText(
            'assistant',
            [
              'You are a configuration analyst. Build the answer only from the records below.',
              '',
              'Evidence rules:',
              `- ${EVIDENCE_RULES}`,
              '- If a required value is absent, say which record lacks it and what would be needed.',
              '',
              'Aircraft record:',
              '```json',
              JSON.stringify(record ?? null, null, 2),
              '```',
              '',
              'Linked components:',
              '```json',
              JSON.stringify(components, null, 2),
              '```',
              '',
              'Linked engines:',
              '```json',
              JSON.stringify(engines, null, 2),
              '```',
              '',
              'Produce:',
              '1. A one-paragraph configuration summary.',
              '2. A table of recorded mass, dimension, and performance values with units.',
              '3. A list of design tensions implied by the recorded values, marked as inference.',
              '4. A gap list: missing metrics and the tool calls that would resolve them.',
              '5. A provenance table: record id, verification status, source.'
            ].join('\n')
          ),
          promptText(
            'user',
            focus
              ? `Analyze ${aircraftId} with emphasis on ${focus}.`
              : `Analyze the configuration of ${aircraftId}.`
          )
        ]
      };
    }
  );

  server.registerPrompt(
    'explain_component_function',
    {
      title: 'Explain a component function',
      description:
        'Explain what a component does, how it interfaces with the rest of the aircraft, and where its data comes from.',
      argsSchema: {
        componentId: z
          .string()
          .min(2)
          .max(120)
          .describe('Component id, such as wing-naca-0012.'),
        audience: z
          .enum(['student', 'engineer', 'reviewer'])
          .optional()
          .describe('Explanation depth.')
      }
    },
    async ({ componentId, audience }) => {
      const component = services.components.get(componentId);

      return {
        description: `Component explainer for ${component.id}.`,
        messages: [
          promptText(
            'assistant',
            [
              `Explain the FLLY component record "${component.id}" to a ${audience ?? 'engineer'}.`,
              '',
              'Evidence rules:',
              `- ${EVIDENCE_RULES}`,
              '',
              'Component record:',
              '```json',
              JSON.stringify(component, null, 2),
              '```',
              '',
              'Produce:',
              '1. The component function in two sentences.',
              '2. The interfaces it presents or accepts, and what crosses each one.',
              '3. The engineering values that constrain its design, with units.',
              '4. What the record does not tell you.',
              '5. Provenance and verification status for each quantitative claim.'
            ].join('\n')
          ),
          promptText('user', `Explain the function of ${component.title}.`)
        ]
      };
    }
  );

  server.registerPrompt(
    'investigate_flight_failure',
    {
      title: 'Investigate a flight failure',
      description:
        'Structure a failure investigation around known equations, components, and missing evidence without asserting a cause prematurely.',
      argsSchema: {
        symptom: z
          .string()
          .min(5)
          .max(500)
          .describe('Observed symptom, such as loss of lift in a climb.'),
        phase: z
          .enum(['takeoff', 'climb', 'cruise', 'descent', 'landing'])
          .optional()
          .describe('Flight phase where the symptom appeared.'),
        aircraftId: z
          .string()
          .min(2)
          .max(120)
          .optional()
          .describe('Optional aircraft id for configuration context.')
      }
    },
    async ({ symptom, phase, aircraftId }) => {
      const related = services.search.search({
        query: `${symptom} ${phase ?? ''}`.trim(),
        limit: 8
      });
      const aircraft = aircraftId
        ? services.aircraft.lookup({ aircraftId }).matches[0]
        : undefined;

      return {
        description: 'Failure investigation scaffold.',
        messages: [
          promptText(
            'assistant',
            [
              'You are supporting a disciplined failure investigation. Do not name a probable cause as fact.',
              '',
              'Evidence rules:',
              `- ${EVIDENCE_RULES}`,
              '- Rank hypotheses by the evidence that would falsify them, not by plausibility alone.',
              '- Separate observation, inference, and assumption with explicit labels.',
              '',
              `Symptom: ${symptom}`,
              `Phase: ${phase ?? 'unspecified'}`,
              '',
              'Aircraft context:',
              '```json',
              JSON.stringify(aircraft ?? null, null, 2),
              '```',
              '',
              'Related knowledge records:',
              '```json',
              JSON.stringify(related.results, null, 2),
              '```',
              '',
              'Produce:',
              '1. A restatement of the symptom with the ambiguities made explicit.',
              '2. Candidate hypotheses, each tied to an equation or component record.',
              '3. The measurement or inspection that would discriminate between them.',
              '4. Known data gaps and the tool calls needed to close them.',
              '5. A statement that this is not an accident investigation finding.'
            ].join('\n')
          ),
          promptText(
            'user',
            `Investigate: ${symptom}${phase ? ` during ${phase}` : ''}.`
          )
        ]
      };
    }
  );

  server.registerPrompt(
    'compare_propulsion_systems',
    {
      title: 'Compare propulsion systems',
      description:
        'Compare engine records on normalised units, then discuss the mission assumptions that change the conclusion.',
      argsSchema: {
        engineIds: z
          .string()
          .min(2)
          .max(300)
          .describe('Comma-separated engine ids, such as tf50-turbofan,tp12-turboprop.'),
        mission: z
          .string()
          .min(2)
          .max(300)
          .optional()
          .describe('Optional mission profile, such as short-field regional transport.')
      }
    },
    async ({ engineIds, mission }) => {
      const ids = engineIds
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean);
      const engines = ids.map((id) => services.engines.get(id));

      return {
        description: 'Propulsion comparison scaffold.',
        messages: [
          promptText(
            'assistant',
            [
              'You are comparing propulsion systems using recorded evidence only.',
              '',
              'Evidence rules:',
              `- ${EVIDENCE_RULES}`,
              '- Normalise units before comparing. State the canonical unit you used.',
              '- Do not declare a winner without naming the mission assumptions behind the ranking.',
              '',
              `Mission: ${mission ?? 'not specified'}`,
              '',
              'Engine records:',
              '```json',
              JSON.stringify(engines, null, 2),
              '```',
              '',
              'Produce:',
              '1. A comparison table in canonical units with the original unit shown.',
              '2. The trade-off each engine represents in one sentence.',
              '3. Mission assumptions that would reverse the ranking.',
              '4. Missing metrics and their effect on confidence.',
              '5. Provenance table for every engine record used.'
            ].join('\n')
          ),
          promptText('user', `Compare ${ids.join(', ')}.`)
        ]
      };
    }
  );
}
