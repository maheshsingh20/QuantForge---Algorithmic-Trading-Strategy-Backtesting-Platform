import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { AxiosError } from "axios"
import { strategyApi, type StrategyQuery } from "../api/strategy.api"
import type { Strategy, PaginatedResult } from "../types"

type CreateStrategyInput = Omit<Strategy, "_id" | "userId" | "createdAt" | "updatedAt">
type UpdateStrategyInput = Partial<CreateStrategyInput>

export function useStrategies(query?: StrategyQuery) {
  return useQuery<PaginatedResult<Strategy>, AxiosError>({
    queryKey: ["strategies", query],
    queryFn: () => strategyApi.list(query),
    staleTime: 30_000,
  })
}

export function useStrategy(id: string) {
  return useQuery<Strategy, AxiosError>({
    queryKey: ["strategy", id],
    queryFn: () => strategyApi.get(id),
    staleTime: 30_000,
    enabled: !!id,
  })
}

export function useCreateStrategy() {
  const queryClient = useQueryClient()

  return useMutation<Strategy, AxiosError, CreateStrategyInput>({
    mutationFn: (dto) => strategyApi.create(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["strategies"] })
    },
  })
}

export function useUpdateStrategy(id: string) {
  const queryClient = useQueryClient()

  return useMutation<Strategy, AxiosError, UpdateStrategyInput>({
    mutationFn: (dto) => strategyApi.update(id, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["strategies"] })
      queryClient.invalidateQueries({ queryKey: ["strategy", id] })
    },
  })
}

export function useDeleteStrategy() {
  const queryClient = useQueryClient()

  return useMutation<void, AxiosError, string>({
    mutationFn: (id) => strategyApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["strategies"] })
    },
  })
}
