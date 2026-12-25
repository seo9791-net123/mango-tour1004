import { getSupabase, isSupabaseConfigured, setAdminSessionToken, clearAdminSessionToken, getAdminSessionToken } from './supabaseClient';
import { setCloudinaryConfig } from './uploadService';
import { storageService } from './storageService';
import { fetchSyncedVisitorStats } from '../utils/analyticsTracker';
import { 
  Product, 
  VideoItem, 
  CommunityPost, 
  PageContent, 
  PopupNotification, 
  RecommendedDiscountPopup,
  CustomTripPackage,
  ChatMessage,
  User,
  MasterOptionPool,
  NoticeItem,
  QuotationVisibilitySettings
} from '../types';
import { 
  INITIAL_PRODUCTS, 
  INITIAL_VIDEOS, 
  INITIAL_POSTS, 
  HERO_IMAGES, 
  SUB_MENU_ITEMS,
  normalizeMenuItemsOrder,
  INITIAL_PAGE_CONTENTS, 
  INITIAL_POPUP, 
  INITIAL_RECOMMENDED_DISCOUNT_POPUP,
  INITIAL_CUSTOM_PACKAGES,
  INITIAL_MASTER_OPTION_POOL,
  INITIAL_NOTICES
} from '../constants';

const encodeLegacyBase64 = (password: string): string => {
  try {
    const bytes = new TextEncoder().encode(password);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  } catch {
    return btoa(unescape(encodeURIComponent(password)));
  }
};

// Pure-JS FIPS 180-4 SHA-256 fallback (used only if Web Crypto subtle is unavailable in non-HTTPS contexts)
const sha256FallbackBytes = (data: Uint8Array): string => {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  const bitLen = data.length * 8;
  const padLen = ((data.length + 9 + 63) >> 6) << 6;
  const padded = new Uint8Array(padLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map(n => n.toString(16).padStart(8, '0'))
    .join('');
};

export const sha256Hex = async (input: string): Promise<string> => {
  const bytes = new TextEncoder().encode(input);
  try {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  return sha256FallbackBytes(bytes);
};

const generateRandomSaltHex = (byteLength = 16): string => {
  const bytes = new Uint8Array(byteLength);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

const timingSafeEqual = (a: string, b: string): boolean => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
};

/**
 * 비밀번호 단방향 암호화 (무작위 16바이트 솔트 + SHA-256)
 * 포맷: sha256$<saltHex>$<digestHex>
 */
export const hashPasswordSha256 = async (password: string): Promise<string> => {
  const salt = generateRandomSaltHex(16);
  const digest = await sha256Hex(`${salt}:${password}`);
  return `sha256$${salt}$${digest}`;
};

export const verifyPasswordHash = async (password: string, storedHash?: string | null): Promise<boolean> => {
  if (!storedHash) return false;
  if (storedHash.startsWith('sha256$')) {
    const parts = storedHash.split('$');
    if (parts.length === 3 && parts[1] && parts[2]) {
      const digest = await sha256Hex(`${parts[1]}:${password}`);
      return timingSafeEqual(digest, parts[2]);
    }
    if (parts.length === 2 && parts[1]) {
      const digest = await sha256Hex(password);
      return timingSafeEqual(digest, parts[1]);
    }
    return false;
  }
  // 기존 Base64 계정 호환 검증 (로그인 시 자동 SHA-256 업그레이드 대상)
  return timingSafeEqual(encodeLegacyBase64(password), storedHash);
};

const isMissingRpcError = (err: any): boolean => {
  const code = String(err?.code || '');
  const msg = String(err?.message || '').toLowerCase();
  return code === 'PGRST202' || code === '42883' || msg.includes('could not find the function');
};

const formatSupabaseWriteError = (err: any, context: string): Error => {
  const code = String(err?.code || '');
  const rawMsg = String(err?.message || err || '알 수 없는 오류');
  const lower = rawMsg.toLowerCase();

  if (code === '42501' || lower.includes('row-level security') || lower.includes('permission denied')) {
    const hasToken = Boolean(getAdminSessionToken());
    const friendly = hasToken
      ? `[${context}] Supabase 보안 정책(RLS)에 의해 저장이 거부되었습니다. Supabase SQL Editor에서 set_mango_admin_password('관리자비밀번호')가 환경변수(VITE_ADMIN_PASSWORD)와 동일하게 실행되었는지 확인해주세요.`
      : `[${context}] 관리자 클라우드 쓰기 인증 토큰이 없어 저장이 거부되었습니다. 관리자 계정으로 다시 로그인한 뒤 저장해주세요.`;
    const wrapped = new Error(friendly);
    (wrapped as any).code = 'RLS_DENIED';
    (wrapped as any).originalError = err;
    return wrapped;
  }

  const wrapped = new Error(`[${context}] Supabase 저장 실패: ${rawMsg}`);
  (wrapped as any).code = code || 'SUPABASE_WRITE_ERROR';
  (wrapped as any).originalError = err;
  return wrapped;
};

export interface VisitorStats {
  todayVisitors: number;
  totalVisitors: number;
  todayDate: string;
  startDate: string;
  source: 'supabase' | 'supabase-fallback' | 'local';
  requiresAdminAuth?: boolean;
  errorMessage?: string;
}

export interface DailyVisitorLog {
  visitDate: string;
  ip: string;
  countryCode: string;
  countryName: string;
  region: string;
  city: string;
  isp: string;
  deviceType: string;
  browserName: string;
  visitorId?: string;
  visitCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface DailyVisitorLogsResponse {
  visitDate: string;
  currentAdminIp?: string;
  logs: DailyVisitorLog[];
  source: 'supabase' | 'supabase-fallback' | 'server-memory' | 'local';
  requiresAdminAuth?: boolean;
  errorMessage?: string;
}

const VISITOR_UID_KEY = 'mango_visitor_uid_v1';
const VISITOR_RECORDED_DATE_KEY = 'mango_visit_recorded_date_v1';
const VISITOR_SESSION_PING_KEY = 'mango_visit_ip_logged_v2';
const VISITOR_ADMIN_EXCLUDED_DATE_KEY = 'mango_visit_admin_excluded_date_v1';
const VISITOR_UNPURGED_ADMIN_DATE_KEY = 'mango_visit_unpurged_admin_date_v1';
const LOCAL_VISITOR_STATS_KEY = 'mango_local_visitor_stats_v1';
const LOCAL_DAILY_VISITOR_LOGS_KEY = 'mango_local_daily_visitor_logs_v1';

const saveLocalDailyVisitorLog = (today: string, visitor: {
  ip: string;
  countryCode: string;
  countryName: string;
  region: string;
  city: string;
  isp: string;
  deviceType: string;
  browserName: string;
  visitorId?: string;
}): void => {
  try {
    const raw = localStorage.getItem(LOCAL_DAILY_VISITOR_LOGS_KEY);
    let parsed: { date?: string; logs?: DailyVisitorLog[] } = {};
    if (raw) {
      try {
        parsed = JSON.parse(raw) || {};
      } catch {
        parsed = {};
      }
    }
    const existingLogs = parsed.date === today && Array.isArray(parsed.logs) ? parsed.logs : [];
    const nowIso = new Date().toISOString();
    const idx = existingLogs.findIndex(item => item.ip === visitor.ip);
    const nextLogs = [...existingLogs];
    if (idx >= 0) {
      const prev = nextLogs[idx];
      nextLogs[idx] = {
        ...prev,
        ...visitor,
        visitDate: today,
        visitCount: (Number(prev.visitCount) || 1) + 1,
        lastSeenAt: nowIso,
      };
    } else {
      nextLogs.unshift({
        visitDate: today,
        ...visitor,
        visitCount: 1,
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
      });
    }
    localStorage.setItem(LOCAL_DAILY_VISITOR_LOGS_KEY, JSON.stringify({ date: today, logs: nextLogs }));
  } catch {
    // ignore storage failures
  }
};

const readLocalDailyVisitorLogs = (today: string): DailyVisitorLog[] => {
  try {
    const raw = localStorage.getItem(LOCAL_DAILY_VISITOR_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.date !== today || !Array.isArray(parsed.logs)) {
      localStorage.removeItem(LOCAL_DAILY_VISITOR_LOGS_KEY);
      return [];
    }
    return parsed.logs as DailyVisitorLog[];
  } catch {
    return [];
  }
};

const mergeVisitorLogsByIp = (lists: DailyVisitorLog[][]): DailyVisitorLog[] => {
  const byIp = new Map<string, DailyVisitorLog>();
  for (const list of lists) {
    for (const item of list) {
      if (!item?.ip) continue;
      const prev = byIp.get(item.ip);
      if (!prev) {
        byIp.set(item.ip, { ...item });
      } else {
        byIp.set(item.ip, {
          visitDate: item.visitDate || prev.visitDate,
          ip: item.ip,
          countryCode: item.countryCode && item.countryCode !== 'UNKNOWN' ? item.countryCode : prev.countryCode,
          countryName: item.countryName && item.countryName !== '알 수 없음' ? item.countryName : prev.countryName,
          region: item.region || prev.region,
          city: item.city || prev.city,
          isp: item.isp || prev.isp,
          deviceType: item.deviceType || prev.deviceType,
          browserName: item.browserName || prev.browserName,
          visitorId: item.visitorId || prev.visitorId,
          visitCount: Math.max(Number(prev.visitCount) || 1, Number(item.visitCount) || 1),
          firstSeenAt:
            prev.firstSeenAt && item.firstSeenAt
              ? prev.firstSeenAt < item.firstSeenAt
                ? prev.firstSeenAt
                : item.firstSeenAt
              : prev.firstSeenAt || item.firstSeenAt,
          lastSeenAt:
            prev.lastSeenAt && item.lastSeenAt
              ? prev.lastSeenAt > item.lastSeenAt
                ? prev.lastSeenAt
                : item.lastSeenAt
              : item.lastSeenAt || prev.lastSeenAt,
        });
      }
    }
  }
  return Array.from(byIp.values()).sort((a, b) => (b.lastSeenAt || '').localeCompare(a.lastSeenAt || ''));
};

export const getKstDateString = (date: Date = new Date()): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find(p => p.type === 'year')?.value;
    const m = parts.find(p => p.type === 'month')?.value;
    const d = parts.find(p => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
};

const isAutomatedBotClient = (): boolean => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return true;
  if ((navigator as any).webdriver) return true;
  const ua = String(navigator.userAgent || '');
  if (!ua) return true;
  return /bot|crawl|spider|slurp|mediapartners|bingpreview|headless|lighthouse|pingdom|uptime|pagespeed|gtmetrix|facebookexternalhit|kakaotalk-scrap|yeti|naverbot|daumoa|python-requests|curl\/|wget\//i.test(ua);
};

const getOrCreateVisitorUid = (): string => {
  try {
    const existing = localStorage.getItem(VISITOR_UID_KEY)?.trim();
    if (existing && existing.length >= 8 && existing.length <= 128) {
      return existing;
    }
    const generated =
      typeof globalThis !== 'undefined' && typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID()
        : `v_${Date.now().toString(36)}_${generateRandomSaltHex(8)}`;
    localStorage.setItem(VISITOR_UID_KEY, generated);
    return generated;
  } catch {
    return `v_${Date.now().toString(36)}_${generateRandomSaltHex(8)}`;
  }
};

const isMissingTableError = (err: any, tableName: string): boolean => {
  const code = String(err?.code || '');
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes(`relation "public.${tableName}" does not exist`) ||
    msg.includes(`could not find the table 'public.${tableName}'`) ||
    msg.includes(`could not find the table '${tableName}'`)
  );
};

const incrementLocalVisitorCount = (today: string): void => {
  try {
    const raw = localStorage.getItem(LOCAL_VISITOR_STATS_KEY);
    let parsed: { startDate?: string; dailyCounts?: Record<string, number> } = {};
    if (raw) {
      try {
        parsed = JSON.parse(raw) || {};
      } catch {
        parsed = {};
      }
    }
    const startDate =
      typeof parsed.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startDate)
        ? parsed.startDate
        : today;
    const dailyCounts: Record<string, number> =
      parsed.dailyCounts && typeof parsed.dailyCounts === 'object' ? { ...parsed.dailyCounts } : {};
    dailyCounts[today] = (Number(dailyCounts[today]) || 0) + 1;
    localStorage.setItem(LOCAL_VISITOR_STATS_KEY, JSON.stringify({ startDate, dailyCounts }));
  } catch {
    // ignore storage errors
  }
};

