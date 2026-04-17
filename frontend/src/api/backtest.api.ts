import { api } from "./axios"
import type {
  BacktestJob,
  BacktestResult,
  BacktestConfig,
  BacktestStatus,
  PaginatedResult,
} from "../types"

export interface CreateBacktestDto {
  strategyId: string
  config: BacktestConfig
}

export interface BacktestQuery {
  page?: number
  limit?: number
  status?: BacktestStatus
}

export const backtestApi = {
  create: (dto: CreateBacktestDto) =>
    api
      .post<{ backtestId: string }>("/api/backtest", dto)
      .then((r) => r.data),

  list: (query?: BacktestQuery) =>
    api
      .get<PaginatedResult<BacktestJob>>("/api/backtest", { params: query })
      .then((r) => r.data),

  get: (id: string) =>
    api.get<BacktestJob>(`/api/backtest/${id}`).then((r) => r.data),

  getResult: (id: string) =>
    api.get<BacktestResult>(`/api/backtest/${id}/result`).then((r) => r.data),

  cancel: (id: string) =>
    api.delete<void>(`/api/backtest/${id}`).then((r) => r.data),
}
