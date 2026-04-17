import { useState, useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useSocket } from "./useSocket"
import type { LLMCompletedEvent, LLMFailedEvent } from "../types"

interface LLMGenerationState {
  status: "idle" | "pending" | "completed" | "failed"
  strategyId: string | null
  error: string | null
}

/**
 * Listens to Socket.io events for LLM strategy generation progress.
 */
export function useLLMGeneration(jobId: string | null): LLMGenerationState {
  const socket = useSocket()
  const queryClient = useQueryClient()
  const [state, setState] = useState<LLMGenerationState>({
    status: "idle",
    strategyId: null,
    error: null,
  })

  useEffect(() => {
    if (!jobId) {
      setState({ status: "idle", strategyId: null, error: null })
      return
    }

    setState({ status: "pending", strategyId: null, error: null })

    const onCompleted = (event: LLMCompletedEvent) => {
      setState({ status: "completed", strategyId: event.strategyId, error: null })
      queryClient.invalidateQueries({ queryKey: ["strategies"] })
    }

    const onFailed = (event: LLMFailedEvent) => {
      setState({ status: "failed", strategyId: null, error: event.error })
    }

    socket.on(`llm:${jobId}:completed`, onCompleted)
    socket.on(`llm:${jobId}:failed`, onFailed)

    return () => {
      socket.off(`llm:${jobId}:completed`, onCompleted)
      socket.off(`llm:${jobId}:failed`, onFailed)
    }
  }, [jobId, socket, queryClient])

  return state
}
