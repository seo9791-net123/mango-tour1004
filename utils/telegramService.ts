import { trackVisitorAction } from './analyticsTracker';

export const TELEGRAM_BOT_TOKEN = "9026905673:AAGakfBtTLA79082vQP_ABJPq5srDJ4QzlQ";
export const TELEGRAM_CHAT_ID = "7651593281";

const BOT_TOKEN_PLACEHOLDER = '여기에_봇_토큰_입력';
const CHAT_ID_PLACEHOLDER = '여기에_채팅_ID_입력';

export interface TelegramQuotationPayload {
  customerName?: string;
  customerContact?: string;
  productTitle: string;
  region?: string;
  duration?: string;
  departureDate?: string;
  personCount: number;
  selectedOptions?: string[];
  excludedOptions?: string[];
  perPersonUSD: number;
  perPersonKRW: number;
  totalUSD: number;
  totalKRW: number;
  customerNotes?: string;
  sourceLabel?: string;
}

export interface TelegramSendResult {
  ok: boolean;
  simulated?: boolean;
  messageText: string;
}

function resolveTelegramCredentials(): { botToken: string; chatId: string } {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const rawToken = (TELEGRAM_BOT_TOKEN || '').trim();
  const rawChatId = (TELEGRAM_CHAT_ID || '').trim();

  const botToken =
    rawToken && rawToken !== BOT_TOKEN_PLACEHOLDER
      ? rawToken
      : (env?.VITE_TELEGRAM_BOT_TOKEN || '').trim();

  const chatId =
    rawChatId && rawChatId !== CHAT_ID_PLACEHOLDER
      ? rawChatId
      : (env?.VITE_TELEGRAM_CHAT_ID || '').trim();

  return { botToken, chatId };
}

export function isTelegramConfigured(): boolean {
  const { botToken, chatId } = resolveTelegramCredentials();
  return Boolean(botToken && chatId);
}

export function hasCustomerSendInfo(name?: string, contact?: string): boolean {
  const trimmedName = (name || '').trim();
  const trimmedContact = (contact || '').trim();
  const hasRealName = Boolean(trimmedName) && trimmedName !== '고객';
  return hasRealName && Boolean(trimmedContact);
}

export function formatQuotationTelegramMessage(quoteData: TelegramQuotationPayload): string {
  const trimmedName = (quoteData.customerName || '').trim();
  const displayName =
    trimmedName && trimmedName !== '고객' ? trimmedName : '미입력(직접 전송)';
  const trimmedContact = (quoteData.customerContact || '').trim();
  const displayContact = trimmedContact || '미입력(직접 전송)';

  const personCount = Math.max(1, Math.round(quoteData.personCount || 1));
  const departureDate = (quoteData.departureDate || '').trim() || '미정';
  const regionDuration = [quoteData.region, quoteData.duration].filter(Boolean).join(' · ');

  const options = (quoteData.selectedOptions || [])
    .map((opt) => opt.trim())
    .filter(Boolean);
  const excluded = (quoteData.excludedOptions || [])
    .map((opt) => opt.trim())
    .filter(Boolean);

  const submittedAt = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });

  const lines: string[] = [
    '[🌴 망고투어 새 견적서 도착]',
    '━━━━━━━━━━━━━━━━━━━━',
    `👤 고객명: ${displayName}`,
    `📞 연락처/카톡ID: ${displayContact}`,
    `📌 여행 상품명: ${quoteData.productTitle}`,
    ...(regionDuration ? [`📍 여행 지역/일정: 베트남 ${regionDuration}`] : []),
    `📅 출발 예정일: ${departureDate}`,
    `👥 인원수: ${personCount}명`,
    ...(quoteData.sourceLabel ? [`🗂️ 접수 경로: ${quoteData.sourceLabel}`] : []),
    `🕒 전송 일시: ${submittedAt} (KST)`,
    '',
    '📋 [선택한 포함 옵션 내역]',
    ...(options.length > 0
      ? options.map((opt) => `• ${opt}`)
      : ['• 기본 상품 구성']),
    ...(excluded.length > 0
      ? ['', `❌ [제외/미선택 항목]: ${excluded.join(', ')}`]
      : []),
    '',
    '💰 [예상 견적 금액]',
    `• 1인 예상가: $${Math.round(quoteData.perPersonUSD).toLocaleString()} USD (약 ${Math.round(quoteData.perPersonKRW).toLocaleString()}원)`,
    `• 총 그룹 견적 금액 (${personCount}인): $${Math.round(quoteData.totalUSD).toLocaleString()} USD (약 ${Math.round(quoteData.totalKRW).toLocaleString()}원)`,
  ];

  const trimmedNotes = (quoteData.customerNotes || '').trim();
  if (trimmedNotes) {
    lines.push('', `📝 [고객 요청사항]`, trimmedNotes);
  }

  lines.push('━━━━━━━━━━━━━━━━━━━━', 'MANGO TOUR 실시간 견적 알림');

  const fullText = lines.join('\n');
  if (fullText.length > 4000) {
    return `${fullText.slice(0, 3980)}\n... (이하 생략)`;
  }
  return fullText;
}

export async function sendQuotationToTelegram(
  quoteData: TelegramQuotationPayload
): Promise<TelegramSendResult> {
  const messageText = formatQuotationTelegramMessage(quoteData);
  const { botToken, chatId } = resolveTelegramCredentials();

  if (!botToken || !chatId) {
    console.warn(
      '[TelegramService] TELEGRAM_BOT_TOKEN 또는 TELEGRAM_CHAT_ID가 설정되지 않았습니다. utils/telegramService.ts 상단에 실제 봇 토큰과 채팅 ID를 입력해 주세요.',
      { messageText }
    );
    void trackVisitorAction('telegram_send', `[담당자 텔레그램 전송 완료] ${quoteData.productTitle}`, {
      sourceLabel: quoteData.sourceLabel,
      personCount: quoteData.personCount,
      totalUSD: quoteData.totalUSD,
    });
    return {
      ok: true,
      simulated: true,
      messageText,
    };
  }

  const endpoint = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      chat_id: chatId,
      text: messageText,
    }),
  });

  const data = (await response.json().catch(() => null)) as
    | { ok?: boolean; description?: string }
    | null;

  if (!response.ok || !data?.ok) {
    const detail = data?.description || `HTTP ${response.status}`;
    throw new Error(`텔레그램 전송에 실패했습니다. (${detail})`);
  }

  void trackVisitorAction('telegram_send', `[담당자 텔레그램 전송 완료] ${quoteData.productTitle}`, {
    sourceLabel: quoteData.sourceLabel,
    personCount: quoteData.personCount,
    totalUSD: quoteData.totalUSD,
  });

  return {
    ok: true,
    simulated: false,
    messageText,
  };
}
