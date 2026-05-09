"use client";

import * as React from "react";

/** Matches former `next-themes` default so existing localStorage keeps working. */
const STORAGE_KEY = "theme";

export type ResolvedTheme = "light" | "dark";

type ThemeContextValue = Readonly<{
  theme: string;
  setTheme: (theme: string) => void;
  resolvedTheme: ResolvedTheme;
  themes: readonly string[];
}>;

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function systemPreference(): ResolvedTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function effectiveTheme(stored: string): ResolvedTheme {
  if (stored === "system") return systemPreference();
  return stored === "dark" ? "dark" : "light";
}

function applyToDocument(stored: string): void {
  const root = document.documentElement;
  const eff = effectiveTheme(stored);
  root.classList.remove("light", "dark");
  root.classList.add(eff);
  root.style.colorScheme = eff;
}

export function AppThemeProvider(props: {
  readonly children: React.ReactNode;
}): React.ReactElement {
  const [theme, setThemeState] = React.useState<string>(() => {
    if (typeof window === "undefined") return "system";
    try {
      return localStorage.getItem(STORAGE_KEY) ?? "system";
    } catch {
      return "system";
    }
  });

  const resolvedTheme = React.useMemo((): ResolvedTheme => {
    if (typeof window === "undefined") return "light";
    return effectiveTheme(theme);
  }, [theme]);

  React.useLayoutEffect(() => {
    applyToDocument(theme);
  }, [theme]);

  React.useLayoutEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (): void => {
      applyToDocument("system");
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  React.useLayoutEffect(() => {
    function onStorage(e: StorageEvent): void {
      if (e.key !== STORAGE_KEY || e.newValue == null) return;
      setThemeState(e.newValue);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = React.useCallback((next: string) => {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    applyToDocument(next);
  }, []);

  const value = React.useMemo(
    (): ThemeContextValue => ({
      theme,
      setTheme,
      resolvedTheme,
      themes: ["light", "dark", "system"],
    }),
    [theme, setTheme, resolvedTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{props.children}</ThemeContext.Provider>
  );
}

/** Same surface as `next-themes` for the pieces we use (toggle + class on `html`). */
export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within AppThemeProvider");
  }
  return ctx;
}
