import { ProductCostBreakdownItem } from '../types';

/**
 * 총 여행 일수 산출 헬퍼
 * 예: 3박 5일 -> 5일, 4박 6일 -> 6일, 5박 7일 -> 7일
 */
export const getTravelDays = (duration?: string, itinerary?: Array<{ day: number } | any>): number => {
  if (duration) {
    const dayMatch = duration.match(/(\d+)\s*일/);
    if (dayMatch) {
      return Math.max(1, parseInt(dayMatch[1], 10));
    }
  }
  if (itinerary && itinerary.length > 0) {
    return itinerary.length;
  }
  if (duration) {
    if (/당일/.test(duration)) return 1;
    const nightMatch = duration.match(/(\d+)\s*박/);
    if (nightMatch) {
      const nights = parseInt(nightMatch[1], 10);
      return Math.max(1, nights + 2);
    }
  }
  return 5;
};

/**
 * 차량·가이드 적용 일수 산출 헬퍼 ('총 여행 일수 - 1일')
 * 예: 3박 5일 -> 4일, 4박 6일 -> 5일, 5박 7일 -> 6일
 */
export const getServiceDays = (duration?: string, itinerary?: Array<{ day: number } | any>): number => {
  const totalDays = getTravelDays(duration, itinerary);
  return Math.max(1, totalDays - 1);
};

/**
 * 항목명 기반 요금 산정 방식 자동 분류
 * - vehicle: 차량 (7인승 리무진 밴 등 - 7인당 1대 기준, 1일 $100)
 * - guide: 가이드 (한국어 가이드 등 - 16인당 1명 기준, 1일 $120)
 * - person: 개인별 (항공권, 골프, 호텔 등 - 1인당 기준)
 */
export const getItemPricingType = (
  category: string,
  explicitType?: 'person' | 'vehicle' | 'guide'
): 'person' | 'vehicle' | 'guide' => {
  if (explicitType) return explicitType;
  const lower = (category || '').toLowerCase();
  if (lower.includes('차량') || lower.includes('리무진') || lower.includes('밴') || lower.includes('렌트') || lower.includes('기사')) {
    return 'vehicle';
  }
  if (lower.includes('가이드') || lower.includes('통역') || lower.includes('인솔자')) {
    return 'guide';
  }
  return 'person';
};

/**
 * 단일 경비 항목에 대한 총 금액 및 수량 계산
 * - 차량: 7인승 리무진 밴 기준 7인까지 1대 (8~14인 2대, 15~21인 3대...), 1일 $100 × 적용 일수(총 일수 - 1일)
 * - 가이드: 16인까지 1명 기준 (17~32인 2명...), 1일 $120 × 적용 일수(총 일수 - 1일)
 * - 개인 항목: 1인당 단가 * 인원수
 */
