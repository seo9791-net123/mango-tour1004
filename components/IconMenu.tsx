import React, { useState } from 'react';
import { ChevronDown, LayoutGrid } from 'lucide-react';
import { MenuItem } from '../types';

interface Props {
  items: MenuItem[];
  onItemClick?: (label: string) => void;
}

const EMERALD = '#0B5D3B';
const GOLD = '#C5A028';

const QuickMenuSvgIcon: React.FC<{ label: string }> = ({ label }) => {
  const key = label.trim();
  const baseClass =
    'w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 transition-transform duration-200 ease-out group-hover:scale-105';

  switch (key) {
    case '추천 상품':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <path
            d="M12 3L14.6 8.3L20.4 9.1L16.2 13.2L17.2 19L12 16.2L6.8 19L7.8 13.2L3.6 9.1L9.4 8.3L12 3Z"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="11.5" r="2.1" stroke={GOLD} strokeWidth="1.65" />
        </svg>
      );

    case '여행 만들기':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke={EMERALD} strokeWidth="1.65" />
          <path
            d="M15.4 8.6L13.5 13.5L8.6 15.4L10.5 10.5L15.4 8.6Z"
            stroke={GOLD}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="1" fill={EMERALD} />
        </svg>
      );

    case '동영상':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <rect
            x="3"
            y="5"
            width="18"
            height="14"
            rx="3"
            stroke={EMERALD}
            strokeWidth="1.65"
          />
          <path
            d="M10.2 9.4L15.4 12L10.2 14.6V9.4Z"
            stroke={GOLD}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
        </svg>
      );

    case '커뮤니티':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <path
            d="M5 17.5V7.2C5 5.98 5.98 5 7.2 5H16.8C18.02 5 19 5.98 19 7.2V13.8C19 15.02 18.02 16 16.8 16H9.2L5 19.2V17.5Z"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 9.5H15.5M8.5 12.5H12.8"
            stroke={GOLD}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </svg>
      );

    case '골프':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <path
            d="M9.5 18.5V4.5L17.5 8L9.5 11.5"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5.5 19.5C6.8 18.4 12.2 18.4 13.5 19.5"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <circle cx="16.5" cy="17" r="2.2" stroke={GOLD} strokeWidth="1.65" />
        </svg>
      );

    case '호텔&빌라':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <path
            d="M4.5 20V6.5C4.5 5.4 5.4 4.5 6.5 4.5H14.5C15.6 4.5 16.5 5.4 16.5 6.5V20"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 10.5H18.5C19.3 10.5 20 11.2 20 12V20M3 20H21"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M8.5 8.5H9.5M11.5 8.5H12.5M8.5 12H9.5M11.5 12H12.5M9.2 20V16.2H11.8V20"
            stroke={GOLD}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case '풀빌라·리조트':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <path
            d="M3.5 12L12 5.5L20.5 12"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6 10.5V16.5H18V10.5"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4 19.5C5.4 18.6 6.8 18.6 8.2 19.5C9.6 20.4 11 20.4 12.4 19.5C13.8 18.6 15.2 18.6 16.6 19.5C18 20.4 19.4 20.4 20.8 19.5"
            stroke={GOLD}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <circle cx="17.5" cy="6" r="1.6" stroke={GOLD} strokeWidth="1.5" />
        </svg>
      );

    case 'VIP 의전·차량':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <path
            d="M5 13L6.6 8.6C7 7.6 7.9 7 9 7H15C16.1 7 17 7.6 17.4 8.6L19 13"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M3.8 13H20.2C20.6 13 21 13.4 21 13.8V16.6C21 17.1 20.6 17.5 20.1 17.5H19V19H17V17.5H7V19H5V17.5H3.9C3.4 17.5 3 17.1 3 16.6V13.8C3 13.4 3.4 13 3.8 13Z"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 4.8L10.2 3.5L12 4.8L13.8 3.5L15.5 4.8"
            stroke={GOLD}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="6.5" cy="15.2" r="0.9" fill={GOLD} />
          <circle cx="17.5" cy="15.2" r="0.9" fill={GOLD} />
        </svg>
      );

    case '관광':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <path
            d="M12 20.5C12 20.5 18 14.8 18 10C18 6.69 15.31 4 12 4C8.69 4 6 6.69 6 10C6 14.8 12 20.5 12 20.5Z"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="10" r="2.4" stroke={GOLD} strokeWidth="1.65" />
        </svg>
      );

    case '비지니스':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <rect
            x="3.5"
            y="7.5"
            width="17"
            height="12"
            rx="2.5"
            stroke={EMERALD}
            strokeWidth="1.65"
          />
          <path
            d="M8.5 7.5V5.6C8.5 4.7 9.2 4 10.1 4H13.9C14.8 4 15.5 4.7 15.5 5.6V7.5"
            stroke={EMERALD}
            strokeWidth="1.65"
          />
          <path
            d="M3.5 12.5H20.5M10.5 12.5H13.5V14.2H10.5V12.5Z"
            stroke={GOLD}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case '이벤트':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <rect
            x="4"
            y="9.5"
            width="16"
            height="10.5"
            rx="2"
            stroke={EMERALD}
            strokeWidth="1.65"
          />
          <path
            d="M12 9.5V20M4 13H20"
            stroke={EMERALD}
            strokeWidth="1.6"
          />
          <path
            d="M12 9.5C12 7.2 9.8 5 7.8 5.6C6.4 6 6.4 8.2 8.2 9.5H12ZM12 9.5C12 7.2 14.2 5 16.2 5.6C17.6 6 17.6 8.2 15.8 9.5H12Z"
            stroke={GOLD}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case '베트남 문화':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <path
            d="M12 5L3.5 14.5C7.2 16 16.8 16 20.5 14.5L12 5Z"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M8 15.6C9.2 17.8 10.6 19 12 19C13.4 19 14.8 17.8 16 15.6"
            stroke={GOLD}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path d="M12 5V15.2" stroke={GOLD} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case '먹거리':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <path
            d="M4.5 13.5C4.5 17.1 7.6 19.5 12 19.5C16.4 19.5 19.5 17.1 19.5 13.5H4.5Z"
            stroke={EMERALD}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M14.5 10.5L18.5 5M12 10.5L14.5 4.5"
            stroke={GOLD}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M8.5 8.5C8.5 7.5 9.5 7 9.5 6"
            stroke={EMERALD}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={baseClass} aria-hidden="true">
          <circle cx="12" cy="12" r="8" stroke={EMERALD} strokeWidth="1.65" />
          <path
            d="M12 7.5L13.4 10.6L16.5 12L13.4 13.4L12 16.5L10.6 13.4L7.5 12L10.6 10.6L12 7.5Z"
            stroke={GOLD}
            strokeWidth="1.55"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};

