/**
 * Vendor-neutral decision-model boundary.
 *
 * The FLLY service talks to this interface only. A vendor adapter (TypeSafe
 * Jev, or anything that follows the same question/answer shape) is isolated in
 * `src/adapters`, and the mock adapter implements the same interface so that
 * integration tests never touch the network.
 *
 * The shape deliberately mirrors typed-question APIs: a state, named atomic
 * questions, and one typed answer per question. Nothing here generates prose.
 */

import type { AiProvider } from './contracts.js';

export interface DecisionModel<Input, Output> {
  evaluate(input: Input): Promise<Output>;
}

export interface DecisionModelInfo {
  provider: AiProvider;
  /** Model id, or null for the mock. */
  model: string | null;
  /** True only when a real provider is configured and reachable. */
  live: boolean;
  /** Whether this model can be used right now. */
  available: boolean;
  /** Human-readable readiness detail. Never contains key material. */
  detail: string;
}

export interface ChoiceQuestionSpec {
  type: 'choice';
  instructions: string;
  /** Labels mapped to descriptions; `null` leaves the label undescribed. */
  criteria: Record<string, string | null>;
}

export interface ScoreQuestionSpec {
  type: 'score';
  instructions: string;
  /** At least two ordered levels, lowest first. */
  criteria: string[];
}

export interface NoulQuestionSpec {
  type: 'noul';
  instructions: string;
}

export type DecisionQuestion =
  | ChoiceQuestionSpec
  | ScoreQuestionSpec
  | NoulQuestionSpec;

export interface DecisionRequest {
  /** Evidence state, already escaped and bounded by the caller. */
  state: string;
  questions: Record<string, DecisionQuestion>;
}

export interface ChoiceAnswer {
  type: 'choice';
  choice: string;
  confidence: number;
  probabilities: Record<string, number>;
}

export interface ScoreAnswer {
  type: 'score';
  score: number;
  confidence: number;
  legend: Record<string, string>;
  probabilities: Record<string, number>;
}

export interface NoulAnswer {
  type: 'noul';
  noul: number;
}

export type DecisionAnswer = ChoiceAnswer | ScoreAnswer | NoulAnswer;

export interface DecisionResponse {
  model: string;
  answers: Record<string, DecisionAnswer>;
}
