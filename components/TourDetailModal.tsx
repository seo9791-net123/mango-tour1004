import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Compass,
  Sparkles,
  Tag,
  Shield,
} from 'lucide-react';
import { TourItem, Product } from '../types';
import AdaptiveImageViewer from './AdaptiveImageViewer';
import BackButton from './BackButton';
import RichHtmlContent from './RichHtmlContent';
import { getFreshImageUrl } from '../utils/imageUtils';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { hasHtmlTags } from '../utils/richTextUtils';

interface Props {
  tour: TourItem;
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
            <Compass className="w-6 h-6 text-amber-300 mb-1.5" aria-hidden="true" />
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

const TourDetailModal: React.FC<Props> = ({
  tour,
  products,
  onClose,
  onSelectProduct,
}) => {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useBodyScrollLock(Boolean(tour));

  useEffect(() => {
    setActiveImageIdx(0);
  }, [tour?.id]);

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
    if (tour.images && tour.images.length > 0) return tour.images;
    return ['/assets/images/og_share_banner_1794831190273.jpg'];
  }, [tour.images]);

  const relatedProducts = useMemo(() => {
    if (!tour.relatedTourIds || tour.relatedTourIds.length === 0) return [];
    const idSet = new Set(tour.relatedTourIds.map((id) => String(id).trim().toLowerCase()));
    return products.filter((p) => idSet.has(String(p.id).trim().toLowerCase()) || idSet.has(String(p.title).trim().toLowerCase()));
  }, [tour.relatedTourIds, products]);

  const handleKakaoInquiry = () => {
    window.open(KAKAO_OPEN_CHAT_URL, '_blank', 'noopener,noreferrer');
  };

  if (!tour) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        // Backdrop click must NOT close modal per requirement
        e.stopPropagation();
      }}
    >
      <div
        className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header Bar */}
        <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3.5 border-b border-gray-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <BackButton onClick={onClose} label="뒤로가기" />
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {tour.region} · {tour.category || '프라이빗 투어'}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center font-bold transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-6 sm:space-y-8">
          {/* Top Section: Gallery & Header Box */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Images */}
            <div className="lg:col-span-7 space-y-3">
              <AdaptiveImageViewer
                images={images}
                activeIdx={activeImageIdx}
                onIdxChange={setActiveImageIdx}
                altPrefix={tour.name}
              />
            </div>

            {/* Right: Title, Specs Table & Kakao Button */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#0A7E54] mb-1">
                  <Compass className="w-4 h-4" />
                  <span>망고투어 프리미엄 프라이빗 투어</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-gray-900 leading-tight">
                  {tour.name}
                </h1>
                {tour.badge && (
                  <p className="mt-1 text-xs sm:text-sm font-semibold text-gray-600">{tour.badge}</p>
                )}
              </div>

              {/* 2-Column Specs Table */}
              {tour.specs && tour.specs.length > 0 && (
                <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200/80 space-y-2.5">
                  <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#0A7E54]" />
                    <span>투어 핵심 제원표</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {tour.specs.map((spec, sIdx) => (
                      <div key={sIdx} className="bg-white rounded-xl p-2.5 border border-gray-100 shadow-2xs flex flex-col">
                        <span className="font-bold text-[#0A7E54]">{spec.label}</span>
                        <span className="text-gray-800 font-medium mt-0.5">{spec.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Kakao 1:1 Inquiry Button */}
              <button
                type="button"
                onClick={handleKakaoInquiry}
                className="w-full bg-[#FAE100] hover:bg-[#F3D700] text-[#3c1e1e] font-extrabold py-3.5 px-4 rounded-2xl shadow-md transition-all flex items-center justify-center gap-2.5 text-sm sm:text-base cursor-pointer"
              >
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M12 3C6.48 3 2 6.58 2 11c0 2.84 1.83 5.33 4.56 6.74-.18.78-.66 2.82-.76 3.26-.12.55.2.54.43.38.18-.12 2.86-1.94 3.3-2.26.51.08 1.04.12 1.57.12 5.52 0 10-3.58 10-8s-4.48-8-10-8z"/>
                </svg>
                <span>카카오톡 1:1 프라이빗 투어 문의</span>
              </button>
            </div>
          </div>

          {/* Lower Detail Area: 4 Sections */}
          <div className="space-y-8 pt-4 border-t border-gray-100">
            {/* Section ①: Tour Overview & Mango Tour Care */}
            <section className="bg-white rounded-2xl p-6 border border-gray-100 shadow-2xs space-y-4">
              <h2 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                <Sparkles className="w-5 h-5 text-[#0A7E54]" />
                <span>① 투어 개요 및 망고투어 프리미엄 케어</span>
              </h2>
              <div className="text-sm sm:text-base text-gray-700 leading-relaxed font-normal">
                {hasHtmlTags(tour.overview) ? (
                  <RichHtmlContent content={tour.overview} />
                ) : (
                  <p className="whitespace-pre-line">{tour.overview || '상세 소개 준비 중입니다.'}</p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-100">
                  <h4 className="font-extrabold text-emerald-900 text-xs sm:text-sm mb-1">단독 의전 차량</h4>
                  <p className="text-xs text-emerald-800">다른 일행 없이 일행끼리만 프라이빗 리무진 밴 이동</p>
                </div>
                <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-100">
                  <h4 className="font-extrabold text-emerald-900 text-xs sm:text-sm mb-1">한국어 전문 가이드</h4>
                  <p className="text-xs text-emerald-800">베트남 현지 명소 해설 및 안전 케어 전담</p>
                </div>
                <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-100">
                  <h4 className="font-extrabold text-emerald-900 text-xs sm:text-sm mb-1">노쇼핑 · 노옵션</h4>
                  <p className="text-xs text-emerald-800">강요 없는 순수 여행 일정 보장</p>
                </div>
              </div>
            </section>

            {/* Section ②: Highlights Tag List */}
            {tour.highlights && tour.highlights.length > 0 && (
              <section className="bg-white rounded-2xl p-6 border border-gray-100 shadow-2xs space-y-4">
                <h2 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                  <Tag className="w-5 h-5 text-[#0A7E54]" />
                  <span>② 하이라이트 주요 특징</span>
                </h2>
                <div className="flex flex-wrap gap-2">
                  {tour.highlights.map((highlight, hIdx) => (
                    <div
                      key={hIdx}
                      className="bg-gray-50 border border-gray-200/80 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-gray-800 flex items-center gap-2 shadow-2xs"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#0A7E54] shrink-0" />
                      <span>{highlight}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Section ③: Price Guide Table */}
            <section className="bg-white rounded-2xl p-6 border border-gray-100 shadow-2xs space-y-4">
              <h2 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                <Shield className="w-5 h-5 text-[#0A7E54]" />
                <span>③ 프라이빗 투어 참고 요금표</span>
              </h2>
              {tour.priceGuideLines && tour.priceGuideLines.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-gray-200">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-gray-700 border-b border-gray-200">
                        <th className="p-3 font-extrabold">인원 / 구분</th>
                        <th className="p-3 font-extrabold text-right">참고 요금</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {tour.priceGuideLines.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-gray-50/50">
                          <td className="p-3 font-semibold text-gray-900">{row.label}</td>
                          <td className="p-3 font-bold text-[#0A7E54] text-right tabular-nums">{row.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="bg-gray-50 rounded-xl p-4 text-sm text-gray-700 whitespace-pre-line">
                  {tour.priceGuideRaw || '맞춤 견적 문의 부탁드립니다.'}
                </div>
              )}
              <p className="text-[11px] text-gray-600">
                ※ 포함 사항: 전용 리무진 밴 차량, 유류비, 기사, 한국어 가이드, 입장료 및 생수 제공. 단독 행사 기준.
              </p>
            </section>

            {/* Section ④: Related Tour Packages */}
            {relatedProducts.length > 0 && (
              <section className="bg-white rounded-2xl p-6 border border-gray-100 shadow-2xs space-y-4">
                <h2 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                  <Compass className="w-5 h-5 text-[#0A7E54]" />
                  <span>④ 관련 추천 투어 패키지</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {relatedProducts.map((prod) => (
                    <RelatedProductCard
                      key={prod.id}
                      product={prod}
                      onClick={() => {
                        if (onSelectProduct) {
                          onSelectProduct(prod);
                        }
                      }}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default TourDetailModal;
