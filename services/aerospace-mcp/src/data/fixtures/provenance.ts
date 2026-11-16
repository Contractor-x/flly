import type { DataProvenance } from '../../domain/types.js';

/**
 * Shared provenance entries for the fixture dataset.
 *
 * sourceId values match the reference record ids so that every citation can be
 * resolved by a client. `confidence` describes extraction confidence and is
 * deliberately separate from `verificationStatus`.
 */

export const FLLY_DATASET: DataProvenance = {
  sourceId: 'ref-flly-dataset',
  sourceTitle: 'FLLY illustrative engineering dataset',
  organization: 'FLLY',
  verificationStatus: 'estimated',
  extractionMethod: 'manual',
  confidence: 'low',
  licence: 'CC0-1.0',
  notes:
    'Educational placeholder values. They are not manufacturer data and must not be presented as such. Component masses exclude fasteners, sealant, paint, wiring, and design margin unless stated.'
};

export function fllyEstimate(notes?: string): DataProvenance {
  return {
    ...FLLY_DATASET,
    ...(notes ? { notes } : {})
  };
}

export const NACA_824: DataProvenance = {
  sourceId: 'ref-naca-824',
  sourceTitle: 'Summary of Airfoil Data, NACA Report 824',
  organization: 'National Advisory Committee for Aeronautics',
  publicationDate: '1945',
  licence: 'Public domain (U.S. Government work)',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes:
    'The NACA 0012 section definition is public domain. Coefficients attached to FLLY records are estimates, not values extracted from the report.'
};

export const NACA_1135: DataProvenance = {
  sourceId: 'ref-naca-1135',
  sourceTitle: 'Equations, Tables, and Charts for Compressible Flow, NACA Report 1135',
  organization: 'National Advisory Committee for Aeronautics',
  publicationDate: '1953',
  licence: 'Public domain (U.S. Government work)',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Used for standard isentropic and compressible-flow relationships.'
};

export const NASA_GLENN: DataProvenance = {
  sourceId: 'ref-nasa-glenn-bga',
  sourceTitle: 'NASA Glenn Beginner\u2019s Guide to Aeronautics',
  organization: 'NASA Glenn Research Center',
  url: 'https://www.grc.nasa.gov/www/k-12/airplane/',
  licence: 'NASA media usage guidelines',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Used as an educational reference for standard aerodynamic definitions.'
};

export const NASA_ATMOSPHERE: DataProvenance = {
  sourceId: 'ref-nasa-atmosphere',
  sourceTitle: 'NASA Earth Atmosphere Model',
  organization: 'NASA Glenn Research Center',
  url: 'https://www.grc.nasa.gov/www/k-12/airplane/atmos.html',
  licence: 'NASA media usage guidelines',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Used for the standard-atmosphere troposphere and lower-stratosphere relationships.'
};

export const NASA_PROPULSION: DataProvenance = {
  sourceId: 'ref-nasa-propulsion',
  sourceTitle: 'NASA Glenn Beginner\u2019s Guide to Propulsion',
  organization: 'NASA Glenn Research Center',
  url: 'https://www.grc.nasa.gov/www/k-12/airplane/bgp.html',
  licence: 'NASA media usage guidelines',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Used for thrust, mass-flow, and propulsive-efficiency definitions.'
};

export const NASA_SP_367: DataProvenance = {
  sourceId: 'ref-nasa-sp-367',
  sourceTitle: 'Introduction to the Aerodynamics of Flight, NASA SP-367',
  organization: 'National Aeronautics and Space Administration',
  publicationDate: '1975',
  licence: 'Public domain (U.S. Government work)',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'General aerodynamic and flight-mechanics definitions.'
};

export const FAA_PHAK: DataProvenance = {
  sourceId: 'ref-faa-phak',
  sourceTitle: 'Pilot\u2019s Handbook of Aeronautical Knowledge (FAA-H-8083-25C)',
  organization: 'Federal Aviation Administration',
  url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak',
  publicationDate: '2023',
  licence: 'U.S. Government publication',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Metadata reference only. No handbook text is redistributed.'
};

export const FAA_AFH: DataProvenance = {
  sourceId: 'ref-faa-afh',
  sourceTitle: 'Airplane Flying Handbook (FAA-H-8083-3C)',
  organization: 'Federal Aviation Administration',
  url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook',
  licence: 'U.S. Government publication',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Metadata reference only. Used for operational definitions and limitations.'
};

