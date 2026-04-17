import { Request, Response, NextFunction } from 'express';
import { MarketService } from './market.service';
import { z } from 'zod';

const service = new MarketService();

const CANDLE_INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;

const HistoricalQuerySchema = z.object({
  symbol: z.string().min(1),
  interval: z.enum(CANDLE_INTERVALS),
  from: z.coerce.date(),
  to: z.coerce.date(),
});

export async function getHistoricalData(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const params = HistoricalQuerySchema.parse(req.query);
    const candles = await service.getHistoricalData(params);
    res.json({ candles, count: candles.length });
  } catch (err) { next(err); }
}

export async function getLatestPrice(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { symbol } = req.params;
    const price = await service.getLatestPrice(String(symbol));
    res.json({ symbol, price });
  } catch (err) { next(err); }
}

export async function getSymbols(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const symbols = await service.getSymbols();
    res.json({ symbols });
  } catch (err) { next(err); }
}
