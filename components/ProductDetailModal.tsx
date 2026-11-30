import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Product } from '../types';
import AdaptiveImageViewer from './AdaptiveImageViewer';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';

interface Props {
  product: Product;
  onClose: () => void;
  onOpenQuotation?: (productId: string) => void;
}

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

  const images =
    product.detailImages && product.detailImages.length > 0
      ? product.detailImages
      : product.image
        ? [product.image]
        : [];

  const typeLabel =
    product.type === 'golf'
      ? '프리미엄 골프'
      : product.type === 'hotel'
        ? '호텔 & 풀빌라'
        : 'VIP 투어';

  const modalContent = (
    <div
      className="fixed inset-0 z-[10000] w-full max-w-full flex items-end md:items-center justify-center p-0 md:p-4 bg-black/50 backdrop-blur-xs animate-fade-in overscroll-contain"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-modal-title"
    >
      <div
        className="bg-white overflow-hidden shadow-2xl w-full max-w-full md:max-w-3xl max-h-[92dvh] md:h-[85vh] rounded-t-3xl md:rounded-[20px] flex flex-col animate-ios-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mt-2.5 mb-1 md:hidden shrink-0" />

        {/* Header */}
        <div className="px-4 sm:px-6 py-3 md:py-4 border-b border-black/[0.06] flex justify-between items-center bg-white sticky top-0 z-10 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0A7E54]">
              <span>{typeLabel}</span>
              <span aria-hidden="true" className="text-gray-300">·</span>
              <span>{product.location}</span>
              {product.duration && (
                <>
                  <span aria-hidden="true" className="text-gray-300">·</span>
                  <span className="text-[#5A5A60]">{product.duration}</span>
                </>
              )}
            </div>
            <h2
              id="product-detail-modal-title"
              className="text-base sm:text-xl font-bold tracking-tight text-gray-900 line-clamp-1 mt-0.5"
            >
              {product.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="w-8 h-8 rounded-full bg-[#F2F2F7] flex items-center justify-center text-[#8E8E93] hover:text-gray-900 active:scale-90 transition font-bold text-sm shrink-0 ml-2 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 pb-24 md:p-6 md:pb-6 space-y-5">
          {images.length > 0 && (
            <AdaptiveImageViewer
              images={images}
              activeIdx={activeImageIdx}
              onIdxChange={setActiveImageIdx}
              altPrefix={product.title}
            />
          )}

          {/* Price & Summary Banner */}
          <div className="rounded-2xl border border-[#0A7E54]/15 bg-[#ECFDF5]/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold text-[#0A7E54]">1인 시작 가격 (맞춤 일정 조율 가능)</p>
              <p className="text-xl sm:text-2xl font-extrabold text-[#0A7E54] tabular-nums mt-0.5">
                ${Number(product.price || 0).toLocaleString()}{' '}
                <span className="text-xs font-semibold text-[#5A5A60]">USD~</span>
              </p>
            </div>
            <div className="text-right text-xs text-[#3A3A3C] font-medium space-y-0.5">
              <p>{product.location} 출발/체류</p>
              {product.duration && <p className="text-[#0A7E54] font-bold">{product.duration} 일정</p>}
            </div>
          </div>

          {/* Description */}
          <div className="rounded-2xl bg-[#F8FBF9] border border-black/[0.06] p-4 md:p-5">
            <h3 className="text-xs font-bold text-[#0A7E54] mb-2">상품 안내</h3>
            <p className="text-[#3A3A3C] text-sm sm:text-base leading-relaxed whitespace-pre-line font-medium">
              {product.detailContent || product.description}
            </p>
          </div>

          {/* Day-by-Day Itinerary */}
          {product.itinerary && product.itinerary.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-[#0A7E54] px-0.5">추천 일정표</h3>
              <ul className="rounded-2xl border border-black/[0.07] bg-white divide-y divide-black/[0.06]">
                {product.itinerary.map((dayItem) => (
                  <li key={dayItem.day} className="p-4 flex items-start gap-3">
                    <span className="px-2 py-1 rounded-lg bg-[#ECFDF5] text-[#0A7E54] text-xs font-extrabold shrink-0 tabular-nums">
                      DAY {dayItem.day}
                    </span>
                    <ul className="space-y-1 text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
                      {dayItem.activities.map((act, idx) => (
                        <li key={idx}>• {act}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className="px-4 py-3 md:p-4 border-t border-black/[0.06] bg-white flex items-center gap-2.5 shrink-0"
          style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.875rem)' }}
        >
          {onOpenQuotation && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenQuotation(product.id);
              }}
              className="flex-1 py-3 px-3 rounded-2xl border border-[#0A7E54] bg-[#ECFDF5]/60 text-[#0A7E54] hover:bg-[#ECFDF5] active:scale-[0.98] transition-all duration-200 font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer"
            >
              1:1 견적서 보기
            </button>
          )}
          <button
            type="button"
            onClick={() => window.open('https://open.kakao.com/o/gprQnKSi', '_blank', 'noopener,noreferrer')}
            className="flex-1 py-3 px-3 bg-[#0A7E54] text-white rounded-2xl font-bold shadow-sm hover:bg-[#086945] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-1.5 text-xs sm:text-sm whitespace-nowrap cursor-pointer"
          >
            <span>💬</span>
            <span>카톡으로 문의하기</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

export default ProductDetailModal;
