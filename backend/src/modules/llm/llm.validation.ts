import { z } from 'zod';

export const GenerateStrategyDtoSchema = z.object({
  prompt: z.string().min(10).max(2000),
});

export type GenerateStrategyDto = z.infer<typeof GenerateStrategyDtoSchema>;
