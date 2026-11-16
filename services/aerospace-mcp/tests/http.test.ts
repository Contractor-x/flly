import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {
  MAX_BODY_BYTES,
  startHttpServer,
  tokenMatches,
  type RunningHttpServer
} from '../src/transport/configure-transport.js';

const TOKEN = 'test-token-that-is-long-enough-0123456789';

describe('HTTP transport authentication and discovery', () => {
  let running: RunningHttpServer;

  before(async () => {
    running = await startHttpServer({
      host: '127.0.0.1',
      port: 0,
      token: TOKEN,
      logger: () => undefined
    });
  });

  after(async () => {
    await running.close();
  });

  it('compares tokens in constant time without accepting prefixes', () => {
    assert.equal(tokenMatches(TOKEN, TOKEN), true);
    assert.equal(tokenMatches(TOKEN, TOKEN.slice(0, -1)), false);
    assert.equal(tokenMatches(TOKEN, ''), false);
    assert.equal(tokenMatches(TOKEN, undefined), false);
    assert.equal(tokenMatches('', ''), false);
  });

  it('serves an unauthenticated health check without secrets', async () => {
    const response = await fetch(`${running.url}/healthz`);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as Record<string, unknown>;
    assert.equal(payload.status, 'ok');
    assert.equal(payload.server, 'flly-aerospace-mcp');
    assert.equal(payload.transport, 'streamable-http');
    assert.equal(payload.authRequired, true);
    assert.ok(!JSON.stringify(payload).includes(TOKEN));
  });

  it('rejects an unauthenticated MCP request', async () => {
    const response = await fetch(`${running.url}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'unauth', version: '1' }
        }
      })
    });
    assert.equal(response.status, 401);
    assert.match(response.headers.get('www-authenticate') ?? '', /Bearer/);
  });

  it('rejects a wrong token', async () => {
    const response = await fetch(`${running.url}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer not-the-right-token-000000000000'
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    });
    assert.equal(response.status, 401);
  });

  it('rejects non-POST methods on the stateless endpoint', async () => {
    const response = await fetch(`${running.url}/mcp`, {
      method: 'GET',
      headers: { authorization: `Bearer ${TOKEN}` }
    });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'POST, OPTIONS');
  });

  it('rejects oversized bodies before parsing', async () => {
    const response = await fetch(`${running.url}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${TOKEN}`
      },
      body: JSON.stringify({ pad: 'x'.repeat(MAX_BODY_BYTES) })
    });
    assert.equal(response.status, 413);
  });

  it('rejects unsupported content types', async () => {
    const response = await fetch(`${running.url}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'text/plain',
        authorization: `Bearer ${TOKEN}`
      },
      body: 'hello'
    });
    assert.equal(response.status, 415);
  });

  it('returns 404 outside the documented routes', async () => {
    const response = await fetch(`${running.url}/nope`);
    assert.equal(response.status, 404);
  });

  it('completes discovery and a lookup with the official client', async () => {
    const transport = new StreamableHTTPClientTransport(
      new URL(`${running.url}/mcp`),
      {
        requestInit: {
          headers: { authorization: `Bearer ${TOKEN}` }
        }
      }
    );
    const client = new Client({ name: 'http-integration', version: '1.0.0' });

    try {
      await client.connect(
        transport as unknown as Parameters<Client['connect']>[0]
      );
      assert.equal(client.getServerVersion()?.name, 'flly-aerospace-mcp');

      const { tools } = await client.listTools();
      assert.equal(tools.length, 10);

      const result = await client.callTool({
        name: 'get_engineering_equation',
        arguments: { equationId: 'eq-standard-atmosphere' }
      });
      assert.equal(result.isError, undefined);
      const payload = result.structuredContent as {
        data: { equation: { id: string; verificationStatus: string } };
      };
      assert.equal(payload.data.equation.id, 'eq-standard-atmosphere');
      assert.equal(payload.data.equation.verificationStatus, 'secondary-source');
    } finally {
      await client.close();
    }
  });
});
