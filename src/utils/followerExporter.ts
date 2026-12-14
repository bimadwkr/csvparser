import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { FollowerRecord } from '../types/follower';
import { formatDateISO } from './formatters';

export const FOLLOWER_EXPORT_COLUMNS = [
  'Username Instagram',
  'Full Name',
  'Followers',
  'Following',
  'Profile URL',
  'Status',
  'Error Description'
] as const;

export interface FollowerExportOptions {
  /** Platform label used in the username column header, e.g. "Instagram" or "TikTok" */
  platform?: string;
  /** Filename prefix without date/extension, e.g. "tiktok_followers_clean" */
  filePrefix?: string;
}

function getExportColumns(platform: string): string[] {
  return FOLLOWER_EXPORT_COLUMNS.map((col) =>
    col === 'Username Instagram' ? `Username ${platform}` : col
  );
}

function formatRecordsForExport(records: FollowerRecord[], platform: string) {
  const usernameCol = `Username ${platform}`;
  return records.map((record) => ({
    [usernameCol]: record.username,
    'Full Name': record.userFullName || '',
    'Followers': record.followersCount !== null ? record.followersCount : '',
    'Following': record.followsCount !== null ? record.followsCount : '',
    'Profile URL': record.profileUrl || '',
    'Status': record.status === 'found' ? 'Active' : 'Not Found',
    'Error Description': record.errorDescription || ''
  }));
}

/**
 * Generate CSV for Follower data with UTF-8 BOM
 */
export function generateFollowerCSV(records: FollowerRecord[], options: FollowerExportOptions = {}): string {
  const platform = options.platform ?? 'Instagram';
  const columns = getExportColumns(platform);
  const rows = formatRecordsForExport(records, platform);

  const csvBody = Papa.unparse(rows, {
    columns,
    quotes: false,
    header: true,
    newline: '\r\n'
  });

  return '﻿' + csvBody;
}

/**
 * Download CSV for Follower data
 */
export function downloadFollowerCSV(records: FollowerRecord[], customFilename?: string, options: FollowerExportOptions = {}): void {
  const csvContent = generateFollowerCSV(records, options);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const prefix = options.filePrefix ?? 'instagram_followers_clean';
  const dateStr = formatDateISO();
  const filename = customFilename || `${prefix}_${dateStr}.csv`;

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Download Excel (.xlsx) for Follower data
 */
export function downloadFollowerExcel(records: FollowerRecord[], customFilename?: string, options: FollowerExportOptions = {}): void {
  const platform = options.platform ?? 'Instagram';
  const data = formatRecordsForExport(records, platform);

  const worksheet = XLSX.utils.json_to_sheet(data, {
    header: getExportColumns(platform)
  });

  // Set column widths
  worksheet['!cols'] = [
    { wch: 22 }, // Username
    { wch: 28 }, // Full Name
    { wch: 14 }, // Followers
    { wch: 14 }, // Following
    { wch: 45 }, // Profile URL
    { wch: 12 }, // Status
    { wch: 26 }  // Error Description
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Follower Data');

  const prefix = options.filePrefix ?? 'instagram_followers_clean';
  const dateStr = formatDateISO();
  const filename = customFilename || `${prefix}_${dateStr}.xlsx`;

  XLSX.writeFile(workbook, filename);
}
