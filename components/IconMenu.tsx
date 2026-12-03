import React, { useState } from 'react';
import { ChevronDown, LayoutGrid } from 'lucide-react';
import { getFreshImageUrl } from '../utils/imageUtils';
import { MenuItem } from '../types';

interface Props {
  items: MenuItem[];
  onItemClick?: (label: string) => void;
}

const IconMenu: React.FC<Props> = ({ items, onItemClick }) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);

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
                : 'bg-[#ECFDF5] text-[#0A7E54] border-[#0A7E54]/20 hover:bg-[#D1FAE5]'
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
            <div className="grid grid-cols-4 sm:grid-cols-4 md:grid-cols-8 gap-x-1.5 gap-y-2.5 sm:gap-x-3 sm:gap-y-3 md:gap-x-3.5 items-stretch">
              {items.map((item, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => onItemClick && onItemClick(item.label)}
                  className="group flex flex-col items-center justify-start gap-1 sm:gap-1.5 md:gap-2 cursor-pointer transition-transform duration-200 active:scale-95 p-0.5 md:p-1 rounded-2xl bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deepgreen/40"
                >
                  {/* Clean Floating Icon Container */}
                  <div className="relative w-full aspect-square max-w-[66px] sm:max-w-[70px] md:max-w-[82px] mx-auto rounded-2xl sm:rounded-3xl bg-white flex items-center justify-center overflow-hidden">
                    {/* Icon Image */}
                    <div className="w-full h-full p-1 flex items-center justify-center">
                      <img
                        src={getFreshImageUrl(item.icon)}
                        alt={item.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain mix-blend-multiply brightness-[1.04] contrast-[1.05] transform group-hover:scale-105 transition-transform duration-200 ease-out"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          if (!target.dataset.fallbackApplied) {
                            target.dataset.fallbackApplied = '1';
                            target.src = '/icon-192.png';
                          }
                        }}
                      />
                    </div>
                  </div>

                  {/* Label */}
                  <span className="text-[11px] xs:text-[12px] sm:text-[13px] md:text-[14px] font-bold text-gray-700 group-hover:text-deepgreen tracking-tight transition-colors duration-200 text-center leading-none break-keep px-0.5 whitespace-nowrap">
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
