
import React, { useState, useEffect, useMemo } from 'react';
import { Product, PageSection, RecommendedDiscountPopup } from '../types';
import SectionDetailModal from './SectionDetailModal';
import { getFreshImageUrl } from '../utils/imageUtils';
import { getConciseProductSummary } from '../utils/productDisplayUtils';
import { appConfirm } from '../services/dialogService';
import RecommendedDiscountModal, {
  isDiscountPopupHiddenToday,
  hideDiscountPopupToday
} from './RecommendedDiscountModal';

interface Props {
  category: string;
  products: Product[];
  isLoading?: boolean;
  onProductClick: (id: string) => void;
  onProductPreview?: (product: Product) => void;
  onBack?: () => void;
  isLoggedIn?: boolean;
  onReqLogin?: () => void;
  recommendedDiscountPopup?: RecommendedDiscountPopup;
}

type DurationFilterKey = '전체' | '3박 5일' | '4박 6일' | '5박 7일';
type TypeFilterKey = '전체' | 'golf' | 'tour' | 'hotel';

const normalizeDuration = (duration?: string): string =>
  (duration || '').replace(/\s+/g, '');

const DURATION_OPTIONS: Array<{
  key: DurationFilterKey;
  label: string;
}> = [
  { key: '전체', label: '전체 일정' },
  { key: '3박 5일', label: '3박 5일' },
  { key: '4박 6일', label: '4박 6일' },
  { key: '5박 7일', label: '5박 7일' },
];

const TYPE_OPTIONS: Array<{
  key: TypeFilterKey;
  label: string;
}> = [
  { key: '전체', label: '전체 유형' },
  { key: 'golf', label: '골프' },
  { key: 'tour', label: '관광' },
  { key: 'hotel', label: '호텔&빌라' },
];

