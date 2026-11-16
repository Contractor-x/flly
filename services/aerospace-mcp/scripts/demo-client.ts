#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';

/**
 * FLLY Aerospace MCP demo client.
 *
 *   pnpm demo
 *   pnpm demo --http http://127.0.0.1:8787/mcp   # needs FLLY_MCP_AUTH_TOKEN
 *
 * The demo exercises the same official SDK that other MCP clients use. It is a
 * smoke test, not a substitute for the test suite.
 */

const serviceRoot = fileURLToPath(new URL('..', import.meta.url));

function stdout(message = ''): void {
  process.stdout.write(`${message}\n`);
}

function section(title: string): void {
  stdout(`\n=== ${title} ===`);
}

function childEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      env[key] = value;
    }
  }
  return env;
}

function transportFromArgs(): Transport {
  const index = process.argv.indexOf('--http');
  if (index === -1) {
    return new StdioClientTransport({
      command: process.execPath,
      args: ['--import', 'tsx', 'src/index.ts'],
      cwd: serviceRoot,
      env: childEnv(),
      stderr: 'inherit'
    });
  }

  const url = process.argv[index + 1];
  if (!url) {
    throw new Error('--http requires a URL, for example http://127.0.0.1:8787/mcp');
  }
  const token = process.env.FLLY_MCP_AUTH_TOKEN;
  if (!token) {
    throw new Error('--http requires FLLY_MCP_AUTH_TOKEN.');
  }

  // The SDK's Transport interface uses non-optional members while the
  // concrete transport exposes optional ones. The cast crosses that mismatch.
  return new StreamableHTTPClientTransport(new URL(url), {
    requestInit: { headers: { authorization: `Bearer ${token}` } }
  }) as unknown as Transport;
}

function textOf(result: {
  content: Array<{ type: string; text?: string }>;
}): string {
  return result.content
    .filter((entry) => entry.type === 'text')
    .map((entry) => entry.text ?? '')
    .join('\n');
}

