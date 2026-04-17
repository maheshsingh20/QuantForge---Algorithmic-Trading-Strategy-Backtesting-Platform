import { Navigate, useLocation } from "react-router-dom"
import { useAuthStore } from "../../store/auth.store"

interface RequireAuthProps {
  children: React.ReactNode
}

/**
 * Route guard: redirects unauthenticated users to /auth/login,
 * preserving the intended path in location.state.
 */
export function RequireAuth({ children }: RequireAuthProps) {
  const accessToken = useAuthStore((s) => s.accessToken)
  const location = useLocation()

  if (!accessToken) {
    return (
      <Navigate to="/auth/login" state={{ from: location }} replace />
    )
  }

  return <>{children}</>
}
