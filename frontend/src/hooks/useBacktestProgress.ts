import { useState, useEffect, useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useSocket } from "./useSocket"
import { backtestApi } from "../api/backtest.api"
import type { BacktestProgressEvent, BacktestCompletedEvent, BacktestFailedEvent } from "../types"

interface BacktestProgressState {
  progress: number
  liveEquity: number | null
  isComplete: boolean
  isFailed: boolean
  error: string | null
}

/**
 * Subscribes to real-time backtest progress via Socket.io.
 * Falls back to polling at 3s if socket disconnects.
 */
export function useBacktestProgress(backtestId: string | null): BacktestProgressState {
  const socket = useSocket()
  const queryClient = useQueryClient()
  const [state, setState] = useState<BacktestProgressState>({
    progress: 0,
    liveEquity: null,
    isComplete: false,
    isFailed: false,
    error: null,
  })

  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!backtestId) return

    const room = `backtest:${backtestId}`

    socket.emit("join", room)

    const onProgress = (event: BacktestProgressEvent) => {
      setState((prev) => ({
        ...prev,
        progress: Math.max(prev.progress, event.pct),
        liveEquity: event.equity,
      }))
    }

    const onCompleted = (_event: BacktestCompletedEvent) => {
      setState((prev) => ({ ...prev, progress: 100, isComplete: true }))
      queryClient.invalidateQueries({ queryKey: ["backtest", backtestId] })
      queryClient.invalidateQueries({ queryKey: ["backtest", backtestId, "result"] })
      stopPolling()
    }

    const onFailed = (event: BacktestFailedEvent) => {
      setState((prev) => ({
        ...prev,
        isFailed: true,
        error: event.error,
      }))
      stopPolling()
    }

    socket.on(`${room}:progress`, onProgress)
    socket.on(`${room}:completed`, onCompleted)
    socket.on(`${room}:failed`, onFailed)

    // Fallback polling when socket disconnects
    const startPolling = () => {
      if (pollIntervalRef.current) return
      pollIntervalRef.current = setInterval(async () => {
        try {
          const job = await backtestApi.get(backtestId)
          setState((prev) => ({
            ...prev,
            progress: Math.max(prev.progress, job.progress ?? 0),
            isComplete: job.status === "completed",
            isFailed: job.status === "failed",
            error: job.error,
          }))
          if (job.status === "completed" || job.status === "failed") {
            stopPolling()
            queryClient.invalidateQueries({ queryKey: ["backtest", backtestId] })
            queryClient.invalidateQueries({ queryKey: ["backtest", backtestId, "result"] })
          }
        } catch {
          // ignore polling errors
        }
      }, 3000)
    }

    const stopPolling = () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
        pollIntervalRef.current = null
      }
    }

    socket.on("disconnect", startPolling)
    socket.on("connect", stopPolling)

    return () => {
      socket.emit("leave", room)
      socket.off(`${room}:progress`, onProgress)
      socket.off(`${room}:completed`, onCompleted)
      socket.off(`${room}:failed`, onFailed)
      socket.off("disconnect", startPolling)
      socket.off("connect", stopPolling)
      stopPolling()
    }
  }, [backtestId, socket, queryClient])

  return state
}