const HIDDEN_LABELS = new Set(['for men', '밤문화']);

const IconMenu: React.FC<Props> = ({ items, onItemClick }) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const visibleItems = items.filter((item) => {
    const normalized = (item?.label || '').trim().toLowerCase();
    return Boolean(normalized) && !HIDDEN_LABELS.has(normalized);
  });

  return (
    <div className="w-full max-w-7xl mx-auto px-0 md:px-4 shrink-0">
      <div className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm px-2 md:px-4 py-2.5 md:py-4">
        {/* Mobile Centered Slide Toggle Button */}
        <div className="flex justify-center md:hidden">
          <button
            type="button"
            onClick={() => setIsMobileOpen((prev) => !prev)}
            aria-expanded={isMobileOpen}
            aria-controls="mobile-submenu-drawer"
            className={`inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold transition-all duration-200 active:scale-95 cursor-pointer border ${
              isMobileOpen
                ? 'bg-[#F2F2F7] text-gray-800 border-black/[0.08] hover:bg-gray-200'
                : 'bg-[#ECFDF5] text-[#0B5D3B] border-[#0B5D3B]/20 hover:bg-[#D1FAE5]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isMobileOpen ? '메뉴 닫기' : '메뉴 열기'}</span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-300 ${
                isMobileOpen ? 'rotate-180' : 'rotate-0'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Collapsible Drawer on Mobile, Always Open on Desktop */}
        <div
          id="mobile-submenu-drawer"
          className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out md:grid-rows-[1fr] md:opacity-100 md:mt-0 ${
            isMobileOpen
              ? 'grid-rows-[1fr] opacity-100 mt-3'
              : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none md:pointer-events-auto'
          }`}
        >
          <div className="overflow-hidden">
            <div className="grid grid-cols-4 sm:grid-cols-4 md:grid-cols-7 gap-x-1.5 gap-y-2.5 sm:gap-x-3 sm:gap-y-3 md:gap-x-3.5 items-stretch">
              {visibleItems.map((item, index) => (
                <button
                  key={`${item.label}-${index}`}
                  type="button"
                  onClick={() => onItemClick && onItemClick(item.label)}
                  className="group flex flex-col items-center justify-start gap-1.5 sm:gap-2 cursor-pointer transition-transform duration-200 active:scale-95 p-0.5 md:p-1 rounded-2xl bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5D3B]/40"
                >
                  {/* Minimal Emerald & Gold Line SVG Tile */}
                  <div className="relative w-full aspect-square max-w-[54px] sm:max-w-[60px] md:max-w-[66px] mx-auto rounded-2xl sm:rounded-[20px] bg-[#F6FAF8] border border-[#0B5D3B]/10 group-hover:bg-[#ECFDF5] group-hover:border-[#0B5D3B]/30 group-hover:shadow-xs flex items-center justify-center transition-all duration-200">
                    <QuickMenuSvgIcon label={item.label} />
                  </div>

                  {/* Label */}
                  <span className="text-[11px] xs:text-[11.5px] sm:text-[12.5px] md:text-[13px] font-bold text-gray-800 group-hover:text-[#0B5D3B] tracking-tight transition-colors duration-200 text-center leading-tight break-keep px-0.5 whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IconMenu;
