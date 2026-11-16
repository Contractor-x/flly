import type {
  AircraftRecord,
  ComponentRecord,
  DatasetManifest,
  DatasetStats,
  EngineRecord,
  EquationRecord,
  ReferenceRecord
} from '../../domain/types.js';
import { DATASET_VERSION, KNOWLEDGE_SCHEMA_VERSION } from '../../domain/types.js';
import { createDatasetManifest } from '../dataset-manifest.js';
import { AIRCRAFT_FIXTURES } from './aircraft.js';
import { COMPONENT_FIXTURES } from './components.js';
import { ENGINE_FIXTURES } from './engines.js';
import { EQUATION_FIXTURES } from './equations.js';
import { REFERENCE_FIXTURES } from './references.js';

export interface FixtureDataset {
  aircraft: readonly AircraftRecord[];
  components: readonly ComponentRecord[];
  engines: readonly EngineRecord[];
  equations: readonly EquationRecord[];
  references: readonly ReferenceRecord[];
  stats: DatasetStats;
  manifest: DatasetManifest;
}

export function createFixtureDataset(): FixtureDataset {
  const stats: DatasetStats = {
    datasetVersion: DATASET_VERSION,
    schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
    aircraft: AIRCRAFT_FIXTURES.length,
    components: COMPONENT_FIXTURES.length,
    engines: ENGINE_FIXTURES.length,
    equations: EQUATION_FIXTURES.length,
    references: REFERENCE_FIXTURES.length,
    total:
      AIRCRAFT_FIXTURES.length +
      COMPONENT_FIXTURES.length +
      ENGINE_FIXTURES.length +
      EQUATION_FIXTURES.length +
      REFERENCE_FIXTURES.length
  };

  const base = {
    aircraft: AIRCRAFT_FIXTURES,
    components: COMPONENT_FIXTURES,
    engines: ENGINE_FIXTURES,
    equations: EQUATION_FIXTURES,
    references: REFERENCE_FIXTURES,
    stats
  };

  return {
    ...base,
    manifest: createDatasetManifest(base)
  };
}

export const FIXTURES = createFixtureDataset();
