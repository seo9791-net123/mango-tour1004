import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Building2,
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  FileText,
  Flag,
  Minus,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Utensils,
  XCircle,
} from 'lucide-react';
import { Product, ProductHighlightIconKey } from '../types';
import AdaptiveImageViewer from './AdaptiveImageViewer';
import BackButton from './BackButton';
import RichHtmlContent from './RichHtmlContent';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { stripHtmlToPlainText } from '../utils/richTextUtils';
import { sendQuotationToTelegram } from '../utils/telegramService';
import { QuotationContactPromptModal, QuotationSendSuccessModal } from './QuotationSendModals';
import { trackVisitorAction } from '../utils/analyticsTracker';
import {
  CorePointTabKey,
  getItineraryDayTitle,
  getProductBookingNoticeItems,
  getProductCorePointSections,
  getProductDisplayPricing,
  getProductGolfCourseItems,
  getProductGroupBenefitNotice,
  getProductHashtags,
  getProductHighlights,
  getProductStructuredExclusions,
  getProductStructuredInclusions,
  unifyDinnerText,
} from '../utils/productDisplayUtils';

interface Props {
  product: Product;
  onClose: () => void;
  onOpenQuotation?: (productId: string, personCount?: number) => void;
}

const USD_TO_KRW = 1360;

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

const HighlightIcon: React.FC<{ iconKey: ProductHighlightIconKey }> = ({ iconKey }) => {
  const cls = 'w-5 h-5 text-[#0A7E54] shrink-0';
  switch (iconKey) {
    case 'calendar':
      return <Calendar className={cls} aria-hidden="true" />;
    case 'golf':
      return <Flag className={cls} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'car':
      return <Car className={cls} aria-hidden="true" />;
    case 'hotel':
      return <Building2 className={cls} aria-hidden="true" />;
    case 'guide':
      return <UserCheck className={cls} aria-hidden="true" />;
    case 'utensils':
      return <Utensils className={cls} aria-hidden="true" />;
    case 'sparkles':
    default:
      return <Sparkles className={cls} aria-hidden="true" />;
  }
};

const CoreTabIcon: React.FC<{
  tabKey: CorePointTabKey;
  active: boolean;
  onDarkBg?: boolean;
}> = ({ tabKey, active, onDarkBg = false }) => {
  const cls = `w-4 h-4 shrink-0 transition-colors ${
    active
      ? onDarkBg
        ? 'text-white'
        : 'text-[#0B5D3B]'
      : 'text-gray-500 group-hover:text-[#0B5D3B]'
  }`;
  switch (tabKey) {
    case 'keyPoint':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'golfCourse':
      return <Flag className={cls} aria-hidden="true" />;
    case 'hotelStay':
      return <Building2 className={cls} aria-hidden="true" />;
    case 'vehicleCare':
    default:
      return <Car className={cls} aria-hidden="true" />;
  }
};

