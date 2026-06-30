import * as SDK from "azure-devops-extension-sdk";

const REFRESH_INTERVAL_MS = 4 * 60 * 1000;

export class TokenManager {
  private token: string | null = null;
  private fetchedAt = 0;
  private cycleStartedAt = 0;

  beginCollectionCycle(): void {
    this.cycleStartedAt = Date.now();
  }

  async getAccessToken(): Promise<string> {
    const now = Date.now();
    const cycleAge = now - this.cycleStartedAt;
    const tokenAge = now - this.fetchedAt;

    if (
      !this.token ||
      tokenAge > REFRESH_INTERVAL_MS ||
      (this.cycleStartedAt > 0 && cycleAge > REFRESH_INTERVAL_MS)
    ) {
      this.token = await SDK.getAccessToken();
      this.fetchedAt = now;
    }

    return this.token;
  }
}

export const tokenManager = new TokenManager();
