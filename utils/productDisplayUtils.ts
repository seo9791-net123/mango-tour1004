import {
  Product,
  ProductBookingNotices,
  ProductCorePoints,
  ProductHighlightIconKey,
  ProductItineraryDay,
  ProductTypeFilterTag,
} from '../types';
import { stripHtmlToPlainText } from './richTextUtils';

export type StructuredBreakdownCategory = '숙박' | '골프' | '차량/가이드' | '식사/기타';

export const STRUCTURED_BREAKDOWN_CATEGORIES: StructuredBreakdownCategory[] = [
  '숙박',
  '골프',
  '차량/가이드',
  '식사/기타',
];

export const replaceFiveStarWithLuxuryHotel = (text: string): string => {
  if (!text || !text.includes('5성급')) return text;
  return text
    .replace(/#5성급\s*(?:특급|럭셔리|프리미엄)?\s*(?:호텔|리조트|숙소)?/g, '#고급호텔')
    .replace(/5성급\s*(?:특급|럭셔리|프리미엄)?\s*(?:호텔|리조트|숙소)/g, '고급 호텔')
    .replace(/5성급/g, '고급 호텔');
};

const DINNER_SKIP_REGEX = /(?:디너\s*크루즈|자유\s*석식|선택\s*석식|석식\s*미포함|식사\s*미포함)/;
const NON_MEAL_TRAILING_REGEX =
  /(?:카지노|마사지|스파|크루즈|투어|관광|자유\s*시간|자유시간|자유\s*일정|휴식|라운지|야경|쇼핑|체크인|샌딩|산책|탐방|출발|이동|티타임)/;
const DINNER_MENU_HINT_REGEX =
  /(?:정찬|특식|바베큐|바비큐|씨푸드|해산물|스테이크|갈비|삼겹살|와규|한식|현지식|로컬|웰컴|굿바이|갈라|환송|코스\s*요리|코스요리|뷔페|야시장|레스토랑|루프탑|풀사이드|강변|전골|샤브|쌀국수|분짜|랍스터|다금바리|회|그릴|훈제|철판|흑돼지|통돼지|퐁듀|맛집|비프|파티|와인|디너|만찬|저녁)/;

const unifyDinnerSegment = (seg: string): string => {
  const trimmed = seg.trim();
  if (!trimmed) return seg;
  if (DINNER_SKIP_REGEX.test(trimmed)) return seg;
  if (/(?:조식|중식)/.test(trimmed) && !/(?:석식|디너|만찬|저녁)/.test(trimmed)) {
    return seg;
  }
  if (
    (/(?:석식|디너|만찬)/.test(trimmed) && DINNER_MENU_HINT_REGEX.test(trimmed)) ||
    /^(?:저녁|바베큐|바비큐|씨푸드|해산물|로컬|현지식|한식|야시장)\s*특식(?:\s*\([^)]*\))?$/.test(trimmed) ||
    /(?:저녁\s*특식|바베큐\s*특식|해산물\s*특식|씨푸드\s*특식|특식\s*석식|정찬\s*석식|바베큐\s*석식)/.test(trimmed)
  ) {
    return '저녁 석식';
  }
  return seg;
};

const unifyDinnerLine = (line: string): string => {
  const leadingSpace = line.match(/^\s*/)?.[0] || '';
  const trailingSpace = line.match(/\s*$/)?.[0] || '';
  const raw = line.trim();
  if (!raw || DINNER_SKIP_REGEX.test(raw)) return line;

  const tagMatch = raw.match(/^(\[[^\]]+\]\s*)(.+)$/);
  const tagPrefix = tagMatch ? tagMatch[1] : '';
  const body = (tagMatch ? tagMatch[2] : raw).trim();

  const colonMatch = body.match(
    /^(?:웰컴\s*디너|굿바이\s*(?:갈라\s*)?(?:디너|만찬)|(?:저녁\s*)?(?:특식\s*)?석식)\s*[:：]\s*(.+)$/
  );
  if (colonMatch) {
    const rest = colonMatch[1].trim();
    const trailMatch = rest.match(/^(.+?)\s+(후|및|&)\s+(.+)$/);
    if (trailMatch) {
      const sep = trailMatch[2];
      const after = trailMatch[3].trim();
      if (sep === '후' || NON_MEAL_TRAILING_REGEX.test(after)) {
        return `${leadingSpace}${tagPrefix}저녁 석식 ${sep} ${unifyDinnerLine(after).trim()}${trailingSpace}`;
      }
    }
    return `${leadingSpace}${tagPrefix}저녁 석식${trailingSpace}`;
  }

  const afterMatch = body.match(/^(.+?)\s+후\s+(.+)$/);
  if (afterMatch) {
    const leftUnified = unifyDinnerLine(afterMatch[1]).trim();
    const rightUnified = unifyDinnerLine(afterMatch[2]).trim();
    return `${leadingSpace}${tagPrefix}${leftUnified} 후 ${rightUnified}${trailingSpace}`;
  }

  const parts = body.split(/(\s+(?:및|&)\s+)/);
  if (parts.length > 1) {
    const rebuilt: string[] = [];
    for (let i = 0; i < parts.length; i += 2) {
      const seg = parts[i].trim();
      const prevSep = i > 0 ? parts[i - 1] : '';
      const unifiedSeg = unifyDinnerSegment(seg);
      if (
        rebuilt.length > 0 &&
        rebuilt[rebuilt.length - 1] === '저녁 석식' &&
        !NON_MEAL_TRAILING_REGEX.test(seg) &&
        DINNER_MENU_HINT_REGEX.test(seg)
      ) {
        continue;
      }
      if (rebuilt.length > 0) rebuilt.push(prevSep);
      rebuilt.push(unifiedSeg);
    }
    return `${leadingSpace}${tagPrefix}${rebuilt.join('')}${trailingSpace}`;
  }

  return `${leadingSpace}${tagPrefix}${unifyDinnerSegment(body)}${trailingSpace}`;
};

