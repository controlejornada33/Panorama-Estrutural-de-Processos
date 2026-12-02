"use client";

import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ThemeProvider } from "next-themes";
import { AndroidBackButton } from "@/components/android-back-button";
import { IS_ANDROID_APP, shouldRetryRead } from "@/lib/api";

let browserQueryClient: QueryClient | undefined;

function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: shouldRetryRead } } });
}

function getQueryClient() {
  // Isolate server renders; keep a single client-side cache across renders.
  if (typeof window === "undefined") return createQueryClient();
  browserQueryClient ??= createQueryClient();
  return browserQueryClient;
}

export function Providers({ children }: { children: ReactNode }) {
  const queryClient = getQueryClient();

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      // O script inline só precisa rodar no HTML do servidor; no cliente vira
      // `text/plain` para o React não avisar sobre <script> renderizado.
      scriptProps={{
        type: typeof window === "undefined" ? "text/javascript" : "text/plain",
      }}
    >
      <QueryClientProvider client={queryClient}>
        {IS_ANDROID_APP ? <AndroidBackButton /> : null}
        {children}
        {process.env.NODE_ENV === "development" ? (
          <ReactQueryDevtools initialIsOpen={false} />
        ) : null}
      </QueryClientProvider>
    </ThemeProvider>
  );
}
