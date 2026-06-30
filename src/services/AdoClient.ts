import { requestQueue } from "./RequestQueue";
import { tokenManager } from "./TokenManager";

export interface FetchJsonOptions {
  priority?: "high" | "low";
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

export class AdoClient {
  constructor(private readonly baseUrl: string) {}

  async fetchJson<T>(path: string, options: FetchJsonOptions = {}): Promise<T> {
    const url = path.startsWith("http") ? path : `${this.baseUrl}${path}`;
    const key = `${options.method ?? "GET"} ${url}`;

    return requestQueue.enqueue(
      key,
      async () => {
        const token = await tokenManager.getAccessToken();
        const response = await fetch(url, {
          method: options.method ?? "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            ...options.headers,
          },
          body: options.body ? JSON.stringify(options.body) : undefined,
        });

        if (!response.ok) {
          const error = new Error(`HTTP ${response.status}: ${url}`) as Error & {
            status: number;
            headers: Headers;
          };
          error.status = response.status;
          error.headers = response.headers;
          throw error;
        }

        if (response.status === 204) return undefined as T;
        return (await response.json()) as T;
      },
      options.priority ?? "high",
    );
  }
}

export function createAdoClient(collectionUri: string): AdoClient {
  const base = collectionUri.endsWith("/") ? collectionUri : `${collectionUri}/`;
  return new AdoClient(base);
}
