export type QueuePriority = "high" | "low";

interface QueueTask<T> {
  key: string;
  priority: QueuePriority;
  run: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}

export interface QueueBackoffState {
  waitingMs: number;
  reason?: string;
}

export class RequestQueue {
  private readonly maxConcurrent: number;
  private active = 0;
  private readonly pending: QueueTask<unknown>[] = [];
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private backoffUntil = 0;
  private backoffState: QueueBackoffState | null = null;
  private listeners = new Set<(state: QueueBackoffState | null) => void>();

  constructor(maxConcurrent = 3) {
    this.maxConcurrent = maxConcurrent;
  }

  onBackoffChange(listener: (state: QueueBackoffState | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getBackoffState(): QueueBackoffState | null {
    return this.backoffState;
  }

  enqueue<T>(
    key: string,
    run: () => Promise<T>,
    priority: QueuePriority = "high",
  ): Promise<T> {
    const existing = this.inFlight.get(key);
    if (existing) return existing as Promise<T>;

    const promise = new Promise<T>((resolve, reject) => {
      this.pending.push({
        key,
        priority,
        run,
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      this.pending.sort((a, b) =>
        a.priority === b.priority ? 0 : a.priority === "high" ? -1 : 1,
      );
      void this.pump();
    });

    this.inFlight.set(key, promise);
    promise.finally(() => this.inFlight.delete(key));
    return promise;
  }

  private async pump(): Promise<void> {
    if (this.active >= this.maxConcurrent) return;

    const now = Date.now();
    if (now < this.backoffUntil) {
      const waitMs = this.backoffUntil - now;
      this.setBackoff({ waitingMs: waitMs, reason: "rate-limited" });
      setTimeout(() => {
        this.setBackoff(null);
        void this.pump();
      }, waitMs);
      return;
    }

    const task = this.pending.shift();
    if (!task) return;

    this.active++;
    try {
      const result = await task.run();
      task.resolve(result);
    } catch (error) {
      if (this.isRateLimited(error)) {
        const retryAfterMs = this.getRetryAfterMs(error);
        this.backoffUntil = Date.now() + retryAfterMs;
        this.pending.unshift(task);
        this.setBackoff({ waitingMs: retryAfterMs, reason: "rate-limited" });
        setTimeout(() => {
          this.setBackoff(null);
          void this.pump();
        }, retryAfterMs);
      } else {
        task.reject(error);
      }
    } finally {
      this.active--;
      void this.pump();
    }
  }

  private setBackoff(state: QueueBackoffState | null): void {
    this.backoffState = state;
    for (const listener of this.listeners) listener(state);
  }

  private isRateLimited(error: unknown): boolean {
    const status = (error as { status?: number })?.status;
    return status === 429 || status === 403;
  }

  private getRetryAfterMs(error: unknown): number {
    const headers = (error as { headers?: { get?: (k: string) => string | null } })
      ?.headers;
    const retryAfter = headers?.get?.("Retry-After");
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (!Number.isNaN(seconds)) return seconds * 1000;
    }
    return 2000 + Math.floor(Math.random() * 1000);
  }
}

export const requestQueue = new RequestQueue(3);
