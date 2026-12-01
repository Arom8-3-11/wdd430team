"use client";

import { useCallback, useEffect, useState } from "react";
import type { PageMeta } from "@/lib/api-response";
import { apiFetch, errorMessage } from "@/lib/client/api";

export type ApiState<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "success";
      data: T;
      meta?: PageMeta;
      loadedAt: number;
      refreshing: boolean;
    };

/**
 * GET `path` on mount and whenever it changes. While a new page loads, the
 * previous data stays visible (`refreshing`) so lists don't flash empty.
 * Pass `null` to skip fetching.
 */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<ApiState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();

    // Mark the load as in flight without discarding what is on screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((current) =>
      current.status === "success"
        ? { ...current, refreshing: true }
        : { status: "loading" },
    );

    apiFetch<T>(path, { signal: controller.signal })
      .then(({ data, meta }) => {
        setState({
          status: "success",
          data,
          meta,
          loadedAt: Date.now(),
          refreshing: false,
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", message: errorMessage(error) });
      });

    return () => controller.abort();
  }, [path, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { state, reload };
}

/** Debounces a fast-changing value such as a search box. */
export function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}
