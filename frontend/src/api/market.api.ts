import { api } from "./axios"
import type { Candle, CandleInterval } from "../types"

export interface HistoricalParams {
  symbol: string
  interval: CandleInterval
  from: string
  to: string
}

export const marketApi = {
  getSymbols: () =>
    api.get<{ symbols: string[] }>("/api/market/symbols").then((r) => r.data.symbols),

  getPrice: (symbol: string) =>
    api
      .get<{ symbol: string; price: number }>(`/api/market/price/${symbol}`)
      .then((r) => r.data),

  getHistorical: (params: HistoricalParams) =>
    api
      .get<{ candles: Candle[]; count: number }>("/api/market/historical", { params })
      .then((r) => r.data.candles),
}
