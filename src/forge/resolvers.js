/**
 * Resolver registration.
 *
 * This is the composition root: real Forge adapters are constructed once and
 * injected into the transport-independent service. Each resolver validates and
 * authorises on the server and returns a versioned envelope.
 */

import Resolver from '@forge/resolver';
import { RESOLVERS } from './contracts.js';
import { createForgeJiraClient } from './jira-client.js';
import { createKvsStore } from './storage.js';
import { createJiraService, runResolver } from './service.js';
import { explain, status } from './jev-service.js';

const resolver = new Resolver();
const service = createJiraService({
  jira: createForgeJiraClient(),
  store: createKvsStore()
});

const BINDINGS = [
  [RESOLVERS.GET_CONTEXT, 'getContext'],
  [RESOLVERS.GET_ISSUE, 'getIssue'],
  [RESOLVERS.LIST_ISSUE_TYPES, 'listIssueTypes'],
  [RESOLVERS.ASSOCIATE, 'associate'],
  [RESOLVERS.GET_ASSOCIATION, 'getAssociation'],
  [RESOLVERS.CREATE_INVESTIGATION, 'createInvestigation'],
  [RESOLVERS.LINK_REPORT, 'linkReport'],
  [RESOLVERS.LIST_LINKS, 'listLinks']
];

resolver.define(RESOLVERS.JEV_EXPLAIN, (request) =>
  runResolver(() => explain(request?.payload ?? {}), request?.payload ?? {}, request)
);
resolver.define(RESOLVERS.JEV_STATUS, () => status());

for (const [name, method] of BINDINGS) {
  resolver.define(name, (request) =>
    runResolver(
      (payload, incoming) => service[method](payload, incoming),
      request?.payload ?? {},
      request
    )
  );
}

export const handler = resolver.getDefinitions();
