import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';
import type { ReadResourceResult } from '@modelcontextprotocol/sdk/types.js';
import {
  DATASET_VERSION,
  KNOWLEDGE_SCHEMA_VERSION,
  SERVER_NAME,
  SERVER_VERSION,
  TOPICS,
  type Topic
} from '../domain/types.js';
import { provenanceSources } from '../domain/provenance.js';
import type { AerospaceServices } from '../services/index.js';

/**
 * Bounded, versioned MCP resources.
 *
 * List resources never return the whole catalogue. Every payload carries the
 * dataset version and names the resource that produced it.
 */

const MIME = 'application/json';
const MAX_LIST = 25;

function resourceEnvelope(resource: string, total: number, items: unknown[]) {
  return {
    schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
    datasetVersion: DATASET_VERSION,
    server: { name: SERVER_NAME, version: SERVER_VERSION },
    resource,
    count: items.length,
    total,
    bounded: total > items.length,
    ...(total > items.length
      ? { note: `Bounded to ${MAX_LIST} records. Use a record-specific resource or a tool for the rest.` }
      : {}),
    items
  };
}

function recordPayload(resource: string, record: unknown) {
  return {
    schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
    datasetVersion: DATASET_VERSION,
    server: { name: SERVER_NAME, version: SERVER_VERSION },
    resource,
    record
  };
}

function textResource(uri: URL, payload: unknown): ReadResourceResult {
  return {
    contents: [
      {
        uri: uri.href,
        mimeType: MIME,
        text: JSON.stringify(payload, null, 2)
      }
    ]
  };
}

function variableValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function missingResource(uri: URL, id: string): McpError {
  return new McpError(
    ErrorCode.InvalidParams,
    `No resource record matches "${id}" for ${uri.href}.`
  );
}

