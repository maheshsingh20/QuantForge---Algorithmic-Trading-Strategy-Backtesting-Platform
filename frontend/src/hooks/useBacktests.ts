import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { AxiosError } from "axios"
import { backtestApi, type BacktestQuery, type CreateBacktestDto } from "../api/backtest.api"
import type { BacktestJob, BacktestResult, PaginatedResult } from "../types"

export function useBacktests(query?: BacktestQuery) {
  return useQuery<PaginatedResult<BacktestJob>, AxiosError>({
    queryKey: ["backtests", query],
    queryFn: () => backtestApi.list(query),
    staleTime: 10_000,
    refetchInterval: (q) => {
      const data = q.state.data
      return data?.data.some((j) => j.status === "running") ? 5000 : false
    },
  })
}

export function useBacktest(id: string) {
  return useQuery<BacktestJob, AxiosError>({
    queryKey: ["backtest", id],
    queryFn: () => backtestApi.get(id),
    enabled: !!id,
  })
}

export function useBacktestResult(id: string, enabled: boolean) {
  return useQuery<BacktestResult, AxiosError>({
    queryKey: ["backtest", id, "result"],
    queryFn: () => backtestApi.getResult(id),
    enabled: enabled && !!id,
  })
}

export function useCreateBacktest() {
  const queryClient = useQueryClient()

  return useMutation<{ backtestId: string }, AxiosError, CreateBacktestDto>({
    mutationFn: (dto) => backtestApi.create(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["backtests"] })
    },
  })
}

export function useCancelBacktest() {
  const queryClient = useQueryClient()

  return useMutation<void, AxiosError, string>({
    mutationFn: (id) => backtestApi.cancel(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ["backtests"] })
      queryClient.invalidateQueries({ queryKey: ["backtest", id] })
    },
  })
}
