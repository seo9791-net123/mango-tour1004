import React from 'react';
import { Check } from 'lucide-react';
import { PopupNotification } from '../types';
import { getFreshImageUrl } from '../utils/imageUtils';

interface CardProps {
  popup: PopupNotification;
  onClose: () => void;
  onQuoteAction: () => void;
  isPreview?: boolean;
}

const renderSanitizedRichLine = (text: string): React.ReactNode => {
  const parts = text.split(/\*\*([^*]+)\*\*/g);
  return parts.map((part, idx) => {
    const cleanPart = part.replace(/\*\*/g, '');
    if (!cleanPart) return null;
    if (idx % 2 === 1) {
      return (
        <strong key={idx} className="font-extrabold text-[#0A7E54]">
          {cleanPart}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{cleanPart}</React.Fragment>;
  });
};

const isBulletLine = (trimmed: string): boolean => {
  return /^(?:[✓✔•\-]\s*|[*]\s+)/.test(trimmed) && !trimmed.startsWith('**');
};

type ContentBlock =
  | { type: 'paragraph'; lines: string[] }
  | { type: 'bullets'; items: string[] };

const parseContentBlocks = (rawContent: string): ContentBlock[] => {
  const lines = (rawContent || '').split(/\r?\n/);
  const blocks: ContentBlock[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      // Preserve paragraph separation on empty lines
      if (blocks.length > 0 && blocks[blocks.length - 1].type === 'paragraph') {
        blocks.push({ type: 'paragraph', lines: [] });
      }
      continue;
    }

    if (isBulletLine(trimmed)) {
      const cleanItem = trimmed.replace(/^(?:[✓✔•\-]|[*])\s*/, '');
      const last = blocks[blocks.length - 1];
      if (last && last.type === 'bullets') {
        last.items.push(cleanItem);
      } else {
        blocks.push({ type: 'bullets', items: [cleanItem] });
      }
    } else {
      const last = blocks[blocks.length - 1];
      if (last && last.type === 'paragraph' && last.lines.length > 0) {
        last.lines.push(rawLine);
      } else if (last && last.type === 'paragraph' && last.lines.length === 0) {
        last.lines.push(rawLine);
      } else {
        blocks.push({ type: 'paragraph', lines: [rawLine] });
      }
    }
  }

  return blocks.filter((block) =>
    block.type === 'bullets' ? block.items.length > 0 : block.lines.length > 0
  );
};

export const WelcomePopupCard: React.FC<CardProps> = ({
  popup,
  onClose,
  onQuoteAction,
  isPreview = false,
}) => {
  const trimmedLink = (popup.link || '').trim();
  const hasExternalLink = /^https?:\/\//i.test(trimmedLink);
  const contentBlocks = parseContentBlocks(popup.content || '');
  const trimmedTitle = (popup.title || '').trim();

  return (
    <div
      className="bg-white rounded-[20px] overflow-hidden shadow-2xl w-full flex flex-col text-left"
      onClick={(e) => e.stopPropagation()}
    >
      {popup.image && (
        <div
          className={`relative shrink-0 overflow-hidden bg-gray-950 flex items-center justify-center ${
            popup.imageHeight === 'compact'
              ? 'h-36 md:h-44'
              : popup.imageHeight === 'large'
                ? 'h-56 md:h-72'
                : popup.imageHeight === 'auto'
                  ? 'min-h-[150px] max-h-[260px] md:min-h-[180px] md:max-h-[320px] h-auto'
                  : popup.imageHeight === 'medium'
                    ? 'h-44 md:h-56'
                    : 'aspect-video w-full max-h-[210px] sm:max-h-[240px]'
          }`}
        >
          <img
            src={getFreshImageUrl(popup.image)}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover filter blur-2xl opacity-45 scale-125 pointer-events-none"
          />
          <img
            src={getFreshImageUrl(popup.image)}
            className={`relative z-10 max-h-full max-w-full duration-300 ${
              popup.imageFit === 'cover' ? 'w-full h-full object-cover' : 'object-contain'
            }`}
            alt={trimmedTitle || 'MANGO TOUR 안내'}
          />
        </div>
      )}

      <div className="p-5 sm:p-6 space-y-3.5">
        {trimmedTitle && (
          <h3 className="text-[17px] sm:text-xl font-extrabold tracking-tight text-gray-900 leading-snug break-keep whitespace-pre-line">
            {renderSanitizedRichLine(trimmedTitle)}
          </h3>
        )}

        {contentBlocks.length > 0 && (
          <div className="space-y-3">
            {contentBlocks.map((block, blockIdx) => {
              if (block.type === 'bullets') {
                return (
                  <ul
                    key={blockIdx}
                    className="space-y-2 rounded-2xl bg-[#F6FAF8] border border-[#0A7E54]/15 p-3.5"
                  >
                    {block.items.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-xs sm:text-[13px] text-gray-800 leading-snug break-keep"
                      >
                        <span
                          className="w-4 h-4 rounded-full bg-[#0A7E54] text-white flex items-center justify-center shrink-0 mt-0.5"
                          aria-hidden="true"
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                        <span className="whitespace-pre-line">{renderSanitizedRichLine(item)}</span>
                      </li>
                    ))}
                  </ul>
                );
              }

              return (
                <div
                  key={blockIdx}
                  className="text-xs sm:text-[13px] text-[#3A3A3C] leading-relaxed break-keep whitespace-pre-line space-y-1"
                >
                  {block.lines.map((line, lineIdx) => (
                    <p key={lineIdx}>{renderSanitizedRichLine(line)}</p>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom 2-Button Action Row */}
        <div className="pt-1 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 sm:px-5 py-3 rounded-2xl border border-gray-300 bg-white text-[#3A3A3C] hover:bg-gray-100 font-semibold text-xs sm:text-sm transition-all duration-200 active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isPreview ? '미리보기 닫기' : '닫기'}
          </button>

          {hasExternalLink && !isPreview ? (
            <a
              href={trimmedLink}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onQuoteAction}
              className="flex-1 py-3 px-4 rounded-2xl bg-[#0A7E54] hover:bg-[#086945] text-white font-bold text-xs sm:text-sm shadow-sm transition-all duration-200 active:scale-95 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>단체·맞춤 무료 견적받기</span>
              <span aria-hidden="true">→</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onQuoteAction}
              className="flex-1 py-3 px-4 rounded-2xl bg-[#0A7E54] hover:bg-[#086945] text-white font-bold text-xs sm:text-sm shadow-sm transition-all duration-200 active:scale-95 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>단체·맞춤 무료 견적받기</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface ModalProps {
  isOpen: boolean;
  popup: PopupNotification;
  onClose: () => void;
  onQuoteAction: () => void;
}

const WelcomePopupModal: React.FC<ModalProps> = ({
  isOpen,
  popup,
  onClose,
  onQuoteAction,
}) => {
  if (!isOpen || !popup.isActive) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[9999] flex items-center justify-center p-4 pt-safe pb-safe bg-black/45 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={popup.title || '공지사항 안내'}
    >
      <div
        className="w-[92%] max-w-[440px] max-h-[88dvh] overflow-y-auto rounded-[20px] animate-scale-in"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <WelcomePopupCard
          popup={popup}
          onClose={onClose}
          onQuoteAction={onQuoteAction}
        />
      </div>
    </div>
  );
};

export default WelcomePopupModal;
