import axios from 'axios';
import { getRedisClient } from '../../config/redis';
import { MarketRepository } from './market.repository';
import { env } from '../../config/env';
import { CACHE_TTL_MAP } from '../../utils/constants';
import logger from '../../utils/logger';
import type { Candle, CandleInterval } from '../../types/strategy.types';

export class MarketDataException extends Error {
  statusCode = 503;
  constructor(message = 'Market data unavailable') {
    super(message);
    this.name = 'MarketDataException';
  }
}

export interface MarketDataParams {
  symbol: string;
  interval: CandleInterval;
  from: Date;
  to: Date;
}

const BINANCE_INTERVAL_MAP: Record<CandleInterval, string> = {
  '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d',
};

export class MarketService {
  private repo = new MarketRepository();

  async getHistoricalData(params: MarketDataParams): Promise<Candle[]> {
    const { symbol, interval, from, to } = params;
    const cacheKey = `candles:${symbol}:${interval}:${from.getTime()}:${to.getTime()}`;
    const redis = getRedisClient();

    // 1. Redis cache
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as Candle[];
        return parsed.map((c) => ({ ...c, openTime: new Date(c.openTime), closeTime: new Date(c.closeTime) }));
      }
    } catch (err) {
      logger.warn('Redis cache read failed', { error: err });
    }

    // 2. MongoDB
    try {
      const dbCandles = await this.repo.findCandles(symbol, interval, from, to);
      if (dbCandles.length > 0) {
        const candles = dbCandles.map((c) => ({
          symbol: c.symbol, interval: c.interval as CandleInterval,
          openTime: c.openTime, open: c.open, high: c.high, low: c.low,
          close: c.close, volume: c.volume, closeTime: c.closeTime,
        }));
        await this.cacheCandles(redis, cacheKey, interval, candles);
        return candles;
      }
    } catch (err) {
      logger.warn('MongoDB candle fetch failed', { error: err });
    }

    // 3. Binance API
    try {
      const candles = await this.fetchFromBinance(symbol, interval, from, to);
      if (candles.length > 0) {
        await this.repo.saveCandles(symbol, interval, candles);
        await this.cacheCandles(redis, cacheKey, interval, candles);
        return candles;
      }
    } catch (err) {
      logger.warn('Binance API fetch failed', { error: err });
    }

    // 4. Alpha Vantage
    try {
      const candles = await this.fetchFromAlphaVantage(symbol, interval, from, to);
      if (candles.length > 0) {
        await this.repo.saveCandles(symbol, interval, candles);
        await this.cacheCandles(redis, cacheKey, interval, candles);
        return candles;
      }
    } catch (err) {
      logger.warn('Alpha Vantage fetch failed', { error: err });
    }

    throw new MarketDataException(`No market data available for ${symbol} ${interval}`);
  }

  private async cacheCandles(redis: ReturnType<typeof getRedisClient>, key: string, interval: CandleInterval, candles: Candle[]): Promise<void> {
    try {
      const ttl = CACHE_TTL_MAP[interval];
      await redis.setex(key, ttl, JSON.stringify(candles));
    } catch (err) {
      logger.warn('Redis cache write failed', { error: err });
    }
  }

  private async fetchFromBinance(symbol: string, interval: CandleInterval, from: Date, to: Date): Promise<Candle[]> {
    const allCandles: Candle[] = [];
    let startTime = from.getTime();
    const endTime = to.getTime();
    const limit = 1000;

    while (startTime < endTime) {
      const response = await axios.get('https://api.binance.com/api/v3/klines', {
        params: { symbol, interval: BINANCE_INTERVAL_MAP[interval], startTime, endTime, limit },
        headers: env.BINANCE_API_KEY ? { 'X-MBX-APIKEY': env.BINANCE_API_KEY } : {},
        timeout: 10000,
      });

      const data = response.data as unknown[][];
      if (!data || data.length === 0) break;

      const candles: Candle[] = data.map((k) => ({
        symbol,
        interval,
        openTime: new Date(k[0] as number),
        open: parseFloat(k[1] as string),
        high: parseFloat(k[2] as string),
        low: parseFloat(k[3] as string),
        close: parseFloat(k[4] as string),
        volume: parseFloat(k[5] as string),
        closeTime: new Date(k[6] as number),
      }));

      allCandles.push(...candles);
      startTime = (data[data.length - 1][6] as number) + 1;
      if (data.length < limit) break;
    }

    return allCandles.sort((a, b) => a.openTime.getTime() - b.openTime.getTime());
  }

  private async fetchFromAlphaVantage(symbol: string, interval: CandleInterval, from: Date, to: Date): Promise<Candle[]> {
    const avIntervalMap: Record<CandleInterval, string> = {
      '1m': '1min', '5m': '5min', '15m': '15min', '1h': '60min', '4h': '60min', '1d': 'daily',
    };

    const avInterval = avIntervalMap[interval];
    const isIntraday = interval !== '1d';
    const fn = isIntraday ? 'TIME_SERIES_INTRADAY' : 'TIME_SERIES_DAILY';

    const params: Record<string, string> = {
      function: fn,
      symbol,
      apikey: env.ALPHA_VANTAGE_KEY,
      outputsize: 'full',
    };
    if (isIntraday) params.interval = avInterval;

    const response = await axios.get('https://www.alphavantage.co/query', { params, timeout: 15000 });
    const data = response.data as Record<string, unknown>;

    const seriesKey = Object.keys(data).find((k) => k.startsWith('Time Series'));
    if (!seriesKey) return [];

    const series = data[seriesKey] as Record<string, Record<string, string>>;
    const candles: Candle[] = Object.entries(series)
      .map(([timeStr, values]) => {
        const openTime = new Date(timeStr);
        return {
          symbol,
          interval,
          openTime,
          open: parseFloat(values['1. open']),
          high: parseFloat(values['2. high']),
          low: parseFloat(values['3. low']),
          close: parseFloat(values['4. close']),
          volume: parseFloat(values['5. volume']),
          closeTime: new Date(openTime.getTime() + 60000),
        };
      })
      .filter((c) => c.openTime >= from && c.openTime <= to)
      .sort((a, b) => a.openTime.getTime() - b.openTime.getTime());

    return candles;
  }

  async getLatestPrice(symbol: string): Promise<number> {
    const response = await axios.get('https://api.binance.com/api/v3/ticker/price', {
      params: { symbol },
      timeout: 5000,
    });
    return parseFloat((response.data as { price: string }).price);
  }

  async getSymbols(): Promise<string[]> {
    const response = await axios.get('https://api.binance.com/api/v3/exchangeInfo', { timeout: 10000 });
    const info = response.data as { symbols: Array<{ symbol: string; status: string }> };
    return info.symbols.filter((s) => s.status === 'TRADING').map((s) => s.symbol);
  }
}
