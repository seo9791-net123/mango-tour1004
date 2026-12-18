import React, { useRef, useState } from 'react';
import { Camera, Loader2, RefreshCw, Trash2, X } from 'lucide-react';
import {
  PhotoSectionLayoutType,
  PhotoSectionSlot,
  PostContentBlock,
} from '../types';
import { compressAndUploadSingleBlogImage } from '../utils/imageCompressor';
import { getFreshImageUrl, withImageVersion } from '../utils/imageUtils';
import { appAlert } from '../services/dialogService';

const makeSlotId = (idx: number) =>
  `slot-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;

export const createDefaultPhotoSectionBlock = (
  layout: PhotoSectionLayoutType
): PostContentBlock => {
  const id = `photoSection-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (layout === 'two-col') {
    return {
      id,
      type: 'photoSection',
      layout: 'two-col',
      categoryLabel: '골프장 소개',
      sectionTitle: '',
      description: '',
      slots: [
        { id: makeSlotId(0), url: '' },
        { id: makeSlotId(1), url: '' },
      ],
    };
  }

  if (layout === 'bento-3') {
    return {
      id,
      type: 'photoSection',
      layout: 'bento-3',
      categoryLabel: '숙소 · 레스토랑',
      sectionTitle: '',
      description: '',
      slots: [
        { id: makeSlotId(0), url: '' },
        { id: makeSlotId(1), url: '' },
        { id: makeSlotId(2), url: '' },
      ],
    };
  }

  return {
    id,
    type: 'photoSection',
    layout: 'three-card',
    slots: [
      { id: makeSlotId(0), url: '', numberLabel: '01', subtitle: '', description: '' },
      { id: makeSlotId(1), url: '', numberLabel: '02', subtitle: '', description: '' },
      { id: makeSlotId(2), url: '', numberLabel: '03', subtitle: '', description: '' },
    ],
  };
};

interface Props {
  block: PostContentBlock;
  onChange: (updatedBlock: PostContentBlock) => void;
  onDelete: () => void;
  uploadFolder?: string;
  remainingImageSlots?: number;
  onUploadingChange?: (uploading: boolean) => void;
}

