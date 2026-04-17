import { z } from 'zod';

const CANDLE_INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;

export const BacktestConfigSchema = z
  .object({
    symbol: z.string().min(1),
    interval: z.enum(CANDLE_INTERVALS),
    from: z.coerce.date(),
    to: z.coerce.date(),
    initialCapital: z.number().positive(),
    commission: z.number().min(0).max(100),
    slippage: z.number().min(0).max(100),
  })
  .refine((data) => data.from < data.to, {
    message: 'from must be before to',
    path: ['from'],
  });

export const CreateBacktestDtoSchema = z.object({
  strategyId: z.string().min(1),
  config: BacktestConfigSchema,
});

export type BacktestConfigDto = z.infer<typeof BacktestConfigSchema>;
export type CreateBacktestDto = z.infer<typeof CreateBacktestDtoSchema>;