export const unifyDinnerText = (text: string): string => {
  if (!text) return text;
  if (!/(?:석식|디너|만찬|특식|정찬|바베큐|바비큐)/.test(text)) return text;

  // Preserve HTML tags/attributes when processing rich text
  if (/<[^>]+>/.test(text)) {
    return text
      .split(/(<[^>]+>)/g)
      .map((chunk) => (chunk.startsWith('<') ? chunk : unifyDinnerText(chunk)))
      .join('');
  }

  return text
    .split(/(\r?\n|\s*\|\s*)/)
    .map((chunk, idx) => (idx % 2 === 1 ? chunk : unifyDinnerLine(chunk)))
    .join('');
};

export const getConciseProductSummary = (raw?: string): string => {
  if (!raw) return '';

  // Normalize HTML into line-separated text first so paragraphs/lists split cleanly
  let prepared = raw;
  if (/<[a-z][\s\S]*>/i.test(raw)) {
    prepared = raw
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|blockquote|figure|figcaption|tr)>/gi, '</$1>\n');
    prepared = stripHtmlToPlainText(
      prepared.replace(/\n/g, ' \u241E ')
    ).replace(/\u241E/g, '\n');
  }

  // Split at newlines, pipes, or common detail section/bullet markers
  const leadCandidate = prepared
    .replace(/\s*\|\s*/g, '\n')
    .replace(/([.!?다요])\s*(?=[•✔✓▪▶★※]|\d+\.\s)/g, '$1\n')
    .replace(/\s*[•✔✓▪▶★※]\s*/g, '\n')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .find((line) => line.length > 0 && !/^(?:포함\s*코스|숙박|이동|핵심\s*코스|라운딩)\s*:/.test(line)) || '';

  if (!leadCandidate) return '';

  // Remove any trailing "왜 '...인가요?" heading if glued onto the lead paragraph
  const withoutWhyHeading = leadCandidate
    .replace(/\s*왜\s*['"‘“].*$/, '')
    .trim();

  const candidate = withoutWhyHeading || leadCandidate;

  // Extract first complete sentence if there are multiple sentences
  const sentenceMatch = candidate.match(/^(.{15,130}?[.!?])(?:\s|$)/);
  if (sentenceMatch) {
    return sentenceMatch[1].trim();
  }

  if (candidate.length <= 130) {
    return candidate;
  }

  const trimmed = candidate.slice(0, 110).replace(/\s+\S*$/, '').trim();
  return trimmed ? `${trimmed}…` : candidate.slice(0, 110);
};

export const normalizeProductFiveStarText = <T extends Product>(product: T): T => {
  const cleanText = (val: string): string => unifyDinnerText(replaceFiveStarWithLuxuryHotel(val));
  const next: Product = {
    ...product,
    title: replaceFiveStarWithLuxuryHotel(product.title),
    description: cleanText(product.description),
    detailContent: product.detailContent
      ? cleanText(product.detailContent)
      : product.detailContent,
    inclusions: product.inclusions
      ? cleanText(product.inclusions)
      : product.inclusions,
    exclusions: product.exclusions
      ? replaceFiveStarWithLuxuryHotel(product.exclusions)
      : product.exclusions,
    hashtags: product.hashtags
      ? product.hashtags.map((tag) => replaceFiveStarWithLuxuryHotel(tag))
      : product.hashtags,
    highlightSummary: product.highlightSummary
      ? product.highlightSummary.map((item) => ({
          ...item,
          label: replaceFiveStarWithLuxuryHotel(item.label),
        }))
      : product.highlightSummary,
    golfCourses: product.golfCourses
      ? product.golfCourses.map((course) => replaceFiveStarWithLuxuryHotel(course))
      : product.golfCourses,
    corePoints: product.corePoints
      ? {
          keyPoint: product.corePoints.keyPoint
            ? replaceFiveStarWithLuxuryHotel(product.corePoints.keyPoint)
            : product.corePoints.keyPoint,
          golfCourse: product.corePoints.golfCourse
            ? replaceFiveStarWithLuxuryHotel(product.corePoints.golfCourse)
            : product.corePoints.golfCourse,
          hotelStay: product.corePoints.hotelStay
            ? replaceFiveStarWithLuxuryHotel(product.corePoints.hotelStay)
            : product.corePoints.hotelStay,
          vehicleCare: product.corePoints.vehicleCare
            ? replaceFiveStarWithLuxuryHotel(product.corePoints.vehicleCare)
            : product.corePoints.vehicleCare,
        }
      : product.corePoints,
    itinerary: product.itinerary
      ? product.itinerary.map((day) => ({
          ...day,
          title: day.title ? cleanText(day.title) : day.title,
          description: day.description
            ? cleanText(day.description)
            : day.description,
          activities: (day.activities || []).map((act) => cleanText(act)),
        }))
      : product.itinerary,
    bookingNotices: product.bookingNotices
      ? {
          reservationNotice: product.bookingNotices.reservationNotice
            ? replaceFiveStarWithLuxuryHotel(product.bookingNotices.reservationNotice)
            : product.bookingNotices.reservationNotice,
          cancellationPolicy: product.bookingNotices.cancellationPolicy
            ? replaceFiveStarWithLuxuryHotel(product.bookingNotices.cancellationPolicy)
            : product.bookingNotices.cancellationPolicy,
          roundingNotice: product.bookingNotices.roundingNotice
            ? replaceFiveStarWithLuxuryHotel(product.bookingNotices.roundingNotice)
            : product.bookingNotices.roundingNotice,
        }
      : product.bookingNotices,
    costItems: product.costItems
      ? product.costItems.map((item) => ({
          ...item,
          detail: cleanText(item.detail),
          quantity: item.quantity ? replaceFiveStarWithLuxuryHotel(item.quantity) : item.quantity,
        }))
      : product.costItems,
  };
  next.categories = getProductCategories(next);
  return next as T;
};

const getProductTitleAndDescriptionText = (product: Product): string => {
  const plainDesc = stripHtmlToPlainText(product.description || product.detailContent || '');
  const hashtagsText = Array.isArray(product.hashtags) ? product.hashtags.join(' ') : '';
  return `${product.title || ''} ${plainDesc} ${hashtagsText}`.trim();
};

const MULTI_GROUP_KEYWORD_REGEX = /비즈니스|비지니스|의전|동호회|VIP|풀빌라|독채/i;
const ENTERPRISE_GROUP_KEYWORD_REGEX = /단체|워크숍|워크샵|기업/;
const FAMILY_PRIVATE_KEYWORD_REGEX = /대가족|가족|프라이빗|단독/;

export const getProductCategories = (product: Product): ProductTypeFilterTag[] => {
  const tags = new Set<ProductTypeFilterTag>();
  if (product.type === 'golf' || product.type === 'tour' || product.type === 'hotel') {
    tags.add(product.type);
  }
  if (Array.isArray(product.categories)) {
    product.categories.forEach((cat) => {
      if (cat === 'golf' || cat === 'group' || cat === 'family' || cat === 'tour' || cat === 'hotel') {
        tags.add(cat);
      }
    });
  }

  const text = getProductTitleAndDescriptionText(product);
  if (MULTI_GROUP_KEYWORD_REGEX.test(text)) {
    tags.add('group');
    tags.add('family');
  }
  if (ENTERPRISE_GROUP_KEYWORD_REGEX.test(text)) {
    tags.add('group');
  }
  if (FAMILY_PRIVATE_KEYWORD_REGEX.test(text)) {
    tags.add('family');
  }

  return Array.from(tags);
};

export interface ProductGroupBadgeInfo {
  label: '단체추천' | '8인↑특가';
  variant: 'blue' | 'orange';
}

export const getProductGroupBadge = (product: Product): ProductGroupBadgeInfo | null => {
  const text = getProductTitleAndDescriptionText(product);
  if (/풀빌라|독채/.test(text)) {
    return { label: '8인↑특가', variant: 'orange' };
  }
  if (/비즈니스|비지니스|동호회/.test(text)) {
    return { label: '단체추천', variant: 'blue' };
  }
  return null;
};

export interface ProductDisplayPricing {
  originalPriceUSD: number;
  displayPriceUSD: number;
  isGroupDiscounted: boolean;
  unitBasisText: string;
  compactBasisLabel: string;
}

export const getProductDisplayPricing = (product: Product): ProductDisplayPricing => {
  const raw = Math.max(0, Number(product.price ?? (product as any).price_usd ?? 0) || 0);
  if (product.type === 'golf') {
    return {
      originalPriceUSD: Math.round(raw),
      displayPriceUSD: Math.round(raw),
      isGroupDiscounted: false,
      unitBasisText: '/ 1인 (4인 1팀 기준)',
      compactBasisLabel: '1인 (4인 1팀 기준)',
    };
  }

  const discounted =
    raw >= 50
      ? Math.round((raw * 0.8) / 10) * 10
      : Math.round(raw * 0.8);

  return {
    originalPriceUSD: Math.round(raw),
    displayPriceUSD: discounted,
    isGroupDiscounted: discounted < raw,
    unitBasisText: '/ 1인 (8인 단체 출발 기준)',
    compactBasisLabel: '1인 (8인 단체 출발 기준)',
  };
};

export interface ProductGroupBenefitNotice {
  isGolf: boolean;
  message: string;
}

export const getProductGroupBenefitNotice = (product: Product): ProductGroupBenefitNotice => {
  if (product.type === 'golf') {
    return {
      isGolf: true,
      message:
        '⛳ 본 요금은 4인(1팀) 기준입니다. 8인(2팀) 이상 예약 시 16인승 리무진 업그레이드, 12인(3팀) 이상 예약 시 총무님 1인 지상비 할인 혜택을 드립니다.',
    };
  }
  return {
    isGolf: false,
    message:
      '🚐 인원수가 늘어날수록 1인당 차량·가이드 비용이 대폭 절감됩니다. 정확한 인원수(8인/12인/16인 등)를 남겨주시면 24시간 내 공식 단체 견적서를 발송해 드립니다.',
  };
};

export const HIGHLIGHT_ICON_OPTIONS: Array<{
  key: ProductHighlightIconKey;
  label: string;
}> = [
  { key: 'calendar', label: '일정 (달력)' },
  { key: 'golf', label: '골프/라운딩' },
  { key: 'shield', label: '노쇼핑·노옵션' },
  { key: 'car', label: '단독 차량' },
  { key: 'hotel', label: '숙박/호텔' },
  { key: 'guide', label: '가이드/케어' },
  { key: 'utensils', label: '식사/미식' },
  { key: 'sparkles', label: 'VIP 특전' },
];

export const parseHashtagsInput = (raw: string): string[] => {
  if (!raw || !raw.trim()) return [];
  const tokens = raw
    .split(/[\s,|]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`))
    .filter((t) => t.length > 1);
  return Array.from(new Set(tokens)).slice(0, 8);
};

export const formatHashtagsForInput = (tags?: string[]): string => {
  if (!tags || tags.length === 0) return '';
  return tags
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`))
    .join(' ');
};

