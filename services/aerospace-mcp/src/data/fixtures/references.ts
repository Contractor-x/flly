import type { DataProvenance, ReferenceRecord } from '../../domain/types.js';
import { KNOWLEDGE_SCHEMA_VERSION } from '../../domain/types.js';
import {
  ABBOTT_DOE,
  ANDERSON_AERO,
  ANDERSON_FLIGHT,
  AVL,
  BIPM_SI,
  DENKER,
  EASA_CS23,
  ECFR_PART_23,
  ECFR_PART_25,
  FAA_AC_43,
  FAA_AFH,
  FAA_PHAK,
  FAA_WEIGHT_BALANCE,
  FLLY_DATASET,
  HOERNER,
  ISO_2533,
  MIT_OCW,
  NACA_1135,
  NACA_824,
  NASA_ATMOSPHERE,
  NASA_GLENN,
  NASA_PROPULSION,
  NASA_SP_367,
  NAVAL_AERO,
  OPENVSP,
  RAYMER,
  ROSKAM,
  SHEVELL,
  TORENBEEK,
  XFOIL
} from './provenance.js';

/**
 * Technical reference metadata.
 *
 * These records expose citation metadata and permitted use. They do not contain
 * or redistribute the referenced documents. The reference id is the same string
 * used as `sourceId` in provenance entries, so every citation resolves.
 */

const V = KNOWLEDGE_SCHEMA_VERSION;

interface ReferenceInput {
  source: DataProvenance;
  summary: string;
  permittedUse: string;
  tags: string[];
  recordVersion?: string;
}

function reference(input: ReferenceInput): ReferenceRecord {
  const { source } = input;
  return {
    schemaVersion: V,
    recordVersion: input.recordVersion ?? '1.0.0',
    id: source.sourceId,
    recordType: 'reference',
    title: source.sourceTitle,
    summary: input.summary,
    organization: source.organization ?? 'Unknown',
    ...(source.url ? { url: source.url } : {}),
    ...(source.publicationDate ? { publicationDate: source.publicationDate } : {}),
    ...(source.licence ? { licence: source.licence } : {}),
    permittedUse: input.permittedUse,
    provenance: [source],
    verificationStatus: source.verificationStatus,
    sourceReferences: [],
    tags: input.tags,
    corrections: []
  };
}

