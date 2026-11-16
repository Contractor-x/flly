import { z } from 'zod';
import {
  CONFIDENCE_LEVELS,
  EXTRACTION_METHODS,
  QUANTITY_KINDS,
  RECORD_TYPES,
  TOPICS,
  VERIFICATION_STATUSES
} from '../domain/types.js';

/** Shared Zod schemas for tool input and record validation. */

export const measurementSchema = z.object({
  value: z.number().finite(),
  unit: z.string().min(1).max(40)
});

export const specificationSchema = measurementSchema.extend({
  key: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  kind: z.enum(QUANTITY_KINDS)
});

export const provenanceSchema = z.object({
  sourceId: z.string().min(1).max(120),
  sourceTitle: z.string().min(1).max(240),
  organization: z.string().min(1).max(160).optional(),
  url: z.string().url().max(500).optional(),
  publicationDate: z.string().min(1).max(40).optional(),
  retrievedAt: z.string().min(1).max(40).optional(),
  licence: z.string().min(1).max(160).optional(),
  extractionMethod: z.enum(EXTRACTION_METHODS).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES),
  confidence: z.enum(CONFIDENCE_LEVELS),
  notes: z.string().max(1000).optional()
});

export const correctionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use an ISO date (YYYY-MM-DD).'),
  summary: z.string().min(1).max(500),
  previousValue: z.string().max(200).optional(),
  newValue: z.string().max(200).optional()
});

export const componentInterfaceSchema = z.object({
  id: z.string().min(1).max(120),
  label: z.string().min(1).max(160),
  kind: z.string().min(1).max(80),
  accepts: z.array(z.string().min(1).max(80)).min(1)
});

export const componentRecordSchema = z.object({
  schemaVersion: z.literal(2).optional(),
  recordVersion: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/, 'Use semantic versioning (MAJOR.MINOR.PATCH).'),
  id: z.string().min(2).max(120),
  recordType: z.literal('component').optional(),
  title: z.string().min(1).max(240),
  summary: z.string().min(1).max(2000),
  manufacturer: z.string().min(1).max(160),
  model: z.string().min(1).max(160),
  category: z.enum([
    'wings',
    'fuselage',
    'empennage',
    'engines',
    'landing-gear',
    'control-surfaces',
    'propellers',
    'fuel-systems',
    'avionics',
    'electrical',
    'thermal',
    'ice-protection',
    'cabin-systems',
    'structures'
  ]),
  mass: measurementSchema,
  dimensions: z.record(z.string(), measurementSchema),
  specifications: z.array(specificationSchema).max(80),
  interfaces: z.array(componentInterfaceSchema).max(40),
  provenance: z.array(provenanceSchema).min(1),
  verificationStatus: z.enum(VERIFICATION_STATUSES),
  sourceReferences: z.array(z.string().min(1)).max(40).default([]),
  tags: z.array(z.string().min(1).max(60)).max(40).default([]),
  corrections: z.array(correctionSchema).max(40).default([])
});

export type ComponentRecordInput = z.infer<typeof componentRecordSchema>;

export const searchKnowledgeShape = {
  query: z
    .string()
    .min(2)
    .max(160)
    .describe('Natural-language or identifier search query.'),
  topic: z.enum(TOPICS).optional().describe('Optional engineering topic filter.'),
  category: z
    .enum(RECORD_TYPES)
    .optional()
    .describe('Optional record type filter.'),
  sourceType: z
    .enum(['fixture', 'reference'])
    .optional()
    .describe('Restrict to fixture records or external reference metadata.'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(25)
    .optional()
    .describe('Maximum results, 1–25. Defaults to 5.')
};

export const equationIdShape = {
  equationId: z.string().min(2).max(120).describe('Stable equation id.')
};

export const searchEquationsShape = {
  query: z
    .string()
    .min(2)
    .max(160)
    .optional()
    .describe('Optional equation search text.'),
  discipline: z
    .string()
    .min(2)
    .max(80)
    .optional()
    .describe('Optional engineering discipline, such as Aerodynamics.'),
  topic: z.enum(TOPICS).optional(),
  limit: z.number().int().min(1).max(25).optional()
};

export const lookupAircraftShape = {
  aircraftId: z.string().min(2).max(120).optional(),
  manufacturer: z.string().min(2).max(120).optional(),
  model: z.string().min(1).max(120).optional(),
  limit: z.number().int().min(1).max(10).optional()
};

export const componentIdShape = {
  componentId: z.string().min(2).max(120).describe('Stable component id.')
};

export const lookupEngineShape = {
  engineId: z.string().min(2).max(120).optional(),
  manufacturer: z.string().min(2).max(120).optional(),
  model: z.string().min(1).max(120).optional(),
  limit: z.number().int().min(1).max(10).optional()
};

export const referenceIdShape = {
  referenceId: z.string().min(2).max(120).describe('Stable reference id.')
};

export const compareComponentsShape = {
  componentIds: z
    .array(z.string().min(2).max(120))
    .min(2)
    .max(6)
    .describe('Between two and six distinct component ids.'),
  metrics: z
    .array(z.string().min(1).max(120))
    .max(30)
    .optional()
    .describe('Optional metric keys to keep in the response.')
};

export const validateComponentShape = {
  componentId: z
    .string()
    .min(2)
    .max(120)
    .optional()
    .describe('Validate a stored component by id.'),
  component: componentRecordSchema
    .optional()
    .describe('Validate an ad-hoc component record instead of a stored id.')
};
