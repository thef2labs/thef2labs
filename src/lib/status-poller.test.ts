import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createStatusPoller } from "./status-poller";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("shares in-flight checks, then schedules the next read after completion", async () => {
  let release!: (value: string) => void;
  const read = vi.fn().mockImplementationOnce(() => new Promise<string>(resolve => { release = resolve; })).mockResolvedValue("pending");
  const receive = vi.fn().mockReturnValue(true);
  const poller = createStatusPoller({ read, receive, failure: vi.fn() });
  await vi.advanceTimersByTimeAsync(5000);
  const first = poller.check(), second = poller.check();
  expect(first).toBe(second);
  await vi.advanceTimersByTimeAsync(10000);
  expect(read).toHaveBeenCalledTimes(1);
  release("pending"); await first;
  await vi.advanceTimersByTimeAsync(5000);
  expect(read).toHaveBeenCalledTimes(2);
  expect(read.mock.calls[0][1]).toBe(false);
  poller.stop();
});
it("backs off after network errors without declaring a payment outcome", async () => {
  const read = vi.fn().mockRejectedValue(new Error("network")), receive = vi.fn(), failure = vi.fn();
  const poller = createStatusPoller({ read, receive, failure, intervalMs: 1000 });
  await vi.advanceTimersByTimeAsync(1000); expect(read).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1999); expect(read).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1); expect(read).toHaveBeenCalledTimes(2);
  expect(receive).not.toHaveBeenCalled(); expect(failure).toHaveBeenCalledTimes(2);
  poller.stop();
});
it("cancels a stalled read and stops callbacks after unmount", async () => {
  const signals: AbortSignal[] = [];
  const read = vi.fn((signal: AbortSignal) => { signals.push(signal); return new Promise<never>((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")))); });
  const failure = vi.fn();
  const poller = createStatusPoller({ read, receive: () => true, failure, intervalMs: 1000, timeoutMs: 2000 });
  await vi.advanceTimersByTimeAsync(3000);
  expect(signals[0].aborted).toBe(true); expect(failure).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(2000); expect(read).toHaveBeenCalledTimes(2);
  poller.stop(); await vi.advanceTimersByTimeAsync(30000);
  expect(signals[1].aborted).toBe(true); expect(failure).toHaveBeenCalledOnce();
});
it("stops automatic checks at a terminal state, and allows manual recovery after the attempt limit", async () => {
  const read = vi.fn().mockResolvedValue("pending"), exhausted = vi.fn();
  const poller = createStatusPoller({ read, receive: () => true, failure: vi.fn(), exhausted, intervalMs: 1000, maxAttempts: 1 });
  await vi.advanceTimersByTimeAsync(1000); expect(exhausted).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(10000); expect(read).toHaveBeenCalledOnce();
  await poller.check(); expect(read).toHaveBeenCalledTimes(2); expect(read.mock.calls[1][1]).toBe(true);
  poller.stop();
  const terminal = vi.fn().mockResolvedValue("paid");
  const done = createStatusPoller({ read: terminal, receive: () => false, failure: vi.fn(), intervalMs: 1000 });
  await vi.advanceTimersByTimeAsync(10000); expect(terminal).toHaveBeenCalledOnce(); done.stop();
});