const decrementLocalVisitorCount = (today: string): void => {
  try {
    const raw = localStorage.getItem(LOCAL_VISITOR_STATS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) || {};
    const startDate =
      typeof parsed.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startDate)
        ? parsed.startDate
        : today;
    const dailyCounts: Record<string, number> =
      parsed.dailyCounts && typeof parsed.dailyCounts === 'object' ? { ...parsed.dailyCounts } : {};
    if (today in dailyCounts) {
      dailyCounts[today] = Math.max(0, (Number(dailyCounts[today]) || 0) - 1);
      localStorage.setItem(LOCAL_VISITOR_STATS_KEY, JSON.stringify({ startDate, dailyCounts }));
    }
  } catch {
    // ignore storage errors
  }
};

const removeLocalDailyVisitorLogsByAdmin = (today: string, ip?: string, visitorId?: string): void => {
  try {
    const raw = localStorage.getItem(LOCAL_DAILY_VISITOR_LOGS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) || {};
    if (parsed.date !== today || !Array.isArray(parsed.logs)) return;
    const filtered = (parsed.logs as DailyVisitorLog[]).filter((item) => {
      if (ip && item.ip === ip) return false;
      if (visitorId && item.visitorId === visitorId) return false;
      return true;
    });
    localStorage.setItem(LOCAL_DAILY_VISITOR_LOGS_KEY, JSON.stringify({ date: today, logs: filtered }));
  } catch {
    // ignore storage errors
  }
};

const isCurrentAdminSession = (): boolean => {
  if (getAdminSessionToken()) return true;
  try {
    if (typeof localStorage !== 'undefined') {
      const rawUser = localStorage.getItem('mango_user');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        if (parsed && typeof parsed === 'object' && parsed.role === 'admin') {
          return true;
        }
      }
    }
  } catch {
    // ignore parse errors
  }
  return false;
};

const isTodayAdminExcluded = (today: string): boolean => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(VISITOR_ADMIN_EXCLUDED_DATE_KEY) === today;
  } catch {
    return false;
  }
};

let inFlightVisitKey = '';
let inFlightVisitPromise: Promise<{ recorded: boolean; alreadyCounted?: boolean; skipped?: boolean; mode?: 'supabase' | 'supabase-fallback' | 'local' }> | null = null;
let inFlightAdminExcludePromise: Promise<void> | null = null;
let lastAdminExcludeRunAt = 0;

