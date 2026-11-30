import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Product } from '../types';
import AdaptiveImageViewer from './AdaptiveImageViewer';
import BackButton from './BackButton';
import RichHtmlContent from './RichHtmlContent';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { stripHtmlToPlainText } from '../utils/richTextUtils';

interface Props {
  product: Product;
  onClose: () => void;
  onOpenQuotation?: (productId: string) => void;
}

const KAKAO_OPEN_CHAT_URL = 'https://open.kakao.com/o/sSFSVlZi';

const extractCoreTag = (product: Product): string => {
  const combined = `${product.title} ${stripHtmlToPlainText(product.description)}`;
  if (/블러프|오션|링크스|해변/.test(combined)) return '오션 링크스 골프';
  if (/야간|나이트/.test(combined)) return '야간 라운딩';
  if (/풀빌라/.test(combined)) return '프라이빗 풀빌라';
  if (/카지노/.test(combined)) return '카지노 · VIP 리조트';
  if (/VIP|의전/.test(combined)) return 'VIP 전담 의전';
  if (/고원|달랏|힐링/.test(combined)) return '고원 힐링 골프';
  if (/3색|명문|라운딩/.test(combined)) return '명문 3색 골프';
  if (product.type === 'golf') return '프리미엄 골프';
  if (product.type === 'hotel') return '럭셔리 리조트';
  return 'VIP 맞춤 투어';
};

const parseListLines = (raw?: string): string[] => {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[•·\-*]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
};

