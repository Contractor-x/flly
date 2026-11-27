/**
 * FLL Forge resolver entry point.
 *
 * The handler is assembled in ./forge/resolvers.js so that the service layer
 * can be tested without loading Forge modules. The app ID is defined in
 * manifest.yml and is not changed by Phase 09.
 */

export { handler } from './forge/resolvers.js';
export { runRovoAction } from './forge/rovo-tools.js';
