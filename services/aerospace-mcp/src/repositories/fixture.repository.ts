import type {
  AircraftRecord,
  ComponentRecord,
  DatasetManifest,
  DatasetStats,
  EngineRecord,
  EquationRecord,
  ReferenceRecord
} from '../domain/types.js';
import { createFixtureDataset, type FixtureDataset } from '../data/fixtures/index.js';
import type { KnowledgeRepository } from './knowledge.repository.js';

/** Immutable in-memory repository backed by the versioned fixture dataset. */
export class FixtureRepository implements KnowledgeRepository {
  readonly #dataset: FixtureDataset;
  readonly #aircraft: Map<string, AircraftRecord>;
  readonly #components: Map<string, ComponentRecord>;
  readonly #engines: Map<string, EngineRecord>;
  readonly #equations: Map<string, EquationRecord>;
  readonly #references: Map<string, ReferenceRecord>;

  constructor(dataset: FixtureDataset = createFixtureDataset()) {
    this.#dataset = dataset;
    this.#aircraft = new Map(dataset.aircraft.map((record) => [record.id, record]));
    this.#components = new Map(dataset.components.map((record) => [record.id, record]));
    this.#engines = new Map(dataset.engines.map((record) => [record.id, record]));
    this.#equations = new Map(dataset.equations.map((record) => [record.id, record]));
    this.#references = new Map(dataset.references.map((record) => [record.id, record]));
  }

  listAircraft(): readonly AircraftRecord[] {
    return this.#dataset.aircraft;
  }

  listComponents(): readonly ComponentRecord[] {
    return this.#dataset.components;
  }

  listEngines(): readonly EngineRecord[] {
    return this.#dataset.engines;
  }

  listEquations(): readonly EquationRecord[] {
    return this.#dataset.equations;
  }

  listReferences(): readonly ReferenceRecord[] {
    return this.#dataset.references;
  }

  getAircraft(id: string): AircraftRecord | undefined {
    return this.#aircraft.get(id);
  }

  getComponent(id: string): ComponentRecord | undefined {
    return this.#components.get(id);
  }

  getEngine(id: string): EngineRecord | undefined {
    return this.#engines.get(id);
  }

  getEquation(id: string): EquationRecord | undefined {
    return this.#equations.get(id);
  }

  getReference(id: string): ReferenceRecord | undefined {
    return this.#references.get(id);
  }

  stats(): DatasetStats {
    return { ...this.#dataset.stats };
  }

  manifest(): DatasetManifest {
    return this.#dataset.manifest;
  }
}
