import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { normalizeText } from '../services/knowledge-search.service.js';
import type { AerospaceServices } from '../services/index.js';
import { ServiceError } from '../services/errors.js';
import {
  compareComponentsShape,
  componentIdShape,
  equationIdShape,
  lookupAircraftShape,
  lookupEngineShape,
  referenceIdShape,
  searchEquationsShape,
  searchKnowledgeShape,
  validateComponentShape
} from '../validation/schemas.js';
import { validateComponentRecord } from '../validation/validate-component.js';
import { READ_ONLY_ANNOTATIONS, runTool } from './tooling.js';

/**
 * MCP tool registration.
 *
 * Tool handlers are thin: validation belongs to the schema, business logic to
 * the service layer, and evidence preservation to the repository records.
 */
export function registerTools(
  server: McpServer,
  services: AerospaceServices
): void {
  server.registerTool(
    'search_aerospace_knowledge',
    {
      title: 'Search aerospace knowledge',
      description:
        'Search the FLLY aerospace knowledge base with exact-id, normalised-term, and full-text matching. Returns bounded results with verification status and provenance sources. Use this first when you do not know a record id.',
      inputSchema: searchKnowledgeShape,
      annotations: READ_ONLY_ANNOTATIONS
    },
    async ({ query, topic, category, sourceType, limit }) =>
      runTool(() => ({
        result: services.search.search({
          query,
          ...(topic ? { topic } : {}),
          ...(category ? { category } : {}),
          ...(sourceType ? { sourceType } : {}),
          ...(limit !== undefined ? { limit } : {})
        })
      }))
  );

  server.registerTool(
    'get_dataset_manifest',
    {
      title: 'Get dataset manifest',
      description:
        'Return the dataset version, checksum, record counts, category coverage, correction history, uncertainty policy, and the full self-audit result. Use this to judge whether the dataset is internally consistent before relying on it.',
      inputSchema: {},
      annotations: READ_ONLY_ANNOTATIONS
    },
    async () =>
      runTool(() => ({
        manifest: services.repository.manifest()
      }))
  );

  server.registerTool(
    'get_engineering_equation',
    {
      title: 'Get engineering equation',
      description:
        'Retrieve one engineering equation with its variables, units, assumptions, applicability, limitations, and source references. Equations are educational relationships, not certification methods.',
      inputSchema: equationIdShape,
      annotations: READ_ONLY_ANNOTATIONS
    },
    async ({ equationId }) =>
      runTool(() => ({ equation: services.equations.get(equationId) }))
  );

  server.registerTool(
    'search_engineering_equations',
    {
      title: 'Search engineering equations',
      description:
        'Search equations by topic, discipline, or text. Returns a bounded list and the available disciplines.',
      inputSchema: searchEquationsShape,
      annotations: READ_ONLY_ANNOTATIONS
    },
    async ({ query, discipline, topic, limit }) =>
      runTool(() => ({
        equations: services.equations.search({
          ...(query ? { query } : {}),
          ...(discipline ? { discipline } : {}),
          ...(topic ? { topic } : {}),
          ...(limit !== undefined ? { limit } : {})
        }),
        disciplines: services.equations.listDisciplines()
      }))
  );

  server.registerTool(
    'lookup_aircraft',
    {
      title: 'Look up aircraft',
      description:
        'Look up an aircraft by stable id, or search by manufacturer and model. FLLY fixture aircraft are fictional design studies and say so in the record.',
      inputSchema: lookupAircraftShape,
      annotations: READ_ONLY_ANNOTATIONS
    },
    async ({ aircraftId, manufacturer, model, limit }) =>
      runTool(() => {
        const result = services.aircraft.lookup({
          ...(aircraftId ? { aircraftId } : {}),
          ...(manufacturer ? { manufacturer } : {}),
          ...(model ? { model } : {}),
          ...(limit !== undefined ? { limit } : {})
        });
        if (result.totalMatches === 0) {
          throw new ServiceError(
            'NOT_FOUND',
            'No aircraft matches the supplied identifier or search terms.',
            { aircraftId, manufacturer, model }
          );
        }
        return { ...result, ambiguous: result.totalMatches > 1 };
      })
  );

  server.registerTool(
    'lookup_aircraft_component',
    {
      title: 'Look up aircraft component',
      description:
        'Retrieve a component specification, including mass, dimensions, engineering values, interfaces, provenance, and verification status.',
      inputSchema: componentIdShape,
      annotations: READ_ONLY_ANNOTATIONS
    },
    async ({ componentId }) =>
      runTool(() => ({ component: services.components.get(componentId) }))
  );

  server.registerTool(
    'lookup_engine',
    {
      title: 'Look up engine',
      description:
        'Retrieve an engine record by stable id or search by manufacturer and model. The linked component record is included when available.',
      inputSchema: lookupEngineShape,
      annotations: READ_ONLY_ANNOTATIONS
    },
    async ({ engineId, manufacturer, model, limit }) =>
      runTool(() => {
        const result = services.engines.lookup({
          ...(engineId ? { engineId } : {}),
          ...(manufacturer ? { manufacturer } : {}),
          ...(model ? { model } : {}),
          ...(limit !== undefined ? { limit } : {})
        });
        if (result.totalMatches === 0) {
          throw new ServiceError(
            'NOT_FOUND',
            'No engine matches the supplied identifier or search terms.',
            { engineId, manufacturer, model }
          );
        }
        return {
          ...result,
          ambiguous: result.totalMatches > 1,
          components: result.matches
            .map((engine) => services.repository.getComponent(engine.componentId))
            .filter((component) => component !== undefined)
        };
      })
  );

  server.registerTool(
    'get_technical_reference',
    {
      title: 'Get technical reference',
      description:
        'Retrieve reference metadata and permitted-use guidance. The service does not redistribute copyrighted documents or claim that a citation makes a design valid.',
      inputSchema: referenceIdShape,
      annotations: READ_ONLY_ANNOTATIONS
    },
    async ({ referenceId }) =>
      runTool(() => ({
        reference: services.references.get(referenceId),
        redistribution:
          'Metadata and citation only. Follow the recorded licence before reusing any source content.'
      }))
  );

  server.registerTool(
    'compare_aircraft_components',
    {
      title: 'Compare aircraft components',
      description:
        'Compare two to six components. Values are normalised to canonical units, and metrics absent from a record are reported as missing rather than assumed zero.',
      inputSchema: compareComponentsShape,
      annotations: READ_ONLY_ANNOTATIONS
    },
    async ({ componentIds, metrics }) =>
      runTool(() => {
        const comparison = services.components.compare(componentIds);
        if (!metrics || metrics.length === 0) {
          return { comparison };
        }
        const terms = metrics.map(normalizeText).filter(Boolean);
        const filtered = comparison.metrics.filter((row) => {
          const text = normalizeText(`${row.key} ${row.label}`);
          return terms.some((term) => text.includes(term));
        });
        const missing = comparison.missing.filter((entry) =>
          filtered.some((row) => row.key === entry.metricKey)
        );
        return {
          comparison: {
            ...comparison,
            metrics: filtered,
            missing,
            notes: [
              ...comparison.notes,
              `Metric filter applied: ${metrics.join(', ')}.`
            ]
          }
        };
      })
  );

  server.registerTool(
    'validate_component_data',
    {
      title: 'Validate component data',
      description:
        'Validate a stored component id or an ad-hoc component record. Checks schema structure, units, physical domains, provenance, and verification consistency. Schema validity does not establish engineering truth.',
      inputSchema: validateComponentShape,
      annotations: READ_ONLY_ANNOTATIONS
    },
    async ({ componentId, component }) =>
      runTool(() => {
        if (!componentId && !component) {
          throw new ServiceError(
            'INVALID_INPUT',
            'Provide either componentId or component.'
          );
        }
        const target = componentId
          ? services.components.get(componentId)
          : component;
        return {
          source: componentId ? 'stored' : 'provided',
          validation: validateComponentRecord(target)
        };
      })
  );
}
