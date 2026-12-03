import Papa from 'papaparse';
import {
  GolfCourseItem,
  GolfCoursePriceRow,
  GolfCourseSpecItem,
  Product,
  ProductHighlightIconKey,
  ProductHighlightItem,
  ProductItineraryDay,
} from '../types';
import { normalizeProductFiveStarText } from '../utils/productDisplayUtils';
import { hasHtmlTags } from '../utils/richTextUtils';

/**
 * 구글 시트 데이터를 가져오는 서비스
 * Spreadsheet ID: 1uNgl7yiBS1UsLIWUmRI8M3Qin-wNmKmq8EqFio7YlJ0
 */

export interface SheetRow {
  [key: string]: string;
}

export const VND_TO_USD_RATE = 25000;

export const PRODUCT_SHEET_COLUMNS = [
  'id',
  'title',
  'price_usd',
  'type',
  'region',
  'duration',
  'thumbnail',
  'hashtags',
  'summary_icons',
  'included',
  'excluded',
  'description',
  'golf_courses',
  'itinerary',
  'notice',
] as const;

export const getProductsSheetUrl = (): string => {
  try {
    return String(import.meta.env?.VITE_PRODUCTS_SHEET_URL || '').trim();
  } catch {
    return '';
  }
};

const splitPipeOrLines = (raw?: string): string[] => {
  if (!raw) return [];
  return String(raw)
    .split(/(?:\r?\n|\|)/)
    .map((item) => item.trim())
    .filter(Boolean);
};

const inferHighlightIconKey = (label: string): ProductHighlightIconKey => {
  const text = label.trim();
  if (/일정|박|일|기간|출발/.test(text)) return 'calendar';
  if (/골프|홀|라운딩|cc|그린피|티오프|코스/i.test(text)) return 'golf';
  if (/노쇼핑|노옵션|보장|안심|단독행사/.test(text)) return 'shield';
  if (/차량|리무진|밴|픽업|샌딩|이동|전용차/.test(text)) return 'car';
  if (/호텔|숙박|리조트|풀빌라|객실|1인|2인|숙소/.test(text)) return 'hotel';
  if (/가이드|매니저|통역|케어|의전/.test(text)) return 'guide';
  if (/식사|조식|석식|중식|디너|맛집|뷔페/.test(text)) return 'utensils';
  return 'sparkles';
};

const parseHighlightSummaryFromCsv = (raw?: string): ProductHighlightItem[] | undefined => {
  const tokens = splitPipeOrLines(raw);
  if (tokens.length === 0) return undefined;

  const validKeys = new Set<ProductHighlightIconKey>([
    'calendar',
    'golf',
    'shield',
    'car',
    'hotel',
    'guide',
    'utensils',
    'sparkles',
  ]);

  const items: ProductHighlightItem[] = [];
  for (const token of tokens) {
    const colonMatch = token.match(/^([a-zA-Z]+)\s*:\s*(.+)$/);
    if (colonMatch && validKeys.has(colonMatch[1].toLowerCase() as ProductHighlightIconKey)) {
      items.push({
        iconKey: colonMatch[1].toLowerCase() as ProductHighlightIconKey,
        label: colonMatch[2].trim(),
      });
    } else {
      items.push({
        iconKey: inferHighlightIconKey(token),
        label: token,
      });
    }
  }
  return items.length > 0 ? items : undefined;
};

const normalizeProductType = (
  rawType?: string,
  golfCoursesRaw?: string,
  titleRaw?: string
): 'golf' | 'tour' | 'hotel' => {
  const val = `${rawType || ''}`.trim().toLowerCase();
  if (/^(hotel|villa|resort)$/.test(val) || /호텔|빌라|풀빌라|숙박|리조트/.test(val)) {
    return 'hotel';
  }
  if (/^(tour|city|sight|business)$/.test(val) || /관광|투어|시내|비지니스|자유|여행/.test(val)) {
    return 'tour';
  }
  if (/^(golf)$/.test(val) || /골프|라운딩/.test(val)) {
    return 'golf';
  }
  if ((golfCoursesRaw || '').trim().length > 0 || /골프|라운딩|\bcc\b/i.test(titleRaw || '')) {
    return 'golf';
  }
  return 'tour';
};

const parsePriceUsd = (raw?: string): number => {
  if (!raw) return 0;
  const normalized = String(raw).replace(/,/g, '');
  const match = normalized.match(/\d+(?:\.\d+)?/);
  if (!match) return 0;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : 0;
};

