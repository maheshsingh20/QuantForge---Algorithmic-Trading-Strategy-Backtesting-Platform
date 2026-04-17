import { useEffect, useRef } from "react"
import { io, Socket } from "socket.io-client"
import { useAuthStore } from "../store/auth.store"

let socketInstance: Socket | null = null

function getOrCreateSocket(): Socket {
  if (socketInstance) return socketInstance

  const { accessToken } = useAuthStore.getState()

  socketInstance = io(import.meta.env.VITE_API_URL ?? "http://localhost:3000", {
    auth: { token: accessToken },
    transports: ["websocket"],
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
    autoConnect: true,
  })

  socketInstance.on("connect_error", async (err) => {
    if (err.message === "unauthorized") {
      const { refreshToken } = useAuthStore.getState()
      if (!refreshToken) {
        useAuthStore.getState().clearAuth()
        return
      }
      try {
        const { default: axios } = await import("axios")
        const { data } = await axios.post(
          `${import.meta.env.VITE_API_URL ?? "http://localhost:3000"}/api/auth/refresh`,
          { refreshToken }
        )
        useAuthStore.getState().setTokens(data)
        if (socketInstance) {
          socketInstance.auth = { token: data.accessToken }
          socketInstance.connect()
        }
      } catch {
        useAuthStore.getState().clearAuth()
      }
    }
  })

  return socketInstance
}

export function useSocket(): Socket {
  const socketRef = useRef<Socket | null>(null)

  if (!socketRef.current) {
    socketRef.current = getOrCreateSocket()
  }

  useEffect(() => {
    // Disconnect socket when user logs out
    const unsubscribe = useAuthStore.subscribe((state, prevState) => {
      if (prevState.isAuthenticated && !state.isAuthenticated) {
        if (socketInstance) {
          socketInstance.disconnect()
          socketInstance = null
          socketRef.current = null
        }
      }
    })

    return () => {
      unsubscribe()
    }
  }, [])

  return socketRef.current
}
