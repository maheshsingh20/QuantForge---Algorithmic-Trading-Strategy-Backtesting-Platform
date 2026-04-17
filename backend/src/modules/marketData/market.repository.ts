import CandleModel, { CandleDocument } from './market.model';
import type { CandleInterval, Candle } from '../../types/strategy.types';

export interface IMarketRepository {
  saveCandles(symbol: string, interval: CandleInterval, candles: Candle[]): Promise<void>;
  findCandles(symbol: string, interval: CandleInterval, from: Date, to: Date): Promise<CandleDocument[]>;
}

export class MarketRepository implements IMarketRepository {
  async saveCandles(symbol: string, interval: CandleInterval, candles: Candle[]): Promise<void> {
    if (candles.length === 0) return;

    const ops = candles.map((candle) => ({
      updateOne: {
        filter: { symbol, interval, openTime: candle.openTime },
        update: { $set: candle },
        upsert: true,
      },
    }));

    await CandleModel.bulkWrite(ops);
  }

  async findCandles(
    symbol: string,
    interval: CandleInterval,
    from: Date,
    to: Date,
  ): Promise<CandleDocument[]> {
    return CandleModel.find({
      symbol,
      interval,
      openTime: { $gte: from, $lte: to },
    })
      .sort({ openTime: 1 })
      .exec();
  }
}
