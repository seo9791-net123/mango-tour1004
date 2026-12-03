import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Plus, X, ArrowRight } from 'lucide-react';
import { getFreshImageUrl } from '../utils/imageUtils';

interface Props {
  images: string[];
  onActionClick?: () => void;
}

const AUTOPLAY_DURATION_MS = 4500;
const TRANSITION_DURATION_MS = 650;
const TRANSITION_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

const HeroSlider: React.FC<Props> = ({ images, onActionClick }) => {
  const total = images.length;
  const isLooping = total > 1;
  const copies = total < 4 ? 5 : 3;
  const baseOffset = isLooping ? Math.floor(copies / 2) * total : 0;

  const [virtualIdx, setVirtualIdx] = useState<number>(baseOffset);
  const [animate, setAnimate] = useState<boolean>(true);
  const [isUserPaused, setIsUserPaused] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [showAllModal, setShowAllModal] = useState<boolean>(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth, 1248) : 1248
  );
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pointerStartXRef = useRef<number | null>(null);
  const didDragRef = useRef<boolean>(false);
  const remainingMsRef = useRef<number>(AUTOPLAY_DURATION_MS);
  const lastStartedAtRef = useRef<number | null>(null);

  // Sync virtualIdx when images count changes (e.g. edited in AdminDashboard)
  useEffect(() => {
    setAnimate(false);
    setVirtualIdx(baseOffset);
    remainingMsRef.current = AUTOPLAY_DURATION_MS;
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setAnimate(true));
    });
    return () => cancelAnimationFrame(raf);
  }, [total, baseOffset]);

  // Detect reduced motion preference
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  // Measure carousel viewport width responsively
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = el.clientWidth;
      if (next > 0) setViewportWidth(next);
    };
    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Lock body scroll & handle Escape when "전체보기" modal is open
  useEffect(() => {
    if (!showAllModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAllModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAllModal]);

  // Responsive card geometry matching sub-menu container width & compact height
  const layout = useMemo(() => {
    const w = viewportWidth || 1248;
    if (w >= 1024) {
      return {
        centerWidth: Math.round(w * 0.5),
        sideWidth: Math.round(w * 0.215),
        gap: 14,
      };
    }
    if (w >= 640) {
      return {
        centerWidth: Math.round(w * 0.64),
        sideWidth: Math.round(w * 0.24),
        gap: 12,
      };
    }
    return {
      centerWidth: Math.round(w * 0.78),
      sideWidth: Math.round(w * 0.44),
      gap: 10,
    };
  }, [viewportWidth]);

  // Build infinite virtual slide ring
  const virtualSlides = useMemo(() => {
    if (total === 0) return [];
    if (!isLooping) {
      return [{ vIdx: 0, realIdx: 0, src: images[0] }];
    }
    return Array.from({ length: copies * total }, (_, vIdx) => ({
      vIdx,
      realIdx: vIdx % total,
      src: images[vIdx % total],
    }));
  }, [images, total, isLooping, copies]);

  const safeRealIndex = total > 0 ? ((virtualIdx % total) + total) % total : 0;

  // Reset remaining autoplay time when active slide changes
  useEffect(() => {
    remainingMsRef.current = AUTOPLAY_DURATION_MS;
  }, [safeRealIndex]);

  // Normalize virtual index back into the center copy silently (zero flicker)
  const normalizeVirtualIndex = useCallback(() => {
    if (!isLooping) return;
    setVirtualIdx((curr) => {
      if (curr >= baseOffset && curr < baseOffset + total) {
        return curr;
      }
      const normalized = baseOffset + (((curr % total) + total) % total);
      setAnimate(false);
      return normalized;
    });
  }, [isLooping, baseOffset, total]);

  // Re-enable transitions after silent loop wrap-around
  useEffect(() => {
    if (animate || isDragging) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setAnimate(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [animate, isDragging]);

  // Safety fallback normalization if CSS transitionend is skipped (e.g., background tab)
  useEffect(() => {
    if (!isLooping) return;
    if (virtualIdx >= baseOffset && virtualIdx < baseOffset + total) {
      return;
    }
    const timer = window.setTimeout(() => {
      normalizeVirtualIndex();
    }, TRANSITION_DURATION_MS + 60);
    return () => window.clearTimeout(timer);
  }, [virtualIdx, baseOffset, total, isLooping, normalizeVirtualIndex]);

  const stepBy = useCallback(
    (delta: number) => {
      if (!isLooping || delta === 0) return;
      remainingMsRef.current = AUTOPLAY_DURATION_MS;
      setAnimate(true);
      setVirtualIdx((prev) => {
        const next = prev + delta;
        const maxSafe = copies * total - 1;
        if (next < 1 || next > maxSafe - 1) {
          setAnimate(false);
          const rebased = baseOffset + (((prev % total) + total) % total);
          return rebased + Math.sign(delta);
        }
        return next;
      });
    },
    [isLooping, copies, total, baseOffset]
  );

  const handleNext = useCallback(() => {
    stepBy(1);
  }, [stepBy]);

  const handlePrev = useCallback(() => {
    stepBy(-1);
  }, [stepBy]);

  const jumpToRealIndex = useCallback(
    (targetRealIdx: number) => {
      if (!isLooping) return;
      const clamped = ((targetRealIdx % total) + total) % total;
      const currReal = ((virtualIdx % total) + total) % total;
      if (clamped === currReal) return;

      // Choose shortest directional path for natural motion
      const forwardSteps = (clamped - currReal + total) % total;
      const backwardSteps = forwardSteps - total;
      const delta = Math.abs(forwardSteps) <= Math.abs(backwardSteps) ? forwardSteps : backwardSteps;
      stepBy(delta);
    },
    [isLooping, total, virtualIdx, stepBy]
  );

  const isAutoplayPaused =
    !isLooping || isUserPaused || isHovered || showAllModal || isDragging || prefersReducedMotion;

  // Smooth leftward autoplay timer synced with CSS progress animation
  useEffect(() => {
    if (isAutoplayPaused) {
      if (lastStartedAtRef.current !== null) {
        const elapsed = Date.now() - lastStartedAtRef.current;
        remainingMsRef.current = Math.max(200, remainingMsRef.current - elapsed);
        lastStartedAtRef.current = null;
      }
      return;
    }

    lastStartedAtRef.current = Date.now();
    const timer = window.setTimeout(() => {
      lastStartedAtRef.current = null;
      remainingMsRef.current = AUTOPLAY_DURATION_MS;
      handleNext();
    }, remainingMsRef.current);

    return () => {
      window.clearTimeout(timer);
      if (lastStartedAtRef.current !== null) {
        const elapsed = Date.now() - lastStartedAtRef.current;
        remainingMsRef.current = Math.max(200, remainingMsRef.current - elapsed);
        lastStartedAtRef.current = null;
      }
    };
  }, [isAutoplayPaused, safeRealIndex, handleNext]);

  // Pointer drag / touch swipe handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isLooping) return;
    if ((e.target as HTMLElement).closest('button')) return;
    pointerStartXRef.current = e.clientX;
    didDragRef.current = false;
    setIsDragging(true);
    setAnimate(false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartXRef.current === null || !isDragging) return;
    const dx = e.clientX - pointerStartXRef.current;
    if (Math.abs(dx) > 6) {
      didDragRef.current = true;
    }
    setDragOffset(dx);
  };

  const finishDrag = () => {
    if (pointerStartXRef.current === null) return;
    const threshold = 48;
    const finalDx = dragOffset;
    pointerStartXRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
    setAnimate(true);

    if (finalDx <= -threshold) {
      handleNext();
    } else if (finalDx >= threshold) {
      handlePrev();
    }
  };

  const handleCardClick = (clickedVirtualIdx: number) => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    if (clickedVirtualIdx === virtualIdx) return;
    const delta = clickedVirtualIdx - virtualIdx;
    stepBy(delta);
  };

  const markImageFailed = (src: string) => {
    setFailedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  // Compute exact track translateX so active card is horizontally centered
  const trackTranslateX = useMemo(() => {
    if (!isLooping) return 0;
    const activeCenterFromTrackStart =
      virtualIdx * (layout.sideWidth + layout.gap) + layout.centerWidth / 2;
    return viewportWidth / 2 - activeCenterFromTrackStart + dragOffset;
  }, [isLooping, virtualIdx, layout, viewportWidth, dragOffset]);

  if (total === 0) {
    return (
      <div className="w-full max-w-7xl mx-auto px-0 md:px-4 pt-1 md:pt-0 shrink-0">
        <div className="w-full h-[148px] xs:h-[158px] sm:h-[184px] md:h-[240px] lg:h-[255px] bg-gray-900 rounded-none md:rounded-[20px] flex items-center justify-center text-white text-sm font-medium">
          등록된 메인 배너 이미지가 없습니다.
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="메인 추천 프로모션 배너"
      className="w-full max-w-7xl mx-auto px-0 md:px-4 pt-1 md:pt-0 select-none shrink-0"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        if (isDragging) finishDrag();
      }}
    >
      {/* Center-mode Infinite Carousel Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className="relative w-full overflow-hidden rounded-none md:rounded-[20px] touch-pan-y"
      >
        {isLooping ? (
          <div
            ref={trackRef}
            onTransitionEnd={(e) => {
              if (e.target === trackRef.current && e.propertyName === 'transform') {
                normalizeVirtualIndex();
              }
            }}
            className="flex items-stretch h-[148px] xs:h-[158px] sm:h-[184px] md:h-[240px] lg:h-[255px] will-change-transform"
            style={{
              gap: `${layout.gap}px`,
              transform: `translate3d(${trackTranslateX}px, 0, 0)`,
              transition:
                animate && !prefersReducedMotion
                  ? `transform ${TRANSITION_DURATION_MS}ms ${TRANSITION_EASING}`
                  : 'none',
            }}
          >
            {virtualSlides.map((slide) => {
              const isActive = slide.vIdx === virtualIdx;
              const freshUrl = getFreshImageUrl(slide.src);
              const isBroken = !freshUrl || failedSrcs[freshUrl];

              return (
                <div
                  key={slide.vIdx}
                  onClick={() => handleCardClick(slide.vIdx)}
                  role={isActive ? undefined : 'button'}
                  tabIndex={isActive ? undefined : -1}
                  aria-label={isActive ? undefined : `${slide.realIdx + 1}번 배너 보기`}
                  className={`relative shrink-0 h-full rounded-2xl overflow-hidden bg-gray-900 ${
                    isActive ? 'shadow-md' : 'cursor-pointer'
                  }`}
                  style={{
                    width: `${isActive ? layout.centerWidth : layout.sideWidth}px`,
                    transition:
                      animate && !prefersReducedMotion
                        ? `width ${TRANSITION_DURATION_MS}ms ${TRANSITION_EASING}`
                        : 'none',
                  }}
                >
                  {isBroken ? (
                    <div className="w-full h-full bg-gradient-to-br from-[#064e3b] via-[#065f46] to-[#0f172a] flex flex-col items-center justify-center p-4 text-center">
                      <span className="text-xs font-bold tracking-[0.22em] text-emerald-300/90 uppercase">
                        MANGO TOUR
                      </span>
                      <span className="text-sm text-white/80 mt-1">
                        베트남 명문 골프 &amp; 럭셔리 맞춤 투어
                      </span>
                    </div>
                  ) : (
                    <img
                      src={freshUrl}
                      alt={`MANGO TOUR 메인 배너 ${slide.realIdx + 1}`}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={() => markImageFailed(freshUrl)}
                      className={`w-full h-full object-cover object-center transition-transform duration-700 ${
                        isActive ? 'scale-100 brightness-100' : 'scale-[1.01] brightness-[0.82]'
                      }`}
                    />
                  )}

                  {/* Scrim overlay: active gets balanced readability scrim, side cards get subtle veil */}
                  <div
                    className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${
                      isActive
                        ? 'bg-gradient-to-r from-black/75 via-black/35 to-black/15 opacity-100'
                        : 'bg-black/25 opacity-100'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          /* Single Slide Fallback */
          <div className="relative w-full h-[148px] xs:h-[158px] sm:h-[184px] md:h-[240px] lg:h-[255px] rounded-none md:rounded-[20px] overflow-hidden bg-gray-900 shadow-md">
            <img
              src={getFreshImageUrl(images[0])}
              alt="MANGO TOUR 메인 배너"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-black/15" />
          </div>
        )}

        {/* Stationary Hero Brand & Action Lockup (anchored over center card, shifted right of prev arrow) */}
        <div
          className="absolute inset-y-0 left-1/2 -translate-x-1/2 z-10 pointer-events-none flex flex-col items-start justify-center pl-7 sm:pl-16 md:pl-20 pr-5 sm:pr-12 text-left"
          style={{
            width: isLooping ? `${layout.centerWidth}px` : '100%',
          }}
        >
          <span className="text-[8.5px] sm:text-[11px] font-bold tracking-[0.2em] text-emerald-300 uppercase mb-0.5 sm:mb-1">
            VIETNAM PREMIUM TRAVEL
          </span>
          <h1 className="text-lg xs:text-xl sm:text-3xl md:text-[34px] font-extrabold text-white tracking-tight leading-none mb-0.5 sm:mb-1.5 drop-shadow-sm">
            MANGO TOUR
          </h1>
          <p className="text-[11px] sm:text-xs md:text-sm font-medium text-white/90 break-keep max-w-sm mb-2 sm:mb-3.5 drop-shadow-sm">
            베트남 명문 골프 &amp; 럭셔리 맞춤 투어
          </p>
          {onActionClick && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onActionClick();
              }}
              className="pointer-events-auto px-3 sm:px-5 py-1 sm:py-2 bg-[#0A7E54] hover:bg-[#086945] text-white rounded-full font-bold text-[11px] sm:text-xs md:text-sm transition-colors duration-200 shadow-lg active:scale-95 flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <span>나만의 여행 만들기</span>
              <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
            </button>
          )}
        </div>

        {/* Desktop Prev / Next Quick Arrows */}
        {isLooping && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="이전 배너"
              className="hidden md:flex items-center justify-center w-8 h-8 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-md border border-black/5 absolute top-1/2 -translate-y-1/2 z-20 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]"
              style={{ left: `max(10px, calc(50% - ${layout.centerWidth / 2}px + 12px))` }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="다음 배너"
              className="hidden md:flex items-center justify-center w-8 h-8 rounded-full bg-white/90 hover:bg-white text-gray-800 shadow-md border border-black/5 absolute top-1/2 -translate-y-1/2 z-20 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]"
              style={{ right: `max(10px, calc(50% - ${layout.centerWidth / 2}px + 12px))` }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Control Bar: Page Counter (2 / 5) + Progress Bar + Pause/Play (||) + View All (+) */}
      <div className="mt-1.5 sm:mt-3.5 px-4 flex items-center justify-center gap-3 sm:gap-4">
        {/* Current Page Counter */}
        <div
          className="text-xs sm:text-[13px] font-bold text-gray-900 tabular-nums tracking-tight whitespace-nowrap shrink-0"
          aria-live="polite"
        >
          <span>{safeRealIndex + 1}</span>
          <span className="text-gray-400 font-medium mx-1">/</span>
          <span className="text-gray-500 font-semibold">{total}</span>
        </div>

        {/* Segmented Progress Bar / Continuous Track */}
        {total <= 12 ? (
          <div className="flex items-center gap-1" role="tablist" aria-label="배너 슬라이드 선택">
            {images.map((_, idx) => {
              const isCurrent = idx === safeRealIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`${idx + 1}번 배너로 이동`}
                  onClick={() => jumpToRealIndex(idx)}
                  className="py-2 px-0.5 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54] rounded-full"
                >
                  {isCurrent ? (
                    <span className="relative block w-7 sm:w-9 h-1.5 rounded-full bg-gray-300/90 overflow-hidden">
                      <span
                        key={`progress-${safeRealIndex}-${total}`}
                        className="block w-full h-full rounded-full bg-gray-900 origin-left"
                        style={
                          prefersReducedMotion || !isLooping
                            ? { transform: 'scaleX(1)' }
                            : {
                                animation: `hero-progress-fill ${AUTOPLAY_DURATION_MS}ms linear forwards`,
                                animationPlayState: isAutoplayPaused ? 'paused' : 'running',
                              }
                        }
                      />
                    </span>
                  ) : (
                    <span className="block w-1.5 h-1.5 rounded-full bg-gray-300 hover:bg-gray-500 transition-colors" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="w-24 sm:w-32 h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gray-900 rounded-full transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${(safeRealIndex + 1) / total})` }}
            />
          </div>
        )}

        {/* Pause / Play (||) & View All (+) Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {isLooping && (
            <button
              type="button"
              onClick={() => setIsUserPaused((prev) => !prev)}
              aria-pressed={isUserPaused}
              aria-label={isUserPaused ? '자동 재생 시작' : '자동 재생 일시정지'}
              title={isUserPaused ? '자동 재생 시작' : '일시정지'}
              className="w-8 h-8 rounded-full flex items-center justify-center text-gray-800 hover:bg-gray-200/70 active:scale-95 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]"
            >
              {isUserPaused ? (
                <Play className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Pause className="w-3.5 h-3.5" strokeWidth={2.4} />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAllModal(true)}
            aria-label="배너 전체보기"
            title="전체보기"
            className="w-8 h-8 rounded-full flex items-center justify-center text-gray-800 hover:bg-gray-200/70 active:scale-95 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]"
          >
            <Plus className="w-4 h-4" strokeWidth={2.4} />
          </button>
        </div>
      </div>

      {/* View All Banners Modal (+) */}
      {showAllModal && (
        <div
          className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hero-all-banners-title"
          onClick={() => setShowAllModal(false)}
        >
          <div
            className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[85vh] animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <h2 id="hero-all-banners-title" className="text-base sm:text-lg font-extrabold text-gray-900">
                  메인 배너 전체보기
                </h2>
                <span className="text-xs font-semibold text-gray-500 tabular-nums">
                  ({total}개)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAllModal(false)}
                aria-label="전체보기 닫기"
                className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {images.map((img, idx) => {
                const freshUrl = getFreshImageUrl(img);
                const isSelected = idx === safeRealIndex;
                return (
                  <button
                    key={`${idx}-${freshUrl}`}
                    type="button"
                    onClick={() => {
                      jumpToRealIndex(idx);
                      setShowAllModal(false);
                    }}
                    className={`group relative aspect-video w-full rounded-xl overflow-hidden bg-gray-100 text-left cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54] ${
                      isSelected ? 'ring-2 ring-[#0A7E54] shadow-md' : 'hover:shadow-md'
                    }`}
                  >
                    <img
                      src={freshUrl}
                      alt={`MANGO TOUR 배너 ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
                      <span className="text-xs font-bold tabular-nums">
                        {String(idx + 1).padStart(2, '0')} · {isSelected ? '현재 배너' : '이동하기'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-80 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>

            {onActionClick && (
              <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowAllModal(false);
                    onActionClick();
                  }}
                  className="px-5 py-2 rounded-full bg-[#0A7E54] hover:bg-[#086945] text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>나만의 여행 만들기</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default HeroSlider;
