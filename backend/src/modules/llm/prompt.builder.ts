const STRATEGY_SCHEMA = `{
  "indicators": [
    { "type": "RSI" | "SMA" | "EMA" | "BOLLINGER", "params": { "period": number }, "outputKey": string }
  ],
  "entryConditions": [
    { "field": string, "operator": "<" | ">" | "<=" | ">=" | "==" | "!=", "value": number }
  ],
  "exitConditions": [
    { "field": string, "operator": "<" | ">" | "<=" | ">=" | "==" | "!=", "value": number }
  ],
  "riskManagement": {
    "positionSizePct": number (0-100),
    "stopLossPct": number | null,
    "takeProfitPct": number | null,
    "maxOpenPositions": number
  }
}`;

export function buildStrategyPrompt(userPrompt: string): string {
  return `You are an expert algorithmic trading strategy designer.

The user wants to create a trading strategy with the following description:
"${userPrompt}"

Generate a complete trading strategy definition as a JSON object that strictly follows this schema:
${STRATEGY_SCHEMA}

Rules:
- Return ONLY valid JSON, no markdown, no explanation
- indicators: list all technical indicators needed
- entryConditions: conditions that trigger a BUY signal (reference indicator outputKeys as field names)
- exitConditions: conditions that trigger a SELL signal
- riskManagement: sensible risk parameters based on the strategy description
- positionSizePct must be between 1 and 100
- stopLossPct and takeProfitPct must be positive numbers or null

Respond with only the JSON object:`;
}
