"use client";

import * as React from "react";
import { CHART_CSS_VARS } from "./chart-tokens";

export type ChartTokens = Readonly<{
  /** Resolved color for SVG attributes that require computed colors */
  primary: string;
  muted: string;
  grid: string;
  danger: string;
  success: string;
  warn: string;
  /** CSS var references for fills that support `var()` */
  varPrimary: string;
  varMuted: string;
  varGrid: string;
  varDanger: string;
  varSuccess: string;
  varWarn: string;
}>;

function readCssVar(name: string): string {
  if (typeof document === "undefined") return "";
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return raw.length > 0 ? raw : "";
}

const SSR_FALLBACK: ChartTokens = {
  primary: "#6366f1",
  muted: "#64748b",
  grid: "#e2e8f0",
  danger: "#dc2626",
  success: "#6366f1",
  warn: "#3730a3",
  varPrimary: `var(${CHART_CSS_VARS.primary})`,
  varMuted: `var(${CHART_CSS_VARS.mutedForeground})`,
  varGrid: `var(${CHART_CSS_VARS.border})`,
  varDanger: `var(${CHART_CSS_VARS.destructive})`,
  varSuccess: `var(${CHART_CSS_VARS.primary})`,
  varWarn: `var(${CHART_CSS_VARS.accentForeground})`,
};

function buildFromDocument(): ChartTokens {
  return {
    primary: readCssVar(CHART_CSS_VARS.primary) || readCssVar("--foreground"),
    muted: readCssVar(CHART_CSS_VARS.mutedForeground),
    grid: readCssVar(CHART_CSS_VARS.border),
    danger: readCssVar(CHART_CSS_VARS.destructive),
    success: readCssVar(CHART_CSS_VARS.primary),
    warn: readCssVar(CHART_CSS_VARS.accentForeground),
    varPrimary: `var(${CHART_CSS_VARS.primary})`,
    varMuted: `var(${CHART_CSS_VARS.mutedForeground})`,
    varGrid: `var(${CHART_CSS_VARS.border})`,
    varDanger: `var(${CHART_CSS_VARS.destructive})`,
    varSuccess: `var(${CHART_CSS_VARS.primary})`,
    varWarn: `var(${CHART_CSS_VARS.accentForeground})`,
  };
}

export function useChartTokens(): ChartTokens {
  return React.useMemo(() => {
    if (typeof document === "undefined") {
      return SSR_FALLBACK;
    }
    return buildFromDocument();
  }, []);
}
