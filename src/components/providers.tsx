"use client";

import * as React from "react";
import { SessionProvider } from "next-auth/react";
import { AppThemeProvider } from "@/components/theme/app-theme-provider";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { Toaster } from "sonner";

export function Providers({ children }: { readonly children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
          },
        },
      }),
  );

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        <AppThemeProvider>
          {children}
          <Toaster richColors position="top-center" />
        </AppThemeProvider>
      </QueryClientProvider>
    </SessionProvider>
  );
}
