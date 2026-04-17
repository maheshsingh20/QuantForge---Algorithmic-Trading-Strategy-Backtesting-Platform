/**
 * Format an ISO date string as "MMM dd, yyyy" (e.g. "Jan 01, 2024").
 */
export function formatDate(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  })
}

/**
 * Format a number as USD currency (e.g. "$1,234.56").
 */
export function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

/**
 * Format a number as a percentage string (e.g. "12.34%").
 * @param n - The numeric value (e.g. 12.34 for 12.34%)
 * @param decimals - Number of decimal places (default 2)
 */
export function formatPct(n: number, decimals = 2): string {
  return `${n.toFixed(decimals)}%`
}