export function registerResources(
  server: McpServer,
  services: AerospaceServices
): void {
  server.registerResource(
    'knowledge-index',
    'aerospace://knowledge',
    {
      title: 'FLLY aerospace knowledge index',
      description:
        'Dataset version, record counts, supported topics, and the service evidence policy.',
      mimeType: MIME
    },
    async (uri) =>
      textResource(uri, {
        schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
        datasetVersion: DATASET_VERSION,
        server: { name: SERVER_NAME, version: SERVER_VERSION },
        resource: 'aerospace://knowledge',
        stats: services.repository.stats(),
        topics: TOPICS,
        evidencePolicy: [
          'Every record carries provenance and a verification status.',
          'FLLY design studies are fictional and labelled estimated.',
          'Metadata and engineering equations are references, not airworthiness findings.',
          'Machine extraction does not make a record verified.'
        ]
      })
  );

  server.registerResource(
    'dataset-manifest',
    'aerospace://manifest',
    {
      title: 'FLLY dataset manifest and audit',
      description:
        'Dataset checksum, counts, coverage, revision history, corrections, uncertainty policy, and the self-audit result.',
      mimeType: MIME
    },
    async (uri) =>
      textResource(uri, {
        resource: 'aerospace://manifest',
        ...services.repository.manifest()
      })
  );

  const equationTemplate = new ResourceTemplate('aerospace://equations/{topic}', {
    list: async () => ({
      resources: TOPICS.map((topic) => ({
        uri: `aerospace://equations/${topic}`,
        name: `equations-${topic}`,
        title: `Equations — ${topic}`,
        description: `Bounded equation index for ${topic}.`,
        mimeType: MIME
      }))
    })
  });

  server.registerResource(
    'equations-by-topic',
    equationTemplate,
    {
      title: 'Engineering equations by topic',
      description:
        'Bounded equation index for one engineering topic. Retrieve a full equation with get_engineering_equation.',
      mimeType: MIME
    },
    async (uri, variables) => {
      const topic = variableValue(variables.topic);
      if (!topic || !TOPICS.includes(topic as Topic)) {
        throw missingResource(uri, topic ?? '(missing topic)');
      }
      const equations = services.repository
        .listEquations()
        .filter((record) => record.topic === topic);
      return textResource(
        uri,
        resourceEnvelope(
          `aerospace://equations/${topic}`,
          equations.length,
          equations.slice(0, MAX_LIST).map((record) => ({
            id: record.id,
            title: record.title,
            equation: record.equation,
            discipline: record.discipline,
            verificationStatus: record.verificationStatus
          }))
        )
      );
    }
  );

  server.registerResource(
    'equations-index',
    'aerospace://equations',
    {
      title: 'Engineering equation index',
      description:
        'Topic counts and available disciplines. Use aerospace://equations/{topic} for a bounded index.',
      mimeType: MIME
    },
    async (uri) => {
      const equations = services.repository.listEquations();
      const byTopic = TOPICS.map((topic) => ({
        topic,
        count: equations.filter((record) => record.topic === topic).length
      })).filter((entry) => entry.count > 0);
      return textResource(uri, {
        schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
        datasetVersion: DATASET_VERSION,
        server: { name: SERVER_NAME, version: SERVER_VERSION },
        resource: 'aerospace://equations',
        total: equations.length,
        byTopic,
        disciplines: services.equations.listDisciplines()
      });
    }
  );

  server.registerResource(
    'aircraft-index',
    'aerospace://aircraft',
    {
      title: 'Aircraft index',
      description: 'Bounded aircraft summaries with verification status and sources.',
      mimeType: MIME
    },
    async (uri) => {
      const records = services.repository.listAircraft();
      return textResource(
        uri,
        resourceEnvelope(
          'aerospace://aircraft',
          records.length,
          records.slice(0, MAX_LIST).map((record) => ({
            id: record.id,
            title: record.title,
            manufacturer: record.manufacturer,
            model: record.model,
            fictional: record.fictional,
            status: record.status,
            verificationStatus: record.verificationStatus,
            sources: provenanceSources(record.provenance)
          }))
        )
      );
    }
  );

  const aircraftTemplate = new ResourceTemplate('aerospace://aircraft/{aircraftId}', {
    list: async () => ({
      resources: services.repository.listAircraft().slice(0, MAX_LIST).map((record) => ({
        uri: `aerospace://aircraft/${record.id}`,
        name: `aircraft-${record.id}`,
        title: record.title,
        description: record.summary,
        mimeType: MIME
      }))
    })
  });

  server.registerResource(
    'aircraft-record',
    aircraftTemplate,
    {
      title: 'Aircraft record',
      description: 'Full aircraft record with specifications and provenance.',
      mimeType: MIME
    },
    async (uri, variables) => {
      const id = variableValue(variables.aircraftId);
      const record = id ? services.repository.getAircraft(id) : undefined;
      if (!record) {
        throw missingResource(uri, id ?? '(missing id)');
      }
      return textResource(uri, recordPayload(uri.href, record));
    }
  );

  server.registerResource(
    'components-index',
    'aerospace://components',
    {
      title: 'Component index',
      description: 'Bounded component summaries with category and verification status.',
      mimeType: MIME
    },
    async (uri) => {
      const records = services.repository.listComponents();
      return textResource(
        uri,
        resourceEnvelope(
          'aerospace://components',
          records.length,
          records.slice(0, MAX_LIST).map((record) => ({
            id: record.id,
            title: record.title,
            category: record.category,
            mass: record.mass,
            verificationStatus: record.verificationStatus
          }))
        )
      );
    }
  );

  const componentTemplate = new ResourceTemplate(
    'aerospace://components/{componentId}',
    {
      list: async () => ({
        resources: services.repository
          .listComponents()
          .slice(0, MAX_LIST)
          .map((record) => ({
            uri: `aerospace://components/${record.id}`,
            name: `component-${record.id}`,
            title: record.title,
            description: record.summary,
            mimeType: MIME
          }))
      })
    }
  );

  server.registerResource(
    'component-record',
    componentTemplate,
    {
      title: 'Component record',
      description: 'Full component record with interfaces and provenance.',
      mimeType: MIME
    },
    async (uri, variables) => {
      const id = variableValue(variables.componentId);
      const record = id ? services.repository.getComponent(id) : undefined;
      if (!record) {
        throw missingResource(uri, id ?? '(missing id)');
      }
      return textResource(uri, recordPayload(uri.href, record));
    }
  );

  server.registerResource(
    'engines-index',
    'aerospace://engines',
    {
      title: 'Engine index',
      description: 'Bounded engine summaries with ratings and verification status.',
      mimeType: MIME
    },
    async (uri) => {
      const records = services.repository.listEngines();
      return textResource(
        uri,
        resourceEnvelope(
          'aerospace://engines',
          records.length,
          records.slice(0, MAX_LIST).map((record) => ({
            id: record.id,
            title: record.title,
            engineType: record.engineType,
            mass: record.mass,
            specifications: record.specifications,
            verificationStatus: record.verificationStatus
          }))
        )
      );
    }
  );

  server.registerResource(
    'references-index',
    'aerospace://references',
    {
      title: 'Technical reference index',
      description:
        'Bounded reference metadata and permitted-use notes. No full documents are distributed.',
      mimeType: MIME
    },
    async (uri) => {
      const records = services.repository.listReferences();
      return textResource(
        uri,
        resourceEnvelope(
          'aerospace://references',
          records.length,
          records.slice(0, MAX_LIST).map((record) => ({
            id: record.id,
            title: record.title,
            organization: record.organization,
            url: record.url,
            licence: record.licence,
            permittedUse: record.permittedUse,
            verificationStatus: record.verificationStatus
          }))
        )
      );
    }
  );
}