const PhotoSectionBlockEditor: React.FC<Props> = ({
  block,
  onChange,
  onDelete,
  uploadFolder = 'community_images',
  remainingImageSlots = 20,
  onUploadingChange,
}) => {
  const layout: PhotoSectionLayoutType = block.layout || 'two-col';
  const slots: PhotoSectionSlot[] = Array.isArray(block.slots) ? block.slots : [];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [targetSlotIndex, setTargetSlotIndex] = useState<number | null>(null);
  const [uploadingSlotIndex, setUploadingSlotIndex] = useState<number | null>(null);

  const layoutTitle =
    layout === 'two-col'
      ? '템플릿 A · 2단 나란히 포토 섹션'
      : layout === 'bento-3'
        ? '템플릿 B · 3장 매거진 와이드 그리드'
        : '템플릿 C · 3열 포인트 카드 섹션';

  const triggerSlotUpload = (idx: number) => {
    if (uploadingSlotIndex !== null) return;
    setTargetSlotIndex(idx);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const idx = targetSlotIndex;
    setTargetSlotIndex(null);
    if (!file || idx === null) return;

    const existingUrl = slots[idx]?.url?.trim();
    if (!existingUrl && remainingImageSlots <= 0) {
      await appAlert('게시글당 최대 사진 개수를 초과했습니다.');
      return;
    }

    setUploadingSlotIndex(idx);
    onUploadingChange?.(true);
    try {
      const uploadedUrl = await compressAndUploadSingleBlogImage(file, uploadFolder);
      const versioned = withImageVersion(uploadedUrl);
      const nextSlots = slots.map((s, sIdx) =>
        sIdx === idx ? { ...s, url: versioned } : s
      );
      onChange({ ...block, slots: nextSlots });
    } catch (err: any) {
      await appAlert(
        `사진 업로드에 실패했습니다: ${err?.message || '잠시 후 다시 시도해 주세요.'}`
      );
    } finally {
      setUploadingSlotIndex(null);
      onUploadingChange?.(false);
    }
  };

  const handleClearSlotImage = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextSlots = slots.map((s, sIdx) =>
      sIdx === idx ? { ...s, url: '' } : s
    );
    onChange({ ...block, slots: nextSlots });
  };

  const renderPhotoSlot = (
    slot: PhotoSectionSlot,
    idx: number,
    aspectClass: string,
    hintText: string = '클릭하여 사진 추가'
  ) => {
    const isBusy = uploadingSlotIndex === idx;
    const hasUrl = Boolean(slot?.url && slot.url.trim());

    return (
      <div
        key={slot?.id || idx}
        role="button"
        tabIndex={0}
        onClick={() => triggerSlotUpload(idx)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerSlotUpload(idx);
          }
        }}
        className={`relative group rounded-2xl overflow-hidden transition cursor-pointer select-none ${aspectClass} ${
          hasUrl
            ? 'border border-black/[0.08] bg-gray-100 shadow-2xs'
            : 'border-2 border-dashed border-gray-300 hover:border-[#0A7E54] bg-white hover:bg-[#ECFDF5]/40'
        }`}
      >
        {hasUrl ? (
          <>
            <img
              src={getFreshImageUrl(slot.url!)}
              alt={`섹션 사진 ${idx + 1}`}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors pointer-events-none" />
            <div className="absolute top-2 right-2 flex items-center gap-1 opacity-95">
              <span className="px-2 py-1 rounded-lg bg-black/70 text-white text-[10px] font-bold inline-flex items-center gap-1 shadow-xs">
                <RefreshCw className="w-2.5 h-2.5" />
                교체
              </span>
              <button
                type="button"
                onClick={(e) => handleClearSlotImage(idx, e)}
                aria-label="사진 비우기"
                className="w-6 h-6 rounded-lg bg-black/70 hover:bg-red-600 text-white flex items-center justify-center shadow-xs transition cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-3 text-center">
            <div className="w-9 h-9 rounded-full bg-emerald-50 text-[#0A7E54] flex items-center justify-center group-hover:scale-105 transition-transform">
              <Camera className="w-4.5 h-4.5" />
            </div>
            <span className="text-xs font-bold text-gray-600 group-hover:text-[#0A7E54]">
              {hintText}
            </span>
          </div>
        )}

        {isBusy && (
          <div className="absolute inset-0 bg-white/85 backdrop-blur-2xs flex flex-col items-center justify-center gap-1.5 z-10">
            <Loader2 className="w-5 h-5 text-[#0A7E54] animate-spin" />
            <span className="text-[11px] font-bold text-[#0A7E54]">
              고화질 압축·업로드 중...
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="my-3 rounded-2xl border border-[#0A7E54]/25 bg-[#F8FBF9] p-3.5 sm:p-5 space-y-3.5 shadow-2xs">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Block Header Bar */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-900/10">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#0A7E54] text-[11px] font-extrabold">
          <span>📐</span>
          <span>{layoutTitle}</span>
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-red-50 text-gray-500 hover:text-red-600 border border-gray-200 hover:border-red-200 text-[11px] font-bold transition cursor-pointer shrink-0"
        >
          <Trash2 className="w-3 h-3" />
          <span>틀 삭제</span>
        </button>
      </div>

      {/* Template A: 2-Column Side-by-Side Photo Section */}
      {layout === 'two-col' && (
        <div className="space-y-3">
          <div className="space-y-2">
            <input
              type="text"
              value={block.categoryLabel || ''}
              onChange={(e) =>
                onChange({ ...block, categoryLabel: e.target.value })
              }
              placeholder="상단 라벨 (예: 골프장 소개 / 숙소·레스토랑)"
              className="inline-block w-full sm:w-auto min-w-[200px] px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-xs font-extrabold text-[#0A7E54] outline-none focus:border-[#0A7E54]"
            />
            <input
              type="text"
              value={block.sectionTitle || ''}
              onChange={(e) =>
                onChange({ ...block, sectionTitle: e.target.value })
              }
              placeholder="굵은 섹션 제목을 입력하세요 (예: 프라이빗 풀빌라 & 메인 라운지)"
              className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 focus:border-[#0A7E54] text-sm sm:text-base font-extrabold text-gray-900 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[0, 1].map((idx) =>
              renderPhotoSlot(
                slots[idx] || { id: `slot-${idx}` },
                idx,
                'aspect-[4/3]'
              )
            )}
          </div>

          <textarea
            rows={3}
            value={block.description || ''}
            onChange={(e) =>
              onChange({ ...block, description: e.target.value })
            }
            placeholder="사진 아래에 표시될 상세 설명을 입력하세요..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 focus:border-[#0A7E54] text-sm text-gray-800 leading-relaxed outline-none resize-y min-h-[76px]"
          />
        </div>
      )}

      {/* Template B: 3-Photo Magazine Bento Grid Section */}
      {layout === 'bento-3' && (
        <div className="space-y-3">
          <div className="space-y-2">
            <input
              type="text"
              value={block.categoryLabel || ''}
              onChange={(e) =>
                onChange({ ...block, categoryLabel: e.target.value })
              }
              placeholder="상단 라벨 (예: 숙소·레스토랑 / 코스 전경)"
              className="inline-block w-full sm:w-auto min-w-[200px] px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-xs font-extrabold text-[#0A7E54] outline-none focus:border-[#0A7E54]"
            />
            <input
              type="text"
              value={block.sectionTitle || ''}
              onChange={(e) =>
                onChange({ ...block, sectionTitle: e.target.value })
              }
              placeholder="굵은 섹션 제목을 입력하세요 (예: 롱탄 CC 페어웨이 & 클럽하우스 만찬)"
              className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 focus:border-[#0A7E54] text-sm sm:text-base font-extrabold text-gray-900 outline-none"
            />
          </div>

          <div className="space-y-2.5">
            {renderPhotoSlot(
              slots[0] || { id: 'slot-0' },
              0,
              'aspect-[16/9] sm:aspect-[2/1]',
              '클릭하여 상단 와이드 사진 추가'
            )}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {[1, 2].map((idx) =>
                renderPhotoSlot(
                  slots[idx] || { id: `slot-${idx}` },
                  idx,
                  'aspect-[4/3]'
                )
              )}
            </div>
          </div>

          <textarea
            rows={3}
            value={block.description || ''}
            onChange={(e) =>
              onChange({ ...block, description: e.target.value })
            }
            placeholder="사진 아래에 표시될 상세 설명을 입력하세요..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 focus:border-[#0A7E54] text-sm text-gray-800 leading-relaxed outline-none resize-y min-h-[76px]"
          />
        </div>
      )}

      {/* Template C: 3-Column Numbered Point Card Section */}
      {layout === 'three-card' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[0, 1, 2].map((idx) => {
            const slot = slots[idx] || {
              id: `slot-${idx}`,
              numberLabel: `0${idx + 1}`,
              subtitle: '',
              description: '',
            };
            const numLabel = slot.numberLabel || `0${idx + 1}`;
            const updateCardField = (field: 'subtitle' | 'description', val: string) => {
              const nextSlots = [0, 1, 2].map((sIdx) => {
                const existing = slots[sIdx] || {
                  id: makeSlotId(sIdx),
                  numberLabel: `0${sIdx + 1}`,
                  url: '',
                  subtitle: '',
                  description: '',
                };
                return sIdx === idx
                  ? { ...existing, numberLabel: numLabel, [field]: val }
                  : existing;
              });
              onChange({ ...block, slots: nextSlots });
            };
            return (
              <div
                key={slot.id || idx}
                className="bg-white rounded-2xl border border-black/[0.07] p-2.5 flex flex-col gap-2 shadow-2xs"
              >
                {renderPhotoSlot(slot, idx, 'aspect-[4/3]')}
                <div className="px-0.5 pt-0.5 space-y-1.5">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#0A7E54]/20 text-[11px] font-extrabold text-[#0A7E54] tracking-wider tabular-nums">
                    {numLabel}
                  </span>
                  <input
                    type="text"
                    value={slot.subtitle || ''}
                    onChange={(e) => updateCardField('subtitle', e.target.value)}
                    placeholder={`포인트 ${numLabel} 소제목 입력`}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-gray-50 focus:bg-white border border-gray-200 focus:border-[#0A7E54] text-xs font-bold text-gray-900 outline-none"
                  />
                  <textarea
                    rows={2}
                    value={slot.description || ''}
                    onChange={(e) => updateCardField('description', e.target.value)}
                    placeholder="간단 설명을 입력하세요..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-gray-50 focus:bg-white border border-gray-200 focus:border-[#0A7E54] text-[11px] text-gray-700 leading-relaxed outline-none resize-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PhotoSectionBlockEditor;
