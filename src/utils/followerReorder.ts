import { FollowerRecord } from '../types/follower';
import { ReorderMode, extractInstagramIdentifier, reorderByCustomList } from './customReorder';

function followerKeys(record: FollowerRecord, mode: ReorderMode): string[] {
  if (mode === 'link') {
    return [extractInstagramIdentifier(record.profileUrl).toLowerCase()];
  }
  return [record.username.trim().replace(/^@+/, '').toLowerCase()];
}

/** Username from a profile link such as https://www.tiktok.com/@name, or empty */
function usernameFromLink(item: string): string {
  const match = item.match(/@([A-Za-z0-9._]+)/);
  return match ? match[1] : '';
}

function emptyFollowerRecord(item: string, mode: ReorderMode, index: number): FollowerRecord {
  const isLink = mode === 'link';
  return {
    id: `custom-missing-${index}`,
    username: isLink ? usernameFromLink(item) : item.trim().replace(/^@+/, ''),
    userFullName: '',
    followersCount: 0,
    followsCount: 0,
    profilePic: '',
    profileUrl: isLink ? item.trim() : '',
    userId: '',
    status: 'found',
    errorDescription: '',
    timestamp: '',
    raw: {}
  };
}

/**
 * Reorder follower records so the output follows the custom list exactly.
 * List items with no matching record become rows with 0 followers / 0 following.
 * Records not in the list stay at the bottom in original order.
 */
export function reorderFollowerRecords(
  records: FollowerRecord[],
  items: string[],
  mode: ReorderMode
): FollowerRecord[] {
  if (items.length === 0) return records;
  return reorderByCustomList(
    records,
    items,
    mode,
    followerKeys,
    (item, index) => emptyFollowerRecord(item, mode, index)
  ).reordered;
}
