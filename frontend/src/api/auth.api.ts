import { api } from "./axios"
import type { AuthResponse } from "../types"

export const authApi = {
  register: (dto: { email: string; password: string }) =>
    api.post<AuthResponse>("/api/auth/register", dto).then((r) => r.data),

  login: (dto: { email: string; password: string }) =>
    api.post<AuthResponse>("/api/auth/login", dto).then((r) => r.data),

  refresh: (refreshToken: string) =>
    api
      .post<AuthResponse>("/api/auth/refresh", { refreshToken })
      .then((r) => r.data),

  logout: () => api.post<void>("/api/auth/logout").then((r) => r.data),
}
