/**
 * Returns the number of whole days between two dates.
 */
export function daysBetween(from: Date, to: Date): number {
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.abs(to.getTime() - from.getTime()) / msPerDay;
}

/**
 * Returns the arithmetic mean of an array of numbers.
 * Returns NaN for an empty array.
 */
export function mean(arr: number[]): number {
  if (arr.length === 0) return NaN;
  return arr.reduce((sum, v) => sum + v, 0) / arr.length;
}

/**
 * Returns the population standard deviation of an array of numbers.
 * Returns NaN for an empty array or single-element array with zero variance.
 */
export function stddev(arr: number[]): number {
  if (arr.length === 0) return NaN;
  const m = mean(arr);
  const variance = arr.reduce((sum, v) => sum + Math.pow(v - m, 2), 0) / arr.length;
  return Math.sqrt(variance);
}

/**
 * Extracts the first complete JSON object `{...}` from a string.
 * Handles nested objects by tracking brace depth.
 * Throws if no valid JSON object is found.
 */
export function extractFirstJsonObject(str: string): string {
  let depth = 0;
  let start = -1;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0 && start !== -1) {
        return str.slice(start, i + 1);
      }
    }
  }

  throw new Error('No JSON object found in string');
}
