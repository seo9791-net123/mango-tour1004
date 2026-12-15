import React, { useMemo, useState } from 'react';
import { Product } from '../types';
import { getFreshImageUrl } from '../utils/imageUtils';
import { getProductDisplayPricing, getProductGroupBadge } from '../utils/productDisplayUtils';
import { stripHtmlToPlainText } from '../utils/richTextUtils';

interface Props {
  products: Product[];
  onProductSelect: (product: Product) => void;
  onViewAllClick?: () => void;
}

const DEFAULT_FALLBACK_IMAGE = '/images/products/hcm-golf-day.jpg';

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
  return '프리미엄 투어';
};

const scoreProduct = (product: Product, index: number): number => {
  let score = 0;
  const text = `${product.title} ${stripHtmlToPlainText(product.description)}`;

  // Golf & luxury focus
  if (product.type === 'golf') score += 40;
  else if (product.type === 'hotel') score += 32;
  else if (/VIP|럭셔리|프리미엄|풀빌라|리조트|카지노/i.test(text)) score += 28;

  if (/VIP|명문|블러프|풀빌라|럭셔리|오션|프리미엄|리조트/i.test(text)) score += 18;

  // Prefer locally verified / uploaded assets over legacy unverified external hosts
  const img = (product.image || '').trim();
  if (img && !img.includes('images.unsplash.com')) {
    score += 35;
  }

  // Slight boost for custom/newer admin-added products (non-legacy p1..p10 IDs)
  if (!/^p([1-9]|10)$/.test(product.id)) {
    score += 12;
  }

  // Keep relative ordering stable as tie-breaker (prefer newer items later in array if custom)
  score += Math.min(index, 50) * 0.01;
  return score;
};

const selectFeaturedProducts = (products: Product[]): Product[] => {
  if (!products || products.length === 0) return [];
  if (products.length <= 4) return products;

  const ranked = products
    .map((product, index) => ({ product, score: scoreProduct(product, index) }))
    .sort((a, b) => b.score - a.score);

  const picked: Product[] = [];
  const usedLocations = new Set<string>();

  // Pass 1: maximize location variety across top-scoring golf & luxury products
  for (const entry of ranked) {
    if (picked.length >= 4) break;
    const loc = (entry.product.location || '').trim();
    if (loc && !usedLocations.has(loc)) {
      picked.push(entry.product);
      usedLocations.add(loc);
    }
  }

  // Pass 2: fill remaining slots up to 4 cards
  for (const entry of ranked) {
    if (picked.length >= 4) break;
    if (!picked.some((p) => p.id === entry.product.id)) {
      picked.push(entry.product);
    }
  }

  return picked.slice(0, 4);
};

