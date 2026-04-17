import { useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { strategyFormSchema, type StrategyFormValues } from "../../lib/schemas"
import { useStrategy, useCreateStrategy, useUpdateStrategy } from "../../hooks/useStrategies"
import { CodeEditor } from "../../components/ui/CodeEditor"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Textarea } from "../../components/ui/textarea"
import { Alert, AlertDescription } from "../../components/ui/alert"
import { Skeleton } from "../../components/ui/skeleton"

export function StrategyEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isEditing = !!id

  const { data: existing, isLoading } = useStrategy(id ?? "")
  const { mutate: createStrategy, isPending: isCreating, error: createError } = useCreateStrategy()
  const { mutate: updateStrategy, isPending: isUpdating, error: updateError } = useUpdateStrategy(id ?? "")

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<StrategyFormValues>({
    resolver: zodResolver(strategyFormSchema),
    defaultValues: {
      name: "",
      description: "",
      symbol: "",
      interval: "1h",
      type: "code",
      code: "",
      status: "draft",
      tags: [],
      definition: null,
    },
  })

  useEffect(() => {
    if (existing) {
      reset({
        name: existing.name,
        description: existing.description,
        symbol: existing.symbol,
        interval: existing.interval,
        type: existing.type,
        code: existing.code,
        status: existing.status,
        tags: existing.tags,
        definition: existing.definition,
      })
    }
  }, [existing, reset])

  const onSubmit = (data: StrategyFormValues) => {
    const payload = {
      name: data.name,
      description: data.description ?? "",
      symbol: data.symbol,
      interval: data.interval,
      type: data.type,
      code: data.code ?? "",
      status: data.status,
      tags: data.tags ?? [],
      definition: data.definition ?? null,
    }

    if (isEditing) {
      updateStrategy(payload, {
        onSuccess: () => navigate(`/app/strategies/${id}`),
      })
    } else {
      createStrategy(payload, {
        onSuccess: (s) => navigate(`/app/strategies/${s._id}`),
      })
    }
  }

  const error = createError ?? updateError
  const isPending = isCreating || isUpdating

  if (isEditing && isLoading) {
    return (
      <div className="space-y-4 max-w-2xl">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">
        {isEditing ? "Edit Strategy" : "New Strategy"}
      </h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              {(error.response?.data as { message?: string })?.message ??
                "Failed to save strategy"}
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" placeholder="My Strategy" {...register("name")} />
            {errors.name && (
              <p className="text-xs text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Optional description…"
              rows={2}
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs text-red-600">{errors.description.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="symbol">Symbol</Label>
            <Input id="symbol" placeholder="BTCUSDT" {...register("symbol")} />
            {errors.symbol && (
              <p className="text-xs text-red-600">{errors.symbol.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="interval">Interval</Label>
            <select
              id="interval"
              className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm"
              {...register("interval")}
            >
              {["1m", "5m", "15m", "1h", "4h", "1d"].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="type">Type</Label>
            <select
              id="type"
              className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm"
              {...register("type")}
            >
              <option value="code">Code</option>
              <option value="llm-generated">LLM Generated</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <select
              id="status"
              className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm"
              {...register("status")}
            >
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Strategy Code</Label>
          <Controller
            name="code"
            control={control}
            render={({ field }) => (
              <CodeEditor
                value={field.value ?? ""}
                onChange={field.onChange}
                language="javascript"
                height="400px"
              />
            )}
          />
          {errors.code && (
            <p className="text-xs text-red-600">{errors.code.message}</p>
          )}
        </div>

        <div className="flex gap-3">
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving…" : isEditing ? "Save Changes" : "Create Strategy"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(-1)}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}
