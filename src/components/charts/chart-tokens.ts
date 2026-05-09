/**
 * Semantic CSS custom properties for charts.
 * Charts consume these via `useChartTokens()` so colors follow light/dark theme.
 */
export const CHART_CSS_VARS = {
  primary: "--primary",
  mutedForeground: "--muted-foreground",
  border: "--border",
  destructive: "--destructive",
  accent: "--accent",
  accentForeground: "--accent-foreground",
  secondary: "--secondary",
} as const;

export type ChartCssVars = typeof CHART_CSS_VARS;
