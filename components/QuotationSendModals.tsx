import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Send, ShieldCheck, X } from 'lucide-react';

interface QuotationContactPromptModalProps {
  isOpen: boolean;
  initialName?: string;
  initialContact?: string;
  initialNotes?: string;
  productTitle: string;
  personCount: number;
  departureDate?: string;
  totalUSD: number;
  totalKRW: number;
  isSending: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSubmit: (info: {
    customerName: string;
    customerContact: string;
    customerNotes: string;
  }) => void | Promise<void>;
}

export const QuotationContactPromptModal: React.FC<QuotationContactPromptModalProps> = ({
  isOpen,
  initialName = '',
  initialContact = '',
  initialNotes = '',
  productTitle,
  personCount,
  departureDate,
  totalUSD,
  totalKRW,
  isSending,
  errorMessage,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [notes, setNotes] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const cleanName = initialName.trim() === '고객' ? '' : initialName.trim();
    setName(cleanName);
    setContact(initialContact.trim());
    setNotes(initialNotes.trim());
    setLocalError(null);
  }, [isOpen, initialName, initialContact, initialNotes]);

  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;
    const trimmedName = name.trim();
    const trimmedContact = contact.trim();
    if (!trimmedName || !trimmedContact) {
      setLocalError('회신받으실 예약자 성함과 연락처(또는 카카오톡 ID)를 입력해 주세요.');
      return;
    }
    setLocalError(null);
    await onSubmit({
      customerName: trimmedName,
      customerContact: trimmedContact,
      customerNotes: notes.trim(),
    });
  };

  const displayError = localError || errorMessage;

  const content = (
    <div
      className="no-print fixed inset-0 z-[10020] w-full max-w-full bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in font-sans break-keep"
      role="dialog"
      aria-modal="true"
      aria-labelledby="telegram-contact-prompt-title"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-[24px] shadow-2xl overflow-hidden animate-ios-sheet-up flex flex-col max-h-[92vh]">
        <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mt-2.5 mb-1 sm:hidden shrink-0" />

        {/* Header */}
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-b border-black/[0.06] flex items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#FEE500] text-[#191919] flex items-center justify-center shrink-0 shadow-2xs">
              <Send className="w-4 h-4" aria-hidden="true" />
            </span>
            <h3
              id="telegram-contact-prompt-title"
              className="text-sm sm:text-base font-extrabold text-gray-900 tracking-tight truncate"
            >
              담당자에게 견적서 바로 전송
            </h3>
          </div>
          <button
            type="button"
            disabled={isSending}
            onClick={onClose}
            aria-label="닫기"
            className="w-8 h-8 rounded-full bg-[#F2F2F7] hover:bg-gray-200 text-[#5A5A60] flex items-center justify-center transition cursor-pointer disabled:opacity-50 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-3.5 text-xs sm:text-sm">
            <p className="text-xs text-[#5A5A60] leading-relaxed">
              작성하신 맞춤 견적서 내역을 호치민 담당 매니저에게 실시간으로 전송합니다. 빠른 안내를 위해 성함과 연락처를 입력해 주세요.
            </p>

            {/* Compact Quote Summary */}
            <div className="p-3 rounded-2xl bg-[#F6FAF8] border border-[#0A7E54]/15 space-y-1">
              <div className="text-xs font-extrabold text-gray-900 truncate">{productTitle}</div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#3A3A3C]">
                <span>
                  {personCount}인 · 출발 {departureDate || '미정'}
                </span>
                <span className="font-extrabold text-[#0A7E54] tabular-nums">
                  ${Math.round(totalUSD).toLocaleString()} USD (약 {Math.round(totalKRW).toLocaleString()}원)
                </span>
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#3A3A3C] mb-1.5 text-xs">
                예약자 성함 / 대표자명 *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="홍길동"
                autoFocus
                className="w-full box-border px-3.5 py-2.5 bg-[#F2F2F7] rounded-xl font-medium outline-none focus:ring-2 focus:ring-[#0A7E54]/30 focus:bg-white transition text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-[#3A3A3C] mb-1.5 text-xs">
                연락처 또는 카카오톡 ID *
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="010-1234-5678 또는 카카오톡ID"
                className="w-full box-border px-3.5 py-2.5 bg-[#F2F2F7] rounded-xl font-medium outline-none focus:ring-2 focus:ring-[#0A7E54]/30 focus:bg-white transition text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-[#3A3A3C] mb-1.5 text-xs">
                추가 요청사항 (선택)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="티타임 시간대, 객실 타입, 기타 문의사항 등"
                className="w-full box-border px-3.5 py-2.5 bg-[#F2F2F7] rounded-xl font-medium outline-none focus:ring-2 focus:ring-[#0A7E54]/30 focus:bg-white transition resize-none text-sm"
              />
            </div>

            {displayError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                ⚠️ {displayError}
              </div>
            )}

            <div className="flex items-center gap-1.5 text-[11px] text-[#5A5A60] pt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0A7E54] shrink-0" aria-hidden="true" />
              <span>담당 매니저 확인 후 입력하신 연락처로 신속히 회신드립니다.</span>
            </div>
          </div>

          <div
            className="px-5 py-3.5 sm:px-6 border-t border-black/[0.06] bg-white flex items-center gap-2"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.875rem)' }}
          >
            <button
              type="button"
              disabled={isSending}
              onClick={onClose}
              className="px-4 py-3 rounded-2xl bg-[#F2F2F7] hover:bg-gray-200 text-[#3A3A3C] font-bold text-xs sm:text-sm transition cursor-pointer disabled:opacity-50 shrink-0"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={isSending}
              className="flex-1 py-3 px-4 rounded-2xl bg-[#FEE500] hover:bg-[#F5DC00] text-[#191919] font-extrabold text-xs sm:text-sm shadow-xs border border-black/[0.08] transition active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isSending ? (
                <>
                  <span
                    className="inline-block w-4 h-4 border-2 border-[#191919]/25 border-t-[#191919] rounded-full animate-spin shrink-0"
                    aria-hidden="true"
                  />
                  <span>전송 중...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>담당자에게 전송하기</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};

interface QuotationSendSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuotationSendSuccessModal: React.FC<QuotationSendSuccessModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const content = (
    <div
      className="no-print fixed inset-0 z-[10025] w-full max-w-full bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in font-sans break-keep"
      role="dialog"
      aria-modal="true"
      aria-labelledby="telegram-send-success-title"
    >
      <div className="bg-white rounded-[24px] max-w-sm w-full p-6 text-center shadow-2xl space-y-4 animate-scale-in">
        <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-[#0A7E54] flex items-center justify-center shadow-2xs">
          <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
        </div>
        <h4
          id="telegram-send-success-title"
          className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight leading-snug"
        >
          담당자에게 견적서 전송이 완료되었습니다
        </h4>
        <p className="text-xs sm:text-sm text-[#5A5A60] leading-relaxed">
          작성하신 맞춤 견적서 내역이 망고투어 담당 매니저에게 실시간으로 전달되었습니다. 확인 후 신속하게 연락드리겠습니다.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="w-full py-3.5 bg-[#0A7E54] hover:bg-[#086945] text-white font-bold rounded-2xl text-sm transition cursor-pointer active:scale-95"
        >
          확인
        </button>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};
