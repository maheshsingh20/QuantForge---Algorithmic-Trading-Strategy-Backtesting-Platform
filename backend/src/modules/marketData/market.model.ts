import { Schema, model, Document } from 'mongoose';
import type { CandleInterval } from '../../types/strategy.types';

export interface CandleDocument extends Document {
  symbol: string;
  interval: CandleInterval;
  openTime: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime: Date;
}

const CANDLE_INTERVALS: CandleInterval[] = ['1m', '5m', '15m', '1h', '4h', '1d'];

const candleSchema = new Schema<CandleDocument>({
  symbol: {
    type: String,
    required: true,
  },
  interval: {
    type: String,
    enum: CANDLE_INTERVALS,
    required: true,
  },
  openTime: {
    type: Date,
    required: true,
  },
  open: {
    type: Number,
    required: true,
  },
  high: {
    type: Number,
    required: true,
  },
  low: {
    type: Number,
    required: true,
  },
  close: {
    type: Number,
    required: true,
  },
  volume: {
    type: Number,
    required: true,
  },
  closeTime: {
    type: Date,
    required: true,
  },
});

candleSchema.index({ symbol: 1, interval: 1, openTime: 1 }, { unique: true });

const Candle = model<CandleDocument>('Candle', candleSchema);

export default Candle;
