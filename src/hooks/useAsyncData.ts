import { useCallback, useEffect, useState } from 'react';

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export function useAsyncData<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: unknown[] = [],
  enabled = true
) {
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    loading: enabled,
    error: null,
  });

  const execute = useCallback(
    async (signal?: AbortSignal) => {
      if (!enabled) {
        setState({ data: null, loading: false, error: null });
        return;
      }
      setState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const result = await fetcher(signal ?? new AbortController().signal);
        setState({ data: result, loading: false, error: null });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const message = err instanceof Error ? err.message : 'Unable to load transit data.';
        setState({ data: null, loading: false, error: message });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled, ...deps]
  );

  useEffect(() => {
    const controller = new AbortController();
    void execute(controller.signal);
    return () => controller.abort();
  }, [execute]);

  return {
    ...state,
    refetch: () => execute(),
  };
}
