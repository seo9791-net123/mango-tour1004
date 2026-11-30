import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { PageSection } from '../types';
import AdaptiveImageViewer from './AdaptiveImageViewer';
import BackButton from './BackButton';
import RichHtmlContent from './RichHtmlContent';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { stripHtmlToPlainText } from '../utils/richTextUtils';
import InterpreterPortfolioModal from './InterpreterPortfolioModal';
import {
  loadInterpreterPortfolioLocal,
  syncInterpreterPortfolioFromCloud,
  sanitizeSafeUrl,
  INTERPRETER_PORTFOLIO_UPDATED_EVENT,
  KAKAO_OPEN_CHAT_URL,
  InterpreterPortfolioStore,
} from '../services/interpreterPortfolioService';

interface Props {
  section: PageSection;
  pageLabel?: string;
  onClose: () => void;
}

const BUSINESS_PROTOCOL_ITEMS = [
  {
    title: '공항 패스트트랙 & 의전',
    description:
      '입국 시 VIP 패스트트랙 라인을 통한 신속한 수속 지원과 전용 차량 픽업·의전 케어를 제공합니다.',
  },
  {
    title: '프라이빗 비즈니스 룸',
    description:
      '현지 기업 미팅·투자 협약에 최적화된 프라이빗 비즈니스 룸 섭외 및 한·영·베 3개국어 전문 통역을 지원합니다.',
  },
  {
    title: '비즈니스 저녁 식사',
    description:
      '파트너십 만찬 및 VIP 접대 자리에 품격 있는 다이닝 예약과 자연스러운 비즈니스 만찬 통역을 함께합니다.',
  },
];

