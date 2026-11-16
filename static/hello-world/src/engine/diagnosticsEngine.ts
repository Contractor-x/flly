/**
 * Public entry point for the Phase 06 diagnostics and analysis layer.
 *
 * The layer is pure TypeScript. It consumes Phase 04 engineering analyses,
 * Phase 03 compatibility reports, and Phase 05 simulation results, and emits
 * evidence-bearing diagnostics plus a versioned report.
 */
export * from './diagnostics/index.ts';
