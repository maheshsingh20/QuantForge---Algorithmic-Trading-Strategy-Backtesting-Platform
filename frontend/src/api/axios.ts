import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from "axios"
import { useAuthStore } from "../store/auth.store"
import type { AuthResponse } from "../types"

/**
 * Configured Axios instance with request + response interceptors.
 * - Base URL from VITE_API_URL env var (default http://localhost:3000)
 * - Request interceptor: attach Authorization header from auth store
 * - Response interceptor: on 401 + !_retry → refresh token → retry; on failure → clearAuth + redirect
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3000",
  headers: { "Content-Type": "application/json" },
  timeout: 30_000,
})

// ─── Request Interceptor ──────────────────────────────────────────────────────

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// ─── Response Interceptor ─────────────────────────────────────────────────────

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const original = error.config as AxiosRequestConfig & { _retry?: boolean }

    if (error.response?.status === 401 && !original._retry) {
      original._retry = true

      const { refreshToken } = useAuthStore.getState()
      if (!refreshToken) {
        useAuthStore.getState().clearAuth()
        window.location.href = "/auth/login"
        return Promise.reject(error)
      }

      try {
        const { data } = await axios.post<AuthResponse>(
          `${api.defaults.baseURL}/api/auth/refresh`,
          { refreshToken }
        )
        useAuthStore.getState().setTokens(data)
        original.headers!.Authorization = `Bearer ${data.accessToken}`
        return api(original)
      } catch {
        useAuthStore.getState().clearAuth()
        window.location.href = "/auth/login"
        return Promise.reject(error)
      }
    }

    // 403: surface as-is (TanStack Query error state will handle it)
    if (error.response?.status === 403) {
      return Promise.reject(error)
    }

    // 429: extract retry-after and attach to error for toast display
    if (error.response?.status === 429) {
      const retryAfter =
        (error.response.headers as Record<string, string>)["retry-after"] ??
        (error.response.data as { retryAfter?: string })?.retryAfter ??
        "60"
      ;(error as typeof error & { retryAfter: string }).retryAfter = retryAfter
      return Promise.reject(error)
    }

    return Promise.reject(error)
  }
)
