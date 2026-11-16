import type { ReferenceRecord } from '../../domain/types.js';
import {
  ANDERSON_FLIGHT,
  FAA_PHAK,
  MIT_OCW,
  NACA_824,
  NASA_GLENN,
  fllyEstimate
} from './provenance.js';

/**
 * Technical reference metadata.
 *
 * These records expose citation metadata and permitted use. They do not contain
 * or redistribute the referenced documents.
 */

const V = 1 as const;

export const REFERENCE_FIXTURES: ReferenceRecord[] = [
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'ref-nasa-glenn-bga',
    recordType: 'reference',
    title: 'NASA Glenn Beginner\u2019s Guide to Aeronautics',
    summary:
      'Public educational reference for aerodynamic definitions, lift, drag, propulsion, and flight mechanics.',
    organization: 'NASA Glenn Research Center',
    url: 'https://www.grc.nasa.gov/www/k-12/airplane/',
    licence: 'NASA media usage guidelines',
    permittedUse:
      'Link to and cite the source. Do not redistribute page content as an FLLY dataset. Verify current NASA terms before reuse.',
    provenance: [NASA_GLENN],
    verificationStatus: 'secondary-source',
    sourceReferences: [],
    tags: ['nasa', 'aerodynamics', 'education', 'reference'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'ref-faa-phak',
    recordType: 'reference',
    title: 'Pilot\u2019s Handbook of Aeronautical Knowledge (FAA-H-8083-25C)',
    summary:
      'FAA handbook covering aerodynamics, performance, weight and balance, and flight principles.',
    organization: 'Federal Aviation Administration',
    url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
    publicationDate: '2023',
    licence: 'U.S. Government publication',
    permittedUse:
      'Metadata and citation only. No handbook text or figures are redistributed by this service.',
    provenance: [FAA_PHAK],
    verificationStatus: 'secondary-source',
    sourceReferences: [],
    tags: ['faa', 'handbook', 'flight', 'reference'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'ref-anderson-introduction-to-flight',
    recordType: 'reference',
    title: 'Introduction to Flight, 8th edition',
    summary:
      'Standard university textbook covering aerodynamics, flight mechanics, performance, and stability.',
    organization: 'McGraw-Hill Education',
    publicationDate: '2015',
    licence: 'All rights reserved; metadata reference only',
    permittedUse:
      'Citation metadata only. Do not copy chapters, figures, or problem sets. Obtain the book through a licensed channel.',
    provenance: [ANDERSON_FLIGHT],
    verificationStatus: 'secondary-source',
    sourceReferences: [],
    tags: ['textbook', 'flight', 'aerodynamics', 'reference'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'ref-naca-824',
    recordType: 'reference',
    title: 'Summary of Airfoil Data, NACA Report 824',
    summary:
      'Public-domain NACA report covering airfoil definitions and measured section data.',
    organization: 'National Advisory Committee for Aeronautics',
    publicationDate: '1945',
    licence: 'Public domain (U.S. Government work)',
    permittedUse:
      'The NACA 0012 definition is public domain. FLLY records attach estimated coefficients and do not claim they were extracted from this report.',
    provenance: [NACA_824],
    verificationStatus: 'secondary-source',
    sourceReferences: [],
    tags: ['naca', 'airfoil', 'public domain', 'reference'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'ref-mit-ocw-16-001',
    recordType: 'reference',
    title: 'MIT OpenCourseWare 16.001 Unified Engineering',
    summary:
      'Open course materials covering materials, structures, fluids, and systems engineering.',
    organization: 'Massachusetts Institute of Technology',
    url: 'https://ocw.mit.edu/courses/16-001-unified-engineering-materials-and-structures-fall-2004/',
    licence: 'CC BY-NC-SA 4.0',
    permittedUse:
      'Metadata reference only. Follow the published licence for any reuse of course material.',
    provenance: [MIT_OCW],
    verificationStatus: 'secondary-source',
    sourceReferences: [],
    tags: ['mit', 'structures', 'course', 'reference'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'ref-nasa-atmosphere',
    recordType: 'reference',
    title: 'NASA Earth Atmosphere Model',
    summary:
      'Public educational reference for standard-atmosphere temperature, pressure, and density relationships.',
    organization: 'NASA Glenn Research Center',
    url: 'https://www.grc.nasa.gov/www/k-12/airplane/atmos.html',
    licence: 'NASA media usage guidelines',
    permittedUse:
      'Link to and cite the source. Do not redistribute page content as an FLLY dataset.',
    provenance: [NASA_GLENN],
    verificationStatus: 'secondary-source',
    sourceReferences: [],
    tags: ['nasa', 'atmosphere', 'isa', 'density', 'reference'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'ref-flly-dataset',
    recordType: 'reference',
    title: 'FLLY illustrative engineering dataset',
    summary:
      'Fictional design studies and educational component values created by FLLY for this platform. Not manufacturer data.',
    organization: 'FLLY',
    licence: 'CC0-1.0',
    permittedUse:
      'Use with attribution to FLLY. Values are illustrative and must not be presented as manufacturer specifications.',
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: [],
    tags: ['flly', 'illustrative', 'fictional', 'education'],
    corrections: []
  }
];
