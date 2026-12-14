import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Compass,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TravelStyleDiyTransfer, TravelStyleTheme } from '../types';
import {
  ALL_THEME_IMAGE_URLS,
  evaluateTravelStyleResult,
  PreviewSlide,
  QUIZ_QUESTIONS_BY_THEME,
  THEME_OPTIONS,
  TravelStyleResultProfile,
} from '../utils/travelStyleTestData';
import {
  BgmTrackId,
  BgmTrackMeta,
  createTravelBgmPlayer,
  pickRandomBgmTrack,
  TravelBgmController,
} from '../utils/travelBgmEngine';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onTransferToDiyPlanner: (payload: TravelStyleDiyTransfer) => void;
}

const SLIDE_TOTAL_DURATION_SEC = 30;
const CANVAS_W = 960;
const CANVAS_H = 540;

const wrapCanvasLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] => {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
    if (lines.length >= maxLines) break;
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
};

const drawKenBurnsImage = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  zoom: number,
  panX: number
) => {
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    grad.addColorStop(0, '#093D28');
    grad.addColorStop(0.6, '#0B5D3B');
    grad.addColorStop(1, '#072C1D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    return;
  }

  const iRatio = img.naturalWidth / img.naturalHeight;
  const cRatio = CANVAS_W / CANVAS_H;
  let drawW = CANVAS_W;
  let drawH = CANVAS_H;
  if (iRatio > cRatio) {
    drawH = CANVAS_H * zoom;
    drawW = drawH * iRatio;
  } else {
    drawW = CANVAS_W * zoom;
    drawH = drawW / iRatio;
  }

  const maxOffsetX = Math.max(0, (drawW - CANVAS_W) / 2);
  const dx = (CANVAS_W - drawW) / 2 + panX * maxOffsetX;
  const dy = (CANVAS_H - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
};

const drawPreviewFrame = (
  ctx: CanvasRenderingContext2D,
  elapsedSec: number,
  slides: PreviewSlide[],
  loadedImages: Map<string, HTMLImageElement | null>,
  hasLoopedOnce = false
) => {
  const slideCount = Math.max(1, slides.length);
  const eachSlideSec = SLIDE_TOTAL_DURATION_SEC / slideCount;
  const normalized =
    ((elapsedSec % SLIDE_TOTAL_DURATION_SEC) + SLIDE_TOTAL_DURATION_SEC) %
    SLIDE_TOTAL_DURATION_SEC;
  const slideIdx = Math.min(slideCount - 1, Math.floor(normalized / eachSlideSec));
  const localSec = normalized - slideIdx * eachSlideSec;
  const localProgress = Math.max(0, Math.min(1, localSec / eachSlideSec));

  const currentSlide = slides[slideIdx];
  const prevIdx =
    slideIdx > 0 ? slideIdx - 1 : hasLoopedOnce && slideCount > 1 ? slideCount - 1 : -1;
  const prevSlide = prevIdx >= 0 ? slides[prevIdx] : null;
  const fadeAlpha = prevSlide ? Math.min(1, localSec / 0.75) : 1;

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // Previous slide underneath during smooth crossfade (including 30s -> 0s loop wrap)
  if (prevSlide && fadeAlpha < 1) {
    const prevImg = loadedImages.get(prevSlide.image) ?? null;
    const prevEndZoom = prevIdx % 2 === 0 ? 1.12 : 1.0;
    const prevEndPan = prevIdx % 2 === 0 ? 0.45 : -0.45;
    drawKenBurnsImage(ctx, prevImg, prevEndZoom, prevEndPan);
  }

  // Active slide with alternating Ken Burns smooth zoom-in / zoom-out
  ctx.save();
  ctx.globalAlpha = fadeAlpha;
  const img = loadedImages.get(currentSlide.image) ?? null;
  const zoom =
    slideIdx % 2 === 0
      ? 1.0 + localProgress * 0.12 // even slide: smooth zoom-in
      : 1.12 - localProgress * 0.12; // odd slide: smooth zoom-out
  const panDir = slideIdx % 2 === 0 ? -0.45 + localProgress * 0.9 : 0.45 - localProgress * 0.9;
  drawKenBurnsImage(ctx, img, zoom, panDir);
  ctx.restore();

  // Top & Bottom contrast scrims
  const topScrim = ctx.createLinearGradient(0, 0, 0, 140);
  topScrim.addColorStop(0, 'rgba(6, 28, 19, 0.72)');
  topScrim.addColorStop(1, 'rgba(6, 28, 19, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, CANVAS_W, 140);

  const botScrim = ctx.createLinearGradient(0, CANVAS_H - 220, 0, CANVAS_H);
  botScrim.addColorStop(0, 'rgba(5, 24, 16, 0)');
  botScrim.addColorStop(0.45, 'rgba(5, 24, 16, 0.68)');
  botScrim.addColorStop(1, 'rgba(4, 19, 12, 0.92)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, CANVAS_H - 220, CANVAS_W, 220);

  // Top Location Label only (clean visual without elapsed timer)
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F5D67B';
  ctx.font = '700 18px "Pretendard", "Noto Sans KR", sans-serif';
  ctx.fillText(currentSlide.locationLabel, 32, 38);

  // Bottom Emotional Caption
  ctx.save();
  ctx.globalAlpha = fadeAlpha * Math.min(1, localSec / 0.45);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 25px "Pretendard", "Noto Sans KR", sans-serif';
  const lines = wrapCanvasLines(ctx, currentSlide.caption, CANVAS_W - 64, 2);
  const startY = lines.length > 1 ? CANVAS_H - 88 : CANVAS_H - 72;
  lines.forEach((line, i) => {
    ctx.fillText(line, 32, startY + i * 34);
  });
  ctx.restore();

  // Bottom N-Segment Timeline Progress
  const segGap = 8;
  const segLeft = 32;
  const segTotalW = CANVAS_W - 64;
  const segW = (segTotalW - segGap * (slideCount - 1)) / slideCount;

  for (let i = 0; i < slideCount; i++) {
    const sx = segLeft + i * (segW + segGap);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(sx, CANVAS_H - 24, segW, 4);

    let fillRatio = 0;
    if (i < slideIdx) fillRatio = 1;
    else if (i === slideIdx) fillRatio = localProgress;
    if (fillRatio > 0) {
      ctx.fillStyle = '#F5D67B';
      ctx.fillRect(sx, CANVAS_H - 24, segW * fillRatio, 4);
    }
  }
};

const loadImageElement = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(null), 6000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });

const TravelStyleTestModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onTransferToDiyPlanner,
}) => {
  // step 0 = theme pick, 1..4 = questions, 5 = result
  const [step, setStep] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [selectedTheme, setSelectedTheme] = useState<TravelStyleTheme>('golf');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [shareFeedback, setShareFeedback] = useState<string>('');

  // 30s Infinite Loop Preview Slideshow States
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(true);
  const [previewElapsedSec, setPreviewElapsedSec] = useState<number>(0);
  const [isBgmMuted, setIsBgmMuted] = useState<boolean>(false);
  const [isSlidesLoading, setIsSlidesLoading] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImagesRef = useRef<Map<string, HTMLImageElement | null>>(new Map());
  const elapsedRef = useRef<number>(0);
  const hasLoopedRef = useRef<boolean>(false);
  const bgmRef = useRef<TravelBgmController | null>(null);
  const activeTrackRef = useRef<BgmTrackMeta | null>(null);
  const lastTrackIdRef = useRef<BgmTrackId | null>(null);

  const questions = useMemo(
    () => QUIZ_QUESTIONS_BY_THEME[selectedTheme],
    [selectedTheme]
  );

  const resultProfile: TravelStyleResultProfile | null = useMemo(() => {
    if (step !== 5) return null;
    return evaluateTravelStyleResult(selectedTheme, answers);
  }, [step, selectedTheme, answers]);

  // Preload all theme images when modal opens so Step 5 never flashes a black frame
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const missing = ALL_THEME_IMAGE_URLS.filter((url) => !loadedImagesRef.current.has(url));
    if (missing.length > 0) {
      void Promise.all(
        missing.map(async (url) => {
          const img = await loadImageElement(url);
          if (!cancelled && img) {
            loadedImagesRef.current.set(url, img);
          }
        })
      );
    }
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const stopBgm = (clearSelectedTrack = false) => {
    if (bgmRef.current) {
      bgmRef.current.stop();
      bgmRef.current = null;
    }
    if (clearSelectedTrack) {
      activeTrackRef.current = null;
    }
  };

  const resetToStart = () => {
    stopBgm(true);
    setStep(0);
    setSelectedTheme('golf');
    setAnswers({});
    setShareFeedback('');
    elapsedRef.current = 0;
    hasLoopedRef.current = false;
    setPreviewElapsedSec(0);
    setIsPlayingPreview(true);
    setIsSlidesLoading(false);
  };

  const handleCloseModal = () => {
    resetToStart();
    onClose();
  };

  // Reset modal lock & Escape close handler
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, onClose]);

  // 30-second Infinite Auto-Looping Ken Burns HTML5 Canvas on Step 5
  useEffect(() => {
    if (!isOpen || step !== 5 || !resultProfile) return;

    let cancelled = false;
    let rafId = 0;
    let lastTick = performance.now();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const preloadAndRun = async () => {
      const missingSlides = resultProfile.slides.filter(
        (s) => !loadedImagesRef.current.get(s.image)
      );
      if (missingSlides.length > 0) {
        setIsSlidesLoading(true);
        const loadedEntries = await Promise.all(
          missingSlides.map(async (s) => [s.image, await loadImageElement(s.image)] as const)
        );
        if (cancelled) return;
        loadedEntries.forEach(([url, img]) => {
          loadedImagesRef.current.set(url, img);
        });
      }
      if (cancelled) return;
      setIsSlidesLoading(false);

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx) return;

      drawPreviewFrame(
        ctx,
        elapsedRef.current,
        resultProfile.slides,
        loadedImagesRef.current,
        hasLoopedRef.current
      );

      if (prefersReducedMotion || !isPlayingPreview) return;

      lastTick = performance.now();
      const loop = (now: number) => {
        if (cancelled) return;
        const delta = Math.min(0.1, (now - lastTick) / 1000);
        lastTick = now;

        let nextElapsed = elapsedRef.current + delta;
        if (nextElapsed >= SLIDE_TOTAL_DURATION_SEC) {
          nextElapsed = nextElapsed % SLIDE_TOTAL_DURATION_SEC;
          hasLoopedRef.current = true;
        }

        elapsedRef.current = nextElapsed;
        setPreviewElapsedSec(nextElapsed);
        drawPreviewFrame(
          ctx,
          nextElapsed,
          resultProfile.slides,
          loadedImagesRef.current,
          hasLoopedRef.current
        );
        rafId = window.requestAnimationFrame(loop);
      };

      rafId = window.requestAnimationFrame(loop);
    };

    void preloadAndRun();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isOpen, step, resultProfile, isPlayingPreview]);

  const ensureBgmPlaying = (mutedOverride?: boolean, pickFreshTrack = false) => {
    const muted = mutedOverride ?? isBgmMuted;
    if (pickFreshTrack || !activeTrackRef.current) {
      stopBgm(false);
      const chosen = pickRandomBgmTrack(lastTrackIdRef.current);
      activeTrackRef.current = chosen;
      lastTrackIdRef.current = chosen.id;
    }
    if (!bgmRef.current) {
      bgmRef.current = createTravelBgmPlayer(activeTrackRef.current, muted);
    } else {
      bgmRef.current.resumeIfNeeded();
      bgmRef.current.setMuted(muted);
    }
  };

  // Manage BGM lifecycle: play only while modal is open on Step 5 and preview is actively playing
  useEffect(() => {
    if (!isOpen || step !== 5) {
      stopBgm(true);
      return;
    }
    if (!isPlayingPreview) {
      stopBgm(false);
      return;
    }
    ensureBgmPlaying(undefined, false);
    return () => {
      stopBgm(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, step, isPlayingPreview]);

  // Reset all quiz & video state immediately whenever modal closes so next open starts from Step 0
  useEffect(() => {
    if (!isOpen) {
      resetToStart();
    }
    return () => {
      stopBgm(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Sync mute toggle immediately with active BGM controller
  useEffect(() => {
    bgmRef.current?.setMuted(isBgmMuted);
  }, [isBgmMuted]);

  if (!isOpen) return null;

  const handleRestartQuiz = () => {
    resetToStart();
  };

  const handleSelectTheme = (theme: TravelStyleTheme) => {
    stopBgm(true);
    setSelectedTheme(theme);
    setAnswers({});
    setShareFeedback('');
    setStep(1);
  };

  const handleSelectOption = (questionId: string, optionId: string) => {
    const nextAnswers = { ...answers, [questionId]: optionId };
    setAnswers(nextAnswers);

    if (step >= 1 && step < 4) {
      window.setTimeout(() => {
        setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : 5));
      }, 140);
    } else if (step === 4) {
      // Pick a fresh non-repeating random BGM track & unlock AudioContext inside click gesture
      ensureBgmPlaying(undefined, true);
      elapsedRef.current = 0;
      hasLoopedRef.current = false;
      setPreviewElapsedSec(0);
      setIsPlayingPreview(true);
      window.setTimeout(() => {
        setStep(5);
      }, 140);
    }
  };

  const handleReplayOrTogglePreview = () => {
    setIsPlayingPreview((prev) => {
      const next = !prev;
      if (next) ensureBgmPlaying(undefined, false);
      else stopBgm(false);
      return next;
    });
  };

  const handleToggleBgmMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !isBgmMuted;
    setIsBgmMuted(nextMuted);
    if (!nextMuted && isPlayingPreview) {
      ensureBgmPlaying(false, false);
    } else {
      bgmRef.current?.setMuted(nextMuted);
    }
  };

  const handleJumpToSlide = (slideIndex: number) => {
    const slideCount = Math.max(1, resultProfile?.slides.length || 4);
    const eachSlideSec = SLIDE_TOTAL_DURATION_SEC / slideCount;
    const targetSec = slideIndex * eachSlideSec + 0.1;
    elapsedRef.current = targetSec;
    hasLoopedRef.current = false;
    setPreviewElapsedSec(targetSec);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx && resultProfile) {
      drawPreviewFrame(ctx, targetSec, resultProfile.slides, loadedImagesRef.current, false);
    }
    setIsPlayingPreview(true);
    ensureBgmPlaying(undefined, false);
  };

  const handleShareResult = async () => {
    if (!resultProfile) return;
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const shareText = [
      `🎯 [30초 베트남 여행 성향 테스트 결과]`,
      `나의 여행 스타일: "${resultProfile.characterTitle}"`,
      `추천 코스: ${resultProfile.courseTitle}`,
      ``,
      `나도 30초 무료 테스트 해보기 👉 ${shareUrl}`,
    ].join('\n');

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = shareText;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setShareFeedback('테스트 결과와 주소가 복사되었습니다! 단톡방에 바로 붙여넣기 해보세요.');
    } catch {
      setShareFeedback('복사에 실패했습니다. 브라우저 권한을 확인해 주세요.');
    }
    window.setTimeout(() => setShareFeedback(''), 4200);
  };

  const handleGoToDiy = () => {
    if (!resultProfile) return;
    stopBgm(true);
    onTransferToDiyPlanner(resultProfile.diyTransfer);
  };

  const activeQuestion = step >= 1 && step <= 4 ? questions[step - 1] : null;
  const progressPercent = step >= 1 && step <= 4 ? (step / 4) * 100 : step === 5 ? 100 : 0;

  return (
    <div
      className="fixed inset-0 z-[10010] bg-black/55 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="travel-style-test-title"
    >
      <div className="bg-white w-full md:max-w-2xl rounded-t-3xl md:rounded-3xl shadow-2xl border border-[#0B5D3B]/15 flex flex-col max-h-[93dvh] overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0B5D3B] to-[#08472C] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#F5D67B]">
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>30초 베트남 여행 성향 테스트</span>
            </div>
            <h2
              id="travel-style-test-title"
              className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate mt-0.5"
            >
              {step === 0
                ? '어떤 여행을 떠나고 싶으신가요?'
                : step <= 4
                  ? `${THEME_OPTIONS.find((t) => t.theme === selectedTheme)?.title} 성향 분석 (${step}/4)`
                  : '나의 베트남 여행 스타일 분석 결과'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="성향 테스트 닫기"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Gauge for Steps 1~4 */}
        {step >= 1 && step <= 4 && (
          <div className="px-5 py-3 bg-[#F8FAF9] border-b border-gray-200 space-y-2 shrink-0">
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setStep((prev) => (prev > 1 ? ((prev - 1) as 0 | 1 | 2 | 3) : 0))}
                className="inline-flex items-center gap-1 font-bold text-gray-600 hover:text-[#0B5D3B] transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{step === 1 ? '테마 다시 선택' : '이전 질문'}</span>
              </button>
              <span className="font-extrabold text-[#0B5D3B] tabular-nums">
                질문 {step} / 4 ({progressPercent}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0B5D3B] to-[#10B981] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 bg-white">
          {/* STEP 0: THEME SELECTION */}
          {step === 0 && (
            <div className="space-y-5 animate-fade-in">
              <div className="text-center space-y-1.5 py-2">
                <p className="text-xs font-bold text-[#0B5D3B]">
                  부담 없는 4가지 질문 · 약 30초 소요
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight break-keep">
                  지금 가장 마음 끌리는 여행 테마를 골라주세요
                </h3>
                <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto break-keep">
                  선택한 답변을 바탕으로 나만의 여행 캐릭터와 꼭 어울리는 베트남 코스를 분석해 드립니다.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {THEME_OPTIONS.map((item) => (
                  <button
                    key={item.theme}
                    type="button"
                    onClick={() => handleSelectTheme(item.theme)}
                    className="group w-full p-4 sm:p-5 rounded-2xl border border-gray-200 hover:border-[#0B5D3B] bg-white hover:bg-[#ECFDF5]/60 text-left transition-all duration-200 active:scale-[0.99] flex items-center justify-between gap-4 cursor-pointer shadow-2xs hover:shadow-sm"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-12 h-12 rounded-2xl bg-[#ECFDF5] group-hover:bg-[#0B5D3B] text-2xl flex items-center justify-center shrink-0 transition-colors">
                        {item.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base sm:text-lg font-extrabold text-gray-900">
                            {item.title}
                          </span>
                          <span className="text-[11px] font-bold text-[#0B5D3B]">
                            {item.accentTag}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-gray-500 mt-0.5 break-keep">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-[#0B5D3B] shrink-0 group-hover:translate-x-0.5 transition-transform">
                      시작 →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 1~4: 4-CHOICE QUESTIONS */}
          {activeQuestion && (
            <div key={activeQuestion.id} className="space-y-5 animate-fade-in">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#0B5D3B]">
                  Q{activeQuestion.stepNumber}. {activeQuestion.title}
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 leading-snug break-keep">
                  {activeQuestion.prompt}
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {activeQuestion.options.map((opt) => {
                  const isChosen = answers[activeQuestion.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption(activeQuestion.id, opt.id)}
                      className={`w-full p-4 rounded-2xl border text-left transition-all duration-150 active:scale-[0.99] flex items-center justify-between gap-3 cursor-pointer ${
                        isChosen
                          ? 'border-[#0B5D3B] bg-[#ECFDF5] ring-2 ring-[#0B5D3B]/20'
                          : 'border-gray-200 bg-white hover:border-[#0B5D3B]/50 hover:bg-[#F8FAF9]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-xl shrink-0 mt-0.5">
                          {opt.emoji}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm sm:text-base font-extrabold text-gray-900 leading-snug">
                            {opt.label}
                          </div>
                          <div className="text-xs text-gray-500 mt-1 leading-relaxed break-keep">
                            {opt.sub}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition ${
                          isChosen
                            ? 'bg-[#0B5D3B] text-white'
                            : 'border border-gray-300 bg-white'
                        }`}
                      >
                        {isChosen && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: RESULT SCREEN + 15s KEN BURNS PREVIEW + DIY TRANSFER */}
          {step === 5 && resultProfile && (
            <div className="space-y-5 animate-fade-in">
              {/* Character Profile Card */}
              <div className="rounded-2xl border border-[#0B5D3B]/20 bg-gradient-to-br from-[#F4FAF7] to-white p-4 sm:p-5 space-y-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#0B5D3B]">
                    나의 베트남 여행 성향 타입
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight break-keep">
                    “{resultProfile.characterTitle}”
                  </h3>
                  <p className="text-xs sm:text-sm font-semibold text-gray-600 break-keep">
                    {resultProfile.subtitle}
                  </p>
                </div>

                <div className="rounded-xl bg-white border border-gray-200/80 px-4 py-3 space-y-1">
                  <div className="text-[11px] font-bold text-[#0B5D3B]">
                    성향 맞춤 추천 베트남 코스
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-gray-900">
                    {resultProfile.courseTitle}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-gray-700 leading-relaxed break-keep">
                  {resultProfile.description}
                </p>

                <ul className="space-y-1 pt-1">
                  {resultProfile.highlights.map((hl, idx) => (
                    <li key={idx} className="text-xs text-gray-700 flex items-start gap-2">
                      <span className="text-[#0B5D3B] font-extrabold shrink-0">✓</span>
                      <span className="break-keep">{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* 30s Infinite-Loop High-Res Ken Burns Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-gray-900">
                    30초 추천 코스 풍경 프리뷰
                  </span>
                  <div className="flex items-center gap-1.5">
                    {resultProfile.slides.map((s, idx) => {
                      const slideCount = Math.max(1, resultProfile.slides.length);
                      const eachSlideSec = SLIDE_TOTAL_DURATION_SEC / slideCount;
                      const activeSlideIdx = Math.min(
                        slideCount - 1,
                        Math.floor(
                          Math.min(SLIDE_TOTAL_DURATION_SEC - 0.01, previewElapsedSec) / eachSlideSec
                        )
                      );
                      return (
                        <button
                          key={`${s.locationLabel}-${idx}`}
                          type="button"
                          onClick={() => handleJumpToSlide(idx)}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                            activeSlideIdx === idx
                              ? 'bg-[#0B5D3B] text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          장면 {idx + 1}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={handleReplayOrTogglePreview}
                      aria-label={isPlayingPreview ? '프리뷰 일시정지' : '프리뷰 재생'}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-gray-900 text-white text-[11px] font-bold hover:bg-gray-800 transition cursor-pointer"
                    >
                      {isPlayingPreview ? (
                        <>
                          <Pause className="w-3 h-3" />
                          <span>일시정지</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" />
                          <span>재생</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-[#072C1D] border border-gray-200 shadow-sm">
                  <canvas
                    ref={canvasRef}
                    width={CANVAS_W}
                    height={CANVAS_H}
                    onClick={handleReplayOrTogglePreview}
                    className="w-full h-full object-cover block cursor-pointer"
                  />

                  {isSlidesLoading && (
                    <div className="absolute inset-0 bg-[#083B26]/90 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-white pointer-events-none">
                      <div className="w-7 h-7 rounded-full border-2 border-[#F5D67B]/35 border-t-[#F5D67B] animate-spin" />
                      <span className="text-xs font-bold text-[#F5D67B]">
                        추천 코스 풍경을 준비하는 중입니다...
                      </span>
                    </div>
                  )}

                  {/* Top-right sleek BGM Sound Toggle only (no timer text) */}
                  <button
                    type="button"
                    onClick={handleToggleBgmMute}
                    aria-label={isBgmMuted ? '배경음악 켜기' : '배경음악 음소거'}
                    title={
                      activeTrackRef.current
                        ? `${isBgmMuted ? '소리 켜기' : '음소거'} · ${activeTrackRef.current.title}`
                        : isBgmMuted
                          ? '소리 켜기'
                          : '음소거'
                    }
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-xs border border-white/25 text-white flex items-center justify-center transition cursor-pointer"
                  >
                    {isBgmMuted ? (
                      <VolumeX className="w-4 h-4 text-white/85" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#F5D67B]" />
                    )}
                  </button>
                </div>
              </div>

              {shareFeedback && (
                <div className="rounded-xl bg-[#ECFDF5] border border-[#0B5D3B]/30 px-4 py-2.5 text-xs font-bold text-[#0B5D3B] text-center">
                  {shareFeedback}
                </div>
              )}

              {/* Bottom 2 Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void handleShareResult()}
                  className="py-3.5 px-4 rounded-2xl border border-[#0B5D3B] bg-white hover:bg-[#ECFDF5] text-[#0B5D3B] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition active:scale-[0.99] cursor-pointer"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                  <span>🔗 테스트 결과 공유하기</span>
                </button>
                <button
                  type="button"
                  onClick={handleGoToDiy}
                  className="py-3.5 px-4 rounded-2xl bg-[#0B5D3B] hover:bg-[#08482D] text-white font-extrabold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 transition active:scale-[0.99] cursor-pointer"
                >
                  <span>✨ 이 추천 코스로 내 맘대로 일정 짜보기 (DIY)</span>
                </button>
              </div>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={handleRestartQuiz}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-800 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>다른 테마로 성향 테스트 다시 해보기</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TravelStyleTestModal;
