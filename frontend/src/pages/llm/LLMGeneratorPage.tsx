import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate } from "react-router-dom"
import { useMutation } from "@tanstack/react-query"
import { Sparkles, CheckCircle, XCircle, Loader2 } from "lucide-react"
import { llmPromptSchema, type LLMPromptValues } from "../../lib/schemas"
import { llmApi } from "../../api/llm.api"
import { useLLMGeneration } from "../../hooks/useLLMGeneration"
import { Button } from "../../components/ui/button"
import { Textarea } from "../../components/ui/textarea"
import { Label } from "../../components/ui/label"
import { Alert, AlertDescription } from "../../components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"

export function LLMGeneratorPage() {
  const navigate = useNavigate()
  const [jobId, setJobId] = useState<string | null>(null)
  const { status, strategyId, error: genError } = useLLMGeneration(jobId)

  const { mutate: generate, isPending, error: mutationError } = useMutation({
    mutationFn: (dto: { prompt: string }) => llmApi.generate(dto),
    onSuccess: ({ jobId: id }) => {
      setJobId(id)
    },
  })

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LLMPromptValues>({
    resolver: zodResolver(llmPromptSchema),
  })

  const onSubmit = (data: LLMPromptValues) => {
    setJobId(null)
    generate({ prompt: data.prompt })
  }

  const isLoading = isPending || status === "pending"

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Sparkles className="w-6 h-6 text-purple-600" />
        <h1 className="text-2xl font-bold text-gray-900">LLM Strategy Generator</h1>
      </div>

      <p className="text-gray-500">
        Describe your trading strategy in plain English and let AI generate the
        code for you.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Describe Your Strategy</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {mutationError && (
              <Alert variant="destructive">
                <AlertDescription>
                  {(mutationError as { response?: { data?: { message?: string } } })
                    ?.response?.data?.message ?? "Failed to start generation"}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="prompt">Strategy Description</Label>
              <Textarea
                id="prompt"
                rows={6}
                placeholder="e.g. Buy when RSI crosses below 30 and sell when it crosses above 70. Use a 2% stop loss and 5% take profit. Trade BTCUSDT on the 1h timeframe."
                disabled={isLoading}
                {...register("prompt")}
              />
              {errors.prompt && (
                <p className="text-xs text-red-600">{errors.prompt.message}</p>
              )}
            </div>

            <Button type="submit" disabled={isLoading} className="w-full">
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Strategy
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Generation status */}
      {status === "pending" && (
        <Card>
          <CardContent className="pt-6 flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
            <p className="text-gray-600">Generating your strategy…</p>
          </CardContent>
        </Card>
      )}

      {status === "completed" && strategyId && (
        <Card>
          <CardContent className="pt-6 space-y-3">
            <div className="flex items-center gap-2 text-green-700">
              <CheckCircle className="w-5 h-5" />
              <p className="font-medium">Strategy generated successfully!</p>
            </div>
            <Button onClick={() => navigate(`/app/strategies/${strategyId}`)}>
              View Strategy
            </Button>
          </CardContent>
        </Card>
      )}

      {status === "failed" && (
        <Card>
          <CardContent className="pt-6 space-y-3">
            <div className="flex items-center gap-2 text-red-700">
              <XCircle className="w-5 h-5" />
              <p className="font-medium">Generation failed</p>
            </div>
            {genError && (
              <p className="text-sm text-gray-500">{genError}</p>
            )}
            <Button
              variant="outline"
              onClick={() => setJobId(null)}
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