export const getProductHashtags = (product: Product): string[] => {
  if (product.hashtags && product.hashtags.length > 0) {
    const cleaned = product.hashtags
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));
    if (cleaned.length > 0) return Array.from(new Set(cleaned)).slice(0, 8);
  }

  const loc = (product.location || '베트남').replace(/\s+/g, '');
  const durationTag = (product.duration || '').replace(/\s+/g, '');
  const combined = `${product.title} ${stripHtmlToPlainText(product.description)} ${product.inclusions || ''}`;

  const tags: string[] = [];
  if (product.type === 'golf') {
    tags.push(`#${loc}명문골프`);
  } else if (product.type === 'hotel') {
    tags.push(`#${loc}럭셔리숙소`);
  } else {
    tags.push(`#${loc}VIP투어`);
  }

  if (/블러프|오션|링크스/.test(combined)) tags.push('#오션링크스');
  if (/3색/.test(combined)) tags.push('#3색골프');
  if (/풀빌라/.test(combined)) tags.push('#프라이빗풀빌라');
  if (/카지노/.test(combined)) tags.push('#호짬카지노');
  tags.push('#단독리무진');
  if (/1인\s*1실|싱글/.test(combined) || product.type === 'golf') tags.push('#1인1실');
  tags.push('#한국어가이드');
  if (durationTag) tags.push(`#${durationTag}`);

  return Array.from(new Set(tags)).slice(0, 6);
};