export const FAA_WEIGHT_BALANCE: DataProvenance = {
  sourceId: 'ref-faa-wb',
  sourceTitle: 'Weight & Balance Handbook (FAA-H-8083-1B)',
  organization: 'Federal Aviation Administration',
  url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/weight_balance',
  licence: 'U.S. Government publication',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Metadata reference only. Used for mass-property definitions.'
};

export const FAA_AC_43: DataProvenance = {
  sourceId: 'ref-faa-ac-43-13-1b',
  sourceTitle: 'AC 43.13-1B: Acceptable Methods, Techniques, and Practices',
  organization: 'Federal Aviation Administration',
  url: 'https://www.faa.gov/regulations_policies/advisory_circulars',
  publicationDate: '2001',
  licence: 'U.S. Government publication',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Metadata reference only. Not a substitute for approved repair data.'
};

export const ANDERSON_FLIGHT: DataProvenance = {
  sourceId: 'ref-anderson-introduction-to-flight',
  sourceTitle: 'Introduction to Flight, 8th edition',
  organization: 'McGraw-Hill Education',
  publicationDate: '2015',
  licence: 'All rights reserved; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Standard textbook definitions are cited; no book content is redistributed.'
};

export const ANDERSON_AERO: DataProvenance = {
  sourceId: 'ref-anderson-fundamentals-aerodynamics',
  sourceTitle: 'Fundamentals of Aerodynamics, 6th edition',
  organization: 'McGraw-Hill Education',
  publicationDate: '2017',
  licence: 'All rights reserved; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Standard aerodynamic relationships; no book content is redistributed.'
};

export const ABBOTT_DOE: DataProvenance = {
  sourceId: 'ref-abbott-von-doenhoff',
  sourceTitle: 'Theory of Wing Sections',
  organization: 'Dover Publications',
  publicationDate: '1959',
  licence: 'All rights reserved; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Airfoil terminology and section-data context only.'
};

export const RAYMER: DataProvenance = {
  sourceId: 'ref-raymer-aircraft-design',
  sourceTitle: 'Aircraft Design: A Conceptual Approach, 6th edition',
  organization: 'American Institute of Aeronautics and Astronautics',
  publicationDate: '2018',
  licence: 'All rights reserved; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Conceptual-design methods and mass-estimation context; no book content is redistributed.'
};

export const ROSKAM: DataProvenance = {
  sourceId: 'ref-roskam-airplane-design',
  sourceTitle: 'Airplane Design, Parts I\u2013VIII',
  organization: 'DARcorporation',
  publicationDate: '1985\u20131990',
  licence: 'All rights reserved; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Conceptual-design and mass-property context; no book content is redistributed.'
};

export const TORENBEEK: DataProvenance = {
  sourceId: 'ref-torenbeek-synthesis',
  sourceTitle: 'Synthesis of Subsonic Airplane Design',
  organization: 'Delft University Press / Kluwer',
  publicationDate: '1982',
  licence: 'All rights reserved; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Conceptual-design context; no book content is redistributed.'
};

export const HOERNER: DataProvenance = {
  sourceId: 'ref-hoerner-fluid-dynamic-drag',
  sourceTitle: 'Fluid-Dynamic Drag',
  organization: 'Hoerner Fluid Dynamics',
  publicationDate: '1965',
  licence: 'All rights reserved; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Drag-component context; no book content is redistributed.'
};

export const SHEVELL: DataProvenance = {
  sourceId: 'ref-shevell-fundamentals-flight',
  sourceTitle: 'Fundamentals of Flight, 2nd edition',
  organization: 'Prentice Hall',
  publicationDate: '1989',
  licence: 'All rights reserved; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Flight-mechanics context; no book content is redistributed.'
};

export const NAVAL_AERO: DataProvenance = {
  sourceId: 'ref-naval-aviators-aerodynamics',
  sourceTitle: 'Aerodynamics for Naval Aviators (NAVWEPS 00-80T-80)',
  organization: 'U.S. Navy',
  publicationDate: '1965',
  licence: 'Public domain (U.S. Government work)',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Operational aerodynamics and stability context.'
};