async function main(): Promise<void> {
  const transport = transportFromArgs();
  const client = new Client({ name: 'flly-demo-client', version: '1.0.0' });

  await client.connect(transport);

  try {
    section('Handshake');
    stdout(`server: ${JSON.stringify(client.getServerVersion())}`);
    stdout(`capabilities: ${JSON.stringify(client.getServerCapabilities())}`);

    section('Discovery');
    const tools = await client.listTools();
    stdout(`tools (${tools.tools.length}): ${tools.tools.map((tool) => tool.name).join(', ')}`);
    const resources = await client.listResources();
    stdout(
      `resources (${resources.resources.length}): ${resources.resources
        .map((resource) => resource.uri)
        .join(', ')}`
    );
    const templates = await client.listResourceTemplates();
    stdout(
      `templates (${templates.resourceTemplates.length}): ${templates.resourceTemplates
        .map((template) => template.uriTemplate)
        .join(', ')}`
    );
    const prompts = await client.listPrompts();
    stdout(
      `prompts (${prompts.prompts.length}): ${prompts.prompts
        .map((prompt) => prompt.name)
        .join(', ')}`
    );

    section('Dataset audit');
    const manifestResult = await client.callTool({
      name: 'get_dataset_manifest',
      arguments: {}
    });
    const manifestPayload = manifestResult.structuredContent as {
      data: {
        manifest: {
          datasetVersion: string;
          checksum: string;
          counts: { total: number; aircraft: number; components: number; engines: number; equations: number; references: number };
          audit: { ok: boolean; errors: number; warnings: number; checksRun: string[] };
        };
      };
    };
    const manifest = manifestPayload.data.manifest;
    stdout(
      `${manifest.datasetVersion} ${manifest.checksum.slice(0, 23)}… ` +
        `records=${manifest.counts.total} ` +
        `(aircraft ${manifest.counts.aircraft}, components ${manifest.counts.components}, ` +
        `engines ${manifest.counts.engines}, equations ${manifest.counts.equations}, ` +
        `references ${manifest.counts.references})`
    );
    stdout(
      `audit: ok=${manifest.audit.ok} errors=${manifest.audit.errors} ` +
        `warnings=${manifest.audit.warnings} checks=${manifest.audit.checksRun.length}`
    );

    section('Search');
    const search = await client.callTool({
      name: 'search_aerospace_knowledge',
      arguments: { query: 'dynamic pressure', limit: 3 }
    });
    const searchPayload = search.structuredContent as {
      data: {
        result: {
          totalMatches: number;
          results: Array<{
            recordId: string;
            title: string;
            verificationStatus: string;
            score: number;
          }>;
        };
      };
    };
    stdout(`matches: ${searchPayload.data.result.totalMatches}`);
    for (const hit of searchPayload.data.result.results) {
      stdout(
        `  ${hit.recordId.padEnd(28)} score=${String(hit.score).padStart(3)}  ${hit.verificationStatus}`
      );
    }

    section('Equation lookup');
    const equation = await client.callTool({
      name: 'get_engineering_equation',
      arguments: { equationId: 'eq-lift' }
    });
    const equationPayload = equation.structuredContent as {
      data: {
        equation: {
          title: string;
          equation: string;
          assumptions: string[];
          limitations: string[];
          provenance: Array<{ sourceTitle: string; verificationStatus: string }>;
        };
      };
    };
    const eq = equationPayload.data.equation;
    stdout(`${eq.title}: ${eq.equation}`);
    stdout(`assumptions: ${eq.assumptions.length}, limitations: ${eq.limitations.length}`);
    stdout(
      `sources: ${eq.provenance
        .map((source) => `${source.sourceTitle} (${source.verificationStatus})`)
        .join('; ')}`
    );

    section('Component comparison');
    const comparison = await client.callTool({
      name: 'compare_aircraft_components',
      arguments: { componentIds: ['wing-naca-0012', 'fuselage-standard-tub'] }
    });
    const comparisonPayload = comparison.structuredContent as {
      data: {
        comparison: {
          metrics: Array<{
            key: string;
            unit: string;
            values: Array<{ componentId: string; normalizedValue: number }>;
          }>;
          missing: unknown[];
        };
      };
    };
    for (const metric of comparisonPayload.data.comparison.metrics.slice(0, 4)) {
      stdout(
        `${metric.key}: ${metric.values
          .map((value) => `${value.componentId}=${value.normalizedValue} ${metric.unit}`)
          .join(' | ')}`
      );
    }
    stdout(`explicit gaps: ${comparisonPayload.data.comparison.missing.length}`);

    section('Resource read');
    const aircraft = await client.readResource({
      uri: 'aerospace://aircraft/flly-alpha-1'
    });
    const first = aircraft.contents[0];
    if (first && 'text' in first) {
      const payload = JSON.parse(first.text) as {
        record: { title: string; fictional: boolean; verificationStatus: string };
      };
      stdout(
        `${payload.record.title} — fictional=${payload.record.fictional}, ${payload.record.verificationStatus}`
      );
    }

    section('Prompt render');
    const prompt = await client.getPrompt({
      name: 'investigate_flight_failure',
      arguments: { symptom: 'uncommanded roll during climb', phase: 'climb' }
    });
    const promptText = prompt.messages
      .flatMap((message) =>
        message.content.type === 'text' ? [message.content.text] : []
      )
      .join('\n');
    stdout(`prompt characters: ${promptText.length}`);
    stdout(`mentions evidence limit: ${/not an accident investigation/i.test(promptText)}`);

    section('Controlled failure');
    const missing = await client.callTool({
      name: 'lookup_aircraft',
      arguments: { aircraftId: 'does-not-exist' }
    });
    const missingPayload = missing.structuredContent as {
      error: { code: string; message: string };
    };
    stdout(
      `isError=${String(missing.isError)} code=${missingPayload.error.code} message="${missingPayload.error.message}"`
    );
    if (!missing.isError) {
      throw new Error('A missing record should have produced an error result.');
    }

    section('Text content length');
    stdout(
      `${textOf(search as { content: Array<{ type: string; text?: string }> }).length} characters in the first search response`
    );
    stdout('\nDemo complete.');
  } finally {
    await client.close();
  }
}

main().catch((error: unknown) => {
  console.error(
    `Demo failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`
  );
  process.exitCode = 1;
});
