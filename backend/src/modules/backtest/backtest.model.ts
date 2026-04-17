import { Schema, model, Document, Types } from 'mongoose';
import type { BacktestStatus } from '../../types/backtest.types';

export interface BacktestJobDocument extends Document {
  userId: Types.ObjectId;
  strategyId: Types.ObjectId;
  status: BacktestStatus;
  config: Record<string, unknown>;
  result: Record<string, unknown> | null;
  error: string | null;
  queueJobId: string | null;
  progress: number;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}

const BACKTEST_STATUSES: BacktestStatus[] = ['pending', 'running', 'completed', 'failed', 'cancelled'];

const backtestJobSchema = new Schema<BacktestJobDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    strategyId: {
      type: Schema.Types.ObjectId,
      ref: 'Strategy',
      required: true,
    },
    status: {
      type: String,
      enum: BACKTEST_STATUSES,
      default: 'pending',
    },
    config: {
      type: Schema.Types.Mixed,
      required: true,
    },
    result: {
      type: Schema.Types.Mixed,
      default: null,
    },
    error: {
      type: String,
      default: null,
    },
    queueJobId: {
      type: String,
      default: null,
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

backtestJobSchema.index({ userId: 1, createdAt: -1 });

const BacktestJob = model<BacktestJobDocument>('BacktestJob', backtestJobSchema);

export default BacktestJob;
