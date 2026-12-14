import React, { useState, useMemo } from 'react';
import { FollowerUploader } from '../follower/FollowerUploader';
import { FollowerSummaryCards } from '../follower/FollowerSummaryCards';
import { FollowerDataTable } from '../follower/FollowerDataTable';
import { FollowerDownloadButton } from '../follower/FollowerDownloadButton';
import { CustomReorderModal } from '../CustomReorderModal';
import { FollowerParseResult } from '../../types/follower';
import { calculateFollowerSummary } from '../../utils/followerParser';
import { parseTikTokFollowerCSV } from '../../utils/tiktokParser';
import { ReorderMode, applyCustomOrder } from '../../utils/customReorder';
import { InstagramRecord } from '../../types/instagram';
import { Music2, Info } from 'lucide-react';

const PLATFORM = 'TikTok';
const FILE_PREFIX = 'tiktok_followers_clean';

export const TikTokSection: React.FC = () => {
  const [parseResult, setParseResult] = useState<FollowerParseResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Custom reorder state
  const [customOrderItems, setCustomOrderItems] = useState<string[]>([]);
  const [reorderMode, setReorderMode] = useState<ReorderMode>('username');
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);

  const handleFile = async (file: File) => {
    setIsLoading(true);
    setUploadError(null);
    try {
      const res = await parseTikTokFollowerCSV(file);
      setParseResult(res);
      setCustomOrderItems([]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses file CSV TikTok.';
      setUploadError(msg);
      setParseResult(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setParseResult(null);
    setUploadError(null);
    setCustomOrderItems([]);
    setIsReorderModalOpen(false);
  };

  // Records adapted to the generic shape used by the reorder helpers
  const modalRecords: InstagramRecord[] = useMemo(() => {
    if (!parseResult) return [];
    return parseResult.records.map((r) => ({
      id: r.id,
      username: r.username,
      videoLink: r.profileUrl,
      view: r.followersCount,
      like: r.followsCount,
      comment: null,
      share: null,
      bookmarks: null,
      raw: r.raw
    }));
  }, [parseResult]);

  // Reorder by TikTok profile link or username; unmatched rows stay at the bottom in original order
  const activeRecords = useMemo(() => {
    if (!parseResult) return [];
    if (customOrderItems.length === 0) return parseResult.records;

    const byId = new Map(parseResult.records.map((r) => [r.id, r]));
    return applyCustomOrder(modalRecords, customOrderItems, reorderMode).reordered.map(
      (m) => byId.get(m.id)!
    );
  }, [parseResult, modalRecords, customOrderItems, reorderMode]);

  const activeSummary = useMemo(() => calculateFollowerSummary(activeRecords), [activeRecords]);

  return (
    <div className="space-y-6">
      {/* Intro Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-950 text-white rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2 rounded-xl bg-cyan-400/15 text-cyan-300 border border-cyan-400/30">
            <Music2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-wide">TikTok Follower Parser</h2>
            <p className="text-xs text-cyan-100/80 mt-0.5">
              Ambil data follower TikTok dari file scraping. Baris non-TikTok otomatis diabaikan.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto text-xs text-cyan-100/90 bg-white/5 px-3 py-1.5 rounded-lg border border-white/10">
          <Info className="w-3.5 h-3.5 text-cyan-400" />
          <span>Kolom: Username, Followers, Following, Link Profil, Status</span>
        </div>
      </div>

      {/* Uploader */}
      <section aria-label="Upload Section">
        <FollowerUploader
          onFileSelected={handleFile}
          isLoading={isLoading}
          currentFileName={parseResult?.fileName}
          currentFileSize={parseResult?.fileSize}
          onReset={handleReset}
          platformLabel={PLATFORM}
        />

        {uploadError && (
          <div className="mt-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            <p className="font-semibold">Error memproses file</p>
            <p className="text-xs mt-1">{uploadError}</p>
          </div>
        )}
      </section>

      {/* Active Results */}
      {parseResult && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <section aria-label="Summary Section">
            <FollowerSummaryCards summary={activeSummary} />
          </section>

          <section aria-label="TikTok Follower Data Table Section">
            <FollowerDataTable
              records={activeRecords}
              platform={PLATFORM}
              onOpenReorderModal={() => setIsReorderModalOpen(true)}
              customOrderActive={customOrderItems.length > 0}
              customListCount={customOrderItems.length}
              onResetCustomOrder={() => setCustomOrderItems([])}
            />
          </section>

          <section aria-label="TikTok Follower Download Section">
            <FollowerDownloadButton
              records={activeRecords}
              onUploadAnother={handleReset}
              customOrderActive={customOrderItems.length > 0}
              platform={PLATFORM}
              filePrefix={FILE_PREFIX}
            />
          </section>
        </div>
      )}

      {/* Custom Reorder Modal */}
      {parseResult && (
        <CustomReorderModal
          isOpen={isReorderModalOpen}
          onClose={() => setIsReorderModalOpen(false)}
          records={modalRecords}
          activeItems={customOrderItems}
          activeMode={reorderMode}
          onApplyCustomOrder={(items, mode) => {
            setCustomOrderItems(items);
            setReorderMode(mode);
          }}
          platformLabel={PLATFORM}
          linkExample={`Contoh:\nhttps://www.tiktok.com/@vincariani\nhttps://www.tiktok.com/@Stftrnaa\nhttps://www.tiktok.com/@adeela.dhiela`}
        />
      )}
    </div>
  );
};
