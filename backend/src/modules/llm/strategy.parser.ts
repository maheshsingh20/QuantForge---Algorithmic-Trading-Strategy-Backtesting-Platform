import type { StrategyDefinition } from '../../types/strategy.types';
import { StrategyDefinitionSchema } from '../strategy/strategy.validation';
import { extractFirstJsonObject } from '../../utils/helpers';

export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParseError';
  }
}

export function parseStrategyResponse(rawResponse: string): StrategyDefinition {
  if (!rawResponse || rawResponse.trim().length === 0) {
    throw new ParseError('LLM response is empty');
  }

  // Step 1: Extract JSON — handle markdown-fenced blocks
  let jsonStr: string;
  const fencedMatch = rawResponse.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fencedMatch) {
    jsonStr = fencedMatch[1].trim();
  } else {
    jsonStr = rawResponse.trim();
  }

  // Step 2: Parse JSON with one retry
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    try {
      jsonStr = extractFirstJsonObject(rawResponse);
      parsed = JSON.parse(jsonStr);
    } catch {
      throw new ParseError('Failed to extract valid JSON from LLM response');
    }
  }

  // Step 3: Validate against StrategyDefinitionSchema
  const result = StrategyDefinitionSchema.safeParse(parsed);
  if (!result.success) {
    throw new ParseError(
      `Invalid strategy structure: ${result.error.message}`
    );
  }

  return result.data as StrategyDefinition;
}
