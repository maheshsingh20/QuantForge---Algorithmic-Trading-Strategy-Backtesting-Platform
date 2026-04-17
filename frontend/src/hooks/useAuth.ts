import { useMutation } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { AxiosError } from "axios"
import { authApi } from "../api/auth.api"
import { useAuthStore } from "../store/auth.store"
import type { AuthResponse } from "../types"
import type { LoginFormValues, RegisterFormValues } from "../lib/schemas"

export function useLoginMutation() {
  const setTokens = useAuthStore((s) => s.setTokens)
  const navigate = useNavigate()

  return useMutation<AuthResponse, AxiosError, LoginFormValues>({
    mutationFn: (dto) => authApi.login(dto),
    onSuccess: (data) => {
      setTokens(data)
      navigate("/app/dashboard")
    },
  })
}

export function useRegisterMutation() {
  const setTokens = useAuthStore((s) => s.setTokens)
  const navigate = useNavigate()

  return useMutation<AuthResponse, AxiosError, RegisterFormValues>({
    mutationFn: (dto) => authApi.register({ email: dto.email, password: dto.password }),
    onSuccess: (data) => {
      setTokens(data)
      navigate("/app/dashboard")
    },
  })
}

export function useLogoutMutation() {
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const navigate = useNavigate()

  return useMutation<void, AxiosError, void>({
    mutationFn: () => authApi.logout(),
    onMutate: () => {
      clearAuth()
    },
    onSuccess: () => {
      navigate("/auth/login")
    },
    onError: () => {
      navigate("/auth/login")
    },
  })
}
