import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ImagePlus,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  Product,
  ProductBookingNotices,
  ProductCorePoints,
  ProductHighlightIconKey,
  ProductHighlightItem,
  ProductItineraryDay,
} from '../types';
import RichTextEditor, { RichTextEditorHandle } from './RichTextEditor';
import { getFreshImageUrl } from '../utils/imageUtils';
import { sanitizeRichHtml, stripHtmlToPlainText } from '../utils/richTextUtils';
import { uploadEditorImageToSupabaseStorage } from '../services/uploadService';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { appAlert } from '../services/dialogService';
import {
  CORE_POINT_TAB_META,
  CorePointTabKey,
  formatHashtagsForInput,
  getDefaultBookingNoticesText,
  getDefaultCorePointsText,
  getDefaultProductHighlights,
  HIGHLIGHT_ICON_OPTIONS,
  parseHashtagsInput,
} from '../utils/productDisplayUtils';

interface Props {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialProduct: Product;
  onSave: (savedProduct: Product) => Promise<void> | void;
  onClose: () => void;
  onOpenImagePicker?: (currentUrl: string, onSelect: (url: string) => void) => void;
}

const AdminProductEditorModal: React.FC<Props> = ({
  isOpen,
  mode,
  initialProduct,
  onSave,
  onClose,
  onOpenImagePicker,
}) => {
  const [draft, setDraft] = useState<Product>(initialProduct);
  const [richContent, setRichContent] = useState<string>(
    initialProduct.detailContent || initialProduct.description || ''
  );
  const [hashtagsText, setHashtagsText] = useState<string>(() =>
    formatHashtagsForInput(initialProduct.hashtags)
  );
  const [highlightsDraft, setHighlightsDraft] = useState<ProductHighlightItem[]>(() =>
    initialProduct.highlightSummary ? [...initialProduct.highlightSummary] : []
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isThumbUploading, setIsThumbUploading] = useState(false);
  const [thumbUploadNotice, setThumbUploadNotice] = useState<string | null>(null);
  const [isGalleryUploading, setIsGalleryUploading] = useState(false);
  const [uploadingDayIdx, setUploadingDayIdx] = useState<number | null>(null);
  const richEditorRef = useRef<RichTextEditorHandle>(null);
  const [activeCoreEditorTab, setActiveCoreEditorTab] = useState<CorePointTabKey>('keyPoint');

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setDraft(initialProduct);
    setRichContent(initialProduct.detailContent || initialProduct.description || '');
    setHashtagsText(formatHashtagsForInput(initialProduct.hashtags));
    setHighlightsDraft(
      initialProduct.highlightSummary ? [...initialProduct.highlightSummary] : []
    );
    setThumbUploadNotice(null);
    setActiveCoreEditorTab('keyPoint');
  }, [isOpen, initialProduct]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const getProductUploadFolder = (suffix?: string) => {
    const cleanId = (draft.id || 'draft').replace(/[^a-zA-Z0-9_-]/g, '_');
    return suffix ? `products/${cleanId}/${suffix}` : `products/${cleanId}`;
  };

  const syncPrimaryImageIntoGallery = (
    nextPrimary: string,
    prevPrimary: string,
    prevGallery?: string[]
  ): string[] | undefined => {
    const cleanNext = (nextPrimary || '').trim();
    const cleanPrev = (prevPrimary || '').trim();
    const existing = Array.isArray(prevGallery)
      ? prevGallery.map((u) => (u || '').trim()).filter(Boolean)
      : [];

    if (!cleanNext) {
      return existing.length > 0 ? existing : undefined;
    }

    const remaining = existing.filter(
      (u) => u !== cleanNext && (!cleanPrev || cleanPrev === cleanNext || u !== cleanPrev)
    );
    return Array.from(new Set([cleanNext, ...remaining]));
  };

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsThumbUploading(true);
    setThumbUploadNotice(null);
    try {
      const res = await uploadEditorImageToSupabaseStorage(
        file,
        undefined,
        getProductUploadFolder('thumbnail')
      );
      setDraft((prev) => ({
        ...prev,
        image: res.url,
        detailImages: syncPrimaryImageIntoGallery(res.url, prev.image, prev.detailImages),
      }));
      setThumbUploadNotice(
        res.provider === 'supabase_storage'
          ? `✅ Supabase Storage(${res.bucket || 'products'}) 업로드 완료 · [수정 내용 저장]을 눌러 DB에 반영하세요.`
          : '✅ 이미지 업로드 완료 · [수정 내용 저장]을 눌러 DB에 반영하세요.'
      );
    } catch (err: any) {
      await appAlert(`대표 이미지 업로드 중 오류가 발생했습니다: ${err?.message || ''}`);
    } finally {
      setIsThumbUploading(false);
    }
  };

  const handleDetailImageAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setIsGalleryUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const res = await uploadEditorImageToSupabaseStorage(
          file,
          undefined,
          getProductUploadFolder('gallery')
        );
        uploadedUrls.push(res.url);
      }
      setDraft((prev) => ({
        ...prev,
        detailImages: Array.from(new Set([...(prev.detailImages || []), ...uploadedUrls])),
      }));
    } catch (err: any) {
      await appAlert(`상세 갤러리 이미지 업로드 오류: ${err?.message || ''}`);
    } finally {
      setIsGalleryUploading(false);
    }
  };

  const handleDetailImageRemove = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      detailImages: (prev.detailImages || []).filter((_, i) => i !== idx),
    }));
  };

  const handleAddItineraryDay = () => {
    setDraft((prev) => {
      const next = [...(prev.itinerary || [])];
      next.push({ day: next.length + 1, activities: ['새로운 일정을 입력하세요'] });
      return { ...prev, itinerary: next };
    });
  };

  const handleRemoveItineraryDay = (dayIdx: number) => {
    setDraft((prev) => ({
      ...prev,
      itinerary: (prev.itinerary || [])
        .filter((_, idx) => idx !== dayIdx)
        .map((d, i) => ({ ...d, day: i + 1 })),
    }));
  };

  const handleActivityChange = (dayIdx: number, actIdx: number, val: string) => {
    setDraft((prev) => ({
      ...prev,
      itinerary: (prev.itinerary || []).map((d, i) =>
        i === dayIdx
          ? { ...d, activities: d.activities.map((a, ai) => (ai === actIdx ? val : a)) }
          : d
      ),
    }));
  };

  const handleAddActivity = (dayIdx: number) => {
    setDraft((prev) => ({
      ...prev,
      itinerary: (prev.itinerary || []).map((d, i) =>
        i === dayIdx ? { ...d, activities: [...d.activities, '활동 추가'] } : d
      ),
    }));
  };

  const handleRemoveActivity = (dayIdx: number, actIdx: number) => {
    setDraft((prev) => ({
      ...prev,
      itinerary: (prev.itinerary || []).map((d, i) =>
        i === dayIdx
          ? { ...d, activities: d.activities.filter((_, ai) => ai !== actIdx) }
          : d
      ),
    }));
  };

  const handleDayMetaChange = (
    dayIdx: number,
    field: 'title' | 'description',
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      itinerary: (prev.itinerary || []).map((d, i) =>
        i === dayIdx ? { ...d, [field]: value } : d
      ),
    }));
  };

  const handleDayImagesUpload = async (
    dayIdx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadingDayIdx(dayIdx);
    try {
      const currentCount = (draft.itinerary?.[dayIdx]?.images || []).length;
      const remainSlots = Math.max(0, 3 - currentCount);
      const targets = files.slice(0, remainSlots);
      const uploadedUrls: string[] = [];
      for (const file of targets) {
        const res = await uploadEditorImageToSupabaseStorage(
          file,
          undefined,
          getProductUploadFolder(`day-${dayIdx + 1}`)
        );
        uploadedUrls.push(res.url);
      }
      if (uploadedUrls.length > 0) {
        setDraft((prev) => ({
          ...prev,
          itinerary: (prev.itinerary || []).map((d, i) =>
            i === dayIdx
              ? { ...d, images: [...(d.images || []), ...uploadedUrls].slice(0, 3) }
              : d
          ),
        }));
      }
    } catch (err: any) {
      await appAlert(`일차 사진 업로드 오류: ${err?.message || ''}`);
    } finally {
      setUploadingDayIdx(null);
    }
  };

  const handleDayImageAddUrl = (dayIdx: number, url: string) => {
    const clean = url.trim();
    if (!clean) return;
    setDraft((prev) => ({
      ...prev,
      itinerary: (prev.itinerary || []).map((d, i) =>
        i === dayIdx
          ? { ...d, images: [...(d.images || []), clean].slice(0, 3) }
          : d
      ),
    }));
  };

  const handleDayImageRemove = (dayIdx: number, imgIdx: number) => {
    setDraft((prev) => ({
      ...prev,
      itinerary: (prev.itinerary || []).map((d, i) =>
        i === dayIdx
          ? { ...d, images: (d.images || []).filter((_, ii) => ii !== imgIdx) }
          : d
      ),
    }));
  };

  const handleCorePointChange = (key: CorePointTabKey, value: string) => {
    setDraft((prev) => ({
      ...prev,
      corePoints: {
        ...(prev.corePoints || {}),
        [key]: value,
      },
    }));
  };

  const handleBookingNoticeChange = (
    key: keyof ProductBookingNotices,
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      bookingNotices: {
        ...(prev.bookingNotices || {}),
        [key]: value,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = (draft.title || '').trim();
    if (!cleanTitle) {
      await appAlert('상품명을 입력해 주세요.');
      return;
    }

    const latestRichHtml = richEditorRef.current?.getHtml() ?? richContent;
    const sanitizedHtml = sanitizeRichHtml(latestRichHtml);
    const plainSummary = stripHtmlToPlainText(sanitizedHtml);
    const parsedHashtags = parseHashtagsInput(hashtagsText);
    const cleanedHighlights = highlightsDraft
      .map((item) => ({
        iconKey: (item.iconKey || 'sparkles') as ProductHighlightIconKey,
        label: (item.label || '').trim(),
      }))
      .filter((item) => Boolean(item.label))
      .slice(0, 6);

    const cleanedItinerary: ProductItineraryDay[] | undefined = draft.itinerary
      ? draft.itinerary.map((d, idx) => {
          const nextImages = (d.images || []).map((u) => u.trim()).filter(Boolean).slice(0, 3);
          const nextTitle = (d.title || '').trim();
          const nextDesc = (d.description || '').trim();
          return {
            day: idx + 1,
            activities: d.activities,
            ...(nextTitle ? { title: nextTitle } : {}),
            ...(nextImages.length > 0 ? { images: nextImages } : {}),
            ...(nextDesc ? { description: nextDesc } : {}),
          };
        })
      : undefined;

    const rawCore = draft.corePoints || {};
    const cleanedCorePoints: ProductCorePoints = {};
    (['keyPoint', 'golfCourse', 'hotelStay', 'vehicleCare'] as CorePointTabKey[]).forEach(
      (k) => {
        const val = (rawCore[k] || '').trim();
        if (val) cleanedCorePoints[k] = val;
      }
    );

    const rawNotices = draft.bookingNotices || {};
    const cleanedNotices: ProductBookingNotices = {};
    (
      ['reservationNotice', 'cancellationPolicy', 'roundingNotice'] as Array<
        keyof ProductBookingNotices
      >
    ).forEach((k) => {
      const val = (rawNotices[k] || '').trim();
      if (val) cleanedNotices[k] = val;
    });

    const cleanPrimaryImage = (draft.image || '').trim();
    const syncedDetailImages = syncPrimaryImageIntoGallery(
      cleanPrimaryImage,
      initialProduct.image || '',
      draft.detailImages
    );

    const finalProduct: Product = {
      ...draft,
      title: cleanTitle,
      image: cleanPrimaryImage,
      detailImages: syncedDetailImages,
      location: (draft.location || '').trim() || '호치민',
      duration: (draft.duration || '').trim() || '3박 5일',
      price: Math.max(0, Number(draft.price) || 0),
      description: plainSummary || cleanTitle,
      detailContent: sanitizedHtml,
      inclusions: (draft.inclusions || '').trim(),
      exclusions: (draft.exclusions || '').trim(),
      hashtags: parsedHashtags.length > 0 ? parsedHashtags : undefined,
      highlightSummary: cleanedHighlights.length > 0 ? cleanedHighlights : undefined,
      itinerary: cleanedItinerary,
      corePoints:
        Object.keys(cleanedCorePoints).length > 0 ? cleanedCorePoints : undefined,
      bookingNotices:
        Object.keys(cleanedNotices).length > 0 ? cleanedNotices : undefined,
    };

    setIsSaving(true);
    try {
      await onSave(finalProduct);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const approxKrw = Math.round((Number(draft.price) || 0) * 1400);

  const modalNode = (
    <div
      className="fixed inset-0 z-[10000] bg-black/55 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4 overscroll-contain animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-product-editor-title"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-none md:max-w-4xl max-h-[94dvh] md:h-[90vh] rounded-t-3xl md:rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-ios-sheet-up"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-gray-200 bg-white flex items-center justify-between shrink-0">
          <div>
            <span className="text-[11px] font-extrabold text-[#0A7E54] uppercase tracking-wider">
              {mode === 'create' ? 'NEW PRODUCT REGISTRATION' : 'PRODUCT RICH EDITOR'}
            </span>
            <h2 id="admin-product-editor-title" className="text-lg sm:text-xl font-extrabold text-gray-900">
              {mode === 'create' ? '새 여행 상품 등록' : `상품 상세 수정 · ${draft.title}`}
            </h2>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="닫기"
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center font-bold cursor-pointer transition"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Editor Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-6 bg-[#F9FAFB]">
          {/* 1. Core Product Info + 1인 시작 가격 */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-4 shadow-2xs">
            <h3 className="text-sm font-extrabold text-gray-900 border-b border-gray-100 pb-2.5">
              1. 기본 정보 및 가격 설정
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  상품명 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder="예: [호치민] 명문 3색 골프 3박 5일 VIP 투어"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-sm font-bold text-gray-900 transition"
                />
              </div>

              {/* Dedicated 1인 시작 가격 */}
              <div className="bg-[#ECFDF5]/65 border border-[#0A7E54]/20 rounded-xl p-3">
                <label className="block text-xs font-extrabold text-[#0A7E54] mb-1">
                  1인 시작 가격 (USD) <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-base font-extrabold text-[#0A7E54]">$</span>
                  <input
                    type="number"
                    min={0}
                    value={draft.price}
                    onChange={(e) =>
                      setDraft({ ...draft, price: Math.max(0, parseInt(e.target.value, 10) || 0) })
                    }
                    placeholder="970"
                    className="w-full px-3 py-2 rounded-lg border border-[#0A7E54]/30 bg-white focus:border-[#0A7E54] outline-none text-base font-extrabold text-gray-900 tabular-nums"
                  />
                  <span className="text-xs font-bold text-gray-500 shrink-0">USD~</span>
                </div>
                <p className="text-[11px] text-[#0A7E54] mt-1 font-medium">
                  메인 추천 상품 · 상세 페이지에 1인 시작가로 표시 (약 ₩{approxKrw.toLocaleString()})
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">타입</label>
                  <select
                    value={draft.type}
                    onChange={(e) =>
                      setDraft({ ...draft, type: e.target.value as Product['type'] })
                    }
                    className="w-full px-2.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-xs sm:text-sm font-bold text-gray-800"
                  >
                    <option value="golf">골프</option>
                    <option value="tour">관광</option>
                    <option value="hotel">호텔&amp;빌라</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">지역</label>
                  <input
                    type="text"
                    value={draft.location}
                    onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                    placeholder="호치민"
                    className="w-full px-2.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-xs sm:text-sm font-semibold text-gray-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">일정</label>
                  <input
                    type="text"
                    value={draft.duration}
                    onChange={(e) => setDraft({ ...draft, duration: e.target.value })}
                    placeholder="3박 5일"
                    className="w-full px-2.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-xs sm:text-sm font-semibold text-gray-800"
                  />
                </div>
              </div>
            </div>

            {/* Representative Thumbnail */}
            <div className="pt-2 border-t border-gray-100">
              <label className="block text-xs font-bold text-gray-700 mb-2">대표 썸네일 이미지</label>
              <div className="flex flex-col sm:flex-row gap-3 items-start">
                <div className="w-full sm:w-44 aspect-[4/3] rounded-xl overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                  {draft.image ? (
                    <img
                      src={getFreshImageUrl(draft.image)}
                      alt={draft.title || '대표 이미지'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                      이미지 없음
                    </div>
                  )}
                </div>
                <div className="flex-1 w-full space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A7E54] hover:bg-[#086945] text-white text-xs font-bold cursor-pointer transition">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{isThumbUploading ? '업로드 중...' : '대표 사진 업로드'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleThumbnailUpload}
                        className="hidden"
                      />
                    </label>
                    {onOpenImagePicker && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenImagePicker(draft.image, (url) =>
                            setDraft((prev) => ({ ...prev, image: url }))
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold cursor-pointer transition"
                      >
                        🎨 추천 사진 선택
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={draft.image}
                    onChange={(e) => setDraft({ ...draft, image: e.target.value })}
                    placeholder="https://... 또는 /images/products/..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-xs text-gray-700"
                  />
                  {thumbUploadNotice && (
                    <p className="text-[11px] font-bold text-[#0A7E54]">{thumbUploadNotice}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Hashtags & Key Summary Icon Bar (Optional - Auto-generated when empty) */}
            <div className="pt-3 border-t border-gray-100 space-y-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-bold text-gray-700">
                    상단 해시태그 (선택 · 미입력 시 상품 정보로 자동 표시)
                  </label>
                  <span className="text-[11px] text-gray-400">공백 또는 쉼표로 구분</span>
                </div>
                <input
                  type="text"
                  value={hashtagsText}
                  onChange={(e) => setHashtagsText(e.target.value)}
                  placeholder="예: #호치민명문골프 #단독리무진 #1인1실 #노쇼핑노옵션"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-xs sm:text-sm font-medium text-gray-800 transition"
                />
                {parseHashtagsInput(hashtagsText).length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-bold text-[#0A7E54]">
                    {parseHashtagsInput(hashtagsText).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-gray-50/80 border border-gray-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-gray-800">
                      <Sparkles className="w-3.5 h-3.5 text-[#0A7E54]" />
                      <span>핵심 요약 아이콘 바 (최대 6개 · 선택)</span>
                    </span>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      비워두면 기간·라운딩·노쇼핑·차량·숙소·가이드가 자동 구성됩니다.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setHighlightsDraft(getDefaultProductHighlights(draft))}
                      className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#0A7E54] text-[11px] font-bold cursor-pointer transition"
                    >
                      기본 항목 채우기
                    </button>
                    {highlightsDraft.length < 6 && (
                      <button
                        type="button"
                        onClick={() =>
                          setHighlightsDraft((prev) => [
                            ...prev,
                            { iconKey: 'sparkles', label: '' },
                          ])
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#0A7E54] hover:bg-[#086945] text-white text-[11px] font-bold cursor-pointer transition"
                      >
                        + 추가
                      </button>
                    )}
                    {highlightsDraft.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setHighlightsDraft([])}
                        className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-gray-600 text-[11px] font-bold cursor-pointer transition"
                      >
                        자동 사용
                      </button>
                    )}
                  </div>
                </div>

                {highlightsDraft.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {highlightsDraft.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1.5 bg-white p-2 rounded-xl border border-gray-200"
                      >
                        <select
                          value={item.iconKey || 'sparkles'}
                          onChange={(e) => {
                            const nextIcon = e.target.value as ProductHighlightIconKey;
                            setHighlightsDraft((prev) =>
                              prev.map((h, i) => (i === idx ? { ...h, iconKey: nextIcon } : h))
                            );
                          }}
                          className="px-2 py-1.5 rounded-lg border border-gray-200 bg-gray-50 text-[11px] font-bold text-gray-700 outline-none focus:border-[#0A7E54]"
                        >
                          {HIGHLIGHT_ICON_OPTIONS.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) => {
                            const nextLabel = e.target.value;
                            setHighlightsDraft((prev) =>
                              prev.map((h, i) => (i === idx ? { ...h, label: nextLabel } : h))
                            );
                          }}
                          placeholder="예: 54홀 라운딩"
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-800 outline-none focus:border-[#0A7E54]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setHighlightsDraft((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="요약 항목 삭제"
                          className="text-gray-400 hover:text-red-500 px-1.5 text-xs font-bold cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. Rich Text Product Description (Naver Blog Style) */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">
                  2. 상품 상세 설명 (에디터 툴바 · 본문 사진 삽입)
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  [제목 크게], [글자 굵게], [본문 중간에 사진 삽입] 툴바로 본문을 작성하면 추천 상품 상세 페이지에 그대로 출력됩니다.
                </p>
              </div>
            </div>

            <RichTextEditor
              ref={richEditorRef}
              value={richContent}
              onChange={setRichContent}
              uploadFolder={getProductUploadFolder('editor')}
            />
          </div>

          {/* 3. Dedicated Inclusions & Exclusions Inputs */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">
                  3. 포함 사항 및 불포함 사항
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  줄 앞의 [숙박], [골프], [차량/가이드], [식사/기타] 태그로 구분하거나 일반 문장을 입력하면 상세 페이지에서 카테고리별로 자동 정리됩니다.
                </p>
              </div>
              {!(draft.inclusions || '').trim() && !(draft.exclusions || '').trim() && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      inclusions:
                        '[숙박] 전 일정 고급 호텔 1인 1실 및 조식\n[골프] 정규 18홀 그린피 · 전동카트 · 캐디피\n[차량/가이드] 전 일정 단독 VIP 리무진 및 한국어 전문 가이드\n[식사/기타] 특식 석식 및 생수 무제한 제공',
                      exclusions:
                        '[식사/기타] 왕복 국제선 항공권\n[골프] 캐디 팁 ($15~20 / 18홀 / 1인)\n[차량/가이드] 가이드·기사 매너팁 ($10 / 1일 / 1인)\n[식사/기타] 개인 경비 및 자유 일정 식사',
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#0A7E54] text-[11px] font-bold cursor-pointer transition whitespace-nowrap"
                >
                  카테고리 기본 틀 채우기
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#0A7E54]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>포함 사항</span>
                </label>
                <textarea
                  rows={5}
                  value={draft.inclusions || ''}
                  onChange={(e) => setDraft({ ...draft, inclusions: e.target.value })}
                  placeholder={`예:\n[숙박] 전 일정 특급 호텔 1인 1실 및 조식\n[골프] 정규 18홀 그린피 · 카트비 · 캐디피\n[차량/가이드] 전 일정 VIP 전용 리무진 및 한국어 가이드\n[식사/기타] 환영 특식 및 현지식 제공`}
                  className="w-full p-3 rounded-xl border border-emerald-200 bg-[#ECFDF5]/40 focus:bg-white focus:border-[#0A7E54] outline-none text-xs sm:text-sm text-gray-800 leading-relaxed resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-extrabold text-rose-600">
                  <XCircle className="w-4 h-4" />
                  <span>불포함 사항</span>
                </label>
                <textarea
                  rows={5}
                  value={draft.exclusions || ''}
                  onChange={(e) => setDraft({ ...draft, exclusions: e.target.value })}
                  placeholder={`예:\n[식사/기타] 왕복 국제선 항공권\n[골프] 캐디 팁 ($15~20 / 18홀 / 1인)\n[차량/가이드] 가이드·기사 매너팁 ($10 / 1일 / 1인)\n[식사/기타] 개인 경비 및 중·석식`}
                  className="w-full p-3 rounded-xl border border-rose-200 bg-rose-50/30 focus:bg-white focus:border-rose-400 outline-none text-xs sm:text-sm text-gray-800 leading-relaxed resize-y"
                />
              </div>
            </div>
          </div>

          {/* 4. Additional Gallery Images & Day-by-Day Itinerary */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-4 shadow-2xs">
            <h3 className="text-sm font-extrabold text-gray-900 border-b border-gray-100 pb-2.5">
              4. 추가 슬라이드 사진 &amp; 추천 일정표 (선택)
            </h3>

            {/* Extra gallery images */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-600">
                상단 슬라이드 추가 이미지 (여러 장 등록 가능)
              </label>
              <div className="flex flex-wrap gap-2">
                {draft.detailImages?.map((img, idx) => (
                  <div
                    key={idx}
                    className="w-16 h-16 rounded-xl overflow-hidden relative group border border-gray-200 shadow-2xs"
                  >
                    <img
                      src={getFreshImageUrl(img)}
                      alt={`추가 이미지 ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleDetailImageRemove(idx)}
                      className="absolute inset-0 bg-red-600/80 text-white opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-[11px] font-bold cursor-pointer"
                    >
                      삭제
                    </button>
                  </div>
                ))}
                <label className="w-16 h-16 rounded-xl border-2 border-dashed border-gray-300 hover:border-[#0A7E54] text-gray-400 hover:text-[#0A7E54] flex flex-col items-center justify-center cursor-pointer transition text-xs font-bold">
                  <Plus className="w-4 h-4" />
                  <span className="text-[10px] mt-0.5">{isGalleryUploading ? '...' : '추가'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleDetailImageAdd}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Itinerary (Expanded with 3-Photo Slots + Description) */}
            <div className="space-y-3 pt-2 border-t border-gray-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="text-xs font-bold text-gray-700">
                    일차별 추천 일정표 (사진 최대 3장 · 상세 소개글 지원)
                  </label>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    사진·소개글을 비워두면 상품 지역 및 활동에 맞춰 기본 포토 카드와 소개글이 자동 출력됩니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddItineraryDay}
                  className="px-3 py-1 rounded-lg bg-[#0A7E54] text-white text-xs font-bold hover:bg-[#086945] cursor-pointer transition shrink-0"
                >
                  + 일차 추가
                </button>
              </div>
              <div className="space-y-3">
                {draft.itinerary?.map((day, dIdx) => {
                  const dayImgs = day.images || [];
                  const isUploadingThisDay = uploadingDayIdx === dIdx;

                  return (
                    <div
                      key={dIdx}
                      className="bg-gray-50 p-3.5 rounded-xl border border-gray-200 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-[#0A7E54]">DAY {day.day}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItineraryDay(dIdx)}
                          className="inline-flex items-center gap-1 text-[11px] text-red-500 font-bold hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>일차 삭제</span>
                        </button>
                      </div>

                      {/* Optional Day Headline / Core Spot Title */}
                      <div>
                        <label className="block text-[11px] font-bold text-gray-600 mb-1">
                          일차 핵심 스팟 / 제목 (선택)
                        </label>
                        <input
                          type="text"
                          value={day.title || ''}
                          onChange={(e) => handleDayMetaChange(dIdx, 'title', e.target.value)}
                          placeholder="예: 떤선녓 CC 18홀 라운딩 & 호치민 시내 투어"
                          className="w-full text-xs bg-white border border-gray-200 px-2.5 py-2 rounded-lg outline-none focus:border-[#0A7E54] font-semibold text-gray-800"
                        />
                      </div>

                      {/* Timeline Activities */}
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-gray-600">
                          타임라인 활동 목록
                        </label>
                        {day.activities.map((act, aIdx) => (
                          <div key={aIdx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={act}
                              onChange={(e) => handleActivityChange(dIdx, aIdx, e.target.value)}
                              className="flex-1 text-xs bg-white border border-gray-200 px-2.5 py-1.5 rounded-lg outline-none focus:border-[#0A7E54]"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveActivity(dIdx, aIdx)}
                              className="text-gray-400 hover:text-red-500 px-1.5 text-xs font-bold cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => handleAddActivity(dIdx)}
                          className="text-[11px] text-[#0A7E54] font-bold hover:underline cursor-pointer"
                        >
                          + 활동 추가
                        </button>
                      </div>

                      {/* Day Gallery Photos (Up to 3) */}
                      <div className="space-y-2 pt-2 border-t border-gray-200/70">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-[11px] font-bold text-gray-700">
                            DAY {day.day} 방문지 사진 ({dayImgs.length}/3장)
                          </label>
                          <div className="flex items-center gap-1.5">
                            {dayImgs.length < 3 && (
                              <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0A7E54] hover:bg-[#086945] text-white text-[11px] font-bold cursor-pointer transition">
                                <ImagePlus className="w-3 h-3" />
                                <span>{isUploadingThisDay ? '업로드 중...' : '사진 업로드'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  multiple
                                  onChange={(e) => handleDayImagesUpload(dIdx, e)}
                                  className="hidden"
                                />
                              </label>
                            )}
                            {onOpenImagePicker && dayImgs.length < 3 && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenImagePicker('', (url) => handleDayImageAddUrl(dIdx, url))
                                }
                                className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-bold cursor-pointer transition"
                              >
                                🎨 추천 사진 선택
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          {[0, 1, 2].map((slotIdx) => {
                            const imgUrl = dayImgs[slotIdx];
                            return imgUrl ? (
                              <div
                                key={slotIdx}
                                className="aspect-[4/3] rounded-xl overflow-hidden relative group border border-gray-200 bg-white"
                              >
                                <img
                                  src={getFreshImageUrl(imgUrl)}
                                  alt={`DAY ${day.day} 사진 ${slotIdx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleDayImageRemove(dIdx, slotIdx)}
                                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer shadow"
                                  aria-label={`DAY ${day.day} 사진 ${slotIdx + 1} 삭제`}
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <div
                                key={slotIdx}
                                className="aspect-[4/3] rounded-xl border border-dashed border-gray-300 bg-white/70 flex items-center justify-center text-[10px] text-gray-400 font-medium"
                              >
                                사진 {slotIdx + 1} (자동/선택)
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Day Detailed Spot Intro Description */}
                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-gray-700">
                          DAY {day.day} 상세 소개글 (사진 아래 출력)
                        </label>
                        <textarea
                          rows={2}
                          value={day.description || ''}
                          onChange={(e) => handleDayMetaChange(dIdx, 'description', e.target.value)}
                          placeholder="방문하는 골프장 코스 특징이나 관광지 소개글을 입력하세요. (비워두면 일정 기반 자동 생성)"
                          className="w-full p-2.5 rounded-lg border border-gray-200 bg-white focus:border-[#0A7E54] outline-none text-xs text-gray-800 leading-relaxed resize-y"
                        />
                      </div>
                    </div>
                  );
                })}
                {(!draft.itinerary || draft.itinerary.length === 0) && (
                  <p className="text-xs text-gray-400 text-center py-3">
                    등록된 일정표가 없습니다. 필요한 경우 [+ 일차 추가]를 눌러 작성해 주세요.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 5. Core Points 4-Tab Detail Content */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">
                  5. 핵심 포인트 4종 상세 안내 (선택)
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  고객 상세페이지 좌측 아이콘 탭([핵심포인트], [골프장/코스], [호텔/숙소], [차량/케어])별 설명입니다. 줄바꿈으로 항목을 구분하세요.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, corePoints: getDefaultCorePointsText(prev) }))}
                className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#0A7E54] text-[11px] font-bold cursor-pointer transition whitespace-nowrap"
              >
                기본 내용 자동 채우기
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CORE_POINT_TAB_META.map((tab) => {
                const isActive = activeCoreEditorTab === tab.key;
                const hasCustom = Boolean((draft.corePoints?.[tab.key] || '').trim());
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveCoreEditorTab(tab.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#0A7E54] text-white'
                        : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                    }`}
                  >
                    {tab.label}
                    {hasCustom ? ' •' : ''}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={5}
              value={draft.corePoints?.[activeCoreEditorTab] || ''}
              onChange={(e) => handleCorePointChange(activeCoreEditorTab, e.target.value)}
              placeholder={`선택된 항목(${
                CORE_POINT_TAB_META.find((t) => t.key === activeCoreEditorTab)?.label || ''
              })의 상세 안내 문구를 한 줄씩 입력하세요. 비워두면 상품 정보에 맞춰 자동 구성됩니다.`}
              className="w-full p-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-xs sm:text-sm text-gray-800 leading-relaxed resize-y"
            />
          </div>

          {/* 6. Booking Notices & Cancellation Policy Accordion Content */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-gray-900">
                  <ShieldCheck className="w-4 h-4 text-[#0A7E54]" />
                  <span>6. 예약 시 유의사항 &amp; 취소 규정 (선택)</span>
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  상세페이지 맨 아래 회색 아코디언 영역에 표시됩니다. 비워두면 망고투어 기본 표준 안내가 출력됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    bookingNotices: getDefaultBookingNoticesText(prev),
                  }))
                }
                className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#0A7E54] text-[11px] font-bold cursor-pointer transition whitespace-nowrap"
              >
                기본 약관 채우기
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-gray-700">예약 시 유의사항</label>
                <textarea
                  rows={3}
                  value={draft.bookingNotices?.reservationNotice || ''}
                  onChange={(e) => handleBookingNoticeChange('reservationNotice', e.target.value)}
                  placeholder="여권 유효기간, 예약금/잔금 일정, 조인/싱글차지 기준 등 (미입력 시 기본값 적용)"
                  className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-xs text-gray-800 leading-relaxed resize-y"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-gray-700">
                  해외여행 특별약관 및 취소 규정
                </label>
                <textarea
                  rows={3}
                  value={draft.bookingNotices?.cancellationPolicy || ''}
                  onChange={(e) => handleBookingNoticeChange('cancellationPolicy', e.target.value)}
                  placeholder="출발일 기준 취소 수수료 단계 및 골프장/리조트 특별약관 안내 (미입력 시 기본값 적용)"
                  className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-xs text-gray-800 leading-relaxed resize-y"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-gray-700">
                  자유시간 및 라운딩 주의사항
                </label>
                <textarea
                  rows={3}
                  value={draft.bookingNotices?.roundingNotice || ''}
                  onChange={(e) => handleBookingNoticeChange('roundingNotice', e.target.value)}
                  placeholder="티오프 도착 시간, 드레스코드, 캐디/가이드 매너팁, 현지 날씨 유의사항 등 (미입력 시 기본값 적용)"
                  className="w-full p-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#0A7E54] outline-none text-xs text-gray-800 leading-relaxed resize-y"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-gray-200 bg-white flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs sm:text-sm font-bold cursor-pointer transition"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={isSaving || isThumbUploading || isGalleryUploading}
            className="px-6 py-2.5 rounded-xl bg-[#0A7E54] hover:bg-[#086945] text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer transition disabled:opacity-60"
          >
            {isSaving
              ? 'Supabase 저장 중...'
              : mode === 'create'
                ? '상품 등록 및 저장'
                : '수정 내용 저장'}
          </button>
        </div>
      </form>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};

export default AdminProductEditorModal;
