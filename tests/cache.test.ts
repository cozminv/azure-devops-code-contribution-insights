import { describe, expect, it } from "vitest";
import {
  CACHE_SCHEMA_VERSION,
  buildFilterFingerprint,
  isEnvelopeValid,
  wrapCachePayload,
} from "../src/models/cache";

describe("cache envelope", () => {
  it("wraps payload with schema version", () => {
    const env = wrapCachePayload({ count: 1 }, "fp=test");
    expect(env.cacheSchemaVersion).toBe(CACHE_SCHEMA_VERSION);
    expect(env.filterFingerprint).toBe("fp=test");
    expect(env.payload).toEqual({ count: 1 });
  });

  it("rejects mismatched fingerprint", () => {
    const env = wrapCachePayload({}, "a=1");
    expect(isEnvelopeValid(env, "b=2")).toBe(false);
    expect(isEnvelopeValid(env, "a=1")).toBe(true);
  });

  it("builds stable fingerprints", () => {
    const fp = buildFilterFingerprint({ org: "x", project: "y" });
    expect(fp).toBe("org=x|project=y");
  });
});