const detectGolfRoundsLabel = (product: Product, combined: string): string => {
  const holeMatch = combined.match(/(\d{2,3})\s*홀/);
  if (holeMatch) return `${holeMatch[1]}홀 라운딩`;

  const roundCount = (product.itinerary || []).filter((day) =>
    day.activities.some((act) => /라운딩|18홀|CC|골프/i.test(act))
  ).length;

  if (roundCount >= 2) {
    return `${roundCount * 18}홀 라운딩`;
  }
  return '54홀 명문 라운딩';
};

export const getDefaultProductHighlights = (product: Product): Array<{
  iconKey: ProductHighlightIconKey;
  label: string;
}> => {
  const combined = `${product.title} ${stripHtmlToPlainText(product.description)} ${product.inclusions || ''}`;
  const durationLabel = (product.duration || '').trim() || '3박 5일';

  const primaryFeature: { iconKey: ProductHighlightIconKey; label: string } =
    product.type === 'golf'
      ? { iconKey: 'golf', label: detectGolfRoundsLabel(product, combined) }
      : product.type === 'hotel'
        ? {
            iconKey: 'hotel',
            label: /풀빌라/.test(combined) ? '독채 풀빌라' : '오션뷰 리조트',
          }
        : {
            iconKey: 'sparkles',
            label: /비지니스|의전/.test(combined) ? 'VIP 전담 의전' : '프라이빗 투어',
          };

  const stayLabel =
    product.type === 'hotel'
      ? /조식/.test(combined)
        ? '조식 뷔페 포함'
        : '고급 호텔'
      : /2인\s*1실/.test(combined)
        ? '특급 2인 1실'
        : /풀빌라/.test(combined)
          ? '프라이빗 풀빌라'
          : '고급 호텔 1인 1실';

  return [
    { iconKey: 'calendar', label: durationLabel },
    primaryFeature,
    { iconKey: 'shield', label: '노쇼핑·노옵션' },
    { iconKey: 'car', label: '단독 VIP 차량' },
    { iconKey: 'hotel', label: stayLabel },
    { iconKey: 'guide', label: '한국어 가이드' },
  ];
};

export const getProductHighlights = (
  product: Product
): Array<{ iconKey: ProductHighlightIconKey; label: string }> => {
  const custom = (product.highlightSummary || [])
    .map((item) => ({
      iconKey: (item.iconKey || 'sparkles') as ProductHighlightIconKey,
      label: (item.label || '').replace(/\|/g, '').trim(),
    }))
    .filter((item) => Boolean(item.label));

  if (custom.length > 0) {
    return custom.slice(0, 8);
  }
  return getDefaultProductHighlights(product);
};

const mapExplicitTagToCategory = (tag: string): StructuredBreakdownCategory => {
  const clean = tag.replace(/[\[\]\s]/g, '');
  if (/숙박|호텔|리조트|풀빌라|객실/.test(clean)) return '숙박';
  if (/골프|그린피|라운딩|캐디|카트/.test(clean)) return '골프';
  if (/차량|가이드|교통|리무진|미팅|의전|패스트트랙/.test(clean)) return '차량/가이드';
  return '식사/기타';
};

const classifyLineByKeyword = (line: string): StructuredBreakdownCategory => {
  const text = line.trim();
  if (/(?:골프|그린피|카트비|카트|캐디피|캐디|라운딩|티오프|\d+홀|\bCC\b|클럽|블러프|떤선녓|롱탄|송베|트윈도브스|씨링크|팔레스)/i.test(text)) {
    return '골프';
  }
  if (/(?:호텔|리조트|풀빌라|빌라|숙박|객실|1인\s*1실|2인\s*1실|싱글차지|체크인|체크아웃)/.test(text)) {
    return '숙박';
  }
  if (/(?:차량|리무진|전용차|밴|버스|기사|픽업|샌딩|가이드|통역|인솔자|의전|패스트트랙|미팅)/.test(text)) {
    return '차량/가이드';
  }
  return '식사/기타';
};

