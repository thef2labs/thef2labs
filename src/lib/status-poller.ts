type Options<T> = {
  read: (signal: AbortSignal, manual: boolean) => Promise<T>;
  receive: (value: T) => boolean;
  failure: () => void;
  exhausted?: () => void;
  intervalMs?: number;
  timeoutMs?: number;
  maxAttempts?: number;
};

/** Read-only polling: one request at a time, with cancellation and error backoff. */
export function createStatusPoller<T>({ read, receive, failure, exhausted, intervalMs = 5000, timeoutMs = 20000, maxAttempts = 15 }: Options<T>) {
  let stopped = false, attempts = 0, failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | undefined;
  let pending: Promise<void> | null = null;
  const check = (manual = true): Promise<void> => {
    if (stopped) return Promise.resolve();
    if (pending) return pending;
    clearTimeout(timer);
    attempts++;
    controller = new AbortController();
    const activeController = controller;
    let keepPolling = true;
    const timedOut = new Promise<never>((_, reject) => {
      deadline = setTimeout(() => { controller?.abort(); reject(new Error("Status check timed out.")); }, timeoutMs);
    });
    pending = (async () => {
      try {
        const value = await Promise.race([Promise.resolve().then(() => read(activeController.signal, manual)), timedOut]);
        if (!stopped) { failures = 0; keepPolling = receive(value); }
      } catch {
        if (!stopped) { failures++; failure(); }
      } finally {
        clearTimeout(deadline); controller = undefined; pending = null;
        if (!stopped && keepPolling) {
          if (attempts < maxAttempts) timer = setTimeout(() => { void check(false); }, Math.min(30000, intervalMs * 2 ** failures));
          else exhausted?.();
        }
      }
    })();
    return pending;
  };
  timer = setTimeout(() => { void check(false); }, intervalMs);
  return { check, stop() { stopped = true; clearTimeout(timer); clearTimeout(deadline); controller?.abort(); } };
}
