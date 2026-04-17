import { Schema, model, Document, Types } from 'mongoose';
import type { CandleInterval, StrategyType, StrategyStatus } from '../../types/strategy.types';

export interface StrategyDocument extends Document {
  userId: Types.ObjectId;
  name: string;
  description: string;
  symbol: string;
  interval: CandleInterval;
  type: StrategyType;
  code: string;
  definition: Record<string, unknown> | null;
  status: StrategyStatus;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const CANDLE_INTERVALS: CandleInterval[] = ['1m', '5m', '15m', '1h', '4h', '1d'];
const STRATEGY_TYPES: StrategyType[] = ['code', 'llm-generated', 'hybrid'];
const STRATEGY_STATUSES: StrategyStatus[] = ['draft', 'active', 'archived'];

const strategySchema = new Schema<StrategyDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      maxlength: 100,
    },
    description: {
      type: String,
      maxlength: 500,
      default: '',
    },
    symbol: {
      type: String,
      required: true,
    },
    interval: {
      type: String,
      enum: CANDLE_INTERVALS,
      required: true,
    },
    type: {
      type: String,
      enum: STRATEGY_TYPES,
      required: true,
    },
    code: {
      type: String,
      maxlength: 50000,
      default: '',
    },
    definition: {
      type: Schema.Types.Mixed,
      default: null,
    },
    status: {
      type: String,
      enum: STRATEGY_STATUSES,
      default: 'draft',
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

strategySchema.index({ userId: 1, createdAt: -1 });

strategySchema.path('definition').validate(function (value: unknown) {
  if (value == null) return true;
  const def = value as Record<string, unknown>;
  const risk = def.riskManagement as Record<string, unknown> | undefined;
  if (!risk) return true;
  const pct = risk.positionSizePct as number | undefined;
  if (pct === undefined || pct === null) return true;
  return pct > 0 && pct <= 100;
}, 'positionSizePct in definition.riskManagement must be > 0 and <= 100');

const Strategy = model<StrategyDocument>('Strategy', strategySchema);

export default Strategy;
