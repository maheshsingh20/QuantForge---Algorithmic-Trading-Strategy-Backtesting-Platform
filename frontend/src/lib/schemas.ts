import { z } from "zod"

// ─── Auth Schemas ─────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
})

export const registerSchema = z
  .object({
    email: z.string().email("Invalid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })

// ─── Strategy Schema ──────────────────────────────────────────────────────────

export const strategyFormSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  description: z
    .string()
    .max(500, "Description too long")
    .optional()
    .default(""),
  symbol: z.string().min(1, "Symbol is required"),
  interval: z.enum(["1m", "5m", "15m", "1h", "4h", "1d"], {
    required_error: "Interval is required",
  }),
  type: z.enum(["code", "llm-generated", "hybrid"], {
    required_error: "Type is required",
  }),
  code: z.string().max(50000, "Code too long").optional().default(""),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  tags: z.array(z.string()).optional().default([]),
  definition: z
    .object({
      indicators: z.array(
        z.object({
          type: z.enum(["RSI", "SMA", "EMA", "BOLLINGER"]),
          params: z.record(z.number()),
          outputKey: z.string(),
        })
      ),
      entryConditions: z.array(
        z.object({
          field: z.string(),
          operator: z.string(),
          value: z.number(),
        })
      ),
      exitConditions: z.array(
        z.object({
          field: z.string(),
          operator: z.string(),
          value: z.number(),
        })
      ),
      riskManagement: z.object({
        positionSizePct: z
          .number()
          .gt(0, "Must be greater than 0")
          .lte(100, "Must be at most 100"),
        stopLossPct: z.number().gt(0).nullable(),
        takeProfitPct: z.number().gt(0).nullable(),
        maxOpenPositions: z.number().int().min(1),
      }),
    })
    .nullable()
    .optional(),
})

// ─── Backtest Config Schema ───────────────────────────────────────────────────

export const backtestConfigSchema = z
  .object({
    symbol: z.string().min(1, "Symbol is required"),
    interval: z.enum(["1m", "5m", "15m", "1h", "4h", "1d"], {
      required_error: "Interval is required",
    }),
    from: z.string().datetime({ message: "Invalid start date" }),
    to: z.string().datetime({ message: "Invalid end date" }),
    initialCapital: z
      .number()
      .positive("Initial capital must be positive"),
    commission: z
      .number()
      .min(0, "Commission cannot be negative")
      .max(10, "Commission too high"),
    slippage: z
      .number()
      .min(0, "Slippage cannot be negative")
      .max(5, "Slippage too high"),
  })
  .refine((d) => new Date(d.from) < new Date(d.to), {
    message: "Start date must be before end date",
    path: ["to"],
  })

// ─── LLM Prompt Schema ────────────────────────────────────────────────────────

export const llmPromptSchema = z.object({
  prompt: z
    .string()
    .min(10, "Prompt must be at least 10 characters")
    .max(2000, "Prompt too long")
    .refine((s) => s.trim().length >= 10, {
      message: "Prompt cannot be whitespace only",
    }),
})

// ─── Inferred Types ───────────────────────────────────────────────────────────

export type LoginFormValues = z.infer<typeof loginSchema>
export type RegisterFormValues = z.infer<typeof registerSchema>
export type StrategyFormValues = z.infer<typeof strategyFormSchema>
export type BacktestConfigValues = z.infer<typeof backtestConfigSchema>
export type LLMPromptValues = z.infer<typeof llmPromptSchema>
