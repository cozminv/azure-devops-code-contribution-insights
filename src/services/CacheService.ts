import * as SDK from "azure-devops-extension-sdk";
import {
  CommonServiceIds,
  IExtensionDataManager,
  IExtensionDataService,
} from "azure-devops-extension-api";
import {
  CacheEnvelope,
  isEnvelopeValid,
  wrapCachePayload,
} from "../models/cache";

const COLLECTION = "contribution-cache";

export class CacheService {
  private manager: IExtensionDataManager | null = null;

  async init(): Promise<void> {
    const extDataService = await SDK.getService<IExtensionDataService>(
      CommonServiceIds.ExtensionDataService,
    );
    const token = await SDK.getAccessToken();
    this.manager = await extDataService.getExtensionDataManager(
      SDK.getExtensionContext().id,
      token,
    );
  }

  private getManager(): IExtensionDataManager {
    if (!this.manager) {
      throw new Error("CacheService not initialized");
    }
    return this.manager;
  }

  async get<T>(
    key: string,
    filterFingerprint: string,
  ): Promise<CacheEnvelope<T> | null> {
    try {
      const raw = await this.getManager().getValue<CacheEnvelope<T>>(
        `${COLLECTION}/${key}`,
      );
      if (!isEnvelopeValid(raw, filterFingerprint)) return null;
      return raw;
    } catch {
      return null;
    }
  }

  async set<T>(
    key: string,
    payload: T,
    filterFingerprint: string,
    watermark?: string,
  ): Promise<void> {
    const envelope = wrapCachePayload(payload, filterFingerprint, watermark);
    await this.getManager().setValue(`${COLLECTION}/${key}`, envelope);
  }

  async delete(key: string): Promise<void> {
    try {
      await this.getManager().setValue(`${COLLECTION}/${key}`, null);
    } catch {
      // ignore missing keys
    }
  }
}

export const cacheService = new CacheService();