const ProductDetailModal: React.FC<Props> = ({ product, onClose, onOpenQuotation }) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [adultCount, setAdultCount] = useState(1);
  const [activeCoreTab, setActiveCoreTab] = useState<CorePointTabKey>('keyPoint');
  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>(() => {
    const initial: Record<number, boolean> = {};
    (product.itinerary || []).forEach((d) => {
      initial[d.day] = true;
    });
    return initial;
  });
  const [expandedNotices, setExpandedNotices] = useState<Record<string, boolean>>({
    reservationNotice: true,
    cancellationPolicy: false,
    roundingNotice: false,
  });
  const [savedCustomerName, setSavedCustomerName] = useState('');
  const [savedCustomerContact, setSavedCustomerContact] = useState('');
  const [savedCustomerNotes, setSavedCustomerNotes] = useState('');
  const [showTelegramContactModal, setShowTelegramContactModal] = useState(false);
  const [showTelegramSuccessModal, setShowTelegramSuccessModal] = useState(false);
  const [isSendingToTelegram, setIsSendingToTelegram] = useState(false);
  const [telegramSendError, setTelegramSendError] = useState<string | null>(null);

  useBodyScrollLock(Boolean(product));

  useEffect(() => {
    setActiveImageIdx(0);
    setAdultCount(1);
    setActiveCoreTab('keyPoint');
    const nextDays: Record<number, boolean> = {};
    (product.itinerary || []).forEach((d) => {
      nextDays[d.day] = true;
    });
    setExpandedDays(nextDays);
    setExpandedNotices({
      reservationNotice: true,
      cancellationPolicy: false,
      roundingNotice: false,
    });
    if (product?.title) {
      void trackVisitorAction('product_view', `[상품상세] ${product.title}`, {
        productId: product.id,
        location: product.location,
      });
    }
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
    const primary = (product.image || '').trim();
    const gallery = Array.isArray(product.detailImages) ? product.detailImages : [];
    return Array.from(
      new Set([primary, ...gallery].map((u) => (u || '').trim()).filter(Boolean))
    );
  }, [product.detailImages, product.image]);

  const typeLabel =
    product.type === 'golf'
      ? '프리미엄 골프'
      : product.type === 'hotel'
        ? '호텔 & 풀빌라'
        : 'VIP 투어';

  const coreTag = useMemo(() => extractCoreTag(product), [product]);
  const hashtags = useMemo(() => getProductHashtags(product), [product]);
  const highlights = useMemo(() => getProductHighlights(product), [product]);
  const golfCourseItems = useMemo(() => getProductGolfCourseItems(product), [product]);
  const structuredInclusions = useMemo(
    () => getProductStructuredInclusions(product),
    [product]
  );
  const structuredExclusions = useMemo(
    () => getProductStructuredExclusions(product),
    [product]
  );
  const corePointSections = useMemo(() => getProductCorePointSections(product), [product]);
  const activeCoreSection = useMemo(
    () => corePointSections.find((s) => s.key === activeCoreTab) || corePointSections[0],
    [corePointSections, activeCoreTab]
  );
  const bookingNoticeItems = useMemo(() => getProductBookingNoticeItems(product), [product]);

  const allItineraryExpanded = useMemo(() => {
    const days = product.itinerary || [];
    if (days.length === 0) return false;
    return days.every((d) => Boolean(expandedDays[d.day]));
  }, [product.itinerary, expandedDays]);

  const handleToggleAllDays = () => {
    const days = product.itinerary || [];
    const targetState = !allItineraryExpanded;
    const next: Record<number, boolean> = {};
    days.forEach((d) => {
      next[d.day] = targetState;
    });
    setExpandedDays(next);
  };

  const pricing = useMemo(() => getProductDisplayPricing(product), [product]);
  const groupBenefitNotice = useMemo(() => getProductGroupBenefitNotice(product), [product]);
  const unitPriceUSD = pricing.displayPriceUSD;
  const unitPriceKRW = Math.round(unitPriceUSD * USD_TO_KRW);
  const totalUSD = unitPriceUSD * adultCount;
  const totalKRW = Math.round(totalUSD * USD_TO_KRW);

  const executeProductTelegramSend = async (info: {
    customerName: string;
    customerContact: string;
    customerNotes: string;
  }) => {
    if (isSendingToTelegram) return;
    setIsSendingToTelegram(true);
    setTelegramSendError(null);
    try {
      setSavedCustomerName(info.customerName);
      setSavedCustomerContact(info.customerContact);
      setSavedCustomerNotes(info.customerNotes);

      const includedLines = structuredInclusions.flatMap((group) =>
        group.items.map((item) => `[${group.category}] ${item}`)
      );
      if (golfCourseItems.length > 0) {
        includedLines.unshift(
          `[포함 골프장] ${golfCourseItems.map((c) => c.name).join(' · ')}`
        );
      }

      await sendQuotationToTelegram({
        customerName: info.customerName,
        customerContact: info.customerContact,
        productTitle: product.title,
        region: product.location,
        duration: product.duration,
        personCount: adultCount,
        selectedOptions: includedLines,
        perPersonUSD: unitPriceUSD,
        perPersonKRW: unitPriceKRW,
        totalUSD,
        totalKRW,
        customerNotes: info.customerNotes,
        sourceLabel: '상품 상세 견적 안내',
      });

      setShowTelegramContactModal(false);
      setShowTelegramSuccessModal(true);
    } catch (err) {
      setTelegramSendError(
        err instanceof Error ? err.message : '담당자 전송 중 오류가 발생했습니다.'
      );
    } finally {
      setIsSendingToTelegram(false);
    }
  };

  const handleClickSendToManager = async () => {
    if (isSendingToTelegram) return;
    if (savedCustomerName.trim() && savedCustomerContact.trim()) {
      await executeProductTelegramSend({
        customerName: savedCustomerName.trim(),
        customerContact: savedCustomerContact.trim(),
        customerNotes: savedCustomerNotes.trim(),
      });
    } else {
      setTelegramSendError(null);
      setShowTelegramContactModal(true);
    }
  };

  const highlightGridColsClass =
    highlights.length <= 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : highlights.length === 5
        ? 'grid-cols-3 sm:grid-cols-5'
        : highlights.length === 6
          ? 'grid-cols-3 sm:grid-cols-6'
          : 'grid-cols-2 sm:grid-cols-4';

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
            <BackButton
              onClick={onClose}
              variant="light"
              label="뒤로가기"
              className="shrink-0 border border-black/[0.08]"
            />
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#727278] min-w-0">
              <span className="font-bold text-[#0A7E54] shrink-0">{typeLabel}</span>
              <span aria-hidden="true" className="text-gray-300">
                ·
              </span>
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

      {/* Main Dedicated Full-Screen Product Detail Canvas (70% Left / 30% Sticky Right) */}
      <main
        className="max-w-7xl mx-auto px-0 md:px-4 pt-0 md:pt-7 pb-14 md:pb-16"
        style={{ paddingBottom: 'calc(3.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* 유형별 단체 혜택 안내 박스 */}
        <div className="px-3.5 pt-3 pb-1 md:px-0 md:pt-0 md:mb-4">
          <div
            role="note"
            className={`rounded-2xl border px-4 py-3 text-xs sm:text-[13px] font-semibold leading-relaxed break-keep shadow-2xs ${
              groupBenefitNotice.isGolf
                ? 'bg-[#ECFDF5] border-[#0A7E54]/20 text-[#065F46]'
                : 'bg-amber-50/90 border-amber-200 text-amber-950'
            }`}
          >
            {groupBenefitNotice.message}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)] gap-3.5 sm:gap-5 lg:gap-7 items-start">
          {/* LEFT 70% - TOP: Title, Hashtags, Gallery & Key Summary Icon Bar */}
          <section className="lg:col-start-1 lg:col-end-2 min-w-0 bg-white rounded-none md:rounded-3xl border-b md:border border-black/[0.07] p-4 sm:p-6 lg:p-8 shadow-none md:shadow-xs">
            {/* Unboxed Metadata Kicker */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#0A7E54]">
              <span>{coreTag}</span>
              <span aria-hidden="true" className="text-gray-300">
                ·
              </span>
              <span className="text-[#3A3A3C] font-semibold">{product.location}</span>
              {product.duration && (
                <>
                  <span aria-hidden="true" className="text-gray-300">
                    ·
                  </span>
                  <span className="text-[#727278] font-medium">{product.duration}</span>
                </>
              )}
            </div>

            {/* Product Title */}
            <h1
              id="product-detail-modal-title"
              className="mt-2 text-xl sm:text-2xl lg:text-[28px] font-extrabold tracking-tight text-gray-900 leading-snug break-keep"
              style={{ textWrap: 'balance' }}
            >
              {product.title}
            </h1>

            {/* Hashtags */}
            {hashtags.length > 0 && (
              <div
                aria-label="상품 핵심 키워드"
                className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-[13px] font-semibold text-[#0A7E54]"
              >
                {hashtags.map((tag) => (
                  <span key={tag} className="whitespace-nowrap">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Gallery */}
            <div className="mt-5">
              {images.length > 0 ? (
                <AdaptiveImageViewer
                  images={images}
                  activeIdx={activeImageIdx}
                  onIdxChange={setActiveImageIdx}
                  altPrefix={product.title}
                />
              ) : (
                <div className="w-full h-[240px] sm:h-[360px] rounded-2xl bg-[#ECFDF5] flex flex-col items-center justify-center text-[#0A7E54] p-6 text-center">
                  <span className="text-xs font-bold tracking-wider uppercase">{typeLabel}</span>
                  <p className="text-lg font-extrabold text-gray-900 mt-1">{product.title}</p>
                </div>
              )}
            </div>

            {/* 5~6 Key Summary Icon Bar */}
            {highlights.length > 0 && (
              <div className="mt-5">
                <ul
                  aria-label="상품 핵심 특징"
                  className={`grid ${highlightGridColsClass} gap-px bg-black/[0.07] border border-black/[0.07] rounded-2xl overflow-hidden`}
                >
                  {highlights.map((item, idx) => (
                    <li
                      key={`${item.label}-${idx}`}
                      className="bg-[#FAFAFB] px-2 py-3.5 sm:py-4 flex flex-col items-center justify-center text-center gap-1.5"
                    >
                      <HighlightIcon iconKey={item.iconKey || 'sparkles'} />
                      <span className="text-[11px] sm:text-xs font-bold text-gray-800 leading-tight break-keep">
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* RIGHT 30% - STICKY QUOTE & INQUIRY PANEL */}
          <aside
            aria-label="예상 견적 계산 및 상담 패널"
            className="lg:col-start-2 lg:col-end-3 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-[calc(3.5rem+env(safe-area-inset-top,0px)+1.5rem)] min-w-0"
          >
            <div className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.08] p-5 sm:p-6 shadow-none md:shadow-sm space-y-5">
              {/* Panel Header */}
              <div className="pb-3.5 border-b border-black/[0.06] flex items-baseline justify-between gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-gray-900 tracking-tight">
                  예약 안내 · 상담
                </h2>
                <span className="text-xs font-medium text-[#727278] whitespace-nowrap">
                  {product.location} · {product.duration || '맞춤 일정'}
                </span>
              </div>

              {/* 1인 기준 단가 */}
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <span className="text-xs sm:text-[13px] font-semibold text-[#5A5A60] block">
                    1인 기준 단가
                  </span>
                  <span className="block text-[11px] font-medium text-[#727278]">
                    {pricing.compactBasisLabel}
                  </span>
                </div>
                <div className="text-right tabular-nums">
                  <span className="text-base sm:text-lg font-extrabold text-gray-900">
                    ${unitPriceUSD.toLocaleString()}~ USD
                  </span>
                  <span className="block text-[11px] font-medium text-[#727278]">
                    약 {unitPriceKRW.toLocaleString()}원 / 1인
                  </span>
                </div>
              </div>

              {/* 성인 인원 선택 (- / +) */}
              <div className="flex items-center justify-between gap-3 py-3 border-y border-black/[0.06]">
                <div>
                  <span className="block text-xs sm:text-[13px] font-bold text-gray-900">
                    성인 인원 선택
                  </span>
                  <span className="block text-[11px] text-[#727278]">만 12세 이상 기준</span>
                </div>

                <div className="inline-flex items-center rounded-xl border border-black/[0.1] bg-[#FAFAFB] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setAdultCount((c) => Math.max(1, c - 1))}
                    disabled={adultCount <= 1}
                    aria-label="성인 인원 감소"
                    className="w-10 h-10 flex items-center justify-center text-gray-700 hover:bg-gray-100 active:bg-gray-200 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="min-w-[68px] text-center text-sm font-extrabold text-gray-900 tabular-nums px-2 whitespace-nowrap">
                    성인 {adultCount}명
                  </span>
                  <button
                    type="button"
                    onClick={() => setAdultCount((c) => Math.min(30, c + 1))}
                    disabled={adultCount >= 30}
                    aria-label="성인 인원 증가"
                    className="w-10 h-10 flex items-center justify-center text-gray-700 hover:bg-gray-100 active:bg-gray-200 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 총 예상 견적 금액 (USD + KRW 병기) */}
              <div className="rounded-2xl border border-[#0A7E54]/15 bg-[#ECFDF5]/65 p-4 space-y-1">
                <p className="text-[11px] sm:text-xs font-bold text-[#0A7E54]">
                  총 예상 견적 금액 (성인 {adultCount}인 기준)
                </p>
                <p className="text-2xl sm:text-[26px] font-extrabold text-[#0A7E54] tabular-nums tracking-tight leading-tight">
                  ${totalUSD.toLocaleString()}{' '}
                  <span className="text-xs sm:text-sm font-semibold text-[#5A5A60]">USD</span>
                </p>
                <p className="text-xs sm:text-sm font-bold text-gray-800 tabular-nums">
                  약 {totalKRW.toLocaleString()}원
                </p>
                <p className="mt-2 pt-2.5 border-t border-[#0A7E54]/15 flex items-center gap-1.5 text-xs sm:text-[13px] font-extrabold text-[#065F46] leading-snug">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#0A7E54]" aria-hidden="true" />
                  <span>시즌/옵션에 따라 최종 견적 조정 가능</span>
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleClickSendToManager}
                  disabled={isSendingToTelegram}
                  className="w-full py-3.5 px-4 bg-[#FEE500] hover:bg-[#F5DC00] text-[#191919] rounded-2xl font-extrabold text-sm sm:text-[15px] shadow-xs border border-black/[0.08] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSendingToTelegram ? (
                    <>
                      <span
                        className="inline-block w-4 h-4 border-2 border-[#191919]/25 border-t-[#191919] rounded-full animate-spin shrink-0"
                        aria-hidden="true"
                      />
                      <span>전송 중...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>담당자에게 전송하기</span>
                    </>
                  )}
                </button>

                {onOpenQuotation && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenQuotation(product.id, adultCount);
                    }}
                    className="w-full py-3.5 px-4 rounded-2xl bg-[#0A7E54] hover:bg-[#086945] text-white active:scale-[0.98] transition-all duration-200 font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer shadow-xs"
                  >
                    1:1 견적서 보기
                  </button>
                )}
              </div>

              <p className="text-[11px] text-center text-[#727278] leading-snug">
                전담 매니저 1:1 일정 맞춤 · 노쇼핑·노옵션 보장
              </p>

              {/* 간편 예약 및 안심 결제 절차 안내 */}
              <div className="rounded-2xl border border-[#0B5D3B]/15 bg-[#F6FAF8] p-3.5 sm:p-4 space-y-2 text-left">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0B5D3B]">
                  <ShieldCheck className="w-4 h-4 text-[#C5A028] shrink-0" aria-hidden="true" />
                  <span>간편 예약 및 안심 결제 절차</span>
                </div>
                <p className="text-[11px] sm:text-xs font-semibold text-gray-800 leading-relaxed break-keep">
                  Step 1. 온라인 견적 신청 → Step 2. 담당 매니저 티오프/객실 확정 안내 → Step 3. 예약금 결제 (원화 KRW 국내 계좌이체 가능) → Step 4. 확정 바우처 발급 및 현지 VIP 의전
                </p>
                <p className="text-[10.5px] sm:text-[11px] text-[#5A5A60] leading-snug break-keep pt-1.5 border-t border-[#0B5D3B]/10">
                  ※ 별도의 해외 송금 수수료 없이 원화(KRW) 국내 계좌이체로 편리하게 예약하실 수 있습니다.
                </p>
              </div>
            </div>
          </aside>

          {/* LEFT 70% - LOWER: Structured Inclusions/Exclusions, Rich Detail Content, Itinerary */}
          <div className="lg:col-start-1 lg:col-end-2 space-y-3.5 sm:space-y-6 min-w-0">
            {/* 2. Structured Inclusions & Exclusions ([숙박], [골프], [차량/가이드], [식사/기타]) */}
            <section
              aria-labelledby="product-inclusions-heading"
              className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] overflow-hidden shadow-none md:shadow-xs"
            >
              <div className="px-4 sm:px-7 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="product-inclusions-heading"
                  className="text-sm sm:text-base font-extrabold tracking-tight text-gray-900"
                >
                  포함 · 불포함 내역 안내
                </h2>
                <span className="text-[11px] sm:text-xs text-[#727278] font-medium">
                  인원 및 옵션에 따라 맞춤 조정 가능
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-black/[0.07]">
                {/* 포함 사항 */}
                <div className="flex flex-col">
                  <div className="px-4 sm:px-7 py-3 bg-[#ECFDF5]/65 border-b border-[#0A7E54]/10 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#0A7E54] shrink-0" />
                    <h3 className="text-xs sm:text-sm font-extrabold text-[#0A7E54]">포함 사항</h3>
                  </div>
                  <div className="p-4 sm:p-7 flex-1">
                    {structuredInclusions.length > 0 ? (
                      <div className="space-y-4">
                        {structuredInclusions.map((group) => (
                          <div key={group.category} className="space-y-2">
                            <span className="inline-block text-[11px] font-extrabold text-[#0A7E54] bg-[#ECFDF5] px-2 py-0.5 rounded-md">
                              [{group.category}]
                            </span>
                            <ul className="space-y-1.5 pl-0.5">
                              {group.items.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2 text-xs sm:text-sm text-[#1F2937] leading-relaxed break-keep"
                                >
                                  <span
                                    className="text-[#0A7E54] font-extrabold mt-0.5 shrink-0"
                                    aria-hidden="true"
                                  >
                                    ✓
                                  </span>
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm text-[#727278] leading-relaxed break-keep">
                        일정 및 인원 구성에 맞춰 숙박·골프·차량·가이드 포함 내역을 맞춤 안내드립니다.
                      </p>
                    )}
                  </div>
                </div>

                {/* 불포함 사항 */}
                <div className="flex flex-col">
                  <div className="px-4 sm:px-7 py-3 bg-rose-50/60 border-b border-rose-200/50 flex items-center gap-2">
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <h3 className="text-xs sm:text-sm font-extrabold text-rose-600">불포함 사항</h3>
                  </div>
                  <div className="p-4 sm:p-7 flex-1">
                    {structuredExclusions.length > 0 ? (
                      <div className="space-y-4">
                        {structuredExclusions.map((group) => (
                          <div key={group.category} className="space-y-2">
                            <span className="inline-block text-[11px] font-extrabold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">
                              [{group.category}]
                            </span>
                            <ul className="space-y-1.5 pl-0.5">
                              {group.items.map((item, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2 text-xs sm:text-sm text-[#3A3A3C] leading-relaxed break-keep"
                                >
                                  <span
                                    className="text-rose-500 font-bold mt-0.5 shrink-0"
                                    aria-hidden="true"
                                  >
                                    •
                                  </span>
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm text-[#727278] leading-relaxed break-keep">
                        항공권, 캐디·매너 팁 및 개인 경비는 상담 시 투명하게 별도 안내드립니다.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Rich Text Body & Embedded Photos */}
            <section
              aria-labelledby="product-body-heading"
              className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] p-5 sm:p-8 lg:p-9 shadow-none md:shadow-xs"
            >
              <h2
                id="product-body-heading"
                className="text-sm sm:text-base font-extrabold tracking-tight text-[#0A7E54] pb-3 mb-5 border-b border-black/[0.06]"
              >
                상품 상세 안내
              </h2>
              <div className="w-full overflow-x-hidden">
                <RichHtmlContent
                  content={
                    (product.detailContent || product.description || '').includes('<')
                      ? product.detailContent || product.description
                      : (product.detailContent || product.description || '').replace(/\s*\|\s*/g, '\n')
                  }
                  className="text-[14px] sm:text-[15px] lg:text-base leading-[1.8] text-[#2C2C2E] [&_img]:max-w-full [&_img]:h-auto [&_img]:my-5 [&_img]:rounded-2xl"
                />
              </div>

              {golfCourseItems.length > 0 && (
                <div className="mt-6 pt-5 border-t border-black/[0.06]">
                  <div className="flex items-center gap-2 mb-3.5">
                    <Flag className="w-4 h-4 text-[#0A7E54] shrink-0" aria-hidden="true" />
                    <h3 className="text-sm sm:text-[15px] font-extrabold text-gray-900 tracking-tight">
                      포함 골프장 및 코스 안내
                    </h3>
                  </div>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {golfCourseItems.map((course, idx) => (
                      <li
                        key={`${course.name}-${idx}`}
                        className="rounded-2xl border border-[#0A7E54]/15 bg-[#F8FBF9] px-4 py-3 flex items-start gap-3"
                      >
                        <span className="w-6 h-6 rounded-lg bg-[#ECFDF5] text-[#0A7E54] text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-extrabold text-gray-900 leading-snug break-keep">
                            {course.name}
                          </p>
                          {course.detail && (
                            <p className="mt-1 text-xs text-[#5A5A60] leading-relaxed break-keep">
                              {course.detail}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* 4. Core Points (Top 4-Column Horizontal Segmented Tab Bar + Detail Panel) */}
            <section
              aria-labelledby="product-core-points-heading"
              className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] overflow-hidden shadow-none md:shadow-xs"
            >
              <div className="px-4 sm:px-7 py-4 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="product-core-points-heading"
                  className="text-sm sm:text-base font-extrabold tracking-tight text-gray-900"
                >
                  핵심 포인트
                </h2>
                <span className="text-[11px] sm:text-xs text-[#727278] font-medium">
                  탭을 눌러 항목별 상세 혜택을 확인해 보세요
                </span>
              </div>

              <div className="flex flex-col">
                {/* Top 4-Column Segmented Tab Bar (2x2 on mobile, 4 equal columns on sm+) */}
                <div
                  role="tablist"
                  aria-label="핵심 포인트 항목 선택"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 sm:p-4 bg-[#FAFAFB] border-b border-black/[0.07]"
                >
                  {corePointSections.map((sec) => {
                    const isActive = sec.key === activeCoreSection.key;
                    return (
                      <button
                        key={sec.key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveCoreTab(sec.key)}
                        className={`group min-h-[44px] px-3 py-2.5 rounded-xl flex items-center justify-center gap-2 text-center text-xs sm:text-[13px] transition-all duration-150 cursor-pointer whitespace-nowrap active:scale-[0.98] ${
                          isActive
                            ? 'bg-[#0B5D3B] text-white font-bold border border-[#0B5D3B] shadow-sm'
                            : 'bg-white text-gray-700 font-semibold border border-gray-200 hover:bg-[#ECFDF5] hover:border-[#0B5D3B]/35 hover:text-[#0B5D3B]'
                        }`}
                      >
                        <CoreTabIcon tabKey={sec.key} active={isActive} onDarkBg={true} />
                        <span className="truncate">{sec.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Detail Content Box */}
                <div
                  role="tabpanel"
                  aria-label={activeCoreSection.label}
                  className="p-5 sm:p-7 flex flex-col justify-center bg-white min-w-0"
                >
                  <div className="pb-3 mb-4 border-b border-black/[0.06]">
                    <div className="flex items-center gap-2">
                      <CoreTabIcon tabKey={activeCoreSection.key} active={true} />
                      <h3 className="text-sm sm:text-base font-extrabold text-gray-900 tracking-tight break-keep">
                        {activeCoreSection.heading}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-[#727278] font-medium">
                      {activeCoreSection.subheading}
                    </p>
                  </div>

                  <ul className="space-y-2.5">
                    {activeCoreSection.lines.map((line, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1F2937] leading-relaxed break-keep"
                      >
                        <span
                          className="text-[#0A7E54] font-extrabold mt-0.5 shrink-0"
                          aria-hidden="true"
                        >
                          ✓
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* 5. Timeline Day-by-Day Itinerary (Accordion Header + Vertical Line + 3-Photo Cards) */}
            {product.itinerary && product.itinerary.length > 0 && (
              <section
                aria-labelledby="product-itinerary-heading"
                className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] p-4 sm:p-7 shadow-none md:shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-black/[0.06]">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <h2
                      id="product-itinerary-heading"
                      className="text-sm sm:text-base font-extrabold tracking-tight text-gray-900"
                    >
                      일차별 추천 일정표
                    </h2>
                    <span className="text-xs font-semibold text-[#0A7E54] tabular-nums whitespace-nowrap">
                      총 {product.itinerary.length}일
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleAllDays}
                    className="px-3 py-1.5 rounded-lg border border-black/[0.1] bg-[#FAFAFB] hover:bg-gray-100 text-[11px] sm:text-xs font-bold text-[#3A3A3C] transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {allItineraryExpanded ? '전체 접기' : '전체 펼치기'}
                  </button>
                </div>

                <div className="space-y-3">
                  {product.itinerary.map((dayItem) => {
                    const isOpen = Boolean(expandedDays[dayItem.day]);
                    const dayTitle = getItineraryDayTitle(dayItem, product);

                    return (
                      <div
                        key={dayItem.day}
                        className="rounded-2xl border border-black/[0.08] bg-[#FAFAFB] overflow-hidden"
                      >
                        {/* Clickable Day Header Bar */}
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() =>
                            setExpandedDays((prev) => ({
                              ...prev,
                              [dayItem.day]: !prev[dayItem.day],
                            }))
                          }
                          className={`w-full min-h-[54px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                            isOpen
                              ? 'bg-white border-b border-black/[0.07]'
                              : 'bg-[#FAFAFB] hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <span
                              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums shrink-0 ${
                                isOpen
                                  ? 'bg-[#0A7E54] text-white'
                                  : 'bg-[#ECFDF5] text-[#0A7E54]'
                              }`}
                            >
                              DAY {dayItem.day}
                            </span>
                            <span className="text-sm sm:text-base font-extrabold text-gray-900 truncate">
                              {dayTitle}
                            </span>
                          </div>

                          <ChevronDown
                            aria-hidden="true"
                            className={`w-4 h-4 text-[#5A5A60] shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180 text-[#0A7E54]' : ''
                            }`}
                          />
                        </button>

                        {/* Expanded Vertical Timeline Activities */}
                        {isOpen && (
                          <div className="p-4 sm:p-6 bg-white">
                            <div className="relative pl-6 sm:pl-7 space-y-3.5">
                              {/* Vertical Timeline Line */}
                              <div
                                aria-hidden="true"
                                className="absolute left-[7px] sm:left-[9px] top-2 bottom-2 w-px bg-black/[0.12]"
                              />

                              {/* Timeline Activities */}
                              {dayItem.activities.map((act, actIdx) => (
                                <div key={actIdx} className="relative flex items-start gap-2.5">
                                  <span
                                    aria-hidden="true"
                                    className="absolute -left-6 sm:-left-7 top-1.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#0A7E54] flex items-center justify-center"
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#0A7E54]" />
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-xs sm:text-sm font-semibold text-gray-800 leading-relaxed break-keep">
                                      {unifyDinnerText(act)}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="pt-1 text-[11px] sm:text-xs text-[#727278] leading-relaxed break-keep">
                  ※ 식사 메뉴 및 식당은 현지 사정과 일정에 따라 유동적으로 변경될 수 있습니다.
                </p>
              </section>
            )}

            {/* 6. Booking Notices & Cancellation Policy (Neutral Gray Box + Accordion) */}
            <section
              aria-labelledby="product-notices-heading"
              className="bg-[#F3F4F6] rounded-none md:rounded-3xl border-y md:border border-black/[0.07] p-4 sm:p-7 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-1">
                <h2
                  id="product-notices-heading"
                  className="text-sm sm:text-base font-extrabold tracking-tight text-gray-900"
                >
                  예약 안내 및 규정
                </h2>
                <span className="text-[11px] sm:text-xs text-[#5A5A60] font-medium">
                  출발 전 꼭 확인해 주세요
                </span>
              </div>

              <div className="space-y-2.5">
                {bookingNoticeItems.map((notice) => {
                  const isOpen = Boolean(expandedNotices[notice.id]);
                  const IconComp =
                    notice.id === 'reservationNotice'
                      ? FileText
                      : notice.id === 'cancellationPolicy'
                        ? ShieldAlert
                        : AlertCircle;

                  return (
                    <div
                      key={notice.id}
                      className="rounded-2xl border border-black/[0.08] bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() =>
                          setExpandedNotices((prev) => ({
                            ...prev,
                            [notice.id]: !prev[notice.id],
                          }))
                        }
                        className="w-full min-h-[48px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFB] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <IconComp
                            className={`w-4 h-4 shrink-0 ${
                              isOpen ? 'text-[#0A7E54]' : 'text-[#5A5A60]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-xs sm:text-sm font-extrabold text-gray-900 truncate">
                            {notice.title}
                          </span>
                        </div>

                        <ChevronDown
                          aria-hidden="true"
                          className={`w-4 h-4 text-[#5A5A60] shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#0A7E54]' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-black/[0.06] bg-[#FAFAFB]/70">
                          <ul className="space-y-2">
                            {notice.items.map((line, lIdx) => (
                              <li
                                key={lIdx}
                                className="flex items-start gap-2 text-xs sm:text-[13px] text-[#3A3A3C] leading-relaxed break-keep"
                              >
                                <span
                                  aria-hidden="true"
                                  className="text-[#0A7E54] font-bold mt-0.5 shrink-0"
                                >
                                  •
                                </span>
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </main>

      <QuotationContactPromptModal
        isOpen={showTelegramContactModal}
        initialName={savedCustomerName}
        initialContact={savedCustomerContact}
        initialNotes={savedCustomerNotes}
        productTitle={product.title}
        personCount={adultCount}
        totalUSD={totalUSD}
        totalKRW={totalKRW}
        isSending={isSendingToTelegram}
        errorMessage={telegramSendError}
        onClose={() => !isSendingToTelegram && setShowTelegramContactModal(false)}
        onSubmit={executeProductTelegramSend}
      />

      <QuotationSendSuccessModal
        isOpen={showTelegramSuccessModal}
        onClose={() => setShowTelegramSuccessModal(false)}
      />
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(detailPageContent, document.body);
  }
  return detailPageContent;
};

export default ProductDetailModal;
