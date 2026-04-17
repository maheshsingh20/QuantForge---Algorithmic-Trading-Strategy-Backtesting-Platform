import { useQuery } from "@tanstack/react-query"
import { AxiosError } from "axios"
import { marketApi, type HistoricalParams } from "../api/market.api"
import { useAuthStore } from "../store/auth.store"
import type { Candle } from "../types"

export function useSymbols() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return useQuery<string[], AxiosError>({
    queryKey: ["market", "symbols"],
    queryFn: () => marketApi.getSymbols(),
    staleTime: 5 * 60 * 1000,
    enabled: isAuthenticated,
  })
}

export function usePrice(symbol: string | null) {
  return useQuery<{ symbol: string; price: number }, AxiosError>({
    queryKey: ["market", "price", symbol],
    queryFn: () => marketApi.getPrice(symbol!),
    enabled: !!symbol,
    refetchInterval: 10_000,
  })
}

export function useHistoricalData(params: HistoricalParams | null) {
  return useQuery<Candle[], AxiosError>({
    queryKey: ["market", "historical", params],
    queryFn: () => marketApi.getHistorical(params!),
    enabled: !!params,
  })
}