const DurationIcon: React.FC<{ optionKey: DurationFilterKey; active: boolean }> = ({ optionKey, active }) => {
  const accent = active ? 'text-gold-300' : 'text-gold-600';
  if (optionKey === '전체') {
    return (
      <svg className={`w-4 h-4 shrink-0 ${accent}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (optionKey === '3박 5일') {
    return (
      <svg className={`w-4 h-4 shrink-0 ${accent}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="17" rx="2.5" />
        <path d="M16 2v4M8 2v4M3 9.5h18" />
        <path d="M13.5 13a3 3 0 1 0 3 3 2.3 2.3 0 0 1-3-3z" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (optionKey === '4박 6일') {
    return (
      <svg className={`w-4 h-4 shrink-0 ${accent}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="17" rx="2.5" />
        <path d="M16 2v4M8 2v4M3 9.5h18" />
        <circle cx="12" cy="15" r="2.2" />
        <path d="M12 11.6v.8M12 17.6v.8M8.6 15h.8M14.6 15h.8" />
      </svg>
    );
  }
  return (
    <svg className={`w-4 h-4 shrink-0 ${accent}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 17.5h17l-1.5-8.5-4.2 3.5L12 7l-2.8 5.5L5 9l-1.5 8.5z" />
      <path d="M4.5 20.5h15" />
    </svg>
  );
};

const CategoryPage: React.FC<Props> = ({
  category,
  products,
  isLoading = false,
  onProductClick,
  onProductPreview,
  isLoggedIn,
  onReqLogin,
  recommendedDiscountPopup
}) => {
  const [selectedDetail, setSelectedDetail] = useState<PageSection | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<DurationFilterKey>('전체');
  const [selectedRegion, setSelectedRegion] = useState<string>('전체');
  const [selectedType, setSelectedType] = useState<TypeFilterKey>('전체');
  const [showDiscountPopup, setShowDiscountPopup] = useState(false);

  const isRecommendedCategory = category === '추천 상품';

  // Reset filters when entering or changing category & check discount popup
  useEffect(() => {
    setSelectedDuration('전체');
    setSelectedRegion('전체');
    setSelectedType('전체');
    if (
      category === '추천 상품' &&
      recommendedDiscountPopup?.isActive &&
      !isDiscountPopupHiddenToday()
    ) {
      setShowDiscountPopup(true);
    } else {
      setShowDiscountPopup(false);
    }
  }, [category, recommendedDiscountPopup?.isActive]);

  // Listen for mobile bottom nav "뒤로가기" event
  useEffect(() => {
    const handleSubViewBack = (e: any) => {
      if (showDiscountPopup) {
        setShowDiscountPopup(false);
        e?.detail?.handled?.();
        return;
      }
      if (selectedDetail) {
        setSelectedDetail(null);
        e?.detail?.handled?.();
        return;
      }
    };

    window.addEventListener('mango_subview_back', handleSubViewBack as EventListener);
    return () => {
      window.removeEventListener('mango_subview_back', handleSubViewBack as EventListener);
    };
  }, [selectedDetail, showDiscountPopup]);

  const publicProducts = useMemo(() => {
    return products.filter(
      (p) => !/for\s*men/i.test(`${p.title || ''} ${p.description || ''} ${p.location || ''} ${p.type || ''}`)
    );
  }, [products]);

  const regionOptions = useMemo(() => {
    const uniqueRegions = Array.from(
      new Set(
        publicProducts
          .map((p) => (p.location || '').trim())
          .filter((loc) => loc.length > 0)
      )
    );
    return ['전체', ...uniqueRegions];
  }, [publicProducts]);

  const filteredProducts = useMemo(() => {
    return publicProducts.filter((p) => {
      if (selectedDuration !== '전체') {
        if (normalizeDuration(p.duration) !== normalizeDuration(selectedDuration)) {
          return false;
        }
      }
      if (selectedRegion !== '전체') {
        if ((p.location || '').trim() !== selectedRegion) {
          return false;
        }
      }
      if (isRecommendedCategory && selectedType !== '전체') {
        if (p.type !== selectedType) {
          return false;
        }
      }
      return true;
    });
  }, [publicProducts, isRecommendedCategory, selectedDuration, selectedRegion, selectedType]);

  const hasActiveFilters =
    selectedDuration !== '전체' ||
    selectedRegion !== '전체' ||
    (isRecommendedCategory && selectedType !== '전체');

  const handleResetFilters = () => {
    setSelectedDuration('전체');
    setSelectedRegion('전체');
    setSelectedType('전체');
  };

  const handlePreviewClick = async (product: Product) => {
    if (onProductPreview) {
      onProductPreview(product);
      return;
    }
    if (!isLoggedIn) {
      const ok = await appConfirm('상세 정보 보기 및 상담 문의는 로그인 후 이용 가능합니다. 로그인하시겠습니까?');
      if (ok) {
        onReqLogin?.();
      }
      return;
    }
    // Convert Product to PageSection for SectionDetailModal
    const section: PageSection = {
      title: product.title,
      content: product.description,
      detailContent: product.detailContent || product.description,
      detailImages: product.detailImages || [product.image]
    };
    setSelectedDetail(section);
  };

  return (
    <div className="pt-0 md:pt-3 pb-0 bg-[#F2F2F7]">
      <div className="max-w-7xl mx-auto px-0 md:px-4">
        {/* Header: Duration / Region / Type Filters + Title */}
        <div className="flex flex-col gap-3 mb-3 md:mb-5 px-3 md:px-0 pt-2.5 md:pt-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base xs:text-lg sm:text-xl font-extrabold tracking-tight text-gray-900 flex items-center gap-2">
              <span>{category}</span>
              <span className="text-xs font-semibold text-[#0A7E54] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full tabular-nums">
                {filteredProducts.length}개 상품
              </span>
            </h2>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-[#0A7E54] hover:text-[#086945] underline underline-offset-2 cursor-pointer"
              >
                필터 초기화
              </button>
            )}
          </div>

          {/* 1. Duration Segmented Tabs (전체, 3박 5일, 4박 6일, 5박 7일) */}
          <div
            role="tablist"
            aria-label="여행 일정별 상품 필터"
            className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 min-w-0"
          >
            {DURATION_OPTIONS.map((opt) => {
              const isActive = selectedDuration === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedDuration(opt.key)}
                  className={`group relative flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl transition-all duration-200 whitespace-nowrap shrink-0 active:scale-95 cursor-pointer shadow-sm ${
                    isActive
                      ? 'bg-[#0A7E54] text-white'
                      : 'bg-white text-[#3A3A3C] hover:bg-[#ECFDF5]'
                  }`}
                >
                  <span
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-white/15 text-white'
                        : 'bg-[#ECFDF5] text-[#0A7E54]'
                    }`}
                  >
                    <DurationIcon optionKey={opt.key} active={isActive} />
                  </span>
                  <span className={`text-xs sm:text-sm font-bold tracking-tight leading-none ${isActive ? 'text-white' : 'text-gray-900'}`}>
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 2. Region & Type Filters */}
          {(regionOptions.length > 1 || isRecommendedCategory) && (
            <div className="bg-white rounded-2xl border border-black/[0.06] p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 shadow-xs">
              {regionOptions.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5 sm:pb-0">
                  <span className="text-[11px] font-bold text-[#8E8E93] shrink-0 mr-1">지역</span>
                  {regionOptions.map((region) => {
                    const active = selectedRegion === region;
                    return (
                      <button
                        key={region}
                        type="button"
                        onClick={() => setSelectedRegion(region)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                          active
                            ? 'bg-[#0A7E54] text-white'
                            : 'bg-[#F2F2F7] text-[#3A3A3C] hover:bg-[#ECFDF5] hover:text-[#0A7E54]'
                        }`}
                      >
                        {region === '전체' ? '전체 지역' : region}
                      </button>
                    );
                  })}
                </div>
              )}

              {isRecommendedCategory && (
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide sm:border-l sm:border-black/[0.08] sm:pl-4 pb-0.5 sm:pb-0">
                  <span className="text-[11px] font-bold text-[#8E8E93] shrink-0 mr-1">유형</span>
                  {TYPE_OPTIONS.map((t) => {
                    const active = selectedType === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setSelectedType(t.key)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                          active
                            ? 'bg-gray-900 text-white'
                            : 'bg-[#F2F2F7] text-[#3A3A3C] hover:bg-gray-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {isLoading && products.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 min-[769px]:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4 min-[769px]:gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm overflow-hidden animate-pulse"
              >
                <div className="h-44 xs:h-48 w-full bg-gray-200" />
                <div className="p-4 sm:p-5 space-y-3">
                  <div className="h-3 w-20 bg-gray-200 rounded" />
                  <div className="h-5 w-4/5 bg-gray-200 rounded" />
                  <div className="h-3 w-full bg-gray-100 rounded" />
                  <div className="h-10 w-full bg-gray-200 rounded-2xl mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 xs:py-16 text-[#8E8E93] bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm px-5 text-center">
            <span className="text-3xl mb-3">⛳️</span>
            <p className="text-sm font-bold text-gray-900">
              {products.length === 0
                ? '등록된 추천 상품 데이터가 없습니다.'
                : '선택하신 조건에 맞는 상품이 없습니다.'}
            </p>
            <p className="text-xs text-[#8E8E93] mt-1">
              {products.length === 0
                ? '구글 시트(VITE_PRODUCTS_SHEET_URL) 상품 데이터를 확인하거나 카카오톡 채널로 문의해 주세요.'
                : '다른 일정, 지역 또는 유형을 선택하시거나 필터를 초기화해 주세요.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 px-4 py-2 rounded-xl bg-[#0A7E54] text-white text-xs font-bold hover:bg-[#086945] transition cursor-pointer"
              >
                전체 상품 보기
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 min-[769px]:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-4 min-[769px]:gap-5">
            {filteredProducts.map(product => (
              <div key={product.id} className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm overflow-hidden group hover:shadow-md transition-all duration-200 flex flex-col">
                <button
                  type="button"
                  onClick={() => handlePreviewClick(product)}
                  className="relative h-44 xs:h-48 w-full overflow-hidden bg-gray-100 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A7E54]"
                  aria-label={`${product.title} 상세 보기`}
                >
                  <img 
                    src={getFreshImageUrl(product.image)} 
                    alt={product.title} 
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget as HTMLImageElement;
                      if (!img.dataset.fallbackApplied) {
                        img.dataset.fallbackApplied = '1';
                        img.src = getFreshImageUrl('/images/products/hcm-golf-day.jpg');
                      }
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500" 
                  />
                  {product.duration && (
                    <div className="absolute top-3 right-3 bg-black/55 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap">
                      {product.duration}
                    </div>
                  )}
                </button>
                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs text-[#0A7E54] font-bold tracking-tight whitespace-nowrap">{product.location}</span>
                    <span className="text-[11px] font-semibold text-[#8E8E93] whitespace-nowrap">
                      {product.type === 'golf' ? '골프' : product.type === 'tour' ? '관광' : '호텔&빌라'}
                    </span>
                  </div>
                  <h3 className="font-bold tracking-tight text-base xs:text-lg mb-1.5 text-gray-900 line-clamp-2 leading-snug">
                    <button
                      type="button"
                      onClick={() => handlePreviewClick(product)}
                      className="text-left hover:text-[#0A7E54] transition-colors cursor-pointer"
                    >
                      {product.title}
                    </button>
                  </h3>
                  <p className="text-[#3A3A3C] text-xs xs:text-sm font-normal mb-3.5 line-clamp-2 leading-relaxed flex-1">{getConciseProductSummary(product.description)}</p>
                  
                  <div className="flex flex-col gap-2.5 mt-auto border-t border-black/[0.06] pt-3.5">
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-extrabold text-base xs:text-lg text-[#0A7E54] tabular-nums whitespace-nowrap">
                        ${product.price.toLocaleString()} <span className="text-xs font-semibold text-[#8E8E93]">USD~</span>
                      </span>
                      <button 
                        type="button"
                        onClick={() => handlePreviewClick(product)}
                        className="text-[#3A3A3C] hover:text-[#0A7E54] font-semibold text-xs xs:text-sm hover:underline py-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        상세보기
                      </button>
                    </div>
                    <button 
                      type="button"
                      onClick={() => onProductClick(product.id)}
                      className="w-full bg-[#0A7E54] text-white py-3 rounded-2xl text-xs xs:text-sm font-bold hover:bg-[#086945] active:scale-95 transition-all duration-200 flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      견적보기 <span>→</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      {selectedDetail && (
        <SectionDetailModal section={selectedDetail} onClose={() => setSelectedDetail(null)} />
      )}

      {recommendedDiscountPopup && (
        <RecommendedDiscountModal
          isOpen={showDiscountPopup && recommendedDiscountPopup.isActive}
          data={recommendedDiscountPopup}
          onClose={() => setShowDiscountPopup(false)}
          onHideToday={() => {
            hideDiscountPopupToday();
            setShowDiscountPopup(false);
          }}
          onSelectProduct={(productId) => onProductClick(productId)}
        />
      )}
    </div>
  );
};

export default CategoryPage;