export const supabaseService = {
  /**
   * 앱 로딩 시 Supabase에서 모든 전역 데이터를 가져옵니다.
   * Supabase가 미연동 상태이거나 네트워크 장애 시 안전하게 로컬/기본값으로 동작합니다.
   */
  async loadGlobalData() {
    const fallbackData = {
      heroImages: HERO_IMAGES,
      menuItems: SUB_MENU_ITEMS,
      products: INITIAL_PRODUCTS,
      videos: INITIAL_VIDEOS,
      posts: await (async () => {
        try {
          const idbPosts = await storageService.getItem<CommunityPost[]>('mango_posts');
          if (Array.isArray(idbPosts) && idbPosts.length > 0) {
            return idbPosts.filter((p) => !p?.isDeleted);
          }
        } catch {}
        try {
          const localPosts = localStorage.getItem('mango_posts_db');
          if (localPosts) {
            const parsed = JSON.parse(localPosts);
            if (Array.isArray(parsed) && parsed.length > 0) {
              return (parsed as CommunityPost[]).filter((p) => !p?.isDeleted);
            }
          }
        } catch {}
        return INITIAL_POSTS;
      })(),
      pageContents: INITIAL_PAGE_CONTENTS,
      popup: INITIAL_POPUP,
      recommendedDiscountPopup: INITIAL_RECOMMENDED_DISCOUNT_POPUP,
      notices: (() => {
        try {
          const localNotices = localStorage.getItem('mango_notices_db');
          if (localNotices) {
            const parsed = JSON.parse(localNotices);
            if (Array.isArray(parsed)) return parsed as NoticeItem[];
          }
        } catch {}
        return INITIAL_NOTICES;
      })(),
      quotationSettings: (() => {
        try {
          const localQuoteSettings = localStorage.getItem('mango_quotation_settings_db');
          if (localQuoteSettings) {
            const parsed = JSON.parse(localQuoteSettings);
            if (parsed && typeof parsed === 'object') {
              return { showDetailedCostsToCustomers: Boolean(parsed.showDetailedCostsToCustomers) };
            }
          }
        } catch {}
        return { showDetailedCostsToCustomers: false } as QuotationVisibilitySettings;
      })(),
      customPackages: INITIAL_CUSTOM_PACKAGES,
      masterOptionPool: INITIAL_MASTER_OPTION_POOL,
      cloudinaryConfig: { cloudName: 'ducor31pp', uploadPreset: 'mangotour' },
      isSupabaseActive: false,
      isLocal: true
    };

    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      console.log("ℹ️ Running with local fallback data (Supabase waiting for credentials).");
      return fallbackData;
    }

    try {
      console.log("🔄 Fetching data from Supabase...");

      // 1. Settings (Hero Images, Menu Items, Cloudinary Config)
      let heroImages = HERO_IMAGES;
      let menuItems = SUB_MENU_ITEMS;
      let cloudinaryConfig = { cloudName: 'ducor31pp', uploadPreset: 'mangotour' };

      // Local storage fallback check
      try {
        const localHero = localStorage.getItem('mango_hero_images_db');
        if (localHero) {
          const parsed = JSON.parse(localHero);
          if (Array.isArray(parsed) && parsed.length > 0) heroImages = parsed;
        }
        const localMenu = localStorage.getItem('mango_menu_items_db');
        if (localMenu) {
          const parsed = JSON.parse(localMenu);
          if (Array.isArray(parsed) && parsed.length > 0) menuItems = parsed;
        }
      } catch {
        // ignore JSON parse error
      }

      const { data: settingsData } = await supabase
        .from('settings')
        .select('*')
        .eq('id', 'global')
        .maybeSingle();

      if (settingsData) {
        if (Array.isArray(settingsData.hero_images) && settingsData.hero_images.length > 0) {
          heroImages = settingsData.hero_images;
        }
        if (Array.isArray(settingsData.menu_items) && settingsData.menu_items.length > 0) {
          menuItems = settingsData.menu_items;
        }
        if (settingsData.cloudinary_config) {
          cloudinaryConfig = settingsData.cloudinary_config;
          if (cloudinaryConfig.cloudName || cloudinaryConfig.uploadPreset) {
            setCloudinaryConfig(cloudinaryConfig.cloudName || 'ducor31pp', cloudinaryConfig.uploadPreset || 'mangotour');
          }
        }
      }
      menuItems = normalizeMenuItemsOrder(menuItems);

      // 2. Products
      let products: Product[] = INITIAL_PRODUCTS;
      try {
        const localProducts = localStorage.getItem('mango_products_db');
        if (localProducts) {
          const parsed = JSON.parse(localProducts);
          if (Array.isArray(parsed) && parsed.length > 0) products = parsed;
        }
      } catch {
        // ignore
      }

      const { data: productsData } = await supabase
        .from('products')
        .select('*')
        .order('id', { ascending: true });
      if (productsData && productsData.length > 0) {
        products = productsData.map(p => p.data || p);
      }

      // 3. Videos
      let videos: VideoItem[] = INITIAL_VIDEOS;
      try {
        const localVideos = localStorage.getItem('mango_videos_db');
        if (localVideos) {
          const parsed = JSON.parse(localVideos);
          const valid = Array.isArray(parsed) ? parsed.filter((v: any) => v?.url && !v.url.startsWith('blob:')) : [];
          if (valid.length > 0) videos = valid;
        }
      } catch {
        // ignore
      }

      const { data: videosData } = await supabase
        .from('videos')
        .select('*')
        .order('id', { ascending: true });
      if (videosData && videosData.length > 0) {
        videos = videosData.map(v => v.data || v);
      }

      // 4. Posts
      const { data: postsData } = await supabase
        .from('posts')
        .select('*')
        .order('id', { ascending: false });
      const posts: CommunityPost[] = (postsData && postsData.length > 0) 
        ? postsData
            .map(p => (p.data || p) as CommunityPost)
            .filter(p => !p?.isDeleted)
            .sort((a: CommunityPost, b: CommunityPost) => (b.date || '').localeCompare(a.date || ''))
        : INITIAL_POSTS;

      // 5. Pages
      let pageContents = { ...INITIAL_PAGE_CONTENTS };
      try {
        const localPages = localStorage.getItem('mango_page_contents_db');
        if (localPages) {
          const parsed = JSON.parse(localPages);
          if (parsed && typeof parsed === 'object') {
            pageContents = { ...pageContents, ...parsed };
          }
        }
      } catch {
        // ignore
      }

      let masterOptionPool: MasterOptionPool | null = null;
      const { data: pagesData } = await supabase
        .from('pages')
        .select('*');
      if (pagesData && pagesData.length > 0) {
        pagesData.forEach(row => {
          const content = row.data || row;
          if (row.id === 'master_option_pool') {
            masterOptionPool = content as MasterOptionPool;
          } else if (content.id) {
            pageContents[content.id] = content;
          }
        });
      }

      // 6. Popup, Recommended Discount Popup, Homepage Notices & Quotation Visibility Settings
      let popup = INITIAL_POPUP;
      let recommendedDiscountPopup = INITIAL_RECOMMENDED_DISCOUNT_POPUP;
      let notices: NoticeItem[] = INITIAL_NOTICES;
      let quotationSettings: QuotationVisibilitySettings = { showDetailedCostsToCustomers: false };
      try {
        const localRecPopup = localStorage.getItem('mango_recommended_discount_popup_db');
        if (localRecPopup) {
          recommendedDiscountPopup = { ...INITIAL_RECOMMENDED_DISCOUNT_POPUP, ...JSON.parse(localRecPopup) };
        }
        const localNotices = localStorage.getItem('mango_notices_db');
        if (localNotices) {
          const parsedNotices = JSON.parse(localNotices);
          if (Array.isArray(parsedNotices)) {
            notices = parsedNotices;
          }
        }
        const localQuoteSettings = localStorage.getItem('mango_quotation_settings_db');
        if (localQuoteSettings) {
          const parsedQuoteSettings = JSON.parse(localQuoteSettings);
          if (parsedQuoteSettings && typeof parsedQuoteSettings === 'object') {
            quotationSettings = { showDetailedCostsToCustomers: Boolean(parsedQuoteSettings.showDetailedCostsToCustomers) };
          }
        }
      } catch {
        // ignore
      }
      const { data: popupRows } = await supabase
        .from('popup')
        .select('*')
        .in('id', ['main', 'recommended_discount', 'notices', 'quotation_settings']);
      if (popupRows && popupRows.length > 0) {
        const mainRow = popupRows.find((r: any) => r.id === 'main');
        if (mainRow) {
          popup = mainRow.data || mainRow;
        }
        const recRow = popupRows.find((r: any) => r.id === 'recommended_discount');
        if (recRow) {
          recommendedDiscountPopup = { ...INITIAL_RECOMMENDED_DISCOUNT_POPUP, ...(recRow.data || recRow) };
        }
        const noticesRow = popupRows.find((r: any) => r.id === 'notices');
        if (noticesRow && noticesRow.data) {
          const rawItems = Array.isArray(noticesRow.data)
            ? noticesRow.data
            : Array.isArray(noticesRow.data.items)
              ? noticesRow.data.items
              : null;
          if (rawItems) {
            notices = rawItems;
          }
        }
        const quoteRow = popupRows.find((r: any) => r.id === 'quotation_settings');
        if (quoteRow && quoteRow.data && typeof quoteRow.data === 'object') {
          quotationSettings = { showDetailedCostsToCustomers: Boolean(quoteRow.data.showDetailedCostsToCustomers) };
        }
      }

      // 7. Custom Packages
      const { data: packagesData } = await supabase
        .from('custom_packages')
        .select('*')
        .order('id', { ascending: true });
      const customPackages: CustomTripPackage[] = (packagesData && packagesData.length > 0)
        ? packagesData.map(pkg => pkg.data || pkg)
        : INITIAL_CUSTOM_PACKAGES;

      console.log("✅ Supabase data loaded successfully!");
      return {
        heroImages,
        menuItems,
        products,
        videos,
        posts,
        pageContents,
        popup,
        recommendedDiscountPopup,
        notices,
        quotationSettings,
        customPackages,
        masterOptionPool,
        cloudinaryConfig,
        isSupabaseActive: true,
        isLocal: false
      };
    } catch (err) {
      console.warn("⚠️ Failed to load from Supabase, reverting to fallback data:", err);
      return fallbackData;
    }
  },

  /**
   * Supabase DB(public.products)에 실제 저장된 상품별 이미지/상세 오버라이드 목록만 조회
   * (미등록/빈 테이블일 경우 기본 시드 데이터 대신 빈 배열을 반환하여 구글 시트와 안전하게 병합)
   */
  async loadProductOverrides(): Promise<Product[]> {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return [];

    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, data, updated_at')
        .order('id', { ascending: true });

      if (error) {
        console.warn('Failed to load product overrides from Supabase:', error);
        return [];
      }

      if (!data || data.length === 0) return [];

      return data
        .map((row: any) => {
          const payload = (row?.data && typeof row.data === 'object' ? row.data : row) as Product;
          const resolvedId = String(row?.id || payload?.id || '').trim();
          if (!resolvedId) return null;
          return {
            ...payload,
            id: resolvedId,
          } as Product;
        })
        .filter((item): item is Product => Boolean(item));
    } catch (e) {
      console.warn('loadProductOverrides failed:', e);
      return [];
    }
  },

  /**
   * 단일 추천 상품(대표 이미지, 갤러리, 리치 본문 등)을 상품 id 기준으로 Supabase DB에 즉시 저장(upsert)
   */
  async saveProduct(product: Product): Promise<{ success: boolean; skipped?: boolean; product: Product }> {
    const cleanId = String(product?.id || '').trim();
    if (!cleanId) {
      throw new Error('[products] 상품 ID가 비어 있어 저장할 수 없습니다.');
    }

    const normalizedProduct: Product = {
      ...product,
      id: cleanId,
    };

    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      return { success: true, skipped: true, product: normalizedProduct };
    }

    try {
      const { data: savedRows, error } = await supabase
        .from('products')
        .upsert(
          {
            id: cleanId,
            data: normalizedProduct,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        )
        .select('id');

      if (error) {
        throw formatSupabaseWriteError(error, `products.${cleanId}`);
      }
      if (!savedRows || savedRows.length === 0) {
        throw formatSupabaseWriteError(
          { code: '42501', message: 'No rows updated (RLS policy denied)' },
          `products.${cleanId}`
        );
      }

      console.log(`✅ Supabase products [${cleanId}] 저장 완료`);
      return { success: true, product: normalizedProduct };
    } catch (e) {
      console.warn(`Failed to save product [${cleanId}] to Supabase:`, e);
      throw e;
    }
  },

  /**
   * 컬렉션 데이터 동기화 (상품, 비디오, 게시글, 패키지 등)
   */
  async syncCollection(tableName: string, newItems: any[]) {
    // 1. 로컬 IndexedDB에 즉시 보존하여 오프라인에서도 보존
    try {
      await storageService.setItem(`mango_${tableName}`, newItems);
    } catch {
      // ignore
    }

    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return { success: true, skipped: true };

    try {
      // Supabase 테이블에는 id, data(jsonb), updated_at 구조로 저장하여 유연성 극대화
      const rows = newItems.map(item => ({
        id: String(item.id),
        data: item,
        updated_at: new Date().toISOString()
      }));

      if (rows.length > 0) {
        const { error } = await supabase
          .from(tableName)
          .upsert(rows, { onConflict: 'id' });
        if (error) throw formatSupabaseWriteError(error, tableName);
      }

      // 기존 DB에서 삭제된 아이템 정리
      const currentIds = newItems.map(item => String(item.id));
      const { data: existingRows, error: selectErr } = await supabase
        .from(tableName)
        .select('id');
      if (selectErr) throw formatSupabaseWriteError(selectErr, `${tableName}.select`);
      if (existingRows) {
        const toDelete = existingRows
          .map(r => String(r.id))
          .filter(id => !currentIds.includes(id));
        if (toDelete.length > 0) {
          const { error: delErr } = await supabase.from(tableName).delete().in('id', toDelete);
          if (delErr) throw formatSupabaseWriteError(delErr, `${tableName}.delete`);
        }
      }
      console.log(`✅ Synced ${tableName} to Supabase successfully.`);
      return { success: true };
    } catch (e) {
      console.warn(`Failed to sync ${tableName} to Supabase:`, e);
      throw e;
    }
  },

  async upsertPost(post: CommunityPost) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      return { success: true, skipped: true };
    }
    try {
      const { error } = await supabase
        .from('posts')
        .upsert(
          {
            id: String(post.id),
            data: post,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      if (error) throw error;
      return { success: true };
    } catch (e) {
      console.warn('Failed to upsert single post to Supabase:', e);
      return { success: false, error: e };
    }
  },

  async deletePost(post: CommunityPost) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      return { success: true, skipped: true };
    }
    try {
      const { error } = await supabase
        .from('posts')
        .delete()
        .eq('id', String(post.id));
      if (!error) return { success: true };

      const { error: updateErr } = await supabase
        .from('posts')
        .update({
          data: { ...post, isDeleted: true },
          updated_at: new Date().toISOString(),
        })
        .eq('id', String(post.id));
      if (updateErr) throw updateErr;
      return { success: true, softDeleted: true };
    } catch (e) {
      console.warn('Failed to delete single post in Supabase:', e);
      return { success: false, error: e };
    }
  },

  /**
   * 전역 설정 저장 (슬라이더, 메뉴, Cloudinary 등)
   * 슬라이드나 메뉴 아이콘 변경 시 Supabase의 settings 테이블에 안전하게 자동 저장
   */
  async saveSettings(key: 'heroImages' | 'menuItems' | 'cloudinaryConfig', data: any) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return { success: true, skipped: true };

    const columnMap: Record<string, string> = {
      heroImages: 'hero_images',
      menuItems: 'menu_items',
      cloudinaryConfig: 'cloudinary_config'
    };
    const col = columnMap[key] || key;

    try {
      // 기존 설정 데이터를 조회하여 다른 컬럼(슬라이드, 메뉴, Cloudinary 등)이 지워지지 않도록 병합 보존
      const { data: existing, error: selectError } = await supabase
        .from('settings')
        .select('*')
        .eq('id', 'global')
        .maybeSingle();

      if (selectError) {
        throw formatSupabaseWriteError(selectError, `settings.${key}.select`);
      }

      const payload: Record<string, any> = {
        id: 'global',
        hero_images: existing?.hero_images ?? null,
        menu_items: existing?.menu_items ?? null,
        cloudinary_config: existing?.cloudinary_config ?? null,
        updated_at: new Date().toISOString()
      };
      payload[col] = data;

      const { data: savedRows, error } = await supabase
        .from('settings')
        .upsert(payload, { onConflict: 'id' })
        .select('id');

      if (error) {
        throw formatSupabaseWriteError(error, `settings.${key}`);
      }
      if (!savedRows || savedRows.length === 0) {
        throw formatSupabaseWriteError({ code: '42501', message: 'No rows updated (RLS policy denied)' }, `settings.${key}`);
      }
      console.log(`✅ Supabase settings [${key}] 자동 저장 완료`);
      return { success: true };
    } catch (e) {
      console.warn(`Failed to save settings for ${key}:`, e);
      throw e;
    }
  },

  /**
   * Cloudinary 이미지 서버 설정을 Supabase에 저장 및 동기화
   */
  async saveCloudinaryConfig(cloudName: string, uploadPreset: string) {
    const cfg = {
      cloudName: (cloudName || 'ducor31pp').trim(),
      uploadPreset: (uploadPreset || 'mangotour').trim(),
      updatedAt: new Date().toISOString()
    };
    setCloudinaryConfig(cfg.cloudName, cfg.uploadPreset);
    await this.saveSettings('cloudinaryConfig', cfg);
  },

  /**
   * 페이지 내용 저장
   */
  async savePageContent(pageId: string, content: PageContent) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return { success: true, skipped: true };

    try {
      const { error } = await supabase
        .from('pages')
        .upsert({
          id: pageId,
          data: content,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      if (error) throw formatSupabaseWriteError(error, `pages.${pageId}`);
      return { success: true };
    } catch (e) {
      console.warn(`Failed to save page ${pageId}:`, e);
      throw e;
    }
  },

  /**
   * DIY 마스터 옵션 풀 저장 (지역, 골프장, 여행, 숙박, 차량, 기타)
   */
  async saveMasterOptionPool(pool: MasterOptionPool) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return { success: true, skipped: true };

    try {
      const { error } = await supabase
        .from('pages')
        .upsert({
          id: 'master_option_pool',
          data: pool,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      if (error) throw formatSupabaseWriteError(error, 'master_option_pool');
      console.log("✅ Synced master_option_pool to Supabase successfully.");
      return { success: true };
    } catch (e) {
      console.warn("Failed to save master_option_pool to Supabase:", e);
      throw e;
    }
  },

  /**
   * 팝업 저장
   */
  async savePopup(popup: PopupNotification) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return { success: true, skipped: true };

    try {
      const { error } = await supabase
        .from('popup')
        .upsert({
          id: 'main',
          data: popup,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      if (error) throw formatSupabaseWriteError(error, 'popup.main');
      return { success: true };
    } catch (e) {
      console.warn("Failed to save popup to Supabase:", e);
      throw e;
    }
  },

  /**
   * 추천상품 할인 팝업 저장
   */
  async saveRecommendedDiscountPopup(discountPopup: RecommendedDiscountPopup) {
    try {
      localStorage.setItem('mango_recommended_discount_popup_db', JSON.stringify(discountPopup));
    } catch {
      // ignore
    }

    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return { success: true, skipped: true };

    try {
      const { error } = await supabase
        .from('popup')
        .upsert({
          id: 'recommended_discount',
          data: discountPopup,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      if (error) throw formatSupabaseWriteError(error, 'popup.recommended_discount');
      return { success: true };
    } catch (e) {
      console.warn("Failed to save recommended discount popup to Supabase:", e);
      throw e;
    }
  },

  /**
   * 메인 공지사항 바 목록 저장
   */
  async saveNotices(notices: NoticeItem[]) {
    try {
      localStorage.setItem('mango_notices_db', JSON.stringify(notices));
    } catch {
      // ignore
    }

    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return { success: true, skipped: true };

    try {
      const { error } = await supabase
        .from('popup')
        .upsert({
          id: 'notices',
          data: { items: notices },
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      if (error) throw formatSupabaseWriteError(error, 'popup.notices');
      return { success: true };
    } catch (e) {
      console.warn("Failed to save notices to Supabase:", e);
      throw e;
    }
  },

  /**
   * 견적서 금액 표시 설정 저장 (합산·골프만 표시 / 전체 세부금액 표시)
   */
  async saveQuotationSettings(settings: QuotationVisibilitySettings) {
    try {
      localStorage.setItem('mango_quotation_settings_db', JSON.stringify(settings));
    } catch {
      // ignore
    }

    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return { success: true, skipped: true };

    try {
      const { error } = await supabase
        .from('popup')
        .upsert({
          id: 'quotation_settings',
          data: settings,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
      if (error) throw formatSupabaseWriteError(error, 'popup.quotation_settings');
      return { success: true };
    } catch (e) {
      console.warn("Failed to save quotation settings to Supabase:", e);
      throw e;
    }
  },

  /**
   * 견적/예약 문의 저장
   */
  async saveInquiry(inquiry: any) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      const existing = JSON.parse(localStorage.getItem('mango_inquiries') || '[]');
      existing.unshift({ ...inquiry, id: Date.now().toString(), createdAt: new Date().toISOString() });
      localStorage.setItem('mango_inquiries', JSON.stringify(existing));
      return { success: true };
    }

    try {
      const { data, error } = await supabase
        .from('inquiries')
        .insert([{
          data: inquiry,
          created_at: new Date().toISOString()
        }])
        .select();
      if (error) throw error;
      return { success: true, data };
    } catch (e) {
      console.warn("Failed to save inquiry to Supabase:", e);
      return { success: false, error: e };
    }
  },

  /**
   * 실시간 채팅 메시지 전송
   */
  async sendChatMessage(message: { sender: string; text: string }): Promise<ChatMessage> {
    const supabase = getSupabase();
    const now = Date.now();
    const payload = {
      sender: message.sender,
      text: message.text,
      created_at: new Date(now).toISOString()
    };

    if (!supabase || !isSupabaseConfigured) {
      const storageKey = 'mango_tour_public_chat_v1';
      const existing: ChatMessage[] = JSON.parse(localStorage.getItem(storageKey) || '[]');
      const newMsg: ChatMessage = {
        id: `local-${now}`,
        sender: message.sender,
        text: message.text,
        timestamp: now
      };
      existing.push(newMsg);
      localStorage.setItem(storageKey, JSON.stringify(existing.slice(-100)));
      return newMsg;
    }

    const { data, error } = await supabase
      .from('chat_messages')
      .insert([payload])
      .select()
      .single();

    if (error) {
      console.warn("Failed to write chat to Supabase, saving locally:", error);
      return {
        id: `local-${now}`,
        sender: message.sender,
        text: message.text,
        timestamp: now
      };
    }

    return {
      id: String(data.id),
      sender: data.sender || message.sender,
      text: data.text,
      timestamp: new Date(data.created_at).getTime()
    };
  },

  /**
   * 실시간 채팅 메시지 구독 (Supabase Realtime)
   */
  subscribeChat(
    onInitialMessages: (msgs: ChatMessage[]) => void,
    onNewMessage: (msg: ChatMessage) => void
  ) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      // 로컬스토리지 기반 초기 메시지 로드
      const storageKey = 'mango_tour_public_chat_v1';
      const localMsgs = JSON.parse(localStorage.getItem(storageKey) || '[]');
      onInitialMessages(localMsgs);
      return () => {};
    }

    // 1. 최근 메시지 로드 (최신 100개)
    supabase
      .from('chat_messages')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(100)
      .then(({ data }) => {
        if (data && data.length > 0) {
          const formatted: ChatMessage[] = data.map(d => ({
            id: String(d.id),
            sender: d.sender || '여행자',
            text: d.text,
            timestamp: new Date(d.created_at).getTime()
          }));
          onInitialMessages(formatted);
        }
      });

    // 2. 실시간 새 메시지 청취 (Supabase Channel)
    const channel = supabase
      .channel('public:chat_messages')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages'
      }, (payload) => {
        const d = payload.new;
        const msg: ChatMessage = {
          id: String(d.id),
          sender: d.sender || '여행자',
          text: d.text,
          timestamp: new Date(d.created_at).getTime()
        };
        onNewMessage(msg);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  /**
   * 회원 목록 조회 (password_hash는 절대 조회하지 않음)
   */
  async loadUsers(): Promise<User[]> {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      return JSON.parse(localStorage.getItem('mango_users_db') || '[]');
    }

    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, username, nickname, role, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map(u => ({
        id: String(u.id),
        username: u.username,
        role: u.role || 'user',
        nickname: u.nickname || u.username,
        createdAt: u.created_at || undefined
      }));
    } catch (e) {
      console.warn("Failed to load users from Supabase:", e);
      return JSON.parse(localStorage.getItem('mango_users_db') || '[]');
    }
  },

  /**
   * 회원 목록 실시간 변경 구독 (신규 가입/권한 변경/삭제 즉시 반영)
   */
  subscribeToUsers(onUsersChanged: (users: User[]) => void) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      return () => {};
    }

    const channel = supabase
      .channel('public:users_realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'users'
      }, async () => {
        const freshUsers = await this.loadUsers();
        if (freshUsers) {
          onUsersChanged(freshUsers);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  /**
   * 신규 회원가입 / 관리자 신규 회원 등록 (SHA-256 솔트 해시 + 중복 아이디 차단 + RPC/RLS 지원)
   */
  async registerUser(user: User, password: string): Promise<{
    success: boolean;
    user?: User;
    code?: 'VALIDATION_ERROR' | 'RESERVED_USERNAME' | 'DUPLICATE_USERNAME' | 'DB_ERROR';
    message?: string;
  }> {
    const cleanUsername = (user.username || '').trim();
    const cleanNickname = (user.nickname || '').trim() || cleanUsername;
    if (!cleanUsername || !password.trim()) {
      return {
        success: false,
        code: 'VALIDATION_ERROR',
        message: '아이디와 비밀번호를 입력해주세요.'
      };
    }

    if (cleanUsername.toLowerCase() === 'admin' && user.role !== 'admin') {
      return {
        success: false,
        code: 'RESERVED_USERNAME',
        message: '사용할 수 없는 아이디입니다. 다른 아이디를 입력해주세요.'
      };
    }

    const passwordHash = await hashPasswordSha256(password);
    const nowIso = new Date().toISOString();
    const supabase = getSupabase();

    if (!supabase || !isSupabaseConfigured) {
      const users: User[] = JSON.parse(localStorage.getItem('mango_users_db') || '[]');
      const isDuplicate = users.some(
        u => (u.username || '').trim().toLowerCase() === cleanUsername.toLowerCase()
      );
      if (isDuplicate) {
        return {
          success: false,
          code: 'DUPLICATE_USERNAME',
          message: '이미 사용 중인 아이디입니다. 다른 아이디를 입력해주세요.'
        };
      }
      const savedUser: User = {
        ...user,
        username: cleanUsername,
        nickname: cleanNickname,
        passwordHash,
        createdAt: nowIso
      };
      users.push(savedUser);
      localStorage.setItem('mango_users_db', JSON.stringify(users));
      return {
        success: true,
        user: {
          id: savedUser.id,
          username: savedUser.username,
          role: savedUser.role,
          nickname: savedUser.nickname,
          createdAt: savedUser.createdAt
        }
      };
    }

    try {
      // 일반 회원 가입은 보안 강화 RPC(register_member)를 우선 사용하여 RLS 하에서도 안전하게 가입
      if (user.role !== 'admin') {
        const { data: rpcData, error: rpcError } = await supabase.rpc('register_member', {
          p_id: user.id,
          p_username: cleanUsername,
          p_nickname: cleanNickname,
          p_password_hash: passwordHash
        });

        if (!rpcError && rpcData) {
          if (!rpcData.success) {
            return {
              success: false,
              code: rpcData.code || 'DB_ERROR',
              message: rpcData.message || '회원가입에 실패했습니다.'
            };
          }
          const u = rpcData.user || {};
          return {
            success: true,
            user: {
              id: String(u.id || user.id),
              username: u.username || cleanUsername,
              role: (u.role as 'admin' | 'user') || 'user',
              nickname: u.nickname || cleanNickname,
              createdAt: u.created_at || nowIso
            }
          };
        }

        if (rpcError && !isMissingRpcError(rpcError)) {
          console.warn("register_member RPC error:", rpcError);
          return {
            success: false,
            code: 'DB_ERROR',
            message: '회원가입 정보를 서버에 저장하지 못했습니다. 잠시 후 다시 시도해주세요.'
          };
        }
      }

      // RPC 미설치 구버전 DB 또는 관리자 직접 등록 폴백
      const { data: existingRows, error: checkError } = await supabase
        .from('users')
        .select('id, username')
        .eq('username', cleanUsername)
        .limit(1);

      if (checkError) {
        console.warn("Failed to check duplicate username in Supabase:", checkError);
        return {
          success: false,
          code: 'DB_ERROR',
          message: '서버 연결 확인 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.'
        };
      }

      if (existingRows && existingRows.length > 0) {
        return {
          success: false,
          code: 'DUPLICATE_USERNAME',
          message: '이미 사용 중인 아이디입니다. 다른 아이디를 입력해주세요.'
        };
      }

      const { data: insertedRow, error: insertError } = await supabase
        .from('users')
        .insert({
          id: user.id,
          username: cleanUsername,
          role: user.role,
          nickname: cleanNickname,
          password_hash: passwordHash,
          created_at: nowIso,
          updated_at: nowIso
        })
        .select('id, username, role, nickname, created_at')
        .single();

      if (insertError) {
        const errCode = (insertError as any)?.code;
        const errMsg = String((insertError as any)?.message || '');
        if (errCode === '23505' || errMsg.toLowerCase().includes('duplicate')) {
          return {
            success: false,
            code: 'DUPLICATE_USERNAME',
            message: '이미 사용 중인 아이디입니다. 다른 아이디를 입력해주세요.'
          };
        }
        console.warn("Failed to insert user in Supabase:", insertError);
        return {
          success: false,
          code: 'DB_ERROR',
          message: '회원가입 정보를 서버에 저장하지 못했습니다. 잠시 후 다시 시도해주세요.'
        };
      }

      const savedUser: User = {
        id: String(insertedRow?.id || user.id),
        username: insertedRow?.username || cleanUsername,
        role: (insertedRow?.role as 'admin' | 'user') || user.role,
        nickname: insertedRow?.nickname || cleanNickname,
        createdAt: insertedRow?.created_at || nowIso
      };

      return { success: true, user: savedUser };
    } catch (e) {
      console.warn("Failed to register user in Supabase:", e);
      return {
        success: false,
        code: 'DB_ERROR',
        message: '네트워크 오류로 회원가입에 실패했습니다. 잠시 후 다시 시도해주세요.'
      };
    }
  },

  /**
   * 로그인 인증 (관리자: VITE_ADMIN_PASSWORD 환경변수 검증 / 일반회원: SHA-256 해시 검증)
   */
  async authenticateUser(
    username: string,
    password: string,
    fallbackUsers: User[] = []
  ): Promise<{ success: boolean; user?: User; message?: string }> {
    const cleanUsername = (username || '').trim();
    if (!cleanUsername || !password) {
      return { success: false, message: '아이디와 비밀번호를 입력해주세요.' };
    }

    const supabase = getSupabase();
    const envAdminPassword = ((import.meta as any).env?.VITE_ADMIN_PASSWORD || '').trim();

    // 1. 기본 관리자 계정: 환경변수 VITE_ADMIN_PASSWORD 로 검증 (평문 하드코딩 제거)
    if (cleanUsername.toLowerCase() === 'admin') {
      if (envAdminPassword && timingSafeEqual(password, envAdminPassword)) {
        const adminToken = await sha256Hex(`mango-admin-api:${envAdminPassword}`);
        setAdminSessionToken(adminToken);

        const localAdmin = fallbackUsers.find(u => u.username === 'admin');
        if (supabase && isSupabaseConfigured) {
          try {
            const { data } = await supabase
              .from('users')
              .select('id, username, role, nickname, created_at')
              .eq('username', 'admin')
              .maybeSingle();
            if (data) {
              return {
                success: true,
                user: {
                  id: String(data.id),
                  username: data.username,
                  role: 'admin',
                  nickname: data.nickname || '관리자',
                  createdAt: data.created_at || undefined
                }
              };
            }
          } catch {
            // fallback below
          }
        }
        return {
          success: true,
          user: localAdmin
            ? { id: localAdmin.id, username: localAdmin.username, role: 'admin', nickname: localAdmin.nickname || '관리자', createdAt: localAdmin.createdAt }
            : { id: 'admin_primary', username: 'admin', role: 'admin', nickname: '관리자' }
        };
      }
      // 환경변수 미일치 또는 미설정 시, 아래 DB 해시 검증(SQL로 직접 해시 지정한 경우)을 추가로 확인한 뒤 최종 실패 반환
    }

    // 2. 로컬 모드 검증
    if (!supabase || !isSupabaseConfigured) {
      if (cleanUsername.toLowerCase() === 'admin' && !envAdminPassword) {
        return {
          success: false,
          message: '관리자 비밀번호 환경변수(VITE_ADMIN_PASSWORD)가 설정되지 않았습니다.'
        };
      }
      const storedUsers: User[] = JSON.parse(localStorage.getItem('mango_users_db') || '[]');
      const pool = storedUsers.length > 0 ? storedUsers : fallbackUsers;
      const found = pool.find(u => (u.username || '').trim() === cleanUsername);
      if (!found || !(await verifyPasswordHash(password, found.passwordHash))) {
        return { success: false, message: '아이디 또는 비밀번호가 일치하지 않습니다.' };
      }
      // 기존 Base64 저장 회원은 로그인 성공 시 SHA-256 솔트 해시로 자동 업그레이드
      if (found.passwordHash && !found.passwordHash.startsWith('sha256$')) {
        try {
          const upgradedHash = await hashPasswordSha256(password);
          const updatedPool = pool.map(u =>
            u.username === found.username ? { ...u, passwordHash: upgradedHash } : u
          );
          localStorage.setItem('mango_users_db', JSON.stringify(updatedPool));
        } catch {
          // ignore
        }
      }
      return {
        success: true,
        user: {
          id: found.id,
          username: found.username,
          role: found.role,
          nickname: found.nickname,
          createdAt: found.createdAt
        }
      };
    }

    try {
      // 3-A. 보안 강화 RPC 로그인 (password_hash를 네트워크로 내려보내지 않음)
      const { data: challenge, error: challengeError } = await supabase.rpc('get_member_login_challenge', {
        p_username: cleanUsername
      });

      if (!challengeError && challenge) {
        if (!challenge.found) {
          if (cleanUsername.toLowerCase() === 'admin' && !envAdminPassword) {
            return {
              success: false,
              message: '관리자 비밀번호 환경변수(VITE_ADMIN_PASSWORD)가 설정되지 않았습니다.'
            };
          }
          return { success: false, message: '아이디 또는 비밀번호가 일치하지 않습니다.' };
        }

        let candidateHash = '';
        let upgradeSaltedHash: string | null = null;

        if (challenge.format === 'salted_sha256' && challenge.salt) {
          const digest = await sha256Hex(`${challenge.salt}:${password}`);
          candidateHash = `sha256$${challenge.salt}$${digest}`;
        } else if (challenge.format === 'sha256') {
          const digest = await sha256Hex(password);
          candidateHash = `sha256$${digest}`;
        } else {
          candidateHash = encodeLegacyBase64(password);
          upgradeSaltedHash = await hashPasswordSha256(password);
        }

        const { data: loginRes, error: verifyError } = await supabase.rpc('verify_member_login_hash', {
          p_username: cleanUsername,
          p_candidate_hash: candidateHash,
          p_upgrade_salted_hash: upgradeSaltedHash
        });

        if (verifyError) {
          console.warn("verify_member_login_hash error:", verifyError);
          return { success: false, message: '로그인 검증 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.' };
        }

        if (!loginRes?.success || !loginRes?.user) {
          return { success: false, message: '아이디 또는 비밀번호가 일치하지 않습니다.' };
        }

        const u = loginRes.user;
        if (u.role === 'admin' && envAdminPassword) {
          const adminToken = await sha256Hex(`mango-admin-api:${envAdminPassword}`);
          setAdminSessionToken(adminToken);
        } else if (u.role !== 'admin') {
          clearAdminSessionToken();
        }

        return {
          success: true,
          user: {
            id: String(u.id),
            username: u.username,
            role: u.role || 'user',
            nickname: u.nickname || u.username,
            createdAt: u.created_at || undefined
          }
        };
      }

      if (challengeError && !isMissingRpcError(challengeError)) {
        console.warn("Failed to authenticate user via RPC:", challengeError);
        return { success: false, message: '서버 연결 확인 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.' };
      }

      // 3-B. RPC 미설치 구버전 DB 폴백
      const { data, error } = await supabase
        .from('users')
        .select('id, username, role, nickname, password_hash, created_at')
        .eq('username', cleanUsername)
        .maybeSingle();

      if (error) {
        console.warn("Failed to authenticate user from Supabase:", error);
        return { success: false, message: '서버 연결 확인 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.' };
      }

      if (!data || !(await verifyPasswordHash(password, data.password_hash))) {
        if (cleanUsername.toLowerCase() === 'admin' && !envAdminPassword) {
          return {
            success: false,
            message: '관리자 비밀번호 환경변수(VITE_ADMIN_PASSWORD)가 설정되지 않았습니다.'
          };
        }
        return { success: false, message: '아이디 또는 비밀번호가 일치하지 않습니다.' };
      }

      // 구버전 Base64 저장 계정은 로그인 성공 시 SHA-256 솔트 해시로 자동 업그레이드
      if (data.password_hash && !String(data.password_hash).startsWith('sha256$')) {
        try {
          const upgradedHash = await hashPasswordSha256(password);
          await supabase
            .from('users')
            .update({ password_hash: upgradedHash, updated_at: new Date().toISOString() })
            .eq('id', data.id);
        } catch {
          // ignore upgrade error if restricted
        }
      }

      return {
        success: true,
        user: {
          id: String(data.id),
          username: data.username,
          role: data.role || 'user',
          nickname: data.nickname || data.username,
          createdAt: data.created_at || undefined
        }
      };
    } catch (e) {
      console.warn("Failed to authenticate user:", e);
      return { success: false, message: '네트워크 오류로 로그인에 실패했습니다. 잠시 후 다시 시도해주세요.' };
    }
  },

  /**
   * 회원 저장 (SHA-256 솔트 해시 암호화 적용)
   */
  async saveUser(user: User, password?: string) {
    const passwordHash = password ? await hashPasswordSha256(password) : user.passwordHash;
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      const users: User[] = JSON.parse(localStorage.getItem('mango_users_db') || '[]');
      const userToStore: User = { ...user, ...(passwordHash ? { passwordHash } : {}) };
      const idx = users.findIndex(u => u.username === user.username);
      if (idx >= 0) users[idx] = userToStore;
      else users.push(userToStore);
      localStorage.setItem('mango_users_db', JSON.stringify(users));
      return { success: true };
    }

    try {
      const { error } = await supabase
        .from('users')
        .upsert({
          id: user.id,
          username: user.username,
          role: user.role,
          nickname: user.nickname,
          password_hash: passwordHash,
          updated_at: new Date().toISOString()
        }, { onConflict: 'username' });
      if (error) throw error;
      return { success: true };
    } catch (e) {
      console.warn("Failed to save user to Supabase:", e);
      return { success: false, error: e };
    }
  },

  /**
   * 회원 삭제
   */
  async deleteUser(userId: string) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      const users: User[] = JSON.parse(localStorage.getItem('mango_users_db') || '[]');
      const filtered = users.filter(u => u.id !== userId);
      localStorage.setItem('mango_users_db', JSON.stringify(filtered));
      return { success: true };
    }

    try {
      const { error } = await supabase
        .from('users')
        .delete()
        .eq('id', userId);
      if (error) throw error;
      return { success: true };
    } catch (e) {
      console.warn("Failed to delete user in Supabase:", e);
      return { success: false, error: e };
    }
  },

  /**
   * 회원 권한 업데이트 (관리자 <-> 일반회원)
   */
  async updateUserRole(userId: string, newRole: 'admin' | 'user') {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      const users: User[] = JSON.parse(localStorage.getItem('mango_users_db') || '[]');
      const user = users.find(u => u.id === userId);
      if (user) {
        user.role = newRole;
        localStorage.setItem('mango_users_db', JSON.stringify(users));
      }
      return { success: true };
    }

    try {
      const { error } = await supabase
        .from('users')
        .update({ role: newRole, updated_at: new Date().toISOString() })
        .eq('id', userId);
      if (error) throw error;
      return { success: true };
    } catch (e) {
      console.warn("Failed to update user role in Supabase:", e);
      return { success: false, error: e };
    }
  },

  /**
   * 원클릭 전체 데이터 Supabase 클라우드 초기 주입 (Seed All Data)
   */
  async seedAllToSupabase(payload: {
    products: Product[];
    videos: VideoItem[];
    posts: CommunityPost[];
    customPackages: CustomTripPackage[];
    heroImages: string[];
    menuItems: any[];
    cloudinaryConfig: { cloudName: string; uploadPreset: string };
    popup: PopupNotification;
    recommendedDiscountPopup?: RecommendedDiscountPopup;
    notices?: NoticeItem[];
    quotationSettings?: QuotationVisibilitySettings;
    masterOptionPool?: MasterOptionPool;
    pageContents: Record<string, PageContent>;
  }) {
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) {
      throw new Error("Supabase가 아직 연결되지 않았습니다. [Supabase DB 설정]에서 URL과 Anon Key를 먼저 저장해주세요.");
    }

    console.log("🚀 Starting one-click full data seeding to Supabase...");

    // 1. Settings
    const { error: settingsErr } = await supabase.from('settings').upsert({
      id: 'global',
      hero_images: payload.heroImages,
      menu_items: payload.menuItems,
      cloudinary_config: payload.cloudinaryConfig,
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });
    if (settingsErr) throw formatSupabaseWriteError(settingsErr, 'settings');

    // 2. Popup, Recommended Discount Popup, Notices & Quotation Settings
    const popupRows: Array<{ id: string; data: any; updated_at: string }> = [
      {
        id: 'main',
        data: payload.popup,
        updated_at: new Date().toISOString()
      }
    ];
    if (payload.recommendedDiscountPopup) {
      popupRows.push({
        id: 'recommended_discount',
        data: payload.recommendedDiscountPopup,
        updated_at: new Date().toISOString()
      });
    }
    if (payload.notices) {
      popupRows.push({
        id: 'notices',
        data: { items: payload.notices },
        updated_at: new Date().toISOString()
      });
    }
    if (payload.quotationSettings) {
      popupRows.push({
        id: 'quotation_settings',
        data: payload.quotationSettings,
        updated_at: new Date().toISOString()
      });
    }
    const { error: popupErr } = await supabase.from('popup').upsert(popupRows, { onConflict: 'id' });
    if (popupErr) throw formatSupabaseWriteError(popupErr, 'popup');

    // 3. Products
    await this.syncCollection('products', payload.products || []);

    // 4. Videos
    await this.syncCollection('videos', payload.videos || []);

    // 5. Posts
    await this.syncCollection('posts', payload.posts || []);

    // 6. Custom Packages
    await this.syncCollection('custom_packages', payload.customPackages || []);

    // 7. Pages & Master Option Pool (including DIY Regions & images)
    const pageRows = Object.entries(payload.pageContents || {}).map(([pageId, content]) => ({
      id: pageId,
      data: content,
      updated_at: new Date().toISOString()
    }));
    if (payload.masterOptionPool) {
      pageRows.push({
        id: 'master_option_pool',
        data: payload.masterOptionPool as any,
        updated_at: new Date().toISOString()
      });
    }
    if (pageRows.length > 0) {
      const { error: pagesErr } = await supabase.from('pages').upsert(pageRows, { onConflict: 'id' });
      if (pagesErr) throw formatSupabaseWriteError(pagesErr, 'pages');
    }

    console.log("✅ All data seeded to Supabase successfully!");
    return { success: true };
  },

  /**
   * 실제 방문자 1일 1회 집계 기록 + 실제 접속 IP/국가 기록 (봇/크롤러, 관리자 접속 및 중복 새로고침 제외, KST 날짜 기준)
   */
  async recordDailyVisit(): Promise<{
    recorded: boolean;
    alreadyCounted?: boolean;
    skipped?: boolean;
    mode?: 'supabase' | 'supabase-fallback' | 'local';
  }> {
    const today = getKstDateString();

    if (isAutomatedBotClient() || isCurrentAdminSession() || isTodayAdminExcluded(today)) {
      return { recorded: false, skipped: true };
    }

    let alreadyCountedToday = false;
    let alreadyPingedSession = false;
    try {
      alreadyCountedToday = localStorage.getItem(VISITOR_RECORDED_DATE_KEY) === today;
      alreadyPingedSession = sessionStorage.getItem(VISITOR_SESSION_PING_KEY) === today;
    } catch {
      // ignore storage read failures
    }

    if (alreadyCountedToday && alreadyPingedSession) {
      return { recorded: false, alreadyCounted: true };
    }

    if (inFlightVisitPromise && inFlightVisitKey === today) {
      return inFlightVisitPromise;
    }

    inFlightVisitKey = today;
    inFlightVisitPromise = (async () => {
      const visitorId = getOrCreateVisitorUid();
      const supabase = getSupabase();

      // 1단계: 서버(/api/visitors/record)에서 실제 IP/국가 추출 및 봇/관리자 IP 필터링 수행
      let serverCheck: {
        recorded?: boolean;
        isBot?: boolean;
        isAdmin?: boolean;
        savedToCloud?: boolean;
        visitor?: {
          ip: string;
          countryCode: string;
          countryName: string;
          region: string;
          city: string;
          isp: string;
          deviceType: string;
          browserName: string;
        };
      } | null = null;

      try {
        const res = await fetch('/api/visitors/record', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ visitorId, isAdmin: isCurrentAdminSession() }),
        });
        if (res.ok) {
          serverCheck = await res.json();
        } else {
          console.warn('[recordDailyVisit] /api/visitors/record HTTP error:', res.status);
        }
      } catch (err) {
        console.warn('[recordDailyVisit] /api/visitors/record fetch failed:', err);
      }

      if (serverCheck?.isBot || serverCheck?.isAdmin) {
        if (serverCheck?.isAdmin) {
          try {
            localStorage.setItem(VISITOR_ADMIN_EXCLUDED_DATE_KEY, today);
          } catch {}
        }
        return { recorded: false, skipped: true };
      }

      let clientSavedIp = false;

      // 서버에 Supabase 환경변수가 없어 클라이언트 Supabase(localStorage 설정)로 직접 저장해야 하는 경우
      if (serverCheck?.visitor && !serverCheck.savedToCloud) {
        if (supabase && isSupabaseConfigured) {
          try {
            const { data: logRpcRes, error: logRpcErr } = await supabase.rpc('record_daily_visitor_log', {
              p_visit_date: today,
              p_ip_address: serverCheck.visitor.ip,
              p_country_code: serverCheck.visitor.countryCode,
              p_country_name: serverCheck.visitor.countryName,
              p_region: serverCheck.visitor.region,
              p_city: serverCheck.visitor.city,
              p_isp: serverCheck.visitor.isp,
              p_device_type: serverCheck.visitor.deviceType,
              p_browser_name: serverCheck.visitor.browserName,
              p_visitor_id: visitorId,
            });
            if (!logRpcErr && logRpcRes?.success !== false) {
              clientSavedIp = true;
            } else {
              const nowIso = new Date().toISOString();
              const dedupKey = `mango_ip_logged_date_v2`;
              const loggedTag = `${today}::${serverCheck.visitor.ip}`;
              let alreadyLoggedIpToday = false;
              try {
                alreadyLoggedIpToday = localStorage.getItem(dedupKey) === loggedTag;
              } catch {}
              if (alreadyLoggedIpToday) {
                clientSavedIp = true;
              } else {
                const { error: fbErr } = await supabase.from('inquiries').insert([
                  {
                    data: {
                      type: '__visitor_ip_log__',
                      visitDate: today,
                      ...serverCheck.visitor,
                      visitorId,
                      visitCount: 1,
                      firstSeenAt: nowIso,
                      lastSeenAt: nowIso,
                    },
                    created_at: nowIso,
                  },
                ]);
                if (!fbErr) {
                  clientSavedIp = true;
                  try {
                    localStorage.setItem(dedupKey, loggedTag);
                  } catch {}
                }
              }
            }
          } catch (err) {
            console.warn('[recordDailyVisit] Client IP log fallback failed:', err);
          }
        } else {
          saveLocalDailyVisitorLog(today, {
            ...serverCheck.visitor,
            visitorId,
          });
          clientSavedIp = true;
        }
      }

      if (serverCheck?.recorded && (serverCheck.savedToCloud || clientSavedIp)) {
        try {
          sessionStorage.setItem(VISITOR_SESSION_PING_KEY, today);
        } catch {}
      }

      if (alreadyCountedToday) {
        return { recorded: false, alreadyCounted: true };
      }

      if (!supabase || !isSupabaseConfigured) {
        incrementLocalVisitorCount(today);
        try {
          localStorage.setItem(VISITOR_RECORDED_DATE_KEY, today);
        } catch {}
        return { recorded: true, mode: 'local' as const };
      }

      try {
        // 1차: 전용 보안 RPC (record_site_visit)
        const { data: rpcData, error: rpcError } = await supabase.rpc('record_site_visit', {
          p_visit_date: today,
          p_visitor_id: visitorId,
        });

        if (!rpcError && rpcData?.success !== false) {
          try {
            localStorage.setItem(VISITOR_RECORDED_DATE_KEY, today);
          } catch {}
          return { recorded: true, mode: 'supabase' as const };
        }

        // 2차: site_visitors 테이블 직접 INSERT (RPC 미설치 환경 대응)
        if (!rpcError || isMissingRpcError(rpcError)) {
          const { error: insertErr } = await supabase
            .from('site_visitors')
            .insert([{ visit_date: today, visitor_id: visitorId, first_seen_at: new Date().toISOString() }]);

          const insertCode = String((insertErr as any)?.code || '');
          if (!insertErr || insertCode === '23505') {
            try {
              localStorage.setItem(VISITOR_RECORDED_DATE_KEY, today);
            } catch {}
            return { recorded: !insertErr, alreadyCounted: insertCode === '23505', mode: 'supabase' as const };
          }

          if (!isMissingTableError(insertErr, 'site_visitors')) {
            console.warn('Failed to record visit in site_visitors:', insertErr);
          }
        }

        // 3차: 기존 inquiries 테이블의 __visitor_ping__ 폴백 (SQL 스키마 재실행 전에도 즉시 동작)
        const { error: pingErr } = await supabase
          .from('inquiries')
          .insert([{
            data: {
              type: '__visitor_ping__',
              visitDate: today,
              visitorId,
            },
            created_at: new Date().toISOString(),
          }]);

        if (!pingErr) {
          try {
            localStorage.setItem(VISITOR_RECORDED_DATE_KEY, today);
          } catch {}
          return { recorded: true, mode: 'supabase-fallback' as const };
        }

        console.warn('Visitor tracking fallback insert failed:', pingErr);
        return { recorded: false };
      } catch (e) {
        console.warn('recordDailyVisit failed:', e);
        return { recorded: false };
      } finally {
        if (inFlightVisitKey === today) {
          inFlightVisitPromise = null;
        }
      }
    })();

    return inFlightVisitPromise;
  },

  /**
   * 관리자 접속 시 당일 방문자 수 및 IP 로그에서 관리자 본인 접속 기록을 즉시 제외/정리합니다.
   */
  async excludeAdminFromVisitorStats(options?: { force?: boolean; isAdmin?: boolean }): Promise<void> {
    if (!options?.isAdmin && !isCurrentAdminSession()) return;
    const today = getKstDateString();
    const visitorId = getOrCreateVisitorUid();

    let wasRecordedLocallyToday = false;
    try {
      localStorage.setItem(VISITOR_ADMIN_EXCLUDED_DATE_KEY, today);
      if (localStorage.getItem(VISITOR_RECORDED_DATE_KEY) === today) {
        wasRecordedLocallyToday = true;
        decrementLocalVisitorCount(today);
        localStorage.removeItem(VISITOR_RECORDED_DATE_KEY);
      }
      if (sessionStorage.getItem(VISITOR_SESSION_PING_KEY) === today) {
        sessionStorage.removeItem(VISITOR_SESSION_PING_KEY);
      }
      localStorage.removeItem('mango_ip_logged_date_v2');
    } catch {
      // ignore storage errors
    }

    removeLocalDailyVisitorLogsByAdmin(today, undefined, visitorId);

    const now = Date.now();
    if (!options?.force && !wasRecordedLocallyToday && inFlightAdminExcludePromise) {
      return inFlightAdminExcludePromise;
    }
    if (!options?.force && !wasRecordedLocallyToday && now - lastAdminExcludeRunAt < 10000) {
      return;
    }

    inFlightAdminExcludePromise = (async () => {
      lastAdminExcludeRunAt = Date.now();
      const adminToken = getAdminSessionToken();
      const supabase = getSupabase();
      let currentAdminIp = '';
      let deletedVisitorsTable = false;

      if (adminToken) {
        try {
          const res = await fetch('/api/visitors/exclude-admin', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-mango-admin-key': adminToken,
            },
            body: JSON.stringify({ visitorId }),
          });
          if (res.ok) {
            const json = await res.json().catch(() => null);
            if (json?.currentAdminIp) currentAdminIp = String(json.currentAdminIp);
            if (json?.deletedVisitorsTable) deletedVisitorsTable = true;
          }
        } catch {
          // ignore server exclude failure
        }
      }

      if (currentAdminIp) {
        removeLocalDailyVisitorLogsByAdmin(today, currentAdminIp, visitorId);
      }

      if (supabase && isSupabaseConfigured && adminToken) {
        try {
          if (!deletedVisitorsTable) {
            const { data: rpcRes, error: rpcErr } = await supabase.rpc('exclude_admin_visitor', {
              p_visit_date: today,
              p_ip_address: currentAdminIp,
              p_visitor_id: visitorId,
            });
            if (!rpcErr && rpcRes?.success !== false) {
              deletedVisitorsTable = true;
            }
          }

          if (!deletedVisitorsTable && visitorId) {
            const { error: delVisitorErr } = await supabase
              .from('site_visitors')
              .delete()
              .eq('visit_date', today)
              .eq('visitor_id', visitorId);
            if (!delVisitorErr) deletedVisitorsTable = true;
          }

          if (currentAdminIp) {
            await supabase
              .from('site_visitor_daily_logs')
              .delete()
              .eq('visit_date', today)
              .eq('ip_address', currentAdminIp);
          }
          if (visitorId) {
            await supabase
              .from('site_visitor_daily_logs')
              .delete()
              .eq('visit_date', today)
              .eq('visitor_id', visitorId);
          }

          // Fallback inquiries cleanup (__visitor_ping__ / __visitor_ip_log__)
          const [{ data: pingRows }, { data: ipRows }] = await Promise.all([
            supabase
              .from('inquiries')
              .select('id, data')
              .contains('data', { type: '__visitor_ping__', visitDate: today })
              .limit(500),
            supabase
              .from('inquiries')
              .select('id, data')
              .contains('data', { type: '__visitor_ip_log__', visitDate: today })
              .limit(500),
          ]);

          const idsToDelete: number[] = [];
          if (Array.isArray(pingRows) && visitorId) {
            for (const row of pingRows as Array<{ id: number; data?: any }>) {
              if (String(row?.data?.visitorId || '').trim() === visitorId) {
                idsToDelete.push(row.id);
              }
            }
          }
          if (Array.isArray(ipRows)) {
            for (const row of ipRows as Array<{ id: number; data?: any }>) {
              const d = row?.data || {};
              if (
                (currentAdminIp && d.ip === currentAdminIp) ||
                (visitorId && String(d.visitorId || '').trim() === visitorId)
              ) {
                idsToDelete.push(row.id);
              }
            }
          }
          if (idsToDelete.length > 0) {
            await supabase.from('inquiries').delete().in('id', idsToDelete);
          }
        } catch (err) {
          console.warn('[excludeAdminFromVisitorStats] Supabase cleanup skipped:', err);
        }
      }

      try {
        if (deletedVisitorsTable) {
          localStorage.removeItem(VISITOR_UNPURGED_ADMIN_DATE_KEY);
        } else if (wasRecordedLocallyToday && supabase && isSupabaseConfigured) {
          localStorage.setItem(VISITOR_UNPURGED_ADMIN_DATE_KEY, today);
        }
      } catch {
        // ignore storage errors
      }
    })().finally(() => {
      inFlightAdminExcludePromise = null;
    });

    return inFlightAdminExcludePromise;
  },

  /**
   * 관리자 대시보드용 일일/전체 방문자 수 조회 (KST 오늘 기준, 관리자 접속 제외)
   */
  async getVisitorStats(): Promise<VisitorStats> {
    const today = getKstDateString();
    const supabase = getSupabase();

    if (!supabase || !isSupabaseConfigured) {
      const erpSnapshot = await fetchSyncedVisitorStats().catch(() => null);
      if (erpSnapshot && (erpSnapshot.todayVisitors > 0 || erpSnapshot.totalVisitors > 0)) {
        return {
          todayVisitors: erpSnapshot.todayVisitors,
          totalVisitors: erpSnapshot.totalVisitors,
          todayDate: erpSnapshot.todayDate,
          startDate: erpSnapshot.startDate,
          source: 'supabase',
        };
      }
      let startDate = today;
      let todayVisitors = 0;
      let totalVisitors = 0;
      try {
        const raw = localStorage.getItem(LOCAL_VISITOR_STATS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            if (typeof parsed.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startDate)) {
              startDate = parsed.startDate;
            }
            const dailyCounts = parsed.dailyCounts && typeof parsed.dailyCounts === 'object' ? parsed.dailyCounts : {};
            todayVisitors = Number(dailyCounts[today]) || 0;
            totalVisitors = Object.values(dailyCounts).reduce<number>((sum, val) => sum + (Number(val) || 0), 0);
          }
        }
      } catch {
        // ignore parse errors
      }
      return {
        todayVisitors,
        totalVisitors,
        todayDate: today,
        startDate,
        source: 'local',
      };
    }

    let unpurgedTodayOffset = 0;
    try {
      if (localStorage.getItem(VISITOR_UNPURGED_ADMIN_DATE_KEY) === today) {
        unpurgedTodayOffset = 1;
      }
    } catch {
      // ignore
    }

    try {
      // 1차: 전용 집계 RPC (get_visitor_stats) - 개인정보 없이 일일/전체 카운터만 반환
      const { data: rpcData, error: rpcError } = await supabase.rpc('get_visitor_stats', {
        p_today: today,
      });

      if (!rpcError && rpcData) {
        const rawToday = Number(rpcData.todayVisitors ?? 0);
        const rawTotal = Number(rpcData.totalVisitors ?? 0);
        const erpSnapshot = await fetchSyncedVisitorStats().catch(() => null);
        const localToday = Math.max(0, rawToday - unpurgedTodayOffset);
        const localTotal = Math.max(0, rawTotal - unpurgedTodayOffset);
        return {
          todayVisitors: Math.max(localToday, erpSnapshot?.todayVisitors ?? 0),
          totalVisitors: Math.max(localTotal, erpSnapshot?.totalVisitors ?? 0),
          todayDate: today,
          startDate: String(rpcData.startDate || erpSnapshot?.startDate || today),
          source: 'supabase',
        };
      }

      if (rpcError && !isMissingRpcError(rpcError)) {
        const msg = String(rpcError.message || '');
        if (String(rpcError.code || '') === '42501' || msg.toLowerCase().includes('admin authentication')) {
          return {
            todayVisitors: 0,
            totalVisitors: 0,
            todayDate: today,
            startDate: today,
            source: 'supabase',
            requiresAdminAuth: true,
            errorMessage: '관리자 인증 후 방문자 통계를 조회할 수 있습니다.',
          };
        }
      }

      if (!getAdminSessionToken()) {
        return {
          todayVisitors: 0,
          totalVisitors: 0,
          todayDate: today,
          startDate: today,
          source: 'supabase',
          requiresAdminAuth: true,
          errorMessage: '관리자 재인증 후 방문자 통계를 조회할 수 있습니다.',
        };
      }

      // 2차: site_visitors 테이블 직접 페이지네이션 집계
      const pageSize = 1000;
      const seenKeys = new Set<string>();
      const todayKeys = new Set<string>();
      let minDate = '';
      let siteVisitorsSupported = true;

      for (let from = 0; ; from += pageSize) {
        const { data: rows, error: rowsErr } = await supabase
          .from('site_visitors')
          .select('visit_date, visitor_id')
          .order('visit_date', { ascending: true })
          .range(from, from + pageSize - 1);

        if (rowsErr) {
          if (isMissingTableError(rowsErr, 'site_visitors')) {
            siteVisitorsSupported = false;
            break;
          }
          const code = String(rowsErr.code || '');
          if (code === '42501') {
            return {
              todayVisitors: 0,
              totalVisitors: 0,
              todayDate: today,
              startDate: today,
              source: 'supabase',
              requiresAdminAuth: true,
              errorMessage: '관리자 인증 후 방문자 통계를 조회할 수 있습니다.',
            };
          }
          throw rowsErr;
        }

        if (!rows || rows.length === 0) break;

        const selfVisitorId = getOrCreateVisitorUid();
        for (const r of rows as Array<{ visit_date?: string; visitor_id?: string }>) {
          const d = String(r.visit_date || '').slice(0, 10);
          const v = String(r.visitor_id || '').trim();
          if (!d || !v || (selfVisitorId && v === selfVisitorId)) continue;
          const composite = `${d}::${v}`;
          seenKeys.add(composite);
          if (d === today) todayKeys.add(composite);
          if (!minDate || d < minDate) minDate = d;
        }

        if (rows.length < pageSize) break;
      }

      if (siteVisitorsSupported) {
        return {
          todayVisitors: todayKeys.size,
          totalVisitors: seenKeys.size,
          todayDate: today,
          startDate: minDate || today,
          source: 'supabase',
        };
      }

      // 3차: 기존 inquiries 테이블 __visitor_ping__ 폴백 집계 (중복 제거)
      const fallbackSeen = new Set<string>();
      const fallbackToday = new Set<string>();
      let fallbackMinDate = '';

      for (let from = 0; ; from += pageSize) {
        const { data: pingRows, error: pingErr } = await supabase
          .from('inquiries')
          .select('data, created_at')
          .contains('data', { type: '__visitor_ping__' })
          .order('id', { ascending: true })
          .range(from, from + pageSize - 1);

        if (pingErr) {
          const code = String(pingErr.code || '');
          if (code === '42501') {
            return {
              todayVisitors: 0,
              totalVisitors: 0,
              todayDate: today,
              startDate: today,
              source: 'supabase-fallback',
              requiresAdminAuth: true,
              errorMessage: '관리자 인증 후 방문자 통계를 조회할 수 있습니다.',
            };
          }
          throw pingErr;
        }

        if (!pingRows || pingRows.length === 0) break;

        const selfFallbackVisitorId = getOrCreateVisitorUid();
        for (const row of pingRows as Array<{ data?: any; created_at?: string }>) {
          const payload = row?.data || {};
          const visitDate =
            typeof payload.visitDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.visitDate)
              ? payload.visitDate
              : row.created_at
                ? getKstDateString(new Date(row.created_at))
                : '';
          const visitorId = typeof payload.visitorId === 'string' ? payload.visitorId.trim() : '';
          if (!visitDate || !visitorId || (selfFallbackVisitorId && visitorId === selfFallbackVisitorId)) continue;
          const composite = `${visitDate}::${visitorId}`;
          fallbackSeen.add(composite);
          if (visitDate === today) fallbackToday.add(composite);
          if (!fallbackMinDate || visitDate < fallbackMinDate) fallbackMinDate = visitDate;
        }

        if (pingRows.length < pageSize) break;
      }

      return {
        todayVisitors: fallbackToday.size,
        totalVisitors: fallbackSeen.size,
        todayDate: today,
        startDate: fallbackMinDate || today,
        source: 'supabase-fallback',
      };
    } catch (e: any) {
      console.warn('getVisitorStats failed:', e);
      return {
        todayVisitors: 0,
        totalVisitors: 0,
        todayDate: today,
        startDate: today,
        source: 'supabase',
        errorMessage: e?.message || '방문자 통계를 불러오지 못했습니다.',
      };
    }
  },

  /**
   * 관리자 대시보드용 오늘(KST) 실제 방문자 국가 · IP 상세 로그 조회
   * - 봇/크롤러 제외, 매일 00:00(KST) 자동 초기화
   */
  async getDailyVisitorLogs(): Promise<DailyVisitorLogsResponse> {
    const today = getKstDateString();
    const adminToken = getAdminSessionToken();
    const supabase = getSupabase();

    if (!adminToken) {
      return {
        visitDate: today,
        logs: [],
        source: supabase && isSupabaseConfigured ? 'supabase' : 'local',
        requiresAdminAuth: true,
        errorMessage: '관리자 인증 후 실제 방문자 국가·IP 내역을 조회할 수 있습니다.',
      };
    }

    let serverLogs: DailyVisitorLog[] = [];
    let currentAdminIp = '';
    let serverSource: 'supabase' | 'supabase-fallback' | 'memory' | null = null;
    let serverAuthError = '';
    let serverRequiresAuth = false;
    let serverHttpError = '';

    try {
      const res = await fetch('/api/visitors/daily', {
        method: 'GET',
        headers: {
          'x-mango-admin-key': adminToken,
          Accept: 'application/json',
        },
        cache: 'no-store',
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        serverLogs = Array.isArray(json.logs) ? (json.logs as DailyVisitorLog[]) : [];
        currentAdminIp = typeof json.currentAdminIp === 'string' ? json.currentAdminIp : '';
        serverSource = json.source === 'supabase' || json.source === 'supabase-fallback' ? json.source : 'memory';
      } else if (res.status === 401 || json?.requiresAdminAuth) {
        serverRequiresAuth = true;
        serverAuthError = String(json?.error || '관리자 인증이 필요합니다.');
      } else {
        serverHttpError = String(json?.error || `방문자 IP API 응답 오류 (HTTP ${res.status})`);
      }
    } catch (err: any) {
      serverHttpError = err?.message || '방문자 IP 서버 API에 연결할 수 없습니다.';
    }

    // 서버에 Supabase 환경변수가 없거나(memory), 클라이언트 localStorage에 Supabase가 설정된 경우 클라우드도 함께 조회/병합
    let cloudLogs: DailyVisitorLog[] = [];
    let cloudSource: 'supabase' | 'supabase-fallback' | null = null;
    let cloudErrorMessage = '';

    if (supabase && isSupabaseConfigured && serverSource !== 'supabase') {
      try {
        const { data: rpcData, error: rpcError } = await supabase.rpc('get_daily_visitor_logs', {
          p_today: today,
        });

        if (!rpcError && rpcData) {
          cloudLogs = Array.isArray(rpcData.logs) ? (rpcData.logs as DailyVisitorLog[]) : [];
          cloudSource = 'supabase';
        } else {
          const code = String(rpcError?.code || '');
          const msg = String(rpcError?.message || '');
          if (code === '42501' || msg.toLowerCase().includes('admin authentication')) {
            return {
              visitDate: today,
              currentAdminIp,
              logs: [],
              source: 'supabase',
              requiresAdminAuth: true,
              errorMessage: '관리자 재인증 후 실제 방문자 국가·IP 내역을 조회할 수 있습니다.',
            };
          }

          // Fallback: read today's rows from inquiries (__visitor_ip_log__)
          const { data: rows, error: rowsErr } = await supabase
            .from('inquiries')
            .select('id, data, created_at')
            .contains('data', { type: '__visitor_ip_log__', visitDate: today })
            .order('id', { ascending: false })
            .limit(2000);

          if (rowsErr) {
            if (String(rowsErr.code || '') === '42501') {
              return {
                visitDate: today,
                currentAdminIp,
                logs: [],
                source: 'supabase-fallback',
                requiresAdminAuth: true,
                errorMessage: '관리자 재인증 후 실제 방문자 국가·IP 내역을 조회할 수 있습니다.',
              };
            }
            cloudErrorMessage = rowsErr.message || '방문자 IP 조회 중 오류가 발생했습니다.';
          } else if (Array.isArray(rows)) {
            if (rows.length === 0 && !serverSource) {
              const { data: isAdminAllowed } = await supabase.rpc('is_mango_admin');
              if (isAdminAllowed === false) {
                return {
                  visitDate: today,
                  currentAdminIp,
                  logs: [],
                  source: 'supabase-fallback',
                  requiresAdminAuth: true,
                  errorMessage: 'Supabase 관리자 인증(set_mango_admin_password)이 현재 비밀번호와 일치하지 않아 방문자 IP 내역을 조회할 수 없습니다.',
                };
              }
            }

            for (const row of rows as Array<{ id: number; data?: any; created_at?: string }>) {
              const d = row?.data || {};
              const rowDate = typeof d.visitDate === 'string' ? d.visitDate : '';
              if (rowDate !== today || !d.ip) continue;
              cloudLogs.push({
                visitDate: today,
                ip: String(d.ip),
                countryCode: String(d.countryCode || 'UNKNOWN'),
                countryName: String(d.countryName || '알 수 없음'),
                region: String(d.region || ''),
                city: String(d.city || ''),
                isp: String(d.isp || ''),
                deviceType: String(d.deviceType || 'PC'),
                browserName: String(d.browserName || ''),
                visitorId: typeof d.visitorId === 'string' ? d.visitorId : '',
                visitCount: Number(d.visitCount) || 1,
                firstSeenAt: String(d.firstSeenAt || row.created_at || new Date().toISOString()),
                lastSeenAt: String(d.lastSeenAt || row.created_at || new Date().toISOString()),
              });
            }

            // Background cleanup of expired days
            void (async () => {
              try {
                const { data: oldRows } = await supabase
                  .from('inquiries')
                  .select('id, data')
                  .contains('data', { type: '__visitor_ip_log__' })
                  .order('id', { ascending: true })
                  .limit(300);
                if (Array.isArray(oldRows)) {
                  const expiredIds = oldRows
                    .filter((orow: any) => typeof orow?.data?.visitDate === 'string' && orow.data.visitDate < today)
                    .map((orow: any) => orow.id);
                  if (expiredIds.length > 0) {
                    await supabase.from('inquiries').delete().in('id', expiredIds);
                  }
                }
              } catch {
                // ignore cleanup errors
              }
            })();

            cloudSource = 'supabase-fallback';
          }
        }
      } catch (err: any) {
        console.warn('getDailyVisitorLogs client Supabase query failed:', err);
        cloudErrorMessage = err?.message || 'Supabase 방문자 IP 조회 중 오류가 발생했습니다.';
      }
    }

    if (serverRequiresAuth && !cloudSource) {
      return {
        visitDate: today,
        currentAdminIp,
        logs: [],
        source: supabase && isSupabaseConfigured ? 'supabase' : 'server-memory',
        requiresAdminAuth: true,
        errorMessage: serverAuthError || '관리자 재인증 후 조회할 수 있습니다.',
      };
    }

    const localLogs = !supabase || !isSupabaseConfigured ? readLocalDailyVisitorLogs(today) : [];
    const selfVisitorId = getOrCreateVisitorUid();
    const merged = mergeVisitorLogsByIp([cloudLogs, serverLogs, localLogs]).filter(
      (item) =>
        item.visitDate === today &&
        (!currentAdminIp || item.ip !== currentAdminIp) &&
        (!selfVisitorId || item.visitorId !== selfVisitorId)
    );

    const resolvedSource: DailyVisitorLogsResponse['source'] =
      cloudSource || (serverSource === 'memory' ? 'server-memory' : serverSource) || 'local';

    return {
      visitDate: today,
      currentAdminIp,
      logs: merged,
      source: resolvedSource,
      errorMessage: merged.length === 0 ? (cloudErrorMessage || (!serverSource && !cloudSource ? serverHttpError : '')) : undefined,
    };
  }
};

