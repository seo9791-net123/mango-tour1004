import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Compass,
  Flag,
  MapPin,
  Sparkles,
  Tag,
} from 'lucide-react';
import { GolfCourseItem, Product } from '../types';
import AdaptiveImageViewer from './AdaptiveImageViewer';
import BackButton from './BackButton';
import RichHtmlContent from './RichHtmlContent';
import { getFreshImageUrl } from '../utils/imageUtils';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { hasHtmlTags } from '../utils/richTextUtils';

interface Props {
  course: GolfCourseItem;
  products: Product[];
  onClose: () => void;
  onSelectProduct?: (product: Product) => void;
}

const KAKAO_OPEN_CHAT_URL = 'https://open.kakao.com/o/sSFSVlZi';

const RelatedProductCard: React.FC<{
  product: Product;
  onClick: () => void;
}> = ({ product, onClick }) => {
  const [imgBroken, setImgBroken] = useState(false);
  const thumbUrl = product.image ? getFreshImageUrl(product.image) : '';

  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left bg-white rounded-2xl border border-black/[0.08] overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 flex flex-col cursor-pointer"
    >
      <div className="relative w-full aspect-[4/3] bg-emerald-950 overflow-hidden">
        {thumbUrl && !imgBroken ? (
          <img
            src={thumbUrl}
            alt={product.title}
            referrerPolicy="no-referrer"
            onError={() => setImgBroken(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#064e3b] via-[#0a5c44] to-[#022c22] flex flex-col items-center justify-center p-4 text-center text-white/90">
            <Flag className="w-6 h-6 text-amber-300 mb-1.5" aria-hidden="true" />
            <span className="text-xs font-bold line-clamp-2">{product.title}</span>
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7280]">
          <span>{product.location}</span>
          {product.duration && (
            <>
              <span aria-hidden="true">·</span>
              <span>{product.duration}</span>
            </>
          )}
        </div>

        <h4 className="mt-1 text-sm sm:text-[15px] font-extrabold text-gray-900 leading-snug line-clamp-2 group-hover:text-[#0A7E54] transition-colors">
          {product.title}
        </h4>

        <div className="mt-auto pt-3 flex items-baseline justify-between gap-2 border-t border-black/[0.06]">
          <div className="tabular-nums">
            {product.price > 0 ? (
              <span className="text-sm font-extrabold text-[#0A7E54]">
                ${product.price.toLocaleString()} USD
                <span className="text-[11px] font-medium text-[#6B7280] ml-1">/ 1인</span>
              </span>
            ) : (
              <span className="text-xs font-bold text-[#0A7E54]">맞춤 견적 문의</span>
            )}
          </div>
          <span className="text-xs font-bold text-gray-600 group-hover:text-[#0A7E54] whitespace-nowrap shrink-0">
            상세 보기 →
          </span>
        </div>
      </div>
    </button>
  );
};

const GolfCourseDetailModal: React.FC<Props> = ({
  course,
  products,
  onClose,
  onSelectProduct,
}) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useBodyScrollLock(Boolean(course));

  useEffect(() => {
    setActiveImageIdx(0);
  }, [course?.id]);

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

  const relatedProducts = useMemo(() => {
    if (!course.relatedTourIds || course.relatedTourIds.length === 0 || !products.length) {
      return [];
    }
    const productById = new Map<string, Product>();
    products.forEach((p) => {
      const key = String(p.id || '').trim().toLowerCase();
      if (key) productById.set(key, p);
    });

    const matched: Product[] = [];
    const seen = new Set<string>();
    course.relatedTourIds.forEach((rawId) => {
      const key = String(rawId || '').trim().toLowerCase();
      if (!key || seen.has(key)) return;
      const found = productById.get(key);
      if (found) {
        seen.add(key);
        matched.push(found);
      }
    });
    return matched;
  }, [course.relatedTourIds, products]);

  const specsList = useMemo(() => {
    if (course.specs && course.specs.length > 0) return course.specs;
    return [
      { label: '규모', value: '정규 18홀 이상' },
      { label: '지역', value: course.region },
    ];
  }, [course.specs, course.region]);

  const modalContent = (
    <div
      className="fixed inset-0 z-[10000] w-full max-w-full bg-[#F5F7F6] overflow-y-auto overscroll-contain animate-fade-in"
      style={{ WebkitOverflowScrolling: 'touch' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="golf-course-detail-title"
    >
      {/* Sticky Top Header (Modal only closes on BackButton or X button click) */}
      <header
        className="sticky top-0 z-30 bg-white border-b border-black/[0.07]"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <BackButton
              onClick={onClose}
              variant="light"
              label="뒤로가기"
              className="shrink-0 border border-black/[0.08]"
            />
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#6B7280] min-w-0">
              <span className="font-bold text-[#0A7E54] shrink-0">{course.region}</span>
              <span aria-hidden="true" className="text-gray-300">
                ·
              </span>
              <span className="truncate font-semibold text-gray-900">{course.name}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="골프장 상세 닫기"
            className="w-9 h-9 rounded-full bg-[#F2F2F7] flex items-center justify-center text-[#5A5A60] hover:text-gray-900 hover:bg-gray-200 active:scale-90 transition font-bold text-sm shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
      </header>

      <main
        className="max-w-7xl mx-auto px-0 md:px-6 pt-0 md:pt-7 pb-14 md:pb-16 space-y-4 sm:space-y-6"
        style={{ paddingBottom: 'calc(3.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* TOP SPLIT: Left Gallery + Right Core Specs & Booking CTA */}
        <section className="bg-white rounded-none md:rounded-3xl border-b md:border border-black/[0.07] p-4 sm:p-6 lg:p-8 shadow-none md:shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)] gap-6 lg:gap-8 items-stretch">
            {/* Left: Multi-Image Course Gallery */}
            <div className="min-w-0 flex flex-col justify-center">
              {course.images.length > 0 ? (
                <AdaptiveImageViewer
                  images={course.images}
                  activeIdx={activeImageIdx}
                  onIdxChange={setActiveImageIdx}
                  altPrefix={course.name}
                />
              ) : (
                <div className="w-full h-[260px] sm:h-[380px] rounded-2xl bg-gradient-to-br from-[#064e3b] via-[#0a5c44] to-[#022c22] flex flex-col items-center justify-center text-white p-6 text-center">
                  <Flag className="w-10 h-10 text-amber-300 mb-3" aria-hidden="true" />
                  <span className="text-xs font-semibold tracking-wider text-emerald-200">
                    {course.region}
                  </span>
                  <p className="text-xl font-extrabold mt-1">{course.name}</p>
                </div>
              )}
            </div>

            {/* Right: Name, Badge, 2-Column Core Specs Table, Kakao CTA */}
            <div className="bg-[#FAFAFB] rounded-2xl border border-black/[0.07] p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] font-semibold">
                    <span className="inline-flex items-center gap-1 text-[#0A7E54] font-bold">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>베트남 {course.region}</span>
                    </span>
                    {course.badge && (
                      <>
                        <span aria-hidden="true" className="text-gray-300">
                          ·
                        </span>
                        <span className="text-[#92400E] bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md font-bold text-[11px] whitespace-nowrap">
                          {course.badge}
                        </span>
                      </>
                    )}
                  </div>

                  <h1
                    id="golf-course-detail-title"
                    className="mt-2 text-xl sm:text-2xl lg:text-[26px] font-extrabold text-gray-900 tracking-tight leading-snug"
                    style={{ textWrap: 'balance' }}
                  >
                    {course.name}
                  </h1>
                </div>

                {/* 2-Column Core Specs Grid (규모 / 설계 / 거리 / 잔디) */}
                <div>
                  <h2 className="text-xs font-bold text-[#6B7280] mb-2.5">
                    핵심 코스 제원
                  </h2>
                  <dl className="grid grid-cols-2 gap-2.5">
                    {specsList.map((spec, idx) => (
                      <div
                        key={`${spec.label}-${idx}`}
                        className="bg-white rounded-xl border border-black/[0.07] px-3.5 py-3 min-w-0"
                      >
                        <dt className="text-[11px] font-semibold text-[#6B7280] truncate">
                          {spec.label}
                        </dt>
                        <dd className="mt-1 text-xs sm:text-sm font-extrabold text-gray-900 tabular-nums leading-snug break-keep">
                          {spec.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {course.pricePreview && (
                  <div className="rounded-xl bg-[#ECFDF5]/80 border border-[#0A7E54]/15 px-4 py-3 flex items-baseline justify-between gap-3">
                    <span className="text-xs font-bold text-[#065F46] shrink-0">
                      참고 그린피
                    </span>
                    <span className="text-sm sm:text-base font-extrabold text-[#0A7E54] tabular-nums text-right break-keep">
                      {course.pricePreview}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-black/[0.06]">
                <a
                  href={KAKAO_OPEN_CHAT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 bg-[#FEE500] hover:bg-[#F5DC00] text-[#191919] rounded-2xl font-extrabold text-sm sm:text-[15px] shadow-xs border border-black/[0.08] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <svg
                    className="w-4 h-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 3C6.48 3 2 6.58 2 11c0 2.84 1.88 5.33 4.71 6.73l-.96 3.55c-.08.3.26.54.52.37l4.2-2.77c.5.08 1.01.12 1.53.12 5.52 0 10-3.58 10-8s-4.48-8-10-8Z" />
                  </svg>
                  <span>카카오톡 1:1 부킹/견적 문의</span>
                </a>
                <p className="text-[11px] text-center text-[#6B7280]">
                  원하시는 날짜·인원·티오프 시간 맞춤 부킹 지원
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* LOWER 4 SECTIONS */}
        {/* ① 구장 소개 및 특징 (overview) */}
        <section
          aria-labelledby="golf-overview-heading"
          className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] p-5 sm:p-8 shadow-none md:shadow-xs"
        >
          <div className="pb-3 mb-4 border-b border-black/[0.06] flex items-center gap-2">
            <Flag className="w-4 h-4 text-[#0A7E54] shrink-0" aria-hidden="true" />
            <h2
              id="golf-overview-heading"
              className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight"
            >
              01. 구장 소개 및 특징
            </h2>
          </div>

          {course.overview ? (
            hasHtmlTags(course.overview) ? (
              <RichHtmlContent
                content={course.overview}
                className="text-[15px] leading-[1.8] text-[#2C2C2E]"
              />
            ) : (
              <p className="text-[15px] sm:text-base leading-[1.85] text-[#2C2C2E] whitespace-pre-line break-keep">
                {course.overview}
              </p>
            )
          ) : (
            <p className="text-sm text-[#6B7280]">
              {course.name}의 상세 소개 정보가 준비 중입니다. 카카오톡 상담을 통해 최신 코스 컨디션을 안내받으실 수 있습니다.
            </p>
          )}
        </section>

        {/* ② 코스 레이아웃 & 현지 전문가 공략 팁 (course_tips - 초록색/골드 강조 박스) */}
        <section
          aria-labelledby="golf-tips-heading"
          className="rounded-none md:rounded-3xl border-y md:border border-[#0A7E54]/20 bg-gradient-to-br from-[#ECFDF5]/90 via-white to-[#FEF9E7]/90 p-5 sm:p-8 shadow-none md:shadow-xs"
        >
          <div className="pb-3 mb-5 border-b border-[#0A7E54]/15 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
              <h2
                id="golf-tips-heading"
                className="text-base sm:text-lg font-extrabold text-[#065F46] tracking-tight"
              >
                02. 코스 레이아웃 &amp; 현지 전문가 공략 팁
              </h2>
            </div>
            <span className="text-xs font-bold text-[#92400E]">
              MANGO TOUR 로컬 프로 가이드
            </span>
          </div>

          {course.courseTipLines.length > 0 ? (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {course.courseTipLines.map((tip, idx) => (
                <li
                  key={idx}
                  className="bg-white/90 rounded-2xl border border-[#0A7E54]/15 p-4 flex items-start gap-3"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#0A7E54] text-white text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <p className="text-sm text-gray-800 leading-relaxed break-keep font-medium">
                    {tip}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[#065F46] leading-relaxed">
              티오프 시간대별 바람 방향과 그린 스피드에 맞춘 캐디 브리핑을 현지에서 상세히 안내해 드립니다.
            </p>
          )}
        </section>

        {/* ③ 부대시설 & 참고 그린피 안내 (facilities + price_guide) */}
        <section
          aria-labelledby="golf-facilities-heading"
          className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] p-5 sm:p-8 shadow-none md:shadow-xs"
        >
          <div className="pb-3 mb-5 border-b border-black/[0.06] flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#0A7E54] shrink-0" aria-hidden="true" />
            <h2
              id="golf-facilities-heading"
              className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight"
            >
              03. 부대시설 &amp; 참고 그린피 안내
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
            {/* Facilities */}
            <div>
              <h3 className="text-sm font-extrabold text-gray-900 mb-3">
                클럽하우스 및 부대시설
              </h3>
              {course.facilities.length > 0 ? (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {course.facilities.map((facility, idx) => (
                    <li
                      key={`${facility}-${idx}`}
                      className="rounded-xl border border-black/[0.07] bg-[#FAFAFB] px-3.5 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-semibold text-gray-800"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-[#0A7E54] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="break-keep">{facility}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[#6B7280]">
                  클럽하우스, 레스토랑, 락커룸, 프로샵 등 정규 시설이 완비되어 있습니다.
                </p>
              )}
            </div>

            {/* Price Guide Table */}
            <div>
              <h3 className="text-sm font-extrabold text-gray-900 mb-3">
                참고 그린피 요금표
              </h3>
              {course.priceGuideLines.length > 0 ? (
                <div className="overflow-hidden rounded-2xl border border-black/[0.08]">
                  <table className="w-full border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#FAFAFB] border-b border-black/[0.07] text-[#6B7280]">
                        <th className="py-2.5 px-4 text-left font-bold">구분</th>
                        <th className="py-2.5 px-4 text-right font-bold">참고 요금</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.06] bg-white">
                      {course.priceGuideLines.map((row, idx) => (
                        <tr key={`${row.label}-${idx}`}>
                          <td className="py-3 px-4 font-semibold text-gray-800">
                            {row.label}
                          </td>
                          <td className="py-3 px-4 text-right font-extrabold text-[#0A7E54] tabular-nums">
                            {row.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-2xl border border-black/[0.07] bg-[#FAFAFB] p-4 text-sm text-[#6B7280]">
                  시즌·요일·티오프 시간에 따라 그린피가 변동되므로 카카오톡 상담 시 실시간 특가를 안내해 드립니다.
                </div>
              )}
              <p className="mt-2.5 text-xs text-[#6B7280]">
                ※ 성수기/주말/공휴일 및 2인·3인 라운딩 여부에 따라 요금이 달라질 수 있습니다.
              </p>
            </div>
          </div>
        </section>

        {/* ④ 이 골프장이 포함된 추천 패키지 (related_tour_ids) */}
        <section
          aria-labelledby="golf-related-tours-heading"
          className="bg-white rounded-none md:rounded-3xl border-y md:border border-black/[0.07] p-5 sm:p-8 shadow-none md:shadow-xs"
        >
          <div className="pb-3 mb-5 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0A7E54] shrink-0" aria-hidden="true" />
              <h2
                id="golf-related-tours-heading"
                className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight"
              >
                04. 이 골프장이 포함된 추천 패키지
              </h2>
            </div>
            {relatedProducts.length > 0 && (
              <span className="text-xs font-bold text-[#0A7E54] tabular-nums">
                총 {relatedProducts.length}개 패키지
              </span>
            )}
          </div>

          {relatedProducts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {relatedProducts.map((prod) => (
                <RelatedProductCard
                  key={prod.id}
                  product={prod}
                  onClick={() => {
                    onClose();
                    onSelectProduct?.(prod);
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-black/[0.07] bg-[#FAFAFB] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-gray-900">
                  {course.name} 단독 부킹 또는 맞춤 패키지 조합이 가능합니다.
                </p>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  원하시는 라운딩 횟수와 호텔 등급에 맞춰 전용 견적을 구성해 드립니다.
                </p>
              </div>
              <a
                href={KAKAO_OPEN_CHAT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-[#0A7E54] hover:bg-[#086945] text-white rounded-xl text-xs font-bold whitespace-nowrap shrink-0 text-center transition"
              >
                맞춤 패키지 문의하기
              </a>
            </div>
          )}
        </section>
      </main>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

export default GolfCourseDetailModal;