const HomeFeaturedProducts: React.FC<Props> = ({
  products,
  onProductSelect,
  onViewAllClick,
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const featuredProducts = useMemo(() => selectFeaturedProducts(products), [products]);

  if (featuredProducts.length === 0) return null;

  return (
    <section
      aria-labelledby="home-featured-products-heading"
      className="w-full max-w-7xl mx-auto px-0 md:px-4 shrink-0"
    >
      <div className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm px-4 md:px-6 py-5 sm:py-6">
        {/* Section Header */}
        <div className="flex items-end justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2
              id="home-featured-products-heading"
              className="text-base sm:text-xl font-extrabold tracking-tight text-gray-900 leading-snug"
            >
              인기 골프 &amp; 럭셔리 추천 상품
            </h2>
            <p className="text-xs sm:text-[13px] text-[#5A5A60] mt-0.5 truncate">
              베트남 대표 명문 골프·풀빌라·VIP 의전 큐레이션
            </p>
          </div>
          {onViewAllClick && (
            <button
              type="button"
              onClick={onViewAllClick}
              className="text-xs sm:text-sm font-bold text-[#0A7E54] hover:text-[#086945] flex items-center gap-1 whitespace-nowrap shrink-0 py-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]/40 rounded-lg"
            >
              <span>전체보기</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
        </div>

        {/* Mobile: Horizontal Swipe (scrollbar hidden) | PC (md+): 4 Cards in 1 Row */}
        <div className="flex md:grid md:grid-cols-4 gap-3 md:gap-4 overflow-x-auto md:overflow-visible scrollbar-hide snap-x snap-mandatory -mx-4 px-4 md:mx-0 md:px-0 pb-1 md:pb-0">
          {featuredProducts.map((product) => {
            const coreTag = extractCoreTag(product);
            const isBroken = Boolean(failedImages[product.id]);
            const resolvedImage = getFreshImageUrl(product.image);
            const groupBadge = getProductGroupBadge(product);
            const pricing = getProductDisplayPricing(product);

            return (
              <button
                key={product.id}
                type="button"
                onClick={() => onProductSelect(product)}
                className="shrink-0 w-[72vw] max-w-[272px] sm:w-[44vw] sm:max-w-[290px] md:w-auto md:max-w-none snap-start text-left bg-[#FAFAFA] md:bg-white rounded-2xl border border-black/[0.08] overflow-hidden flex flex-col hover:border-[#0A7E54]/40 hover:shadow-md md:hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]"
              >
                {/* 4:3 Thumbnail */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECFDF5]">
                  {!isBroken && resolvedImage ? (
                    <img
                      src={resolvedImage}
                      alt={product.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget as HTMLImageElement;
                        if (!img.dataset.fallbackApplied && resolvedImage !== DEFAULT_FALLBACK_IMAGE) {
                          img.dataset.fallbackApplied = '1';
                          img.src = getFreshImageUrl(DEFAULT_FALLBACK_IMAGE);
                        } else {
                          setFailedImages((prev) => ({ ...prev, [product.id]: true }));
                        }
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5] text-[#0A7E54] text-center">
                      <span className="text-xs font-bold tracking-wide">{product.location}</span>
                      <span className="text-sm font-extrabold mt-1 line-clamp-2 text-gray-900">
                        {product.title}
                      </span>
                    </div>
                  )}
                  {groupBadge && (
                    <span
                      className={`absolute top-2.5 left-2.5 text-white text-[10.5px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shadow-xs backdrop-blur-md ${
                        groupBadge.variant === 'orange'
                          ? 'bg-orange-500/95'
                          : 'bg-blue-600/90'
                      }`}
                    >
                      {groupBadge.label}
                    </span>
                  )}
                </div>

                {/* Card Body */}
                <div className="p-3.5 sm:p-4 flex flex-col flex-1 w-full">
                  {/* Core Tag & Location/Duration Metadata (Clean Unboxed Typography) */}
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#0A7E54] mb-1.5 truncate">
                    <span className="truncate">{coreTag}</span>
                    <span aria-hidden="true" className="text-gray-300 shrink-0">
                      ·
                    </span>
                    <span className="text-[#5A5A60] font-semibold shrink-0">
                      {product.location}
                    </span>
                    {product.duration && (
                      <>
                        <span aria-hidden="true" className="text-gray-300 shrink-0">
                          ·
                        </span>
                        <span className="text-[#727278] font-medium shrink-0">
                          {product.duration}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Product Title */}
                  <h3 className="text-[14px] sm:text-[15px] font-bold tracking-tight text-gray-900 leading-snug line-clamp-2 min-h-[2.6em] mb-3 group-hover:text-[#0A7E54] transition-colors">
                    {product.title}
                  </h3>

                  {/* Bottom Price & Action */}
                  <div className="mt-auto pt-2.5 border-t border-black/[0.06] flex items-baseline justify-between gap-2 w-full">
                    <div className="min-w-0">
                      <span className="block text-[10px] sm:text-[11px] font-medium text-[#727278] leading-none mb-0.5 truncate">
                        {pricing.compactBasisLabel}
                      </span>
                      <span className="text-[15px] sm:text-base font-extrabold text-[#0A7E54] tabular-nums whitespace-nowrap">
                        ${pricing.displayPriceUSD.toLocaleString()}~{' '}
                        <span className="text-[11px] font-semibold text-[#727278]">USD</span>
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#0A7E54] whitespace-nowrap shrink-0 group-hover:translate-x-0.5 transition-transform">
                      상세보기 →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default HomeFeaturedProducts;
