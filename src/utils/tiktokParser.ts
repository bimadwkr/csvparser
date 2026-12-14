import Papa from 'papaparse';
import { FollowerRecord, FollowerParseResult } from '../types/follower';
import { cleanUsername } from './followerParser';

/**
 * Safely parse numeric string or null
 */
function parseCount(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s) return null;
  const num = Number(s.replace(/,/g, ''));
  return isNaN(num) ? null : num;
}

/**
 * Convert one raw TikTok scraper row into a FollowerRecord.
 * Only follower-related fields are taken: username, followers, following, profile URL.
 */
export function buildTikTokRecord(row: Record<string, string>, index: number): FollowerRecord {
  const username = cleanUsername(row['username'] || '');
  const profileUrl = (row['profileUrl'] || '').trim() || (username ? `https://www.tiktok.com/@${username}` : '');

  return {
    id: `tiktok-row-${index + 1}`,
    username,
    userFullName: '',
    followersCount: parseCount(row['followers']),
    followsCount: parseCount(row['following']),
    profilePic: '',
    profileUrl,
    userId: '',
    status: 'found',
    errorDescription: '',
    timestamp: (row['scrapedAt'] || '').trim(),
    raw: row
  };
}

/**
 * Parse TikTok follower scraper CSV (e.g. Apify social-media-followers-scraper output).
 * Keeps only rows whose platform is "tiktok" (when a platform column exists).
 */
export function parseTikTokFollowerCSV(file: File): Promise<FollowerParseResult> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.replace(/^﻿/, '').trim(),
      complete: (results) => {
        const headers = results.meta.fields || [];
        if (headers.length === 0) {
          reject(new Error('File CSV tidak memiliki header.'));
          return;
        }
        if (!headers.includes('username') || !headers.includes('followers')) {
          reject(new Error('Kolom "username" dan "followers" wajib ada di file CSV TikTok.'));
          return;
        }

        const rows = results.data.filter((row) => {
          if (!headers.includes('platform')) return true;
          return (row['platform'] || '').trim().toLowerCase() === 'tiktok';
        });

        if (rows.length === 0) {
          reject(new Error('Tidak ada data follower TikTok di file CSV ini.'));
          return;
        }

        const records = rows.map((row, idx) => buildTikTokRecord(row, idx));

        resolve({
          fileName: file.name,
          fileSize: file.size,
          records,
          totalRawRows: results.data.length
        });
      },
      error: (error) => {
        reject(error);
      }
    });
  });
}
