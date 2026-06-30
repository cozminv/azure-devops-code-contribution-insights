export const CACHE_SCHEMA_VERSION = 1;

export interface CacheEnvelope<T> {
  cacheSchemaVersion: number;
  extensionVersion: string;
  generatedAt: string;
  filterFingerprint: string;
  watermark?: string;
  payload: T;
}

declare const __EXTENSION_VERSION__: string;

export function getExtensionVersion(): string {
  return typeof __EXTENSION_VERSION__ !== "undefined"
    ? __EXTENSION_VERSION__
    : "0.0.0";
}

export function buildFilterFingerprint(parts: Record<string, string>): string {
  return Object.keys(parts)
    .sort()
    .map((k) => `${k}=${parts[k]}`)
    .join("|");
}

export function wrapCachePayload<T>(
  payload: T,
  filterFingerprint: string,
  watermark?: string,
): CacheEnvelope<T> {
  return {
    cacheSchemaVersion: CACHE_SCHEMA_VERSION,
    extensionVersion: getExtensionVersion(),
    generatedAt: new Date().toISOString(),
    filterFingerprint,
    watermark,
    payload,
  };
}

export function isEnvelopeValid<T>(
  envelope: CacheEnvelope<T> | null | undefined,
  filterFingerprint: string,
): envelope is CacheEnvelope<T> {
  if (!envelope) return false;
  if (envelope.cacheSchemaVersion !== CACHE_SCHEMA_VERSION) return false;
  if (envelope.filterFingerprint !== filterFingerprint) return false;

  const [envMajor, envMinor] = parseVersion(envelope.extensionVersion);
  const [curMajor, curMinor] = parseVersion(getExtensionVersion());
  if (envMajor !== curMajor || envMinor !== curMinor) return false;

  return true;
}

function parseVersion(v: string): [number, number] {
  const [major = "0", minor = "0"] = v.split(".");
  return [Number(major), Number(minor)];
}
