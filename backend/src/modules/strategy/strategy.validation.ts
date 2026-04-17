import { z } from 'zod';

const CANDLE_INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;
const STRATEGY_TYPES = ['code', 'llm-generated', 'hybrid'] as const;
const STRATEGY_STATUSES = ['draft', 'active', 'archived'] as const;
const INDICATOR_TYPES = ['RSI', 'SMA', 'EMA', 'BOLLINGER'] as const;

export const IndicatorConfigSchema = z.object({
  type: z.enum(INDICATOR_TYPES),
  params: z.record(z.string(), z.number()),
  outputKey: z.string().min(1),
});

export const ConditionSchema = z.object({
  field: z.string().min(1),
  operator: z.string().min(1),
  value: z.number(),
});

export const RiskConfigSchema = z.object({
  positionSizePct: z.number().gt(0).lte(100),
  stopLossPct: z.number().gt(0).nullable().optional(),
  takeProfitPct: z.number().gt(0).nullable().optional(),
  maxOpenPositions: z.number().int().positive(),
});

export const StrategyDefinitionSchema = z.object({
  indicators: z.array(IndicatorConfigSchema),
  entryConditions: z.array(ConditionSchema),
  exitConditions: z.array(ConditionSchema),
  riskManagement: RiskConfigSchema,
});

export const CreateStrategyDtoSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional().default(''),
  symbol: z.string().min(1),
  interval: z.enum(CANDLE_INTERVALS),
  type: z.enum(STRATEGY_TYPES),
  code: z.string().max(50000).optional().default(''),
  definition: StrategyDefinitionSchema.optional(),
  status: z.enum(STRATEGY_STATUSES).optional().default('draft'),
  tags: z.array(z.string()).optional().default([]),
});

export const UpdateStrategyDtoSchema = CreateStrategyDtoSchema.partial();

export type IndicatorConfigDto = z.infer<typeof IndicatorConfigSchema>;
export type ConditionDto = z.infer<typeof ConditionSchema>;
export type RiskConfigDto = z.infer<typeof RiskConfigSchema>;
export type StrategyDefinitionDto = z.infer<typeof StrategyDefinitionSchema>;
export type CreateStrategyDto = z.infer<typeof CreateStrategyDtoSchema>;
export type UpdateStrategyDto = z.infer<typeof UpdateStrategyDtoSchema>;