export const REFERENCE_FIXTURES: ReferenceRecord[] = [
  reference({
    source: FLLY_DATASET,
    summary:
      'Fictional design studies and educational component values created by FLLY for this platform. Not manufacturer data.',
    permittedUse:
      'Use with attribution to FLLY. Values are illustrative and must not be presented as manufacturer specifications.',
    tags: ['flly', 'illustrative', 'fictional', 'education']
  }),
  reference({
    source: NASA_GLENN,
    summary:
      'Public educational reference for aerodynamic definitions, lift, drag, propulsion, and flight mechanics.',
    permittedUse:
      'Link to and cite the source. Do not redistribute page content as an FLLY dataset. Verify current NASA terms before reuse.',
    tags: ['nasa', 'aerodynamics', 'education', 'reference']
  }),
  reference({
    source: NASA_ATMOSPHERE,
    summary:
      'Public educational reference for standard-atmosphere temperature, pressure, and density relationships.',
    permittedUse:
      'Link to and cite the source. Do not redistribute page content as an FLLY dataset.',
    tags: ['nasa', 'atmosphere', 'isa', 'density', 'reference']
  }),
  reference({
    source: NASA_PROPULSION,
    summary:
      'Public educational reference for thrust, mass flow, propulsive efficiency, and engine-cycle definitions.',
    permittedUse:
      'Link to and cite the source. Do not redistribute page content as an FLLY dataset.',
    tags: ['nasa', 'propulsion', 'thrust', 'efficiency', 'reference']
  }),
  reference({
    source: NASA_SP_367,
    summary:
      'Public-domain NASA introduction to aerodynamics and flight, used for general aerodynamic and flight-mechanics context.',
    permittedUse:
      'Public-domain U.S. Government work. Cite NASA SP-367. Do not imply NASA endorsement of FLLY estimates.',
    tags: ['nasa', 'aerodynamics', 'flight mechanics', 'public domain', 'reference']
  }),
  reference({
    source: NACA_824,
    summary:
      'Public-domain NACA report covering airfoil definitions and measured section data.',
    permittedUse:
      'The NACA 0012 definition is public domain. FLLY records attach estimated coefficients and do not claim they were extracted from this report.',
    tags: ['naca', 'airfoil', 'public domain', 'reference']
  }),
  reference({
    source: NACA_1135,
    summary:
      'Public-domain NACA report of compressible-flow equations, tables, and charts.',
    permittedUse:
      'Public-domain U.S. Government work. Cite NACA Report 1135; FLLY equations are re-expressed, not copied tables.',
    tags: ['naca', 'compressible flow', 'isentropic', 'public domain', 'reference']
  }),
  reference({
    source: FAA_PHAK,
    summary:
      'FAA handbook covering aerodynamics, performance, weight and balance, and flight principles.',
    permittedUse:
      'Metadata and citation only. No handbook text or figures are redistributed by this service.',
    tags: ['faa', 'handbook', 'flight', 'reference']
  }),
  reference({
    source: FAA_AFH,
    summary:
      'FAA handbook covering airplane operations, manoeuvres, and applied aerodynamics.',
    permittedUse:
      'Metadata and citation only. No handbook text or figures are redistributed by this service.',
    tags: ['faa', 'handbook', 'operations', 'reference']
  }),
  reference({
    source: FAA_WEIGHT_BALANCE,
    summary:
      'FAA handbook covering weight, balance, loading, and mass-property definitions.',
    permittedUse:
      'Metadata and citation only. No handbook text or figures are redistributed by this service.',
    tags: ['faa', 'weight and balance', 'mass properties', 'reference']
  }),
  reference({
    source: FAA_AC_43,
    summary:
      'FAA advisory circular covering acceptable methods, techniques, and practices for aircraft repair and maintenance.',
    permittedUse:
      'Metadata and citation only. Not a substitute for approved repair data or a maintenance programme.',
    tags: ['faa', 'maintenance', 'repair', 'advisory circular', 'reference']
  }),
  reference({
    source: ANDERSON_FLIGHT,
    summary:
      'Standard university textbook covering aerodynamics, flight mechanics, performance, and stability.',
    permittedUse:
      'Citation metadata only. Do not copy chapters, figures, or problem sets. Obtain the book through a licensed channel.',
    tags: ['textbook', 'flight', 'aerodynamics', 'reference']
  }),
  reference({
    source: ANDERSON_AERO,
    summary:
      'Standard university textbook covering fluid mechanics and aerodynamic theory.',
    permittedUse:
      'Citation metadata only. Do not copy chapters, figures, or problem sets. Obtain the book through a licensed channel.',
    tags: ['textbook', 'aerodynamics', 'fluid mechanics', 'reference']
  }),
  reference({
    source: ABBOTT_DOE,
    summary:
      'Classic airfoil reference covering wing-section theory, terminology, and section data.',
    permittedUse:
      'Citation metadata only. Airfoil terminology is used; no figures or tabulated data are redistributed.',
    tags: ['airfoil', 'wing sections', 'reference']
  }),
  reference({
    source: RAYMER,
    summary:
      'Conceptual aircraft-design reference covering sizing, mass estimation, and configuration layout.',
    permittedUse:
      'Citation metadata only. FLLY uses general conceptual-design context, not copied methods or data tables.',
    tags: ['aircraft design', 'conceptual design', 'mass estimation', 'reference']
  }),
  reference({
    source: ROSKAM,
    summary:
      'Airplane-design reference covering configuration, sizing, and mass properties.',
    permittedUse:
      'Citation metadata only. No figures, tables, or procedures are redistributed.',
    tags: ['aircraft design', 'sizing', 'mass properties', 'reference']
  }),
  reference({
    source: TORENBEEK,
    summary:
      'Subsonic airplane-design reference covering synthesis, sizing, and mass estimation.',
    permittedUse:
      'Citation metadata only. No figures, tables, or procedures are redistributed.',
    tags: ['aircraft design', 'subsonic', 'synthesis', 'reference']
  }),
  reference({
    source: HOERNER,
    summary:
      'Classic drag reference covering component drag, interference, and fluid-dynamic drag.',
    permittedUse:
      'Citation metadata only. FLLY drag values are order-of-magnitude estimates, not extracted from this book.',
    tags: ['drag', 'component drag', 'reference']
  }),
  reference({
    source: SHEVELL,
    summary:
      'Flight-mechanics reference covering performance, stability, and control fundamentals.',
    permittedUse:
      'Citation metadata only. No figures, tables, or procedures are redistributed.',
    tags: ['flight mechanics', 'performance', 'stability', 'reference']
  }),
  reference({
    source: NAVAL_AERO,
    summary:
      'Public-domain U.S. Navy text on applied aerodynamics and flight mechanics.',
    permittedUse:
      'Public-domain U.S. Government work. Cite NAVWEPS 00-80T-80; no figures are redistributed.',
    tags: ['navy', 'aerodynamics', 'public domain', 'reference']
  }),
  reference({
    source: MIT_OCW,
    summary:
      'Open course materials covering materials, structures, fluids, and systems engineering.',
    permittedUse:
      'Metadata reference only. Follow the published CC BY-NC-SA 4.0 licence for any reuse of course material.',
    tags: ['mit', 'structures', 'course', 'reference']
  }),
  reference({
    source: ECFR_PART_23,
    summary:
      'U.S. airworthiness standards for normal-category airplanes, used as regulatory context only.',
    permittedUse:
      'U.S. Government publication. Cite the eCFR. This service does not determine compliance.',
    tags: ['regulation', 'far 23', 'airworthiness', 'reference']
  }),
  reference({
    source: ECFR_PART_25,
    summary:
      'U.S. airworthiness standards for transport-category airplanes, used as regulatory context only.',
    permittedUse:
      'U.S. Government publication. Cite the eCFR. This service does not determine compliance.',
    tags: ['regulation', 'far 25', 'airworthiness', 'reference']
  }),
  reference({
    source: EASA_CS23,
    summary:
      'European easy-access rules for normal-category aeroplanes, used as regulatory context only.',
    permittedUse:
      'Metadata reference only. This service does not determine compliance or reproduce rule text.',
    tags: ['regulation', 'cs-23', 'easa', 'airworthiness', 'reference']
  }),
  reference({
    source: ISO_2533,
    summary:
      'International standard atmosphere definition, used for standard-atmosphere context.',
    permittedUse:
      'ISO copyright; metadata only. FLLY states its own sea-level constants and does not reproduce the standard.',
    tags: ['iso', 'standard atmosphere', 'reference']
  }),
  reference({
    source: BIPM_SI,
    summary:
      'International System of Units brochure, used for unit names, symbols, and conversion conventions.',
    permittedUse:
      'Citation permitted. Do not reproduce the brochure as an FLLY dataset.',
    tags: ['si', 'units', 'metrology', 'reference']
  }),
  reference({
    source: DENKER,
    summary:
      'Free online flight-mechanics text used for explanatory context.',
    permittedUse:
      'Metadata reference only. Check the site terms before reusing any content.',
    tags: ['flight mechanics', 'online text', 'reference']
  }),
  reference({
    source: OPENVSP,
    summary:
      'NASA open-source geometry and conceptual-design tool, used as a tooling reference.',
    permittedUse:
      'Open-source licence; see the project licence. FLLY does not claim OpenVSP validation.',
    tags: ['openvsp', 'geometry', 'conceptual design', 'tool', 'reference']
  }),
  reference({
    source: XFOIL,
    summary:
      'Subsonic airfoil analysis tool, used as a tooling reference only.',
    permittedUse:
      'GPL; see the project licence. FLLY does not claim XFOIL validation of any value.',
    tags: ['xfoil', 'airfoil', 'analysis', 'tool', 'reference']
  }),
  reference({
    source: AVL,
    summary:
      'Athena Vortex Lattice tool, used as a tooling reference only.',
    permittedUse:
      'GPL; see the project licence. FLLY does not claim AVL validation of any value.',
    tags: ['avl', 'vortex lattice', 'stability', 'tool', 'reference']
  })
];
