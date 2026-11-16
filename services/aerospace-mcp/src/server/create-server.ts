import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  DATASET_VERSION,
  SERVER_NAME,
  SERVER_VERSION
} from '../domain/types.js';
import { createServices, type AerospaceServices } from '../services/index.js';
import { registerPrompts } from './register-prompts.js';
import { registerResources } from './register-resources.js';
import { registerTools } from './register-tools.js';

/**
 * Assemble the FLLY Aerospace MCP server.
 *
 * The server is transport-agnostic: the same instance is used by stdio and by
 * the authenticated Streamable HTTP transport. Services are injectable so that
 * tests can supply a failing or alternative repository.
 */

const INSTRUCTIONS = [
  'FLLY Aerospace MCP is an evidence-backed engineering knowledge service.',
  '',
  'Start with search_aerospace_knowledge when you do not know a record id.',
  'Then retrieve the specific record with a lookup tool, and read its provenance',
  'and verification status before quoting any value.',
  '',
  `Dataset: ${DATASET_VERSION}. FLLY design studies are fictional and labelled`,
  'estimated. Reference records expose metadata and permitted use only; the',
  'service does not redistribute copyrighted documents.',
  '',
  'Every tool returns a versioned envelope. Missing records and invalid input',
  'come back as structured errors with a stable code. This service is an',
  'engineering aid, not an airworthiness determination.'
].join('\n');

export interface CreateServerOptions {
  services?: AerospaceServices;
}

export function createAerospaceServer(
  options: CreateServerOptions = {}
): McpServer {
  const services = options.services ?? createServices();
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: INSTRUCTIONS }
  );

  registerTools(server, services);
  registerResources(server, services);
  registerPrompts(server, services);

  return server;
}