export const parseStructuredBreakdown = (
  raw?: string
): Array<{ category: StructuredBreakdownCategory; items: string[] }> => {
  if (!raw || !raw.trim()) return [];

  const buckets: Record<StructuredBreakdownCategory, string[]> = {
    숙박: [],
    골프: [],
    '차량/가이드': [],
    '식사/기타': [],
  };

  let activeSectionCategory: StructuredBreakdownCategory | null = null;

  const lines = raw.split(/(?:\r?\n|\|)/);
  for (const rawLine of lines) {
    const cleaned = rawLine
      .replace(/^\s*(?:[•·\-*✓✔✕×]|\d+[.)])\s*/, '')
      .trim();
    if (!cleaned) continue;

    // Case 1: Standalone heading like "[숙박]" or "[차량/가이드]"
    const standaloneMatch = cleaned.match(/^\[([^\]]+)\]$/);
    if (standaloneMatch) {
      activeSectionCategory = mapExplicitTagToCategory(standaloneMatch[1]);
      continue;
    }

    // Case 2: Inline tagged item like "[골프] 정규 18홀 그린피"
    const inlineMatch = cleaned.match(/^\[([^\]]+)\]\s*(.+)$/);
    if (inlineMatch) {
      const cat = mapExplicitTagToCategory(inlineMatch[1]);
      const body = inlineMatch[2].trim();
      if (body) buckets[cat].push(body);
      continue;
    }

    // Case 3: Plain item (under active standalone heading or auto-classified)
    const cat = activeSectionCategory || classifyLineByKeyword(cleaned);
    buckets[cat].push(cleaned);
  }

  return STRUCTURED_BREAKDOWN_CATEGORIES.map((category) => ({
    category,
    items: buckets[category],
  })).filter((group) => group.items.length > 0);
};

export const getProductStructuredInclusions = (
  product: Product
): Array<{ category: StructuredBreakdownCategory; items: string[] }> => {
  const parsed = parseStructuredBreakdown(product.inclusions);
  if (parsed.length > 0) return parsed;

  const buckets: Record<StructuredBreakdownCategory, string[]> = {
    숙박: [],
    골프: [],
    '차량/가이드': [],
    '식사/기타': [],
  };

  if (product.costItems && product.costItems.length > 0) {
    for (const item of product.costItems) {
      const cat = item.category || '';
      const detail = (item.detail || '').trim();
      if (!detail) continue;
      if (cat.includes('항공') && Number(item.amountUSD || 0) === 0) continue;

      if (/숙박|호텔|리조트|풀빌라/.test(cat)) {
        buckets['숙박'].push(detail);
      } else if (/골프|그린피|라운딩/.test(cat)) {
        buckets['골프'].push(detail);
      } else if (/차량|투어|가이드|의전|패스트트랙/.test(cat)) {
        buckets['차량/가이드'].push(detail);
      } else {
        buckets['식사/기타'].push(detail);
      }
    }
  }

  if (buckets['숙박'].length === 0) {
    buckets['숙박'].push(
      product.type === 'hotel'
        ? '엄선된 고급 호텔 · 프라이빗 풀빌라 숙박'
        : '전 일정 엄선 고급 호텔 · 리조트 숙박 (1인 1실/2인 1실 선택)'
    );
  }
  if (product.type === 'golf' && buckets['골프'].length === 0) {
    buckets['골프'].push('일정표 명시 명문 골프장 정규 라운딩 그린피 일체');
  }
  if (buckets['차량/가이드'].length === 0) {
    buckets['차량/가이드'].push(
      '전 일정 단독 VIP 전용 리무진 차량 (공항 픽업 · 샌딩 포함)',
      '한국어 전문 가이드 · 전담 매니저 동행 케어'
    );
  }
  if (buckets['식사/기타'].length === 0) {
    buckets['식사/기타'].push(
      '전 일정 식사 포함 (호텔 조식 및 일정 내 중식·석식)',
      '노쇼핑 · 노옵션 프리미엄 VIP 케어 서비스'
    );
  }

  return STRUCTURED_BREAKDOWN_CATEGORIES.map((category) => ({
    category,
    items: buckets[category],
  })).filter((group) => group.items.length > 0);
};

export const getProductStructuredExclusions = (
  product: Product
): Array<{ category: StructuredBreakdownCategory; items: string[] }> => {
  const parsed = parseStructuredBreakdown(product.exclusions);
  if (parsed.length > 0) return parsed;

  const groups: Array<{ category: StructuredBreakdownCategory; items: string[] }> = [
    {
      category: '숙박',
      items: ['객실 내 유료 미니바, 룸서비스 및 룸 업그레이드 추가 비용'],
    },
  ];

  if (product.type === 'golf') {
    groups.push({
      category: '골프',
      items: ['골프장 캐디피, 전동카트비 및 캐디 매너 팁 (현장 직접 결제)'],
    });
  }

  groups.push({
    category: '차량/가이드',
    items: ['현지 기사 · 가이드 매너 팁 및 공항 VIP 패스트트랙 (선택 옵션)'],
  });

  groups.push({
    category: '식사/기타',
    items: [
      '왕복 국제선 항공권 (개별 발권 또는 최저가 실시간 발권 대행)',
      '개인 주류·음료 및 개인 경비, 해외 여행자 보험',
    ],
  });

  return groups;
};

export type CorePointTabKey = keyof ProductCorePoints;

export interface CorePointSectionItem {
  key: CorePointTabKey;
  label: string;
  heading: string;
  subheading: string;
  lines: string[];
}

export const CORE_POINT_TAB_META: Array<{
  key: CorePointTabKey;
  label: string;
}> = [
  { key: 'keyPoint', label: '핵심포인트' },
  { key: 'golfCourse', label: '골프장/코스' },
  { key: 'hotelStay', label: '호텔/숙소' },
  { key: 'vehicleCare', label: '차량/케어' },
];