export const calculateCostItemTotal = (
  item: ProductCostBreakdownItem,
  personCount: number,
  appliedDays: number,
  totalTravelDays?: number
): { amountUSD: number; quantity: string } => {
  const pType = getItemPricingType(item.category, item.pricingType);
  const hasLegacyTotalDays =
    Boolean(totalTravelDays && totalTravelDays > appliedDays && item.days === totalTravelDays);
  const days =
    item.days && item.days > 0 && !hasLegacyTotalDays ? item.days : appliedDays;
  const baseRate = item.amountUSD || 0;

  if (pType === 'vehicle') {
    // 7인승 리무진 밴 1대 기준 (1~7인: 1대, 8~14인: 2대, 15~21인: 3대...)
    const vehicleCount = Math.max(1, Math.ceil(personCount / 7));
    // 1일 100$ 기준 (perDay가 false로 명시되지 않은 경우 true 기본 적용)
    const isPerDay = item.perDay !== undefined ? item.perDay : true;
    const effectiveRate = baseRate > 0 ? baseRate : 100;
    const totalUSD = isPerDay ? Math.round(effectiveRate * days * vehicleCount) : Math.round(effectiveRate * vehicleCount);

    let qty = `${vehicleCount}대 (${days}일 기준)`;
    if (
      item.quantity &&
      !item.quantity.includes('{personCount}') &&
      !item.quantity.includes('전일정')
    ) {
      qty = item.quantity
        .replace('{vehicleCount}', String(vehicleCount))
        .replace('{days}', String(days));
    }
    return { amountUSD: totalUSD, quantity: qty };
  }

  if (pType === 'guide') {
    // 16인당 가이드 1명, 1일 $120 기준
    const guideCount = Math.max(1, Math.ceil(personCount / 16));
    const isPerDay = item.perDay !== undefined ? item.perDay : true;
    const effectiveRate = baseRate > 0 ? baseRate : 120;
    const totalUSD = isPerDay ? Math.round(effectiveRate * days * guideCount) : Math.round(effectiveRate * guideCount);

    let qty = `${guideCount}명 (${days}일간)`;
    if (
      item.quantity &&
      !item.quantity.includes('{personCount}') &&
      !item.quantity.includes('전일정')
    ) {
      qty = item.quantity
        .replace('{guideCount}', String(guideCount))
        .replace('{days}', String(days));
    }
    return { amountUSD: totalUSD, quantity: qty };
  }

  // 기본: 1인당 (항공권, 골프 그린피, 숙박 등)
  const totalUSD = Math.round(baseRate * personCount);
  let qty = `${personCount}인`;
  if (item.quantity) {
    qty = item.quantity.replace(/\{personCount\}/g, String(personCount));
  }
  return { amountUSD: totalUSD, quantity: qty };
};

/**
 * 견적 항목이 '골프 비용'에 해당하는지 판별
 * (일반 고객 화면에서는 합산 금액과 골프 비용만 표시하고, 숙박/차량/가이드/패스트트랙 등 비골프 개별 금액은 숨김 처리)
 */
export const isGolfCostItem = (category?: string): boolean => {
  const cat = (category || '').trim();
  if (!cat) return false;
  return cat.includes('골프') || cat.includes('그린피') || cat.includes('라운딩');
};

/**
 * 비골프 항목의 명칭/설명 문자열에 포함된 단가($) 및 계산식 표기를 깔끔하게 제거
 */
export const sanitizeNonGolfPriceText = (text?: string): string => {
  if (!text) return '';
  let cleaned = text;

  // 1) "1인 1일 $50 × 4일 = 총 $200 / " 또는 "1일 $100 × 5일 = $500, 4인 기준 1인 $125" 형태의 계산식 제거
  cleaned = cleaned.replace(/\d+인\s*\d+일\s*\$[\d,]+(?:\.\d+)?[^/)]*\s*\/\s*/g, '');
  cleaned = cleaned.replace(/(?:가이드|차량|7인승[^)]*)?\s*\d+일\s*\$[\d,]+(?:\.\d+)?\s*[×xX]\s*\d+일\s*=\s*(?:총\s*)?\$[\d,]+(?:\.\d+)?(?:[^)]*)?/g, '');

  // 2) 괄호 내 가격 문구 정제: "(5일간 / 1대 1일 $100 기준)" -> "(5일간)" / "(1일 $120 기준)" -> ""
  cleaned = cleaned.replace(/\(([^()]*\$[^()]*)\)/g, (_, inner: string) => {
    const parts = inner
      .split(/\s*[\/·]\s*/)
      .map(p => p.trim())
      .filter(p => p && !p.includes('$') && !p.includes('원') && !/^기준$/.test(p));
    return parts.length > 0 ? `(${parts.join(' · ')})` : '';
  });

  // 3) 괄호 밖 잔여 "$120", "1일 $100", "1인당 $60" 패턴 제거
  cleaned = cleaned.replace(/(?:1인당?|1일|1박|총|약)?\s*\$[\d,]+(?:\.\d+)?(?:\s*\/\s*(?:인|일|박))?/g, '');

  // 4) 공백/구분자 정리
  cleaned = cleaned
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.)])/g, '$1')
    .replace(/[·\/]\s*$/g, '')
    .replace(/^\s*[·\/]\s*/g, '')
    .trim();

  return cleaned;
};