const ProductDetailModal: React.FC<Props> = ({ product, onClose, onOpenQuotation }) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useBodyScrollLock(Boolean(product));

  useEffect(() => {
    setActiveImageIdx(0);
  }, [product?.id]);

  useEffect(() => {
    const handleSubViewBack = (e: Event) => {
      onClose();
      (e as CustomEvent)?.detail?.handled?.();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('mango_subview_back', handleSubViewBack, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mango_subview_back', handleSubViewBack, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const images = useMemo(() => {
    const list =
      product.detailImages && product.detailImages.length > 0
        ? product.detailImages
        : product.image
          ? [product.image]
          : [];
    return Array.from(new Set(list.filter(Boolean)));
  }, [product.detailImages, product.image]);

  const typeLabel =
    product.type === 'golf'
      ? '프리미엄 골프'
      : product.type === 'hotel'
        ? '호텔 & 풀빌라'
        : 'VIP 투어';

  const coreTag = useMemo(() => extractCoreTag(product), [product]);
  const summaryText = useMemo(
    () => stripHtmlToPlainText(product.description),
    [product.description]
  );
  const inclusionItems = useMemo(() => parseListLines(product.inclusions), [product.inclusions]);
  const exclusionItems = useMemo(() => parseListLines(product.exclusions), [product.exclusions]);

  const detailPageContent = (
    <div
      className="fixed inset-0 z-[10000] w-full max-w-full bg-[#F5F7F6] overflow-y-auto overscroll-contain animate-fade-in"
      style={{ WebkitOverflowScrolling: 'touch' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-modal-title"
    >
      {/* Sticky Top Navigation Bar */}
      <header
        className="sticky top-0 z-30 bg-[#ffffff] border-b border-black/[0.07]"
        style={{ backgroundColor: '#ffffff', paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-7xl mx-auto px-3.5 sm:px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <BackButton onClick={onClose} variant="light" label="뒤로가기" className="shrink-0 border border-black/[0.08]" />
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#727278] min-w-0">
              <span className="font-bold text-[#0A7E54] shrink-0">{typeLabel}</span>
              <span aria-hidden="true" className="text-gray-300">·</span>
              <span className="truncate font-medium text-gray-900">{product.title}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="상세 페이지 닫기"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] flex items-center justify-center text-[#5A5A60] hover:text-gray-900 hover:bg-gray-200 active:scale-90 transition font-bold text-sm shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
      </header>

      {/* Main Dedicated Full-Screen Product Detail Canvas */}
      <main
        className="max-w-7xl mx-auto px-0 md:px-4 pt-0 md:pt-7 pb-14 md:pb-16 space-y-3 md:space-y-6"
        style={{ paddingBottom: 'calc(3.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* 1. Top Section: Gallery (Left) + Product Summary & CTA (Right) */}
        <section className="bg-white rounded-none md:rounded-3xl border-b md:border border-black/[0.07] p-4 sm:p-6 lg:p-8 shadow-none md:shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 items-start">
            {/* Left: Image Gallery */}
            <div className="lg:col-span-7 min-w-0">
              {images.length > 0 ? (
                <AdaptiveImageViewer
                  images={images}
                  activeIdx={activeImageIdx}
                  onIdxChange={setActiveImageIdx}
                  altPrefix={product.title}
                />
              ) : (
                <div className="w-full h-[260px] sm:h-[360px] rounded-2xl bg-[#ECFDF5] flex flex-col items-center justify-center text-[#0A7E54] p-6 text-center">
                  <span className="text-xs font-bold tracking-wider uppercase">{typeLabel}</span>
                  <p className="text-lg font-extrabold text-gray-900 mt-1">{product.title}</p>
                </div>
              )}
            </div>

            {/* Right: Core Info, Price, Yellow Kakao CTA */}
            <div className="lg:col-span-5 flex flex-col gap-5 min-w-0">
              {/* Unboxed Clean Metadata Kicker */}
              <div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#0A7E54]">
                  <span>{coreTag}</span>
                  <span aria-hidden="true" className="text-gray-300">·</span>
                  <span className="text-[#3A3A3C] font-semibold">{product.location}</span>
                  {product.duration && (
                    <>
                      <span aria-hidden="true" className="text-gray-300">·</span>
                      <span className="text-[#727278] font-medium">{product.duration}</span>
                    </>
                  )}
                </div>

                <h1
                  id="product-detail-modal-title"
                  className="mt-2 text-xl sm:text-2xl lg:text-[26px] font-extrabold tracking-tight text-gray-900 leading-snug break-keep"
                >
                  {product.title}
                </h1>

                {summaryText && (
                  <p className="mt-2.5 text-xs sm:text-sm text-[#5A5A60] leading-relaxed line-clamp-3 break-keep">
                    {summaryText}
                  </p>
                )}
              </div>

              {/* Spec Summary Strip */}
              <dl className="grid grid-cols-2 gap-3 border-y border-black/[0.07] py-3.5 text-xs sm:text-[13px]">
                <div>
                  <dt className="text-[#727278] font-medium">상품 구분 / 지역</dt>
                  <dd className="font-bold text-gray-900 mt-0.5">
                    {typeLabel} · {product.location}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#727278] font-medium">기본 일정</dt>
                  <dd className="font-bold text-[#0A7E54] mt-0.5">
                    {product.duration || '맞춤 일정 조율'}
                  </dd>
                </div>
              </dl>

              {/* Price Panel */}
              <div className="rounded-2xl border border-[#0A7E54]/15 bg-[#ECFDF5]/65 p-4 sm:p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <p className="text-[11px] sm:text-xs font-bold text-[#0A7E54]">
                      1인 시작 가격 (맞춤 일정 조율 가능)
                    </p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[#0A7E54] tabular-nums mt-1 tracking-tight">
                      ${Number(product.price || 0).toLocaleString()}{' '}
                      <span className="text-xs sm:text-sm font-semibold text-[#5A5A60]">USD~</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2.5 pt-0.5">
                <a
                  href={KAKAO_OPEN_CHAT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 bg-[#FEE500] hover:bg-[#F5DC00] text-[#191919] rounded-2xl font-extrabold text-sm sm:text-[15px] shadow-sm border border-black/[0.08] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 3C6.48 3 2 6.58 2 11c0 2.84 1.88 5.33 4.71 6.73l-.96 3.55c-.08.3.26.54.52.37l4.2-2.77c.5.08 1.01.12 1.53.12 5.52 0 10-3.58 10-8s-4.48-8-10-8Z" />
                  </svg>
                  <span>카카오톡 1:1 견적 문의</span>
                </a>

                {onOpenQuotation && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenQuotation(product.id);
                    }}
                    className="w-full py-3 px-4 rounded-2xl border border-[#0A7E54] bg-[#ECFDF5]/60 text-[#0A7E54] hover:bg-[#ECFDF5] active:scale-[0.98] transition-all duration-200 font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer"
                  >
                    1:1 견적서 보기
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Middle Section: 2-Column Comparison Table (포함 사항 / 불포함 사항) */}
        <section
          aria-labelledby="product-inclusions-heading"
          className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] overflow-hidden shadow-none md:shadow-xs"
        >
          <div className="px-4 sm:px-7 py-4 border-b border-black/[0.06] flex items-center justify-between gap-2">
            <h2
              id="product-inclusions-heading"
              className="text-sm sm:text-base font-extrabold tracking-tight text-gray-900"
            >
              포함 · 불포함 사항 안내
            </h2>
            <span className="text-[11px] sm:text-xs text-[#727278] font-medium">
              인원 및 옵션에 따라 맞춤 조정 가능
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-black/[0.07]">
            {/* Left: 포함 사항 */}
            <div className="flex flex-col">
              <div className="px-4 sm:px-7 py-3 bg-[#ECFDF5]/65 border-b border-[#0A7E54]/10 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#0A7E54] shrink-0" />
                <h3 className="text-xs sm:text-sm font-extrabold text-[#0A7E54]">포함 사항</h3>
              </div>
              <div className="p-4 sm:p-7 flex-1">
                {inclusionItems.length > 0 ? (
                  <ul className="space-y-2.5">
                    {inclusionItems.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1F2937] leading-relaxed break-keep"
                      >
                        <span className="text-[#0A7E54] font-extrabold mt-0.5 shrink-0" aria-hidden="true">
                          ✓
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs sm:text-sm text-[#727278] leading-relaxed break-keep">
                    일정 및 인원 구성에 맞춰 포함 내역을 맞춤 안내드립니다.
                  </p>
                )}
              </div>
            </div>

            {/* Right: 불포함 사항 */}
            <div className="flex flex-col">
              <div className="px-4 sm:px-7 py-3 bg-rose-50/60 border-b border-rose-200/50 flex items-center gap-2">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <h3 className="text-xs sm:text-sm font-extrabold text-rose-600">불포함 사항</h3>
              </div>
              <div className="p-4 sm:p-7 flex-1">
                {exclusionItems.length > 0 ? (
                  <ul className="space-y-2.5">
                    {exclusionItems.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-[#3A3A3C] leading-relaxed break-keep"
                      >
                        <span className="text-rose-500 font-bold mt-0.5 shrink-0" aria-hidden="true">
                          •
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs sm:text-sm text-[#727278] leading-relaxed break-keep">
                    개인 경비 및 선택 옵션은 상담 시 별도 안내드립니다.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Bottom Body Section: Admin Rich Text & Embedded Photos */}
        <section
          aria-labelledby="product-body-heading"
          className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] p-5 sm:p-8 lg:p-10 shadow-none md:shadow-xs"
        >
          <div className="max-w-4xl mx-auto">
            <h2
              id="product-body-heading"
              className="text-sm sm:text-base font-extrabold tracking-tight text-[#0A7E54] pb-3 mb-5 border-b border-black/[0.06]"
            >
              상품 상세 안내
            </h2>
            <div className="w-full overflow-x-hidden">
              <RichHtmlContent
                content={product.detailContent || product.description}
                className="text-[14px] sm:text-[15px] lg:text-base leading-[1.8] text-[#2C2C2E] [&_img]:w-auto [&_img]:max-w-full [&_img]:my-5 [&_img]:rounded-2xl"
              />
            </div>
          </div>
        </section>

        {/* Optional Day-by-Day Itinerary (Preserved) */}
        {product.itinerary && product.itinerary.length > 0 && (
          <section
            aria-labelledby="product-itinerary-heading"
            className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] p-5 sm:p-8 shadow-none md:shadow-xs"
          >
            <div className="max-w-4xl mx-auto space-y-3.5">
              <h2
                id="product-itinerary-heading"
                className="text-sm sm:text-base font-extrabold tracking-tight text-[#0A7E54]"
              >
                추천 일정표
              </h2>
              <ul className="rounded-2xl border border-black/[0.07] bg-[#FAFAFA] divide-y divide-black/[0.06]">
                {product.itinerary.map((dayItem) => (
                  <li key={dayItem.day} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start gap-2.5 sm:gap-4">
                    <span className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#0A7E54] text-xs font-extrabold shrink-0 self-start tabular-nums">
                      DAY {dayItem.day}
                    </span>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
                      {dayItem.activities.map((act, idx) => (
                        <li key={idx}>• {act}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(detailPageContent, document.body);
  }
  return detailPageContent;
};

export default ProductDetailModal;
