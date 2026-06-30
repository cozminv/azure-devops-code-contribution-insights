import { ContributionFilter } from "../data/contracts";

const HASH_PREFIX = "filter=";

export function serializeFilter(filter: ContributionFilter): string {
  return HASH_PREFIX + encodeURIComponent(JSON.stringify(filter));
}

export function parseFilterFromHash(
  hash: string,
  fallback: ContributionFilter,
): ContributionFilter {
  if (!hash.startsWith(HASH_PREFIX)) return fallback;
  try {
    const json = decodeURIComponent(hash.slice(HASH_PREFIX.length));
    const parsed = JSON.parse(json) as ContributionFilter;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function setFilterHash(filter: ContributionFilter): void {
  const hash = serializeFilter(filter);
  if (window.location.hash !== hash) {
    window.location.hash = hash;
  }
}
