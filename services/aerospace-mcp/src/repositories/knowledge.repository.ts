import type {
  AircraftRecord,
  ComponentRecord,
  DatasetManifest,
  DatasetStats,
  EngineRecord,
  EquationRecord,
  ReferenceRecord
} from '../domain/types.js';

/**
 * Transport-independent repository contract.
 *
 * The MCP layer depends on this interface, not on the fixture implementation.
 * A database-backed repository can replace it without changing tools,
 * resources, or prompts.
 */
export interface KnowledgeRepository {
  listAircraft(): readonly AircraftRecord[];
  listComponents(): readonly ComponentRecord[];
  listEngines(): readonly EngineRecord[];
  listEquations(): readonly EquationRecord[];
  listReferences(): readonly ReferenceRecord[];

  getAircraft(id: string): AircraftRecord | undefined;
  getComponent(id: string): ComponentRecord | undefined;
  getEngine(id: string): EngineRecord | undefined;
  getEquation(id: string): EquationRecord | undefined;
  getReference(id: string): ReferenceRecord | undefined;

  stats(): DatasetStats;
  manifest(): DatasetManifest;
}
