import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { after, before, describe, it } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const serviceRoot = fileURLToPath(new URL('..', import.meta.url));

function childEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      env[key] = value;
    }
  }
  return env;
}

describe('stdio transport with the official client', () => {
  let client: Client;

  before(async () => {
    // Run TypeScript from source, or compiled JavaScript from dist, without
    // assuming which tree this test file lives in.
    const fromSource = import.meta.url.endsWith('.ts');
    const entry = fromSource ? 'src/index.ts' : 'src/index.js';
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: fromSource ? ['--import', 'tsx', entry] : [entry],
      cwd: serviceRoot,
      env: childEnv(),
      stderr: 'pipe'
    });
    client = new Client({ name: 'stdio-integration', version: '1.0.0' });
    await client.connect(transport);
  });

  after(async () => {
    await client.close();
  });

  it('negotiates capabilities and identifies the server', () => {
    const version = client.getServerVersion();
    assert.equal(version?.name, 'flly-aerospace-mcp');
    assert.equal(version?.version, '0.8.0');
    const capabilities = client.getServerCapabilities();
    assert.ok(capabilities?.tools);
    assert.ok(capabilities?.resources);
    assert.ok(capabilities?.prompts);
  });

  it('discovers tools and completes a real lookup over the process boundary', async () => {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 10);

    const result = await client.callTool({
      name: 'lookup_aircraft',
      arguments: { aircraftId: 'flly-beta-2' }
    });
    assert.equal(result.isError, undefined);
    const payload = result.structuredContent as {
      ok: boolean;
      data: { matches: Array<{ id: string; fictional: boolean }> };
    };
    assert.equal(payload.ok, true);
    assert.equal(payload.data.matches[0]?.id, 'flly-beta-2');
    assert.equal(payload.data.matches[0]?.fictional, true);
  });

  it('serves a resource over stdio', async () => {
    const result = await client.readResource({ uri: 'aerospace://equations' });
    const first = result.contents[0];
    assert.ok(first && 'text' in first);
    const payload = JSON.parse(first.text) as { total: number; byTopic: unknown[] };
    assert.ok(payload.total > 0);
    assert.ok(payload.byTopic.length > 0);
  });
});