const SectionDetailModal: React.FC<Props> = ({ section, pageLabel, onClose }) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [showPortfolio, setShowPortfolio] = useState(false);
  const [portraitError, setPortraitError] = useState(false);
  const [portfolioStore, setPortfolioStore] = useState<InterpreterPortfolioStore>(() =>
    loadInterpreterPortfolioLocal()
  );

  const isBusinessInterpreter =
    section.title.includes('기업 미팅') && section.title.includes('통역');

  useBodyScrollLock(Boolean(section));

  useEffect(() => {
    setActiveImageIdx(0);
  }, [section?.title]);

  useEffect(() => {
    if (!isBusinessInterpreter) return;

    let mounted = true;
    void syncInterpreterPortfolioFromCloud().then((cloudStore) => {
      if (mounted && cloudStore) {
        setPortfolioStore(cloudStore);
        setPortraitError(false);
      }
    });

    const handlePortfolioUpdated = (e: Event) => {
      const detail = (e as CustomEvent<InterpreterPortfolioStore>)?.detail;
      if (detail) {
        setPortfolioStore(detail);
        setPortraitError(false);
      } else {
        setPortfolioStore(loadInterpreterPortfolioLocal());
      }
    };

    window.addEventListener(INTERPRETER_PORTFOLIO_UPDATED_EVENT, handlePortfolioUpdated);
    return () => {
      mounted = false;
      window.removeEventListener(INTERPRETER_PORTFOLIO_UPDATED_EVENT, handlePortfolioUpdated);
    };
  }, [isBusinessInterpreter]);

  useEffect(() => {
    const handleSubViewBack = (e: Event) => {
      if (showPortfolio) {
        e.stopImmediatePropagation();
        setShowPortfolio(false);
        (e as CustomEvent)?.detail?.handled?.();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showPortfolio) {
        onClose();
      }
    };
    window.addEventListener('mango_subview_back', handleSubViewBack, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mango_subview_back', handleSubViewBack, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showPortfolio, onClose]);

  const images = useMemo(() => {
    const list =
      section.detailImages && section.detailImages.length > 0
        ? section.detailImages
        : [];
    return Array.from(new Set(list.filter(Boolean)));
  }, [section.detailImages]);

  const customDetailHtml = (section.detailContent || section.content || '').trim();
  const summaryPlainText = useMemo(
    () => stripHtmlToPlainText(section.content || section.detailContent || ''),
    [section.content, section.detailContent]
  );

  const hasExtraAdminNotes =
    Boolean(customDetailHtml) &&
    !customDetailHtml.includes('공항 패스트트랙 & 의전') &&
    !customDetailHtml.includes('프라이빗 비즈니스 룸') &&
    !customDetailHtml.includes('비즈니스 저녁 식사');

  const profile = portfolioStore.profile;
  const businessKakaoUrl = sanitizeSafeUrl(profile.kakaoUrl) || KAKAO_OPEN_CHAT_URL;
  const kakaoUrl = isBusinessInterpreter ? businessKakaoUrl : KAKAO_OPEN_CHAT_URL;
  const displayCategoryLabel = pageLabel || (isBusinessInterpreter ? '비지니스' : 'VIP 큐레이션');

  const modalContent = (
    <>
      <div
        className="fixed inset-0 z-[10000] w-full max-w-full pt-safe md:pt-0 flex items-end justify-center p-0 bg-black/45 backdrop-blur-xs animate-fade-in overscroll-contain md:block md:bg-[#F5F7F6] md:backdrop-blur-none md:overflow-y-auto"
        style={{ WebkitOverflowScrolling: 'touch' }}
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="section-detail-page-title"
      >
        <div
          className="bg-white overflow-hidden shadow-2xl w-full max-w-full max-h-[92dvh] rounded-t-3xl flex flex-col animate-ios-sheet-up md:w-full md:max-w-none md:h-auto md:max-h-none md:rounded-none md:shadow-none md:bg-transparent md:overflow-visible md:animate-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* ================= MOBILE (< 768px): Existing Mobile Sheet Layout Preserved ================= */}
          <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mt-2.5 mb-1 md:hidden shrink-0" />
          {/* Mobile Header */}
          <div className="md:hidden px-4 sm:px-5 py-3 border-b border-black/[0.06] flex justify-between items-center bg-white sticky top-0 z-10 shrink-0">
            <h2 className="text-base sm:text-xl font-bold tracking-tight text-gray-900 line-clamp-1">
              {section.title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="w-8 h-8 rounded-full bg-[#F2F2F7] flex items-center justify-center text-[#8E8E93] hover:text-gray-900 active:scale-90 transition font-bold text-sm shrink-0 ml-2 cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Mobile Scrollable Body */}
          {isBusinessInterpreter ? (
            <div
              className="md:hidden flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 pb-24 space-y-5"
              style={{ WebkitOverflowScrolling: 'touch', paddingBottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))' }}
            >
              {/* Top Interpreter Profile Card */}
              <div className="rounded-2xl border border-[#1E6B4B]/15 bg-[#F8FBF9] p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-3.5 sm:gap-4">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-[#ECFDF5] border border-[#1E6B4B]/20 shrink-0">
                    {!portraitError && profile.portraitUrl ? (
                      <img
                        key={profile.portraitUrl}
                        src={profile.portraitUrl}
                        alt={`${profile.name} (${profile.nickname}) 전담 통역사 겸 MC`}
                        referrerPolicy="no-referrer"
                        onError={() => setPortraitError(true)}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#1E6B4B] text-white font-bold text-lg">
                        MT
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] sm:text-xs font-bold text-[#1E6B4B] tracking-wide">
                      MANGO TOUR 전담 통역사 겸 MC
                    </p>
                    <h3 className="text-base sm:text-xl font-extrabold tracking-tight text-gray-900 leading-snug">
                      {profile.name}
                      {profile.nickname && (
                        <span className="text-[#1E6B4B] font-bold ml-1.5 whitespace-nowrap">
                          / {profile.nickname}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs sm:text-sm font-medium text-[#3A3A3C] leading-snug">
                      {profile.title}
                    </p>
                  </div>
                </div>

                {/* 3 Horizontal Credential Badges */}
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 pt-3 border-t border-[#1E6B4B]/10">
                  {profile.badges.map((badge, idx) => (
                    <div
                      key={`${badge}-${idx}`}
                      className="rounded-xl bg-white border border-[#1E6B4B]/20 px-2 sm:px-3 py-2 text-center flex items-center justify-center"
                    >
                      <span className="text-[11px] sm:text-xs font-bold text-[#1E6B4B] leading-tight">
                        {badge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Clean Service Description List */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold text-[#1E6B4B] tracking-wide px-0.5">
                  비즈니스 의전 &amp; 통역 지원 서비스
                </h4>
                <ul className="rounded-2xl border border-black/[0.07] bg-white divide-y divide-black/[0.06]">
                  {BUSINESS_PROTOCOL_ITEMS.map((item, idx) => (
                    <li
                      key={item.title}
                      className="p-4 flex items-start gap-3.5"
                    >
                      <span className="w-6 h-6 rounded-lg bg-[#ECFDF5] text-[#1E6B4B] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm sm:text-[15px] font-bold text-gray-900">
                          {item.title}
                        </p>
                        <p className="text-xs sm:text-sm text-[#4A4A4F] leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Preserve admin-configured section content if customized */}
              {hasExtraAdminNotes && (
                <div className="bg-[#F2F2F7] p-4 rounded-2xl overflow-x-hidden">
                  <RichHtmlContent
                    content={customDetailHtml}
                    className="text-xs sm:text-sm text-[#3A3A3C] leading-relaxed font-medium"
                  />
                </div>
              )}
            </div>
          ) : (
            <div
              className="md:hidden flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 pb-24 space-y-4"
              style={{ WebkitOverflowScrolling: 'touch', paddingBottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))' }}
            >
              {images.length > 0 && (
                <AdaptiveImageViewer
                  images={images}
                  activeIdx={activeImageIdx}
                  onIdxChange={setActiveImageIdx}
                  altPrefix={section.title}
                />
              )}

              {/* Text Content */}
              <div className="space-y-3">
                <div className="bg-[#ECFDF5] p-4 rounded-[20px] overflow-x-hidden">
                  <RichHtmlContent
                    content={customDetailHtml}
                    className="text-[#3A3A3C] text-sm leading-relaxed font-medium"
                  />
                </div>

                <div className="bg-[#F2F2F7] p-4 rounded-[20px]">
                  <h4 className="text-[11px] font-bold text-[#8E8E93] uppercase tracking-wider mb-1">
                    안내 사항
                  </h4>
                  <p className="text-[11px] sm:text-xs text-[#8E8E93] leading-relaxed">
                    * 현지 사정 및 기상 상황에 따라 일정이 변동될 수 있습니다.
                    <br />* 1:1 맞춤 일정 및 추가 예약 상담은 카카오톡 채널을 통해 언제든 문의 가능합니다.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Mobile Footer Actions */}
          {isBusinessInterpreter ? (
            <div
              className="md:hidden px-4 py-3 border-t border-black/[0.06] bg-white grid grid-cols-2 gap-2.5 shrink-0"
              style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.875rem)' }}
            >
              <button
                type="button"
                onClick={() => setShowPortfolio(true)}
                className="py-3 px-2 sm:px-4 rounded-2xl border border-[#1E6B4B] bg-[#ECFDF5]/60 text-[#1E6B4B] hover:bg-[#ECFDF5] active:scale-[0.98] transition-all duration-200 font-bold text-[11px] min-[390px]:text-xs sm:text-sm tracking-tight flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span className="truncate">통역 경력 &amp; 영상 자세히 보기</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(kakaoUrl, '_blank', 'noopener,noreferrer')
                }
                className="py-3 px-2 sm:px-4 bg-[#1E6B4B] text-white rounded-2xl font-bold shadow-sm hover:bg-[#16533A] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-1.5 text-[11.5px] min-[390px]:text-xs sm:text-sm whitespace-nowrap cursor-pointer"
              >
                <span>💬</span>
                <span>카톡으로 문의하기</span>
              </button>
            </div>
          ) : (
            <div
              className="md:hidden px-4 py-3 border-t border-black/[0.06] bg-white flex gap-2.5 shrink-0"
              style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.875rem)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 bg-[#F2F2F7] text-[#3A3A3C] rounded-2xl font-semibold hover:bg-gray-200 active:scale-95 transition-all duration-200 text-xs sm:text-sm cursor-pointer"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() =>
                  window.open(kakaoUrl, '_blank', 'noopener,noreferrer')
                }
                className="flex-1 py-3 bg-[#0A7E54] text-white rounded-2xl font-bold shadow-sm hover:bg-[#086945] active:scale-95 transition-all duration-200 flex items-center justify-center gap-1.5 text-xs sm:text-sm cursor-pointer"
              >
                <span>💬</span> 카톡으로 문의하기
              </button>
            </div>
          )}

          {/* ================= PC DESKTOP (>= 768px): Full-Width Page Layout Matching Home max-w-7xl ================= */}
          <header
            className="hidden md:block sticky top-0 z-30 bg-[#ffffff] border-b border-black/[0.07]"
            style={{ backgroundColor: '#ffffff', paddingTop: 'env(safe-area-inset-top, 0px)' }}
          >
            <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BackButton
                  onClick={onClose}
                  variant="light"
                  label="뒤로가기"
                  className="shrink-0 border border-black/[0.08]"
                />
                <div className="flex items-center gap-1.5 text-xs text-[#727278] min-w-0">
                  <span className="font-bold text-[#0A7E54] shrink-0">
                    {displayCategoryLabel}
                  </span>
                  <span aria-hidden="true" className="text-gray-300">·</span>
                  <span className="truncate font-medium text-gray-900">
                    {section.title}
                  </span>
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

          <main
            className="hidden md:block max-w-7xl mx-auto px-4 pt-7 pb-16 space-y-6"
            style={{ paddingBottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}
          >
            {isBusinessInterpreter ? (
              <>
                {/* Desktop Business Interpreter Hero */}
                <section className="bg-white rounded-3xl border border-black/[0.07] p-6 lg:p-8 shadow-xs">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Left: Profile Showcase + Gallery */}
                    <div className="lg:col-span-7 min-w-0 space-y-5">
                      <div className="rounded-2xl border border-[#1E6B4B]/15 bg-[#F8FBF9] p-6 space-y-5">
                        <div className="flex items-center gap-5">
                          <div className="w-28 h-28 rounded-2xl overflow-hidden bg-[#ECFDF5] border border-[#1E6B4B]/20 shrink-0">
                            {!portraitError && profile.portraitUrl ? (
                              <img
                                key={profile.portraitUrl}
                                src={profile.portraitUrl}
                                alt={`${profile.name} (${profile.nickname}) 전담 통역사 겸 MC`}
                                referrerPolicy="no-referrer"
                                onError={() => setPortraitError(true)}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-[#1E6B4B] text-white font-bold text-xl">
                                MT
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 space-y-1.5">
                            <p className="text-xs font-bold text-[#1E6B4B] tracking-wide">
                              MANGO TOUR 전담 통역사 겸 MC
                            </p>
                            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 leading-snug">
                              {profile.name}
                              {profile.nickname && (
                                <span className="text-[#1E6B4B] font-bold ml-2 whitespace-nowrap">
                                  / {profile.nickname}
                                </span>
                              )}
                            </h2>
                            <p className="text-sm font-medium text-[#3A3A3C] leading-snug">
                              {profile.title}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#1E6B4B]/10">
                          {profile.badges.map((badge, idx) => (
                            <div
                              key={`${badge}-${idx}`}
                              className="rounded-xl bg-white border border-[#1E6B4B]/20 px-3 py-2.5 text-center flex items-center justify-center"
                            >
                              <span className="text-xs font-bold text-[#1E6B4B] leading-tight">
                                {badge}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {images.length > 0 && (
                        <AdaptiveImageViewer
                          images={images}
                          activeIdx={activeImageIdx}
                          onIdxChange={setActiveImageIdx}
                          altPrefix={section.title}
                        />
                      )}
                    </div>

                    {/* Right: Core Protocol Summary & Actions */}
                    <div className="lg:col-span-5 flex flex-col gap-5 min-w-0">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E6B4B]">
                          <span>MANGO TOUR</span>
                          <span aria-hidden="true" className="text-gray-300">·</span>
                          <span className="text-[#3A3A3C] font-semibold">전담 비즈니스 의전 &amp; 통역</span>
                        </div>
                        <h1
                          id="section-detail-page-title"
                          className="mt-2 text-2xl lg:text-[26px] font-extrabold tracking-tight text-gray-900 leading-snug break-keep"
                        >
                          {section.title}
                        </h1>
                        {summaryPlainText && (
                          <p className="mt-2.5 text-sm text-[#5A5A60] leading-relaxed break-keep">
                            {summaryPlainText}
                          </p>
                        )}
                      </div>

                      <ul className="rounded-2xl border border-black/[0.07] bg-[#FAFAFA] divide-y divide-black/[0.06]">
                        {BUSINESS_PROTOCOL_ITEMS.map((item, idx) => (
                          <li key={item.title} className="p-4 flex items-start gap-3">
                            <span className="w-6 h-6 rounded-lg bg-[#ECFDF5] text-[#1E6B4B] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-sm font-bold text-gray-900">{item.title}</p>
                              <p className="text-xs text-[#4A4A4F] leading-relaxed">{item.description}</p>
                            </div>
                          </li>
                        ))}
                      </ul>

                      <div className="flex flex-col gap-2.5 pt-1">
                        <a
                          href={kakaoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-3.5 px-4 bg-[#FEE500] hover:bg-[#F5DC00] text-[#191919] rounded-2xl font-extrabold text-[15px] shadow-sm border border-black/[0.08] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                        >
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M12 3C6.48 3 2 6.58 2 11c0 2.84 1.88 5.33 4.71 6.73l-.96 3.55c-.08.3.26.54.52.37l4.2-2.77c.5.08 1.01.12 1.53.12 5.52 0 10-3.58 10-8s-4.48-8-10-8Z" />
                          </svg>
                          <span>카카오톡 1:1 견적 문의</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setShowPortfolio(true)}
                          className="w-full py-3 px-4 rounded-2xl border border-[#1E6B4B] bg-[#ECFDF5]/60 text-[#1E6B4B] hover:bg-[#ECFDF5] active:scale-[0.98] transition-all duration-200 font-bold text-sm whitespace-nowrap cursor-pointer"
                        >
                          통역 경력 &amp; 영상 자세히 보기
                        </button>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Desktop Extra Admin Notes / Rich Body if configured */}
                {hasExtraAdminNotes && (
                  <section className="bg-white rounded-3xl border border-black/[0.07] p-8 lg:p-10 shadow-xs">
                    <div className="max-w-5xl mx-auto">
                      <h2 className="text-base font-extrabold tracking-tight text-[#0A7E54] pb-3 mb-5 border-b border-black/[0.06]">
                        상세 안내
                      </h2>
                      <div className="w-full overflow-x-hidden">
                        <RichHtmlContent
                          content={customDetailHtml}
                          className="text-[15px] lg:text-base leading-[1.85] text-[#2C2C2E] [&_img]:w-auto [&_img]:max-w-full [&_img]:my-5 [&_img]:rounded-2xl"
                        />
                      </div>
                    </div>
                  </section>
                )}
              </>
            ) : (
              <>
                {/* Desktop Standard Sub-Menu Detail Page (Unified with ProductDetailModal Layout) */}
                <section className="bg-white rounded-3xl border border-black/[0.07] p-6 lg:p-8 shadow-xs">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-9 items-start">
                    {/* Left: Representative Image Gallery */}
                    <div className="lg:col-span-7 min-w-0">
                      {images.length > 0 ? (
                        <AdaptiveImageViewer
                          images={images}
                          activeIdx={activeImageIdx}
                          onIdxChange={setActiveImageIdx}
                          altPrefix={section.title}
                        />
                      ) : (
                        <div className="w-full h-[360px] rounded-2xl bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5] flex flex-col items-center justify-center text-[#0A7E54] p-8 text-center">
                          <span className="text-xs font-bold tracking-wider uppercase">
                            {displayCategoryLabel}
                          </span>
                          <p className="text-2xl font-extrabold text-gray-900 mt-1.5">
                            {section.title}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Right: Core Summary, Notices & Yellow Kakao CTA */}
                    <div className="lg:col-span-5 flex flex-col gap-5 min-w-0">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#0A7E54]">
                          <span>{displayCategoryLabel}</span>
                          <span aria-hidden="true" className="text-gray-300">·</span>
                          <span className="text-[#3A3A3C] font-semibold">MANGO TOUR VIP 큐레이션</span>
                        </div>

                        <h1
                          id="section-detail-page-title"
                          className="mt-2 text-2xl lg:text-[26px] font-extrabold tracking-tight text-gray-900 leading-snug break-keep"
                        >
                          {section.title}
                        </h1>

                        {summaryPlainText && (
                          <p className="mt-2.5 text-sm text-[#5A5A60] leading-relaxed break-keep line-clamp-4">
                            {summaryPlainText}
                          </p>
                        )}
                      </div>

                      <div className="rounded-2xl border border-[#0A7E54]/15 bg-[#ECFDF5]/60 p-4 sm:p-5 space-y-1.5">
                        <p className="text-xs font-extrabold text-[#0A7E54]">
                          MANGO TOUR 이용 및 예약 안내
                        </p>
                        <p className="text-xs text-[#3A3A3C] leading-relaxed">
                          • 현지 사정 및 기상 상황에 따라 세부 일정이 탄력적으로 조율될 수 있습니다.
                        </p>
                        <p className="text-xs text-[#3A3A3C] leading-relaxed">
                          • 1:1 맞춤 일정 및 VIP 단독 예약 상담은 카카오톡 채널로 즉시 연결됩니다.
                        </p>
                      </div>

                      <div className="flex flex-col gap-2.5 pt-0.5">
                        <a
                          href={kakaoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-3.5 px-4 bg-[#FEE500] hover:bg-[#F5DC00] text-[#191919] rounded-2xl font-extrabold text-[15px] shadow-sm border border-black/[0.08] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                        >
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M12 3C6.48 3 2 6.58 2 11c0 2.84 1.88 5.33 4.71 6.73l-.96 3.55c-.08.3.26.54.52.37l4.2-2.77c.5.08 1.01.12 1.53.12 5.52 0 10-3.58 10-8s-4.48-8-10-8Z" />
                          </svg>
                          <span>카카오톡 1:1 견적 문의</span>
                        </a>

                        <button
                          type="button"
                          onClick={onClose}
                          className="w-full py-3 px-4 rounded-2xl border border-black/[0.09] bg-[#F8F9FA] text-gray-800 hover:bg-gray-100 active:scale-[0.98] transition-all duration-200 font-bold text-sm whitespace-nowrap cursor-pointer"
                        >
                          목록으로 돌아가기
                        </button>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Bottom Wide Rich Text Content Section */}
                {customDetailHtml && (
                  <section
                    aria-labelledby="section-rich-body-heading"
                    className="bg-white rounded-3xl border border-black/[0.07] p-8 lg:p-10 shadow-xs"
                  >
                    <div className="max-w-5xl mx-auto">
                      <h2
                        id="section-rich-body-heading"
                        className="text-base font-extrabold tracking-tight text-[#0A7E54] pb-3 mb-5 border-b border-black/[0.06]"
                      >
                        상세 안내
                      </h2>
                      <div className="w-full overflow-x-hidden">
                        <RichHtmlContent
                          content={customDetailHtml}
                          className="text-[15px] lg:text-base leading-[1.85] text-[#2C2C2E] [&_img]:w-auto [&_img]:max-w-full [&_img]:my-5 [&_img]:rounded-2xl"
                        />
                      </div>
                    </div>
                  </section>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      <InterpreterPortfolioModal
        isOpen={showPortfolio}
        onClose={() => setShowPortfolio(false)}
      />
    </>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

export default SectionDetailModal;