export const MIT_OCW: DataProvenance = {
  sourceId: 'ref-mit-ocw-16-001',
  sourceTitle: 'MIT OpenCourseWare 16.001 Unified Engineering',
  organization: 'Massachusetts Institute of Technology',
  url: 'https://ocw.mit.edu/courses/16-001-unified-engineering-materials-and-structures-fall-2004/',
  licence: 'CC BY-NC-SA 4.0',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Course metadata reference only.'
};

export const ECFR_PART_23: DataProvenance = {
  sourceId: 'ref-ecfr-part-23',
  sourceTitle: '14 CFR Part 23: Airworthiness Standards: Normal Category Airplanes',
  organization: 'U.S. Federal Aviation Administration',
  url: 'https://www.ecfr.gov/current/title-14/chapter-I/subchapter-C/part-23',
  licence: 'U.S. Government publication',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Regulatory context only. This service does not determine compliance.'
};

export const ECFR_PART_25: DataProvenance = {
  sourceId: 'ref-ecfr-part-25',
  sourceTitle: '14 CFR Part 25: Airworthiness Standards: Transport Category Airplanes',
  organization: 'U.S. Federal Aviation Administration',
  url: 'https://www.ecfr.gov/current/title-14/chapter-I/subchapter-C/part-25',
  licence: 'U.S. Government publication',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Regulatory context only. This service does not determine compliance.'
};

export const EASA_CS23: DataProvenance = {
  sourceId: 'ref-easa-cs-23',
  sourceTitle: 'Easy Access Rules for Normal-Category Aeroplanes (CS-23)',
  organization: 'European Union Aviation Safety Agency',
  url: 'https://www.easa.europa.eu/en/document-library/easy-access-rules',
  licence: 'EASA easy-access rules; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Regulatory context only. This service does not determine compliance.'
};

export const ISO_2533: DataProvenance = {
  sourceId: 'ref-iso-2533',
  sourceTitle: 'ISO 2533:1975 Standard Atmosphere',
  organization: 'International Organization for Standardization',
  publicationDate: '1975',
  licence: 'ISO copyright; metadata reference only',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Standard-atmosphere definition context. The service uses the common ICAO/ISO sea-level constants and states them explicitly.'
};

export const BIPM_SI: DataProvenance = {
  sourceId: 'ref-bipm-si-brochure',
  sourceTitle: 'The International System of Units (SI Brochure), 9th edition',
  organization: 'Bureau International des Poids et Mesures',
  url: 'https://www.bipm.org/en/publications/si-brochure',
  publicationDate: '2019',
  licence: 'BIPM publication; citation permitted',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'high',
  notes: 'Unit names, symbols, and conversion conventions.'
};

export const DENKER: DataProvenance = {
  sourceId: 'ref-see-how-it-flies',
  sourceTitle: 'See How It Flies',
  organization: 'John S. Denker',
  url: 'https://www.av8n.com/how/',
  licence: 'Free online edition; check the site terms before reuse',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Explanatory flight-mechanics reference, metadata only.'
};

export const OPENVSP: DataProvenance = {
  sourceId: 'ref-openvsp',
  sourceTitle: 'OpenVSP (Open Vehicle Sketch Pad)',
  organization: 'NASA',
  url: 'https://openvsp.org/',
  licence: 'Open source; see project licence',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Geometry and conceptual-design tooling reference.'
};

export const XFOIL: DataProvenance = {
  sourceId: 'ref-xfoil',
  sourceTitle: 'XFOIL Subsonic Airfoil Development System',
  organization: 'Massachusetts Institute of Technology',
  url: 'https://web.mit.edu/drela/Public/web/xfoil/',
  licence: 'GPL; see project licence',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Airfoil analysis tool reference. The FLLY dataset does not claim XFOIL validation.'
};

export const AVL: DataProvenance = {
  sourceId: 'ref-avl',
  sourceTitle: 'Athena Vortex Lattice (AVL)',
  organization: 'Massachusetts Institute of Technology',
  url: 'https://web.mit.edu/drela/Public/web/avl/',
  licence: 'GPL; see project licence',
  verificationStatus: 'secondary-source',
  extractionMethod: 'manual',
  confidence: 'medium',
  notes: 'Vortex-lattice tool reference. The FLLY dataset does not claim AVL validation.'
};
