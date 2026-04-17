import { api } from "./axios"
import type { Strategy, StrategyStatus, PaginatedResult } from "../types"

export interface StrategyQuery {
  page?: number
  limit?: number
  symbol?: string
  status?: StrategyStatus
  search?: string
}

export const strategyApi = {
  list: (query?: StrategyQuery) =>
    api
      .get<PaginatedResult<Strategy>>("/api/strategies", { params: query })
      .then((r) => r.data),

  get: (id: string) =>
    api.get<Strategy>(`/api/strategies/${id}`).then((r) => r.data),

  create: (
    dto: Omit<Strategy, "_id" | "userId" | "createdAt" | "updatedAt">
  ) => {
    // Backend doesn't accept definition: null, only undefined/omitted
    const { definition, ...rest } = dto
    const payload = definition ? { ...rest, definition } : rest
    return api.post<Strategy>("/api/strategies", payload).then((r) => r.data)
  },

  update: (
    id: string,
    dto: Partial<Omit<Strategy, "_id" | "userId" | "createdAt" | "updatedAt">>
  ) => {
    const { definition, ...rest } = dto
    const payload = definition ? { ...rest, definition } : rest
    return api.patch<Strategy>(`/api/strategies/${id}`, payload).then((r) => r.data)
  },

  delete: (id: string) =>
    api.delete<void>(`/api/strategies/${id}`).then((r) => r.data),
}
