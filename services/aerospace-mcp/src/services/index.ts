import type { KnowledgeRepository } from '../repositories/knowledge.repository.js';
import { FixtureRepository } from '../repositories/fixture.repository.js';
import { AircraftService } from './aircraft.service.js';
import { ComponentService } from './component.service.js';
import { EngineService } from './engine.service.js';
import { EquationService } from './equation.service.js';
import { KnowledgeSearchService } from './knowledge-search.service.js';
import { ReferenceService } from './reference.service.js';

export interface AerospaceServices {
  repository: KnowledgeRepository;
  search: KnowledgeSearchService;
  aircraft: AircraftService;
  components: ComponentService;
  engines: EngineService;
  equations: EquationService;
  references: ReferenceService;
}

export function createServices(
  repository: KnowledgeRepository = new FixtureRepository()
): AerospaceServices {
  return {
    repository,
    search: new KnowledgeSearchService(repository),
    aircraft: new AircraftService(repository),
    components: new ComponentService(repository),
    engines: new EngineService(repository),
    equations: new EquationService(repository),
    references: new ReferenceService(repository)
  };
}

export { AircraftService } from './aircraft.service.js';
export { ComponentService } from './component.service.js';
export { EngineService } from './engine.service.js';
export { EquationService } from './equation.service.js';
export { KnowledgeSearchService } from './knowledge-search.service.js';
export { ReferenceService } from './reference.service.js';
export { DataSourceUnavailableError, ServiceError } from './errors.js';
export type { ServiceErrorCode } from './errors.js';
