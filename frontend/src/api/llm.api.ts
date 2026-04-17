import { api } from "./axios"

export const llmApi = {
  generate: (dto: { prompt: string }) =>
    api.post<{ jobId: string }>("/api/llm/generate", dto).then((r) => r.data),
}
