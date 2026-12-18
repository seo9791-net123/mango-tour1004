import React, { useState } from 'react';
import { PhotoSectionLayoutType, PhotoSectionSlot, PostContentBlock } from '../types';
import { getFreshImageUrl } from '../utils/imageUtils';
import {
  getBrokenImageRescueUrl,
  preserveOriginalImageUrl,
} from '../utils/postImageUtils';

interface Props {
  block: PostContentBlock;
  postTitle?: string;
}

const PhotoSectionBlockView: React.FC<Props> = ({ block, postTitle = '여행 후기' }) => {
  const [rescued, setRescued] = useState<Record<string, string>>({});
  const [broken, setBroken] = useState<Record<string, boolean>>({});

  const layout: PhotoSectionLayoutType = block.layout || 'two-col';
  const slots: PhotoSectionSlot[] = Array.isArray(block.slots) ? block.slots : [];
  const categoryLabel = (block.categoryLabel || '').trim();
  const sectionTitle = (block.sectionTitle || '').trim();
  const description = (block.description || '').trim();

  const resolveUrl = (slotKey: string, rawUrl?: string): string => {
    const clean = preserveOriginalImageUrl(rawUrl);
    if (!clean || broken[slotKey]) return '';
    return getFreshImageUrl(rescued[slotKey] || clean);
  };

  const handleImgError = (slotKey: string, currentUrl: string) => {
    if (!rescued[slotKey]) {
      const rescue = getBrokenImageRescueUrl(currentUrl);
      if (rescue && rescue !== currentUrl) {
        setRescued((prev) => ({ ...prev, [slotKey]: rescue }));
        return;
      }
    }
    setBroken((prev) => ({ ...prev, [slotKey]: true }));
  };

  const renderSlotImage = (
    slot: PhotoSectionSlot | undefined,
    idx: number,
    wrapperClass: string,
    altFallback: string
  ) => {
    const slotKey = `${block.id}-slot-${idx}`;
    const activeUrl = resolveUrl(slotKey, slot?.url);
    if (!activeUrl) return null;
    return (
      <div
        key={slotKey}
        className={`rounded-2xl overflow-hidden border border-black/[0.06] bg-gray-100 shadow-xs ${wrapperClass}`}
      >
        <img
          src={activeUrl}
          alt={slot?.subtitle?.trim() || sectionTitle || `${postTitle} ${altFallback}`}
          loading="lazy"
          referrerPolicy={/^https?:\/\//i.test(activeUrl) ? 'no-referrer' : undefined}
          onError={() => handleImgError(slotKey, activeUrl)}
          className="!w-full !h-full !m-0 !rounded-none object-cover block"
        />
      </div>
    );
  };

  if (layout === 'three-card') {
    const visibleCards = slots
      .map((slot, idx) => {
        const slotKey = `${block.id}-slot-${idx}`;
        const activeUrl = resolveUrl(slotKey, slot?.url);
        const subtitle = (slot?.subtitle || '').trim();
        const cardDesc = (slot?.description || '').trim();
        const numberLabel = (slot?.numberLabel || `0${idx + 1}`).trim();
        return { slotKey, activeUrl, subtitle, cardDesc, numberLabel, idx };
      })
      .filter((c) => Boolean(c.activeUrl || c.subtitle || c.cardDesc));

    if (visibleCards.length === 0) return null;

    const colsClass =
      visibleCards.length === 1
        ? 'grid-cols-1 max-w-sm mx-auto'
        : visibleCards.length === 2
          ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl mx-auto'
          : 'grid-cols-1 sm:grid-cols-3';

    return (
      <section className="my-6 sm:my-7">
        <div className={`grid ${colsClass} gap-3.5 sm:gap-4`}>
          {visibleCards.map((card) => (
            <div
              key={card.slotKey}
              className="rounded-2xl border border-black/[0.06] bg-[#F8FBF9] overflow-hidden flex flex-col shadow-2xs"
            >
              {card.activeUrl && (
                <div className="aspect-[4/3] w-full overflow-hidden bg-gray-100">
                  <img
                    src={card.activeUrl}
                    alt={card.subtitle || `${postTitle} 포인트 ${card.numberLabel}`}
                    loading="lazy"
                    referrerPolicy={
                      /^https?:\/\//i.test(card.activeUrl) ? 'no-referrer' : undefined
                    }
                    onError={() => handleImgError(card.slotKey, card.activeUrl)}
                    className="!w-full !h-full !m-0 !rounded-none object-cover block"
                  />
                </div>
              )}
              <div className="p-3.5 sm:p-4 text-center flex-1 flex flex-col items-center justify-start">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#0A7E54]/20 text-[11px] font-extrabold text-[#0A7E54] tracking-wider tabular-nums">
                  {card.numberLabel}
                </span>
                {card.subtitle && (
                  <h4 className="mt-1.5 text-sm font-extrabold text-gray-900 leading-snug break-keep">
                    {card.subtitle}
                  </h4>
                )}
                {card.cardDesc && (
                  <p className="mt-1.5 text-xs text-gray-600 leading-relaxed whitespace-pre-wrap break-keep">
                    {card.cardDesc}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (layout === 'bento-3') {
    const topSlot = renderSlotImage(
      slots[0],
      0,
      'aspect-[16/9] sm:aspect-[2/1] w-full',
      '대표 와이드 사진'
    );
    const bottomLeft = renderSlotImage(slots[1], 1, 'aspect-[4/3] w-full', '사진 2');
    const bottomRight = renderSlotImage(slots[2], 2, 'aspect-[4/3] w-full', '사진 3');
    const bottomItems = [bottomLeft, bottomRight].filter(Boolean);

    if (!categoryLabel && !sectionTitle && !topSlot && bottomItems.length === 0 && !description) {
      return null;
    }

    return (
      <section className="my-6 sm:my-7 rounded-2xl border border-black/[0.06] bg-[#FAFDFB] p-4 sm:p-6 space-y-4">
        {(categoryLabel || sectionTitle) && (
          <div className="text-center space-y-1">
            {categoryLabel && (
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/70 text-[11px] font-extrabold text-[#0A7E54] tracking-tight">
                {categoryLabel}
              </span>
            )}
            {sectionTitle && (
              <h3 className="text-base sm:text-lg min-[769px]:text-xl font-extrabold text-gray-900 leading-snug break-keep">
                {sectionTitle}
              </h3>
            )}
          </div>
        )}

        {(topSlot || bottomItems.length > 0) && (
          <div className="space-y-3 sm:space-y-3.5">
            {topSlot}
            {bottomItems.length > 0 && (
              <div
                className={`grid ${
                  bottomItems.length === 1
                    ? 'grid-cols-1 max-w-md mx-auto'
                    : 'grid-cols-2'
                } gap-3 sm:gap-3.5`}
              >
                {bottomItems}
              </div>
            )}
          </div>
        )}

        {description && (
          <p className="text-center text-gray-700 whitespace-pre-wrap leading-relaxed sm:leading-7 text-sm sm:text-[15px] break-keep">
            {description}
          </p>
        )}
      </section>
    );
  }

  // Template A: two-col
  const colImages = [
    renderSlotImage(slots[0], 0, 'aspect-[4/3] w-full', '사진 1'),
    renderSlotImage(slots[1], 1, 'aspect-[4/3] w-full', '사진 2'),
  ].filter(Boolean);

  if (!categoryLabel && !sectionTitle && colImages.length === 0 && !description) {
    return null;
  }

  return (
    <section className="my-6 sm:my-7 rounded-2xl border border-black/[0.06] bg-[#FAFDFB] p-4 sm:p-6 space-y-4">
      {(categoryLabel || sectionTitle) && (
        <div className="text-center space-y-1">
          {categoryLabel && (
            <span className="inline-block px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/70 text-[11px] font-extrabold text-[#0A7E54] tracking-tight">
              {categoryLabel}
            </span>
          )}
          {sectionTitle && (
            <h3 className="text-base sm:text-lg min-[769px]:text-xl font-extrabold text-gray-900 leading-snug break-keep">
              {sectionTitle}
            </h3>
          )}
        </div>
      )}

      {colImages.length > 0 && (
        <div
          className={`grid ${
            colImages.length === 1
              ? 'grid-cols-1 max-w-lg mx-auto'
              : 'grid-cols-1 sm:grid-cols-2'
          } gap-3 sm:gap-4`}
        >
          {colImages}
        </div>
      )}

      {description && (
        <p className="text-center text-gray-700 whitespace-pre-wrap leading-relaxed sm:leading-7 text-sm sm:text-[15px] break-keep">
          {description}
        </p>
      )}
    </section>
  );
};

export default PhotoSectionBlockView;
