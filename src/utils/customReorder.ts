import { InstagramRecord } from '../types/instagram';

export type ReorderMode = 'link' | 'username';

/**
 * Clean and parse custom items (links or usernames) from user text input
 */
export function parseCustomInputList(rawText: string): string[] {
  if (!rawText.trim()) return [];

  const rawItems = rawText.split(/[\r\n,]+/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawItems) {
    const cleaned = item.trim();
    if (cleaned.length > 0) {
      const lower = cleaned.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        result.push(cleaned);
      }
    }
  }

  return result;
}

/**
 * Extract a robust Instagram post identifier from a URL or shortcode:
 * Handles:
 * - https://www.instagram.com/reel/DfKmPuASMEU/?igsh=123
 * - https://www.instagram.com/p/DfKmPuASMEU/
 * - instagram.com/reel/DfKmPuASMEU
 * - DfKmPuASMEU (standalone shortcode)
 * - Raw CDN URL (fallback)
 */
export function extractInstagramIdentifier(val: string): string {
  if (!val) return '';
  const s = String(val).trim();

  // Match /reel/CODE, /p/CODE, /tv/CODE
  const igMatch = s.match(/instagram\.com\/(?:reel|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (igMatch) {
    return igMatch[1];
  }

  // Standalone shortcode (typically 8-15 characters)
  if (/^[A-Za-z0-9_-]{5,25}$/.test(s)) {
    return s;
  }

  // Fallback: clean URL without query parameters, protocol, www, trailing slashes
  return s
    .split('?')[0]
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

/**
 * Extract unique Instagram video links from existing parsed records
 */
export function getUniqueLinksFromRecords(records: InstagramRecord[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const r of records) {
    const link = r.videoLink.trim();
    if (link) {
      const id = extractInstagramIdentifier(link);
      if (id && !seen.has(id.toLowerCase())) {
        seen.add(id.toLowerCase());
        list.push(link);
      }
    }
  }
  return list;
}

/**
 * Extract unique usernames from existing parsed records
 */
export function getUniqueUsernamesFromRecords(records: InstagramRecord[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const r of records) {
    const cleaned = r.username.trim().replace(/^@+/, '');
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      list.push(cleaned);
    }
  }
  return list;
}

export interface ReorderResult {
  reordered: InstagramRecord[];
  matchedItems: string[];
  unmatchedItems: string[];
}

/**
 * Normalized lookup key for one custom list item in the given mode
 */
export function customItemKey(item: string, mode: ReorderMode): string {
  return mode === 'link'
    ? extractInstagramIdentifier(item).toLowerCase()
    : item.trim().replace(/^@+/, '').toLowerCase();
}

export interface CustomOrderResult<T> {
  reordered: T[];
  matchedItems: string[];
  unmatchedItems: string[];
}

/**
 * Generic reorder that follows the custom list exactly:
 * - each list item, in input order, emits its matching record(s) in original CSV order
 * - a list item with no match emits makeMissing(item, index) (a row filled with zeros)
 * - records not in the list keep their original order at the bottom
 */
export function reorderByCustomList<T>(
  records: T[],
  items: string[],
  mode: ReorderMode,
  keysOf: (record: T, mode: ReorderMode) => string[],
  makeMissing: (item: string, index: number) => T
): CustomOrderResult<T> {
  const recordsByKey = new Map<string, number[]>();
  records.forEach((record, idx) => {
    for (const key of new Set(keysOf(record, mode))) {
      if (!key) continue;
      const list = recordsByKey.get(key);
      if (list) {
        list.push(idx);
      } else {
        recordsByKey.set(key, [idx]);
      }
    }
  });

  const emitted = new Set<number>();
  const seenKeys = new Set<string>();
  const reordered: T[] = [];
  const matchedItems: string[] = [];
  const unmatchedItems: string[] = [];

  items.forEach((item, index) => {
    const key = customItemKey(item, mode);
    if (!key || seenKeys.has(key)) return;
    seenKeys.add(key);

    const matches = (recordsByKey.get(key) ?? []).filter((i) => !emitted.has(i));
    if (matches.length > 0) {
      for (const i of matches) {
        emitted.add(i);
        reordered.push(records[i]);
      }
      matchedItems.push(item);
    } else {
      reordered.push(makeMissing(item, index));
      unmatchedItems.push(item);
    }
  });

  records.forEach((record, idx) => {
    if (!emitted.has(idx)) reordered.push(record);
  });

  return { reordered, matchedItems, unmatchedItems };
}

function instagramKeys(record: InstagramRecord, mode: ReorderMode): string[] {
  if (mode === 'link') {
    const keys = [extractInstagramIdentifier(record.videoLink).toLowerCase()];
    // Raw shortcode column as backup
    if (record.raw['code']) {
      keys.push(extractInstagramIdentifier(record.raw['code']).toLowerCase());
    }
    return keys;
  }
  return [record.username.trim().replace(/^@+/, '').toLowerCase()];
}

function emptyInstagramRecord(item: string, mode: ReorderMode, index: number): InstagramRecord {
  return {
    id: `custom-missing-${index}`,
    username: mode === 'username' ? item.trim().replace(/^@+/, '') : '',
    videoLink: mode === 'link' ? item.trim() : '',
    view: 0,
    like: 0,
    comment: 0,
    share: 0,
    bookmarks: 0,
    raw: {}
  };
}

/**
 * Reorder records based on custom Instagram links or usernames.
 * Output follows the input list exactly; list items missing from the data become zero rows.
 */
export function applyCustomOrder(
  records: InstagramRecord[],
  items: string[],
  mode: ReorderMode
): ReorderResult {
  if (items.length === 0) {
    return {
      reordered: records,
      matchedItems: [],
      unmatchedItems: []
    };
  }

  return reorderByCustomList(
    records,
    items,
    mode,
    instagramKeys,
    (item, index) => emptyInstagramRecord(item, mode, index)
  );
}

// Backward compatibility alias
export const parseCustomUsernameList = parseCustomInputList;
export const applyCustomUsernameOrder = (records: InstagramRecord[], usernames: string[]) =>
  applyCustomOrder(records, usernames, 'username');