const parseHashtagsFromCsv = (raw?: string): string[] | undefined => {
  if (!raw || !raw.trim()) return undefined;
  const parts = String(raw)
    .split(/(?:\r?\n|\||,|\s+(?=#))/)
    .flatMap((chunk) => {
      const trimmed = chunk.trim();
      if (!trimmed) return [];
      if (trimmed.includes('#')) {
        return trimmed
          .split(/\s+/)
          .map((t) => t.trim())
          .filter(Boolean);
      }
      return [trimmed];
    })
    .map((tag) => (tag.startsWith('#') ? tag : `#${tag.replace(/^#+/, '')}`))
    .filter((tag) => tag.length > 1);

  const unique = Array.from(new Set(parts));
  return unique.length > 0 ? unique : undefined;
};

const splitItineraryBodyLines = (body: string): string[] => {
  const cleaned = body.replace(/^[\s|]+|[\s|]+$/g, '').trim();
  if (!cleaned) return [];
  return cleaned
    .split(/\s*(?:→|->|\r?\n|;|\|)\s*/)
    .map((a) => a.trim())
    .filter(Boolean);
};

const parseItineraryFromCsv = (raw?: string): ProductItineraryDay[] => {
  if (!raw || !raw.trim()) return [];
  const source = String(raw).trim();

  // Case 1: Bracketed "[DAY 1 | 제목] 본문... | [DAY 2 | 제목] 본문..." format
  if (/\[\s*DAY\s*\d+/i.test(source)) {
    const days: ProductItineraryDay[] = [];
    const blockRegex = /\[\s*DAY\s*(\d+)\s*(?:[|:\-–—]\s*([^\]]*))?\]\s*([\s\S]*?)(?=\[\s*DAY\s*\d+|$)/gi;
    let match: RegExpExecArray | null;

    while ((match = blockRegex.exec(source)) !== null) {
      const parsedDayNum = Number(match[1]);
      const bracketTitle = (match[2] || '').replace(/\s*\|\s*/g, ' · ').trim();
      const activities = splitItineraryBodyLines(match[3] || '');
      const fallbackTitle = activities[0] || `DAY ${Number.isFinite(parsedDayNum) ? parsedDayNum : days.length + 1}`;
      const title = bracketTitle || fallbackTitle;

      days.push({
        day: Number.isFinite(parsedDayNum) && parsedDayNum > 0 ? parsedDayNum : days.length + 1,
        title,
        activities: activities.length > 0 ? activities : [title],
      });
    }

    if (days.length > 0) {
      return days;
    }
  }

  // Case 2: Non-bracketed fallback ("DAY 1: ... | DAY 2: ..." or newline-separated)
  const segments = splitPipeOrLines(source);
  if (segments.length === 0) return [];

  const days: ProductItineraryDay[] = [];
  segments.forEach((segment, idx) => {
    const dayPrefixMatch = segment.match(/^(?:DAY\s*(\d+)|(\d+)\s*일차)\s*[:.\-\]]?\s*(.*)$/i);
    const parsedDayNum = dayPrefixMatch
      ? Number(dayPrefixMatch[1] || dayPrefixMatch[2])
      : idx + 1;
    const body = (dayPrefixMatch ? dayPrefixMatch[3] : segment).trim();
    if (!body) return;

    const activities = splitItineraryBodyLines(body);
    const safeActivities = activities.length > 0 ? activities : [body];
    const firstPart = safeActivities[0];
    const title =
      firstPart.length > 42 && safeActivities.length === 1
        ? `${firstPart.slice(0, 38).replace(/\s+\S*$/, '')}…`
        : firstPart;

    days.push({
      day: Number.isFinite(parsedDayNum) && parsedDayNum > 0 ? parsedDayNum : idx + 1,
      title,
      activities: safeActivities,
    });
  });

  return days;
};

const formatDescriptionFromCsv = (raw?: string): string => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (hasHtmlTags(trimmed)) {
    return trimmed;
  }
  return trimmed.replace(/\s*\|\s*/g, '\n');
};

/**
 * papaparse를 사용해 구글 시트 CSV(A~O열)를 Product 배열로 변환합니다.
 * 컬럼 순서(A~O): id, title, price_usd, type, region, duration, thumbnail,
 * hashtags, summary_icons, included, excluded, description, golf_courses, itinerary, notice
 */
export const parseProductsFromCsv = (csvText: string): Product[] => {
  if (!csvText || !csvText.trim()) return [];

  const normalizedCsv = csvText.replace(/^\uFEFF/, '');
  const parsed = Papa.parse<string[]>(normalizedCsv, {
    header: false,
    skipEmptyLines: 'greedy',
  });

  const rows = (parsed.data || []).filter(
    (row) => Array.isArray(row) && row.some((cell) => String(cell ?? '').trim().length > 0)
  );
  if (rows.length === 0) return [];

  const firstRowNormalized = rows[0].map((c) =>
    String(c ?? '')
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_')
  );

  const hasHeaderRow =
    firstRowNormalized.includes('id') ||
    firstRowNormalized.includes('title') ||
    firstRowNormalized.includes('price_usd') ||
    firstRowNormalized.includes('region') ||
    firstRowNormalized.includes('상품명');

  const colIndexMap: Record<string, number> = {};
  if (hasHeaderRow) {
    firstRowNormalized.forEach((headerName, idx) => {
      if (headerName && colIndexMap[headerName] === undefined) {
        colIndexMap[headerName] = idx;
      }
    });
  }

  const dataRows = hasHeaderRow ? rows.slice(1) : rows;
  const products: Product[] = [];

  dataRows.forEach((row, rowIdx) => {
    const getCol = (name: (typeof PRODUCT_SHEET_COLUMNS)[number], fallbackIdx: number): string => {
      const idx = colIndexMap[name] !== undefined ? colIndexMap[name] : fallbackIdx;
      return String(row[idx] ?? '').trim();
    };

    const rawId = getCol('id', 0);
    const title = getCol('title', 1);
    if (!rawId && !title) return;
    if (rawId.toLowerCase() === 'id' && title.toLowerCase() === 'title') return;

    const id = rawId || `sheet-${rowIdx + 1}`;
    const price = parsePriceUsd(getCol('price_usd', 2));
    const rawType = getCol('type', 3);
    const region = getCol('region', 4) || '베트남';
    const duration = getCol('duration', 5);
    const thumbnailRaw = getCol('thumbnail', 6);
    const hashtagsRaw = getCol('hashtags', 7);
    const summaryIconsRaw = getCol('summary_icons', 8);
    const includedRaw = getCol('included', 9);
    const excludedRaw = getCol('excluded', 10);
    const descriptionRaw = getCol('description', 11);
    const golfCoursesRaw = getCol('golf_courses', 12);
    const itineraryRaw = getCol('itinerary', 13);
    const noticeRaw = getCol('notice', 14);

    const imageList = thumbnailRaw
      ? thumbnailRaw
          .split(/(?:\r?\n|\||,)/)
          .map((u) => u.trim())
          .filter(Boolean)
      : [];
    const primaryImage = imageList[0] || '';

    const includedLines = splitPipeOrLines(includedRaw);
    const excludedLines = splitPipeOrLines(excludedRaw);
    const golfCourseLines = splitPipeOrLines(golfCoursesRaw);
    const noticeLines = splitPipeOrLines(noticeRaw);
    const formattedDescription = formatDescriptionFromCsv(descriptionRaw);

    const product: Product = {
      id,
      title: title || id,
      description: formattedDescription,
      detailContent: formattedDescription,
      image: primaryImage,
      detailImages: imageList.length > 0 ? imageList : undefined,
      price,
      location: region,
      duration,
      type: normalizeProductType(rawType, golfCoursesRaw, title),
      hashtags: parseHashtagsFromCsv(hashtagsRaw),
      highlightSummary: parseHighlightSummaryFromCsv(summaryIconsRaw),
      golfCourses: golfCourseLines.length > 0 ? golfCourseLines : undefined,
      inclusions: includedLines.length > 0 ? includedLines.join('\n') : undefined,
      exclusions: excludedLines.length > 0 ? excludedLines.join('\n') : undefined,
      corePoints:
        golfCourseLines.length > 0
          ? {
              golfCourse: golfCourseLines.join('\n'),
            }
          : undefined,
      itinerary: parseItineraryFromCsv(itineraryRaw),
      bookingNotices:
        noticeLines.length > 0
          ? {
              reservationNotice: noticeLines.join('\n'),
            }
          : undefined,
    };

    products.push(normalizeProductFiveStarText(product));
  });

  return products;
};

export const fetchProductsFromCsvSheet = async (csvUrl: string): Promise<Product[]> => {
  const trimmedUrl = (csvUrl || '').trim();
  if (!trimmedUrl) return [];

  try {
    const response = await fetch(trimmedUrl, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while fetching products CSV`);
    }
    const text = await response.text();
    if (/^\s*(?:<!doctype\s+html|<html[\s>])/i.test(text)) {
      console.warn('Products sheet URL returned HTML instead of CSV. Check public sharing/export URL.');
      return [];
    }
    return parseProductsFromCsv(text);
  } catch (error) {
    console.error('Error fetching products CSV from Google Sheet:', error);
    return [];
  }
};

/**
 * 구글 시트 CSV 기반 상품 목록에 Supabase DB 저장 이미지 URL 및 리치 이미지 오버라이드를 병합합니다.
 * - Supabase DB에 저장된 대표 사진/갤러리/본문 사진이 있으면 최우선 적용
 * - Supabase DB에 저장된 사진이 없으면 구글 시트의 thumbnail 사진을 기본값으로 사용
 */
export const mergeProductsWithSupabaseOverrides = (
  sheetProducts: Product[],
  dbProducts: Product[]
): Product[] => {
  if (!Array.isArray(sheetProducts) || sheetProducts.length === 0) {
    return [];
  }

  const dbMap = new Map<string, Product>();
  (dbProducts || []).forEach((item) => {
    const key = String(item?.id || '').trim();
    if (key) {
      dbMap.set(key, item);
    }
  });

  return sheetProducts.map((sheetProd) => {
    const key = String(sheetProd.id || '').trim();
    const dbProd = dbMap.get(key);
    if (!dbProd) {
      return normalizeProductFiveStarText(sheetProd);
    }

    const dbPrimary = (dbProd.image || '').trim();
    const sheetPrimary = (sheetProd.image || '').trim();
    const rawDbGallery = Array.isArray(dbProd.detailImages)
      ? dbProd.detailImages
      : Array.isArray((dbProd as any).images)
        ? ((dbProd as any).images as any[])
        : [];
    const dbGallery = rawDbGallery
      .map((u) => String(u || '').trim())
      .filter(Boolean);
    const sheetGallery = Array.isArray(sheetProd.detailImages)
      ? sheetProd.detailImages.map((u) => String(u || '').trim()).filter(Boolean)
      : [];

    let mergedImage = dbPrimary || sheetPrimary;
    let mergedDetailImages: string[] | undefined;

    if (dbPrimary) {
      const extraDbImages = dbGallery.filter(
        (u) => u !== dbPrimary && !(dbPrimary !== sheetPrimary && dbGallery.length === 1 && u === sheetPrimary)
      );
      const extraSheetImages =
        dbGallery.length === 0
          ? sheetGallery.filter((u) => u !== dbPrimary && u !== sheetPrimary)
          : [];
      mergedDetailImages = Array.from(new Set([dbPrimary, ...extraDbImages, ...extraSheetImages]));
    } else if (dbGallery.length > 0) {
      mergedImage = sheetPrimary || dbGallery[0] || '';
      mergedDetailImages = Array.from(new Set([sheetPrimary, ...dbGallery].filter(Boolean)));
    } else {
      mergedDetailImages = sheetGallery.length > 0 ? sheetGallery : undefined;
    }

    const hasDbRichImages = Boolean(dbProd.detailContent && /<img\b/i.test(dbProd.detailContent));
    const mergedDetailContent = hasDbRichImages ? dbProd.detailContent : sheetProd.detailContent;

    let mergedItinerary = sheetProd.itinerary;
    if (Array.isArray(sheetProd.itinerary) && Array.isArray(dbProd.itinerary)) {
      const dbDayMap = new Map<number, string[]>();
      dbProd.itinerary.forEach((d) => {
        if (Array.isArray(d.images) && d.images.length > 0) {
          dbDayMap.set(d.day, d.images.map((u) => String(u || '').trim()).filter(Boolean));
        }
      });
      if (dbDayMap.size > 0) {
        mergedItinerary = sheetProd.itinerary.map((dayItem) => {
          const overrideImages = dbDayMap.get(dayItem.day);
          return overrideImages && overrideImages.length > 0
            ? { ...dayItem, images: overrideImages }
            : dayItem;
        });
      }
    }

    return normalizeProductFiveStarText({
      ...sheetProd,
      image: mergedImage,
      detailImages: mergedDetailImages && mergedDetailImages.length > 0 ? mergedDetailImages : undefined,
      detailContent: mergedDetailContent,
      itinerary: mergedItinerary,
    });
  });
};

export const fetchGoogleSheetData = async (sheetId: string = '1uNgl7yiBS1UsLIWUmRI8M3Qin-wNmKmq8EqFio7YlJ0'): Promise<SheetRow[]> => {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json`;
    const response = await fetch(url);
    const text = await response.text();
    
    // Google Sheets JSON response has a prefix that needs to be removed
    const jsonString = text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1);
    const data = JSON.parse(jsonString);
    
    const cols = data.table.cols.map((col: any) => col.label || 'column');
    const rows = data.table.rows.map((row: any) => {
      const rowData: SheetRow = {};
      row.c.forEach((cell: any, i: number) => {
        const val = cell ? (cell.v !== null ? String(cell.v) : '') : '';
        rowData[cols[i] || `col_${i}`] = val;
        rowData[`col_${i}`] = val; // Also store positional index for safety
      });
      return rowData;
    });
    
    return rows;
  } catch (error) {
    console.error("Error fetching Google Sheet data:", error);
    return [];
  }
};

export const GOLF_SHEET_COLUMNS = [
  'id',
  'region',
  'name',
  'badge',
  'specs',
  'facilities',
  'price_guide',
  'images',
  'overview',
  'course_tips',
  'related_tour_ids',
] as const;

export const getGolfSheetUrl = (): string => {
  try {
    return String(import.meta.env?.VITE_GOLF_SHEET_URL || '').trim();
  } catch {
    return '';
  }
};

const DEFAULT_GOLF_SPEC_LABELS = ['규모', '설계', '거리', '잔디'];

const parseGolfSpecsFromCsv = (raw?: string): GolfCourseSpecItem[] => {
  const segments = splitPipeOrLines(raw);
  if (segments.length === 0) return [];

  return segments.map((seg, idx) => {
    const colonIdx = seg.search(/[:：]/);
    if (colonIdx > 0) {
      const label = seg.slice(0, colonIdx).trim();
      const value = seg.slice(colonIdx + 1).trim();
      if (label && value) {
        return { label, value };
      }
    }
    return {
      label: DEFAULT_GOLF_SPEC_LABELS[idx] || `제원 ${idx + 1}`,
      value: seg,
    };
  });
};

const parseGolfFacilitiesFromCsv = (raw?: string): string[] => {
  if (!raw || !raw.trim()) return [];
  return Array.from(
    new Set(
      String(raw)
        .split(/(?:\r?\n|\||,|·)/)
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
};

const parseGolfPriceGuideFromCsv = (
  raw?: string
): { rows: GolfCoursePriceRow[]; preview: string } => {
  const lines = splitPipeOrLines(raw);
  if (lines.length === 0) {
    return { rows: [], preview: '' };
  }

  const rows: GolfCoursePriceRow[] = lines.map((line) => {
    const colonIdx = line.search(/[:：]/);
    if (colonIdx > 0) {
      const label = line.slice(0, colonIdx).trim();
      const value = line.slice(colonIdx + 1).trim();
      if (label && value) {
        return { label, value };
      }
    }
    return { label: '그린피 안내', value: line };
  });

  const firstRaw = lines[0];
  return {
    rows,
    preview: firstRaw,
  };
};

const parseGolfImagesFromCsv = (raw?: string): string[] => {
  if (!raw || !raw.trim()) return [];
  return Array.from(
    new Set(
      String(raw)
        .split(/(?:\r?\n|\||,)/)
        .map((u) => u.trim())
        .filter(Boolean)
    )
  );
};

const parseGolfCourseTipsFromCsv = (raw?: string): string[] => {
  if (!raw || !raw.trim()) return [];
  return String(raw)
    .split(/(?:\r?\n|\||→)/)
    .map((line) => line.replace(/^[•\-*]\s*/, '').trim())
    .filter(Boolean);
};

const parseRelatedTourIdsFromCsv = (raw?: string): string[] => {
  if (!raw || !raw.trim()) return [];
  return Array.from(
    new Set(
      String(raw)
        .split(/(?:\r?\n|\||,|;|\s+)/)
        .map((id) => id.trim())
        .filter(Boolean)
    )
  );
};

const buildGolfOneLineSummary = (overview: string): string => {
  const plain = overview
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return '';
  const firstSentence = plain.split(/(?<=[.!?])\s+|\n/)[0] || plain;
  return firstSentence.length > 72
    ? `${firstSentence.slice(0, 68).replace(/\s+\S*$/, '')}…`
    : firstSentence;
};

/**
 * papaparse를 사용해 골프장 구글 시트 CSV(A~K열)를 GolfCourseItem 배열로 변환합니다.
 * 컬럼 순서(A~K): id, region, name, badge, specs, facilities, price_guide, images, overview, course_tips, related_tour_ids
 */
export const parseGolfCoursesFromCsv = (csvText: string): GolfCourseItem[] => {
  if (!csvText || !csvText.trim()) return [];

  const normalizedCsv = csvText.replace(/^\uFEFF/, '');
  const parsed = Papa.parse<string[]>(normalizedCsv, {
    header: false,
    skipEmptyLines: 'greedy',
  });

  const rows = (parsed.data || []).filter(
    (row) => Array.isArray(row) && row.some((cell) => String(cell ?? '').trim().length > 0)
  );
  if (rows.length === 0) return [];

  const firstRowNormalized = rows[0].map((c) =>
    String(c ?? '')
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_')
  );

  const hasHeaderRow =
    firstRowNormalized.includes('id') ||
    firstRowNormalized.includes('name') ||
    firstRowNormalized.includes('region') ||
    firstRowNormalized.includes('price_guide') ||
    firstRowNormalized.includes('구장명');

  const colIndexMap: Record<string, number> = {};
  if (hasHeaderRow) {
    firstRowNormalized.forEach((headerName, idx) => {
      if (headerName && colIndexMap[headerName] === undefined) {
        colIndexMap[headerName] = idx;
      }
    });
  }

  const dataRows = hasHeaderRow ? rows.slice(1) : rows;
  const courses: GolfCourseItem[] = [];

  dataRows.forEach((row, rowIdx) => {
    const getCol = (name: (typeof GOLF_SHEET_COLUMNS)[number], fallbackIdx: number): string => {
      const idx = colIndexMap[name] !== undefined ? colIndexMap[name] : fallbackIdx;
      return String(row[idx] ?? '').trim();
    };

    const rawId = getCol('id', 0);
    const region = getCol('region', 1) || '호치민';
    const name = getCol('name', 2);
    if (!rawId && !name) return;
    if (rawId.toLowerCase() === 'id' && name.toLowerCase() === 'name') return;

    const id = rawId || `golf-${rowIdx + 1}`;
    const badge = getCol('badge', 3);
    const specsRaw = getCol('specs', 4);
    const facilitiesRaw = getCol('facilities', 5);
    const priceGuideRaw = getCol('price_guide', 6);
    const imagesRaw = getCol('images', 7);
    const overviewRaw = getCol('overview', 8);
    const courseTipsRaw = getCol('course_tips', 9);
    const relatedTourIdsRaw = getCol('related_tour_ids', 10);

    const overview = formatDescriptionFromCsv(overviewRaw);
    const { rows: priceGuideLines, preview: pricePreview } = parseGolfPriceGuideFromCsv(priceGuideRaw);

    courses.push({
      id,
      region,
      name: name || id,
      badge,
      specsRaw,
      specs: parseGolfSpecsFromCsv(specsRaw),
      facilities: parseGolfFacilitiesFromCsv(facilitiesRaw),
      priceGuideRaw,
      priceGuideLines,
      pricePreview,
      images: parseGolfImagesFromCsv(imagesRaw),
      overview,
      summary: buildGolfOneLineSummary(overview),
      courseTipsRaw,
      courseTipLines: parseGolfCourseTipsFromCsv(courseTipsRaw),
      relatedTourIds: parseRelatedTourIdsFromCsv(relatedTourIdsRaw),
    });
  });

  return courses;
};

export const fetchGolfCoursesFromCsvSheet = async (csvUrl: string): Promise<GolfCourseItem[]> => {
  const trimmedUrl = (csvUrl || '').trim();
  if (!trimmedUrl) return [];

  try {
    const response = await fetch(trimmedUrl, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while fetching golf courses CSV`);
    }
    const text = await response.text();
    if (/^\s*(?:<!doctype\s+html|<html[\s>])/i.test(text)) {
      console.warn('Golf sheet URL returned HTML instead of CSV. Check public sharing/export URL.');
      return [];
    }
    return parseGolfCoursesFromCsv(text);
  } catch (error) {
    console.error('Error fetching golf courses CSV from Google Sheet:', error);
    return [];
  }
};





