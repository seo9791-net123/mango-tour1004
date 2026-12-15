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

const DEFAULT_BENEFITS = [
  {
    prefix: '8인 이상 단체·동호회·기업 워크숍 ',
    highlight: '별도 특별 할인가',
    suffix: ' 적용',
  },
  {
    prefix: '조인 없는 우리 팀 ',
    highlight: '전용 최고급 리무진 & 한국어 VIP 의전',
    suffix: '',
  },
  {
    prefix: '총무님·담당자님을 위한 ',
    highlight: '24시간 내 공식 일정표 및 견적서',
    suffix: ' 발송',
  },
];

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

const shouldUseStructuredGroupTemplate = (popup: PopupNotification): boolean => {
  const raw = (popup.content || '').trim();
  if (!raw) return true;
  if (raw.includes('**')) return true;
  if (raw.includes('MANGO TOUR에 오신 것을 환영합니다')) return true;
  if (raw.includes('별도 특별 할인가') && raw.includes('24시간 내 공식 일정표')) return true;
  const paragraphs = raw.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  if (paragraphs.length >= 3 || raw.length > 220) return true;
  return false;
};

export const WelcomePopupCard: React.FC<CardProps> = ({
  popup,
  onClose,
  onQuoteAction,
  isPreview = false,
}) => {
  const useStructuredTemplate = shouldUseStructuredGroupTemplate(popup);
  const trimmedLink = (popup.link || '').trim();
  const hasExternalLink = /^https?:\/\//i.test(trimmedLink);

  const customLines = (popup.content || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const customBullets = customLines.filter((l) => /^[✓✔•\-*]/.test(l));
  const customParagraphs = customLines.filter((l) => !/^[✓✔•\-*]/.test(l));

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
            alt={popup.title || 'MANGO TOUR 안내'}
          />
        </div>
      )}

      <div className="p-5 sm:p-6 space-y-3.5">
        {useStructuredTemplate ? (
          <>
            <div className="space-y-1.5">
              <h3 className="text-[17px] sm:text-xl font-extrabold tracking-tight text-gray-900 leading-snug break-keep">
                우리 일행끼리만 프라이빗하게!{' '}
                <span className="text-[#0A7E54]">베트남 남부 단독·단체 맞춤 투어</span>
              </h3>
              <p className="text-xs sm:text-[13px] text-[#4A4A4F] leading-relaxed break-keep">
                호치민 · 붕따우 · 달랏 · 나짱{' '}
                <strong className="font-bold text-[#0A7E54]">명문 골프 &amp; 프라이빗 휴양</strong>,
                인원과 예산에 딱 맞춰 설계해 드립니다.
              </p>
            </div>

            <ul className="space-y-2 rounded-2xl bg-[#F6FAF8] border border-[#0A7E54]/15 p-3.5">
              {DEFAULT_BENEFITS.map((item, idx) => (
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
                  <span>
                    {item.prefix}
                    <strong className="font-extrabold text-[#0A7E54]">{item.highlight}</strong>
                    {item.suffix}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            {popup.title && (
              <h3 className="text-[17px] sm:text-xl font-extrabold tracking-tight text-gray-900 leading-snug break-keep">
                {renderSanitizedRichLine(popup.title)}
              </h3>
            )}
            {customParagraphs.length > 0 && (
              <div className="space-y-1.5 text-xs sm:text-[13px] text-[#3A3A3C] leading-relaxed break-keep">
                {customParagraphs.map((line, idx) => (
                  <p key={idx}>{renderSanitizedRichLine(line)}</p>
                ))}
              </div>
            )}
            {customBullets.length > 0 && (
              <ul className="space-y-2 rounded-2xl bg-[#F6FAF8] border border-[#0A7E54]/15 p-3.5">
                {customBullets.map((line, idx) => {
                  const cleanLine = line.replace(/^[✓✔•\-*]\s*/, '');
                  return (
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
                      <span>{renderSanitizedRichLine(cleanLine)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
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
      aria-label="베트남 남부 단독·단체 맞춤 투어 안내"
      onClick={onClose}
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
