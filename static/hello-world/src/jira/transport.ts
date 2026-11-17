import {
  FORGE_CONTRACT_VERSION,
  type ForgeEnvelope,
  type ForgeErrorCode,
  type JiraResult
} from './contracts.ts';

/**
 * Jira transport boundary.
 *
 * The UI never calls `@forge/bridge` directly and never holds a Jira token. In
 * standalone preview it gets `StandaloneJiraTransport`, which returns a
 * controlled error instead of fabricated issues or projects.
 */

export interface JiraTransport {
  readonly kind: 'forge' | 'standalone';
  readonly label: string;
  invoke<T>(
    resolver: string,
    payload: Record<string, unknown>
  ): Promise<JiraResult<T>>;
}

function failure<T>(code: ForgeErrorCode, message: string): JiraResult<T> {
  return { ok: false, error: { code, message } };
}

export interface ForgeBridgeTransportOptions {
  /** Injectable for tests; defaults to the real @forge/bridge module. */
  bridgeLoader?: () => Promise<{
    invoke: (name: string, payload?: Record<string, unknown>) => Promise<unknown>;
  }>;
}

export class ForgeBridgeTransport implements JiraTransport {
  readonly kind = 'forge' as const;
  readonly label = 'Atlassian Forge';
  readonly #bridgeLoader: NonNullable<ForgeBridgeTransportOptions['bridgeLoader']>;

  constructor(options: ForgeBridgeTransportOptions = {}) {
    this.#bridgeLoader =
      options.bridgeLoader ??
      (() => import('@forge/bridge') as unknown as Promise<{
        invoke: (name: string, payload?: Record<string, unknown>) => Promise<unknown>;
      }>);
  }

  async invoke<T>(
    resolver: string,
    payload: Record<string, unknown>
  ): Promise<JiraResult<T>> {
    let envelope: ForgeEnvelope<T>;
    try {
      const bridge = await this.#bridgeLoader();
      const raw: unknown = await bridge.invoke(resolver, payload);
      const candidate = raw as { body?: ForgeEnvelope<T> } | ForgeEnvelope<T>;
      envelope =
        'body' in candidate && candidate.body
          ? candidate.body
          : (candidate as ForgeEnvelope<T>);
    } catch {
      return failure<T>(
        'UNAVAILABLE',
        'Jira could not be reached through Forge. Grant FLL access to your Jira site and retry.'
      );
    }

    if (!envelope || typeof envelope !== 'object') {
      return failure<T>('INTERNAL', 'FLL received an empty Jira response.');
    }
    if (envelope.contractVersion !== FORGE_CONTRACT_VERSION) {
      return failure<T>(
        'INTERNAL',
        `The Forge resolver speaks contract v${String(envelope.contractVersion)}; this client expects v${FORGE_CONTRACT_VERSION}. Redeploy the app.`
      );
    }
    if (envelope.error) {
      return failure<T>(envelope.error.code, envelope.error.message);
    }
    if (envelope.data === undefined) {
      return failure<T>('INTERNAL', 'The Jira response did not contain data.');
    }
    return { ok: true, value: envelope.data };
  }
}

/** Honest offline transport: no Jira data, no pretend issues. */
export class StandaloneJiraTransport implements JiraTransport {
  readonly kind = 'standalone' as const;
  readonly label = 'Standalone preview';

  async invoke<T>(): Promise<JiraResult<T>> {
    return failure<T>(
      'UNAVAILABLE',
      'Jira actions require the FLL Forge app inside an Atlassian site. Run it in Jira to connect a project.'
    );
  }
}

/**
 * Select a transport from the connection state App already tracks.
 * A build-time flag can force standalone mode for local previews.
 */
export function createJiraTransport(connected: boolean): JiraTransport {
  const forced =
    typeof import.meta !== 'undefined' &&
    typeof import.meta.env !== 'undefined' &&
    import.meta.env.VITE_FLLY_STANDALONE === 'true';
  return connected && !forced ? new ForgeBridgeTransport() : new StandaloneJiraTransport();
}