const splitCustomTextLines = (raw: string): string[] =>
  raw
    .split(/(?:\r?\n|\|)/)
    .map((l) => l.replace(/^\s*(?:[•·\-*✓✔]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);

export interface GolfCourseDisplayItem {
  name: string;
  detail: string;
}

export const getProductGolfCourseItems = (product: Product): GolfCourseDisplayItem[] => {
  const rawList =
    product.golfCourses && product.golfCourses.length > 0
      ? product.golfCourses.flatMap((entry) => splitCustomTextLines(entry))
      : product.corePoints?.golfCourse
        ? splitCustomTextLines(product.corePoints.golfCourse)
        : [];

  return rawList
    .map((line) => line.replace(/\|/g, ' ').trim())
    .filter(Boolean)
    .map((line) => {
      const sepMatch = line.match(/^([^:：-]{2,45}?)\s*(?:[:：]|-\s+)\s*(.+)$/);
      if (sepMatch) {
        return {
          name: sepMatch[1].trim(),
          detail: sepMatch[2].trim(),
        };
      }
      return {
        name: line,
        detail: '',
      };
    });
};

const extractMatchedCourses = (product: Product): string[] => {
  const source = `${product.title} ${stripHtmlToPlainText(product.description)} ${(product.itinerary || [])
    .flatMap((d) => d.activities)
    .join(' ')}`;
  const known = [
    '떤선녓 CC',
    '롱탄 CC',
    '송베 CC',
    '트윈도브스 CC',
    '태광정산 CC',
    '더 블러프 CC',
    '더 블러프스 호짬',
    '파라다이스 CC',
    '씨링크 CC',
    '달랏 팔레스 CC',
    '사콤 투옌람 CC',
    '삼 투옌 람',
    '빈펄 CC',
    'KN 골프 링크스',
    '다이아몬드베이 CC',
  ];
  const matched = known.filter((name) => {
    const base = name.replace(/\s*CC$/i, '').trim();
    return source.includes(base);
  });
  return Array.from(new Set(matched));
};

export const getDefaultCorePointsText = (product: Product): Required<ProductCorePoints> => {
  const loc = (product.location || '베트남').trim();
  const dur = (product.duration || '3박 5일').trim();
  const courses = extractMatchedCourses(product);
  const hotelItem = (product.costItems || []).find(
    (c) => /숙박|호텔|리조트|풀빌라/.test(c.category)
  );
  const vehicleItem = (product.costItems || []).find(
    (c) => /차량|리무진|투어/.test(c.category)
  );
  const guideItem = (product.costItems || []).find((c) => /가이드/.test(c.category));

  const keyPointLines = [
    `${loc} 핵심 동선으로 설계된 ${dur} 프리미엄 단독 VIP 일정`,
    product.type === 'golf'
      ? '원하는 티오프 시간대 우선 확보 및 노쇼핑 · 노옵션 원칙 준수'
      : '불필요한 단체 쇼핑·옵션 강요 없는 100% 프라이빗 맞춤 일정',
    '출발 전 확정 견적서 제공 및 현지 전담 매니저 실시간 케어',
    '인원·연령·동행 목적에 맞춰 숙소·식사·추가 옵션 자유롭게 커스텀 가능',
  ];

  const golfCourseLines =
    product.type === 'golf'
      ? [
          courses.length > 0
            ? `선별 명문 코스: ${courses.join(', ')} 정규 라운딩`
            : `${loc} 지역 최상위 관리 상태의 명문 골프장 정규 18홀 라운딩`,
          '쾌적한 그린 스피드와 페어웨이 컨디션을 갖춘 인기 코스 중심 배정',
          '전담 1인 1캐디 & 전동카트 시스템(코스 규정 기준)으로 편안한 플레이',
          '라운딩 종료 후 클럽하우스 샤워 시설 및 중식 편의 지원',
        ]
      : [
          `${loc} 대표 관광 명소와 프리미엄 휴양 코스를 균형 있게 배치한 맞춤 동선`,
          '희망 시 현지 명문 골프장 18홀 1일 라운딩 또는 선셋 크루즈 추가 가능',
          '혼잡 시간대를 피해 여유롭게 즐기는 프라이빗 투어 스케줄',
        ];

  const hotelStayLines = [
    hotelItem?.detail
      ? hotelItem.detail
      : product.type === 'hotel'
        ? `${loc} 엄선 고급 호텔 · 프라이빗 풀빌라 단독 이용`
        : `${loc} 중심지 · 골프장 접근성이 뛰어난 엄선 고급 호텔/리조트 투숙`,
    /2인\s*1실/.test(`${product.description} ${product.inclusions || ''}`)
      ? '넓은 객실 컨디션의 트윈/더블룸 (요청 시 1인 1실 변경 가능)'
      : '프라이버시가 보장되는 1인 1실 단독 객실 배정 원칙 (2인 1실 조정 가능)',
    '전 일정 호텔 조식 뷔페 포함 및 수영장·피트니스 등 부대시설 이용',
    '늦은 밤 항공편 출발 시 레이트 체크아웃 옵션 연계 지원',
  ];

  const vehicleCareLines = [
    vehicleItem?.detail
      ? vehicleItem.detail
      : '전 일정 단독 VIP 전용 리무진 밴 배정 (공항 픽업/샌딩 + 골프장·시내 전용 기사 포함)',
    guideItem?.detail
      ? guideItem.detail
      : '한국어 의사소통이 능통한 전문 가이드 전 일정 동행 및 실시간 케어',
    '인천·김해·대구 출발 항공편 시간에 맞춘 1:1 공항 미팅 및 수하물 지원',
    '선택 시 공항 VIP 패스트트랙 입국 심사 및 현지 검증 맛집 예약 대행',
  ];

  return {
    keyPoint: keyPointLines.join('\n'),
    golfCourse: golfCourseLines.join('\n'),
    hotelStay: hotelStayLines.join('\n'),
    vehicleCare: vehicleCareLines.join('\n'),
  };
};

export const getProductCorePointSections = (product: Product): CorePointSectionItem[] => {
  const defaults = getDefaultCorePointsText(product);
  const custom = product.corePoints || {};

  const pickLines = (key: CorePointTabKey): string[] => {
    const raw = (custom[key] || '').trim();
    const lines = splitCustomTextLines(raw || defaults[key]);
    return lines.length > 0 ? lines : splitCustomTextLines(defaults[key]);
  };

  return [
    {
      key: 'keyPoint',
      label: '핵심포인트',
      heading: `${product.location} ${product.duration || ''} 핵심 여행 포인트`,
      subheading: '단독 행사 · 투명한 견적 · 현지 VIP 케어',
      lines: pickLines('keyPoint'),
    },
    {
      key: 'golfCourse',
      label: product.type === 'golf' ? '골프장/코스' : '코스/명소',
      heading:
        product.type === 'golf'
          ? `${product.location} 명문 골프 코스 안내`
          : `${product.location} 주요 코스 · 명소 안내`,
      subheading: '엄선된 컨디션과 최적의 이동 동선',
      lines: pickLines('golfCourse'),
    },
    {
      key: 'hotelStay',
      label: '호텔/숙소',
      heading: '엄선된 프리미엄 숙박 안내',
      subheading: '위치·청결·휴식에 집중한 검증 숙소 배정',
      lines: pickLines('hotelStay'),
    },
    {
      key: 'vehicleCare',
      label: '차량/케어',
      heading: '단독 VIP 전용 차량 & 전담 케어',
      subheading: '공항 도착부터 출국 샌딩까지 원스톱 의전',
      lines: pickLines('vehicleCare'),
    },
  ];
};

const REGION_IMAGE_POOL: Record<string, string[]> = {
  호치민: [
    '/images/products/hcm-golf-day.jpg',
    '/images/products/hcm-golf-resort.jpg',
    '/images/products/hcm-tour-city.jpg',
    '/images/products/hcm-golf-night.jpg',
  ],
  붕따우: [
    '/images/products/vungtau-golf-links.jpg',
    '/images/products/vungtau-golf-club.jpg',
    '/images/products/vungtau-tour-beach.jpg',
    '/images/products/hcm-golf-resort.jpg',
  ],
  무이네: [
    '/images/products/muine-golf-ocean.jpg',
    '/images/products/muine-tour-dunes.jpg',
    '/images/products/vungtau-tour-beach.jpg',
    '/images/products/hcm-golf-day.jpg',
  ],
  나트랑: [
    '/images/products/nhatrang-golf-island.jpg',
    '/images/products/nhatrang-golf-mountain.jpg',
    '/images/products/nhatrang-tour-bay.jpg',
    '/images/products/vungtau-tour-beach.jpg',
  ],
  달랏: [
    '/images/products/dalat-golf-pine.jpg',
    '/images/products/dalat-tour-garden.jpg',
    '/images/products/dalat-tour-waterfall.jpg',
    '/images/products/hcm-golf-resort.jpg',
  ],
};

const DEFAULT_FALLBACK_POOL: string[] = [
  '/images/products/hcm-golf-day.jpg',
  '/images/products/hcm-golf-resort.jpg',
  '/images/products/hcm-tour-city.jpg',
  '/images/products/vungtau-golf-links.jpg',
  '/images/products/dalat-golf-pine.jpg',
  '/images/products/nhatrang-golf-island.jpg',
];

export const getItineraryDayTitle = (
  dayItem: ProductItineraryDay,
  product: Product
): string => {
  if (dayItem.title && dayItem.title.trim()) {
    return unifyDinnerText(dayItem.title.trim());
  }
  const first = unifyDinnerText((dayItem.activities?.[0] || '').trim());
  const second = unifyDinnerText((dayItem.activities?.[1] || '').trim());
  if (first && second && /CC|라운딩|투어|관광|리조트|풀빌라|사막/.test(`${first} ${second}`)) {
    const focus = /CC|라운딩|투어|풀빌라|사막/.test(first) ? first : second;
    return focus;
  }
  return first || `${product.location} DAY ${dayItem.day} 추천 일정`;
};

export const getItineraryDayDescription = (
  dayItem: ProductItineraryDay,
  product: Product
): string => {
  if (dayItem.description && dayItem.description.trim()) {
    return unifyDinnerText(dayItem.description.trim());
  }
  const acts = (dayItem.activities || []).map((a) => unifyDinnerText(a)).filter(Boolean);
  if (acts.length === 0) {
    return `${product.location} 현지 전담 가이드와 전용 차량이 함께하는 DAY ${dayItem.day} 맞춤형 VIP 일정입니다.`;
  }
  const joined = acts.join(' → ');
  if (dayItem.day === 1) {
    return `공항 도착 즉시 전담 매니저 미팅 및 단독 VIP 차량으로 편안하게 이동합니다. [${joined}] 순서로 첫날의 피로를 풀고 본격적인 여행을 시작합니다.`;
  }
  if (acts.some((a) => /라운딩|18홀|CC/i.test(a))) {
    return `최적의 티오프 시간대에 맞춰 골프장으로 이동해 여유로운 라운딩을 즐깁니다. [${joined}] 일정과 함께 라운딩 후 휴식·미식 코스까지 알차게 구성되어 있습니다.`;
  }
  if (acts.some((a) => /샌딩|공항/i.test(a))) {
    return `여유로운 마무리 후 기념품 쇼핑 및 식사를 마치고 공항까지 안전하게 샌딩해 드립니다. [${joined}] 일정으로 마지막까지 빈틈없는 케어를 제공합니다.`;
  }
  return `${product.location}의 핵심 명소와 휴양 동선을 담은 하루 일정입니다. [${joined}] 코스로 이동 시간은 줄이고 현지의 매력을 깊이 있게 경험합니다.`;
};

export const getItineraryDayImages = (
  dayItem: ProductItineraryDay,
  dayIndex: number,
  product: Product
): string[] => {
  const customImages = (dayItem.images || []).map((u) => u.trim()).filter(Boolean);
  if (customImages.length >= 3) {
    return customImages.slice(0, 3);
  }

  const locKey = Object.keys(REGION_IMAGE_POOL).find((k) =>
    (product.location || '').includes(k)
  );
  const regional = locKey ? REGION_IMAGE_POOL[locKey] : DEFAULT_FALLBACK_POOL;

  const candidatePool = Array.from(
    new Set([
      ...customImages,
      ...(dayIndex === 0 && product.image ? [product.image] : []),
      ...(dayIndex === 0 ? product.detailImages || [] : []),
      ...regional,
      ...DEFAULT_FALLBACK_POOL,
    ])
  ).filter(Boolean);

  if (customImages.length > 0) {
    const rest = candidatePool.filter((url) => !customImages.includes(url));
    return [...customImages, ...rest].slice(0, 3);
  }

  // Rotate starting offset by dayIndex so each day displays distinct 3 photos
  const rotated: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    const idx = (dayIndex * 2 + i) % regional.length;
    rotated.push(regional[idx]);
  }
  const uniqueRotated = Array.from(new Set(rotated));
  if (uniqueRotated.length < 3) {
    for (const fallbackUrl of candidatePool) {
      if (!uniqueRotated.includes(fallbackUrl)) {
        uniqueRotated.push(fallbackUrl);
      }
      if (uniqueRotated.length === 3) break;
    }
  }
  return uniqueRotated.slice(0, 3);
};

export interface BookingNoticeAccordionItem {
  id: keyof ProductBookingNotices;
  title: string;
  items: string[];
}

export const getDefaultBookingNoticesText = (
  product: Product
): Required<ProductBookingNotices> => {
  const reservationNotice = [
    '여권 유효기간은 출발일 기준 최소 6개월 이상 남아 있어야 입국이 가능합니다.',
    '표시된 상품 금액은 성인 기준 1인 예상 단가이며, 항공권·성수기·주말 라운딩 여부에 따라 최종 견적이 변동될 수 있습니다.',
    '예약 확정 시 상품가의 30% 예약금 입금 후 골프장 티타임 및 호텔 객실이 확정되며, 잔금은 출발 7일 전까지 완납 부탁드립니다.',
    '2인·3인 라운딩 신청 시 현지 골프장 규정에 따라 조인 라운딩 또는 싱글차지가 적용될 수 있습니다.',
  ].join('\n');

  const cancellationPolicy = [
    '본 상품은 해외 골프장 티타임 및 전세 리조트 사전 선납 특성상 국외여행 표준약관 외 특별약관이 적용됩니다.',
    '출발 30일 전 ~ 15일 전 취소 시: 예약금 100% 환불 (단, 확정 발권된 항공권·선납 특가 티타임 실비 공제)',
    '출발 14일 전 ~ 8일 전 취소 시: 총 상품가의 20% 위약금 부과',
    '출발 7일 전 ~ 3일 전 취소 시: 총 상품가의 50% 위약금 부과',
    '출발 2일 전 ~ 당일 취소 및 No-Show: 총 상품가의 100% 위약금 부과 (환불 불가)',
    '천재지변·태풍 등 현지 골프장 공식 휴장 선언 시에는 해당 일자 그린피 규정에 따라 별도 안내 및 대체 일정을 지원합니다.',
  ].join('\n');

  const roundingNotice = [
    product.type === 'golf'
      ? '원활한 티오프 진행을 위해 라운딩 시작 최소 30분 전까지 클럽하우스 도착을 권장합니다.'
      : '현지 이동 및 투어 시작 전 여권·귀중품 보관 상태를 다시 한번 확인해 주세요.',
    product.type === 'golf'
      ? '베트남 명문 골프장은 카라 티셔츠·골프화 등 드레스코드를 엄격히 적용하므로 라운딩 복장을 미리 준비해 주세요.'
      : '사원·문화 유적지 방문 시 단정한 복장을 권장하며 편한 워킹화를 착용하시면 더욱 쾌적합니다.',
    '골프 캐디팁(18홀당 1인 $15~20 권장) 및 가이드·기사 매너팁(1일 1인 $10 권장)은 현지에서 직접 지불합니다.',
    '베트남 남부는 연중 기온이 따뜻하고 자외선이 강하므로 선크림, 모자, 여벌 옷과 충분한 수분 섭취에 유의해 주세요.',
  ].join('\n');

  return {
    reservationNotice,
    cancellationPolicy,
    roundingNotice,
  };
};

export const getProductBookingNoticeItems = (
  product: Product
): BookingNoticeAccordionItem[] => {
  const defaults = getDefaultBookingNoticesText(product);
  const custom = product.bookingNotices || {};

  const parseNoticeLines = (raw: string | undefined, fallback: string): string[] => {
    const text = (raw || '').trim() || fallback;
    const lines = splitCustomTextLines(text);
    return lines.length > 0 ? lines : splitCustomTextLines(fallback);
  };

  return [
    {
      id: 'reservationNotice',
      title: '예약 시 유의사항',
      items: parseNoticeLines(custom.reservationNotice, defaults.reservationNotice),
    },
    {
      id: 'cancellationPolicy',
      title: '해외여행 특별약관 및 취소 규정',
      items: parseNoticeLines(custom.cancellationPolicy, defaults.cancellationPolicy),
    },
    {
      id: 'roundingNotice',
      title: '자유시간 및 라운딩 주의사항',
      items: parseNoticeLines(custom.roundingNotice, defaults.roundingNotice),
    },
  ];
};
