import type { DataProvenance } from '../../domain/types.js';

/** Shared provenance entries for the fixture dataset. */

export const FLLY_DATASET: DataProvenance = {
  sourceId: 'flly-illustrative-2026',
  sourceTitle: 'FLLY illustrative engineering dataset',
  organization: 'FLLY',
  verificationStatus: 'estimated',
  extractionMethod: 'manual',
  licence: 'CC0-1.0',
  notes:
    'Educational placeholder values. They are not manufacturer data and must not be presented as such.'
};

export function fllyEstimate(notes?: string): DataProvenance {
  return {
    ...FLLY_DATASET,
    ...(notes ? { notes } : {})
  };
}

export const NACA_824: DataProvenance = {
  sourceId: 'naca-report-824',
  sourceTitle: 'Summary of Airfoil Data, NACA Report 824',
  organization: 'National Advisory Committee for Aeronautics',
  publicationDate: '1945',
  licence: 'Public domain (U.S. Government work)',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  notes:
    'The NACA 0012 section definition is public domain. Coefficients attached to the FLLY record are estimates, not values extracted from the report.'
};

export const NASA_GLENN: DataProvenance = {
  sourceId: 'nasa-glenn-bga',
  sourceTitle: 'NASA Glenn Beginner\u2019s Guide to Aeronautics',
  organization: 'NASA Glenn Research Center',
  url: 'https://www.grc.nasa.gov/www/k-12/airplane/',
  licence: 'NASA media usage guidelines',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  notes: 'Used as an educational reference for standard aerodynamic definitions.'
};

export const FAA_PHAK: DataProvenance = {
  sourceId: 'faa-phak',
  sourceTitle: 'Pilot\u2019s Handbook of Aeronautical Knowledge (FAA-H-8083-25C)',
  organization: 'Federal Aviation Administration',
  url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
  publicationDate: '2023',
  licence: 'U.S. Government publication',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  notes: 'Metadata reference only. No handbook text is redistributed.'
};

export const ANDERSON_FLIGHT: DataProvenance = {
  sourceId: 'anderson-introduction-to-flight',
  sourceTitle: 'Introduction to Flight, 8th edition',
  organization: 'McGraw-Hill Education',
  publicationDate: '2015',
  licence: 'All rights reserved; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  notes: 'Standard textbook definitions are cited; no book content is redistributed.'
};

export const MIT_OCW: DataProvenance = {
  sourceId: 'mit-ocw-16-001',
  sourceTitle: 'MIT OpenCourseWare 16.001 Unified Engineering',
  organization: 'Massachusetts Institute of Technology',
  url: 'https://ocw.mit.edu/courses/16-001-unified-engineering-materials-and-structures-fall-2004/',
  licence: 'CC BY-NC-SA 4.0',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  notes: 'Course metadata reference only.'
};
