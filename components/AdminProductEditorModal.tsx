import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ImagePlus, Plus, Trash2, XCircle } from 'lucide-react';
import { Product } from '../types';
import RichTextEditor from './RichTextEditor';
import { getFreshImageUrl } from '../utils/imageUtils';
import { sanitizeRichHtml, stripHtmlToPlainText } from '../utils/richTextUtils';
import { uploadEditorImageToSupabaseStorage } from '../services/uploadService';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { appAlert } from '../services/dialogService';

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
  const [isSaving, setIsSaving] = useState(false);
  const [isThumbUploading, setIsThumbUploading] = useState(false);
  const [isGalleryUploading, setIsGalleryUploading] = useState(false);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setDraft(initialProduct);
    setRichContent(initialProduct.detailContent || initialProduct.description || '');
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

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsThumbUploading(true);
    try {
      const res = await uploadEditorImageToSupabaseStorage(file);
      setDraft((prev) => ({ ...prev, image: res.url }));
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
        const res = await uploadEditorImageToSupabaseStorage(file);
        uploadedUrls.push(res.url);
      }
      setDraft((prev) => ({
        ...prev,
        detailImages: [...(prev.detailImages || []), ...uploadedUrls],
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = (draft.title || '').trim();
    if (!cleanTitle) {
      await appAlert('상품명을 입력해 주세요.');
      return;
    }

    const sanitizedHtml = sanitizeRichHtml(richContent);
    const plainSummary = stripHtmlToPlainText(sanitizedHtml);

    const finalProduct: Product = {
      ...draft,
      title: cleanTitle,
      location: (draft.location || '').trim() || '호치민',
      duration: (draft.duration || '').trim() || '3박 5일',
      price: Math.max(0, Number(draft.price) || 0),
      description: plainSummary || cleanTitle,
      detailContent: sanitizedHtml,
      inclusions: (draft.inclusions || '').trim(),
      exclusions: (draft.exclusions || '').trim(),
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
      onClick={() => !isSaving && onClose()}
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
                </div>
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

            <RichTextEditor value={richContent} onChange={setRichContent} />
          </div>

          {/* 3. Dedicated Inclusions & Exclusions Inputs */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-3 shadow-2xs">
            <h3 className="text-sm font-extrabold text-gray-900 border-b border-gray-100 pb-2.5">
              3. 포함 사항 및 불포함 사항
            </h3>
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
                  placeholder={`예:\n• 전 일정 특급 호텔 1인 1실 및 조식\n• 정규 18홀 그린피 · 카트비 · 캐디피\n• 전 일정 VIP 전용 리무진 및 기사`}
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
                  placeholder={`예:\n• 왕복 국제선 항공권\n• 캐디 팁 ($15~20 / 18홀 / 1인)\n• 개인 경비 및 중·석식`}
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

            {/* Itinerary */}
            <div className="space-y-2.5 pt-2 border-t border-gray-100">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-700">일차별 추천 일정표</label>
                <button
                  type="button"
                  onClick={handleAddItineraryDay}
                  className="px-3 py-1 rounded-lg bg-[#0A7E54] text-white text-xs font-bold hover:bg-[#086945] cursor-pointer transition"
                >
                  + 일차 추가
                </button>
              </div>
              <div className="space-y-2.5">
                {draft.itinerary?.map((day, dIdx) => (
                  <div key={dIdx} className="bg-gray-50 p-3 rounded-xl border border-gray-200 space-y-2">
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
                    <div className="space-y-1.5">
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
                  </div>
                ))}
                {(!draft.itinerary || draft.itinerary.length === 0) && (
                  <p className="text-xs text-gray-400 text-center py-3">
                    등록된 일정표가 없습니다. 필요한 경우 [+ 일차 추가]를 눌러 작성해 주세요.
                  </p>
                )}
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
