import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Columns2, Grid2x2, LayoutGrid } from 'lucide-react';
import { PhotoSectionLayoutType } from '../types';

interface Props {
  onSelectLayout: (layout: PhotoSectionLayoutType) => void;
  disabled?: boolean;
  preserveFocus?: boolean;
  onBeforeOpen?: () => void;
  buttonClassName?: string;
}

const TEMPLATE_OPTIONS: Array<{
  layout: PhotoSectionLayoutType;
  badge: string;
  title: string;
  subtitle: string;
}> = [
  {
    layout: 'two-col',
    badge: '템플릿 A',
    title: '2단 나란히 포토 섹션',
    subtitle: '라벨·굵은 제목 + 2열 사진 + 하단 설명',
  },
  {
    layout: 'bento-3',
    badge: '템플릿 B',
    title: '3장 매거진 와이드 그리드',
    subtitle: '상단 와이드 1장 + 하단 2장 비대칭 + 설명',
  },
  {
    layout: 'three-card',
    badge: '템플릿 C',
    title: '3열 넘버링 포인트 카드',
    subtitle: '사진 + 01·02·03 뱃지 + 소제목 + 간단 설명',
  },
];

const TemplateMiniPreview: React.FC<{ layout: PhotoSectionLayoutType }> = ({ layout }) => {
  if (layout === 'two-col') {
    return (
      <div className="w-11 h-9 rounded-lg border border-emerald-200 bg-emerald-50/70 p-1 flex flex-col justify-between shrink-0">
        <div className="h-1 w-6 rounded-full bg-[#0A7E54]/60" />
        <div className="grid grid-cols-2 gap-1 flex-1 my-0.5">
          <div className="rounded-[3px] bg-[#0A7E54]/25" />
          <div className="rounded-[3px] bg-[#0A7E54]/25" />
        </div>
        <div className="h-1 w-full rounded-full bg-gray-300" />
      </div>
    );
  }
  if (layout === 'bento-3') {
    return (
      <div className="w-11 h-9 rounded-lg border border-emerald-200 bg-emerald-50/70 p-1 flex flex-col gap-0.5 shrink-0">
        <div className="h-3.5 w-full rounded-[3px] bg-[#0A7E54]/30" />
        <div className="grid grid-cols-2 gap-0.5 flex-1">
          <div className="rounded-[3px] bg-[#0A7E54]/20" />
          <div className="rounded-[3px] bg-[#0A7E54]/20" />
        </div>
      </div>
    );
  }
  return (
    <div className="w-11 h-9 rounded-lg border border-emerald-200 bg-emerald-50/70 p-1 grid grid-cols-3 gap-0.5 shrink-0">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-0.5">
          <div className="flex-1 rounded-[2px] bg-[#0A7E54]/25" />
          <div className="h-1 w-full rounded-full bg-[#0A7E54]/60" />
        </div>
      ))}
    </div>
  );
};

const PhotoSectionTemplatePicker: React.FC<Props> = ({
  onSelectLayout,
  disabled = false,
  preserveFocus = false,
  onBeforeOpen,
  buttonClassName = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onMouseDown={(e) => {
          if (preserveFocus) {
            e.preventDefault();
          }
          onBeforeOpen?.();
        }}
        onTouchStart={() => {
          onBeforeOpen?.();
        }}
        onClick={() => setIsOpen((prev) => !prev)}
        className={
          buttonClassName ||
          'px-3 py-2 bg-white hover:bg-[#ECFDF5] text-[#0A7E54] border border-[#0A7E54]/35 rounded-xl font-bold text-xs flex items-center gap-1.5 transition active:scale-95 disabled:opacity-50 cursor-pointer shadow-2xs whitespace-nowrap'
        }
      >
        <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
        <span>📐 포토 섹션 틀 추가</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          className="absolute left-0 mt-1.5 w-72 sm:w-80 max-w-[calc(100vw-2.5rem)] bg-white rounded-2xl border border-black/[0.08] shadow-xl p-2 z-50 animate-fade-in"
          onMouseDown={(e) => {
            if (preserveFocus) e.preventDefault();
          }}
        >
          <div className="px-2.5 py-1.5 border-b border-gray-100 mb-1 flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-gray-700">
              매거진 포토 섹션 템플릿 선택
            </span>
            <span className="text-[10px] font-semibold text-[#0A7E54]">커서 위치 삽입</span>
          </div>
          <div className="space-y-1">
            {TEMPLATE_OPTIONS.map((opt) => (
              <button
                key={opt.layout}
                type="button"
                onMouseDown={(e) => {
                  if (preserveFocus) e.preventDefault();
                }}
                onClick={() => {
                  setIsOpen(false);
                  onSelectLayout(opt.layout);
                }}
                className="w-full text-left p-2 rounded-xl hover:bg-[#ECFDF5]/80 border border-transparent hover:border-[#0A7E54]/25 flex items-center gap-2.5 transition cursor-pointer group"
              >
                <TemplateMiniPreview layout={opt.layout} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-[#0A7E54] text-[10px] font-extrabold">
                      {opt.badge}
                    </span>
                    <span className="text-xs font-extrabold text-gray-900 group-hover:text-[#0A7E54] truncate">
                      {opt.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                    {opt.subtitle}
                  </p>
                </div>
                {opt.layout === 'two-col' ? (
                  <Columns2 className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#0A7E54] shrink-0" />
                ) : opt.layout === 'bento-3' ? (
                  <Grid2x2 className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#0A7E54] shrink-0" />
                ) : (
                  <LayoutGrid className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#0A7E54] shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PhotoSectionTemplatePicker;
