import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import type { IncomingHttpHeaders } from 'node:http';
import { createClient } from '@supabase/supabase-js';

export interface DailyVisitorLogEntry {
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

interface GeoIpInfo {
  countryCode: string;
  countryName: string;
  region: string;
  city: string;
  isp: string;
  org: string;
  domain: string;
  expiresAt: number;
}

interface DailyMemoryStore {
  date: string;
  byIp: Map<string, DailyVisitorLogEntry>;
}

interface DailyAdminExclusionStore {
  date: string;
  ips: Set<string>;
  visitorIds: Set<string>;
}

const MEMORY_STORE_KEY = '__MANGO_DAILY_VISITOR_LOG_STORE__';
const ADMIN_EXCLUSION_STORE_KEY = '__MANGO_DAILY_ADMIN_EXCLUSION_STORE__';
const GEO_CACHE_KEY = '__MANGO_GEOIP_CACHE__';
const GEO_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const GEO_CACHE_MAX_SIZE = 2000;

const COUNTRY_NAME_KO_MAP: Record<string, string> = {
  KR: '대한민국',
  VN: '베트남',
  US: '미국',
  JP: '일본',
  CN: '중국',
  TW: '대만',
  HK: '홍콩',
  MO: '마카오',
  SG: '싱가포르',
  TH: '태국',
  PH: '필리핀',
  MY: '말레이시아',
  ID: '인도네시아',
  KH: '캄보디아',
  LA: '라오스',
  MM: '미얀마',
  IN: '인도',
  AU: '호주',
  NZ: '뉴질랜드',
  CA: '캐나다',
  GB: '영국',
  DE: '독일',
  FR: '프랑스',
  IT: '이탈리아',
  ES: '스페인',
  NL: '네덜란드',
  CH: '스위스',
  RU: '러시아',
  AE: '아랍에미리트',
  SA: '사우디아라비아',
  BR: '브라질',
  MX: '멕시코',
  LOCAL: '로컬 접속',
  UNKNOWN: '알 수 없음',
};

const BOT_UA_REGEX =
  /bot\b|crawl|spider|slurp|mediapartners|adsbot|apis-google|google-inspectiontool|googleother|google-read-aloud|storebot-google|feedfetcher-google|yeti|naverbot|cowbot|daumoa|daum\b|bingpreview|msnbot|adidxbot|baiduspider|yandex|duckduckbot|applebot|sogou|exabot|seznambot|gptbot|chatgpt-user|oai-searchbot|claudebot|claude-web|anthropic-ai|perplexitybot|bytespider|ccbot|diffbot|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|dataforseobot|blexbot|screaming frog|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|telegrambot|whatsapp|discordbot|kakaotalk-scrap|pinterestbot|headless|phantomjs|puppeteer|playwright|selenium|webdriver|lighthouse|chrome-lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|datadog|better stack|curl\/|wget\/|python-requests|python-urllib|aiohttp|httpx|axios\/|node-fetch|undici|go-http-client|java\/|apache-httpclient|okhttp|postmanruntime|insomnia|scrapy|mechanize|libwww-perl|archiver|indexer|fetcher|monitoring|validator|checker/i;

const BOT_PTR_SUFFIXES = [
  '.googlebot.com',
  '.crawl.yahoo.net',
  '.search.msn.com',
  '.crawl.naver.com',
  '.applebot.apple.com',
  '.yandex.ru',
  '.yandex.com',
  '.yandex.net',
  '.baidu.com',
  '.baidu.jp',
  '.ahrefs.com',
  '.ahrefs.net',
  '.semrush.com',
  '.petalbot.com',
  '.bytedance.com',
  '.shodan.io',
  '.censys.io',
  '.mj12bot.com',
  '.babbar.tech',
];

const DATACENTER_BOT_ORG_REGEX =
  /\b(digitalocean|hetzner|ovh|ovhcloud|vultr|choopa|constant company|linode|akamai connected cloud|contabo|scaleway|online s\.a\.s|m247|datacamp|leaseweb|alibaba|aliyun|tencent cloud|huawei cloud|oracle cloud|amazon\.com|amazon technologies|amazon data services|amazon web services|aws|microsoft azure|google cloud|googlebot|bytedance|ucloud|censys|shodan|hostinger|ionos|1&1|gcore|kamatera|upcloud|quadranet|colocrossing|psychz|serverius)\b/i;

export const getKstDateString = (date: Date = new Date()): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
};

export const resolveCountryNameKo = (rawCode?: string, fallbackEnglish?: string): string => {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return fallbackEnglish || '알 수 없음';
  if (COUNTRY_NAME_KO_MAP[code]) return COUNTRY_NAME_KO_MAP[code];

  if (/^[A-Z]{2}$/.test(code)) {
    try {
      const displayNames = new Intl.DisplayNames(['ko'], { type: 'region' });
      const localized = displayNames.of(code);
      if (localized && localized !== code) return localized;
    } catch {
      // ignore Intl failure
    }
  }
  return fallbackEnglish || code;
};

const getHeaderValue = (headers: IncomingHttpHeaders, name: string): string => {
  const raw = headers[name.toLowerCase()];
  if (Array.isArray(raw)) return String(raw[0] || '').trim();
  return typeof raw === 'string' ? raw.trim() : '';
};

const normalizeIpCandidate = (raw: string): string => {
  let candidate = String(raw || '').trim();
  if (!candidate) return '';

  // Remove brackets from IPv6 like [::1]:3000
  if (candidate.startsWith('[')) {
    const endBracket = candidate.indexOf(']');
    if (endBracket > 0) {
      candidate = candidate.slice(1, endBracket);
    }
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    // Strip IPv4 port
    candidate = candidate.split(':')[0];
  }

  if (candidate.toLowerCase().startsWith('::ffff:')) {
    candidate = candidate.slice(7);
  }

  return net.isIP(candidate) !== 0 ? candidate : '';
};

export const isPublicIp = (ip: string): boolean => {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 169 && b === 254) return false; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a >= 224) return false; // Multicast & reserved
    return true;
  }

  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return false;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return false; // Unique local
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return false; // Link-local
    if (lower.startsWith('ff')) return false; // Multicast
    return true;
  }

  return false;
};

export const extractClientIp = (headers: IncomingHttpHeaders, remoteAddress?: string): string => {
  const orderedHeaderNames = [
    'x-vercel-forwarded-for',
    'cf-connecting-ip',
    'x-real-ip',
    'x-forwarded-for',
  ];

  const candidates: string[] = [];
  for (const hName of orderedHeaderNames) {
    const val = getHeaderValue(headers, hName);
    if (!val) continue;
    for (const part of val.split(',')) {
      const normalized = normalizeIpCandidate(part);
      if (normalized) candidates.push(normalized);
    }
  }

  if (remoteAddress) {
    const normalizedRemote = normalizeIpCandidate(remoteAddress);
    if (normalizedRemote) candidates.push(normalizedRemote);
  }

  const firstPublic = candidates.find((ip) => isPublicIp(ip));
  if (firstPublic) return firstPublic;
  return candidates[0] || '';
};

const isKnownCrawlerIpPrefix = (ip: string): boolean => {
  if (net.isIP(ip) !== 4) return false;
  const [a, b, c] = ip.split('.').map(Number);
  // Googlebot 66.249.64.0/19
  if (a === 66 && b === 249 && c >= 64 && c <= 95) return true;
  // Common Bingbot blocks
  if (a === 40 && b === 77 && c === 167) return true;
  if (a === 157 && b === 55 && c === 39) return true;
  if (a === 207 && b === 46 && c === 13) return true;
  // Naver Yeti known crawler subnet
  if (a === 125 && b === 209 && c === 235) return true;
  return false;
};

const isBotUserAgent = (ua: string): boolean => {
  const trimmed = String(ua || '').trim();
  if (trimmed.length < 12) return true;
  if (BOT_UA_REGEX.test(trimmed)) return true;
  if (!/(mozilla\/|opera\/|samsungbrowser|kakaotalk|naver)/i.test(trimmed)) return true;
  return false;
};

const checkBotReverseDns = async (ip: string): Promise<boolean> => {
  if (!isPublicIp(ip)) return false;
  try {
    const hostnames = await Promise.race<string[]>([
      dns.reverse(ip),
      new Promise<string[]>((resolve) => setTimeout(() => resolve([]), 700)),
    ]);
    for (const host of hostnames) {
      const lower = host.toLowerCase();
      if (BOT_PTR_SUFFIXES.some((suffix) => lower.endsWith(suffix))) {
        return true;
      }
      if (
        /(crawl|spider|bot|yeti|slurp)/i.test(lower) &&
        /\.(naver\.com|daum\.net|kakao\.com|google\.com|bing\.com)$/i.test(lower)
      ) {
        return true;
      }
    }
  } catch {
    // reverse DNS timeout or NXDOMAIN is normal for residential IPs
  }
  return false;
};

const getGeoCache = (): Map<string, GeoIpInfo> => {
  const g = globalThis as Record<string, any>;
  if (!(g[GEO_CACHE_KEY] instanceof Map)) {
    g[GEO_CACHE_KEY] = new Map<string, GeoIpInfo>();
  }
  return g[GEO_CACHE_KEY] as Map<string, GeoIpInfo>;
};

const lookupGeoIp = async (ip: string): Promise<GeoIpInfo | null> => {
  if (!isPublicIp(ip)) return null;

  const cache = getGeoCache();
  const cached = cache.get(ip);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1800);

  try {
    // Strictly hardcoded HTTPS endpoint and validated public IP literal (prevents SSRF)
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (response.ok) {
      const json = (await response.json()) as Record<string, any>;
      if (json && json.success !== false && json.country_code) {
        const code = String(json.country_code || '').trim().toUpperCase() || 'UNKNOWN';
        const info: GeoIpInfo = {
          countryCode: code,
          countryName: resolveCountryNameKo(code, typeof json.country === 'string' ? json.country : ''),
          region: typeof json.region === 'string' ? json.region.trim() : '',
          city: typeof json.city === 'string' ? json.city.trim() : '',
          isp: typeof json.connection?.isp === 'string' ? json.connection.isp.trim() : '',
          org: typeof json.connection?.org === 'string' ? json.connection.org.trim() : '',
          domain: typeof json.connection?.domain === 'string' ? json.connection.domain.trim() : '',
          expiresAt: Date.now() + GEO_CACHE_TTL_MS,
        };

        if (cache.size >= GEO_CACHE_MAX_SIZE) {
          const oldestKey = cache.keys().next().value;
          if (oldestKey) cache.delete(oldestKey);
        }
        cache.set(ip, info);
        return info;
      }
    }
  } catch {
    // fallback below
  } finally {
    clearTimeout(timer);
  }

  // Secondary GeoIP fallback (get.geojs.io)
  const fallbackController = new AbortController();
  const fallbackTimer = setTimeout(() => fallbackController.abort(), 1800);
  try {
    const fbRes = await fetch(`https://get.geojs.io/v1/ip/geo/${encodeURIComponent(ip)}.json`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: fallbackController.signal,
    });
    if (!fbRes.ok) return null;
    const fbJson = (await fbRes.json()) as Record<string, any>;
    const code = String(fbJson?.country_code || '').trim().toUpperCase();
    if (!code) return null;
    const orgText = typeof fbJson.organization_name === 'string' ? fbJson.organization_name.trim() : '';
    const info: GeoIpInfo = {
      countryCode: code,
      countryName: resolveCountryNameKo(code, typeof fbJson.country === 'string' ? fbJson.country : ''),
      region: typeof fbJson.region === 'string' ? fbJson.region.trim() : '',
      city: typeof fbJson.city === 'string' ? fbJson.city.trim() : '',
      isp: orgText,
      org: orgText,
      domain: '',
      expiresAt: Date.now() + GEO_CACHE_TTL_MS,
    };
    if (cache.size >= GEO_CACHE_MAX_SIZE) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }
    cache.set(ip, info);
    return info;
  } catch {
    return null;
  } finally {
    clearTimeout(fallbackTimer);
  }
};

const parseDeviceAndBrowser = (ua: string): { deviceType: string; browserName: string } => {
  const lower = ua.toLowerCase();
  const isTablet = /ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua);
  const isMobile = !isTablet && /iphone|ipod|android|blackberry|iemobile|opera mini|mobile/i.test(ua);
  const deviceType = isTablet ? '태블릿' : isMobile ? '모바일' : 'PC';

  let browserName = '기타 브라우저';
  if (/kakaotalk/i.test(ua)) browserName = '카카오톡 인앱';
  else if (/naver/i.test(ua)) browserName = '네이버 앱';
  else if (/whale/i.test(ua)) browserName = '웨일';
  else if (/samsungbrowser/i.test(ua)) browserName = '삼성 인터넷';
  else if (/edg\//i.test(ua)) browserName = 'Edge';
  else if (/firefox|fxios/i.test(ua)) browserName = 'Firefox';
  else if (/crios|chrome/i.test(ua) && !/edg\//i.test(ua)) browserName = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browserName = 'Safari';

  let osLabel = '';
  if (/iphone|ipad|ipod/i.test(ua)) osLabel = 'iOS';
  else if (lower.includes('android')) osLabel = 'Android';
  else if (lower.includes('windows')) osLabel = 'Windows';
  else if (lower.includes('mac os') || lower.includes('macintosh')) osLabel = 'macOS';
  else if (lower.includes('linux')) osLabel = 'Linux';

  return {
    deviceType,
    browserName: osLabel ? `${browserName} (${osLabel})` : browserName,
  };
};

const getMemoryStore = (today: string): DailyMemoryStore => {
  const g = globalThis as Record<string, any>;
  const existing = g[MEMORY_STORE_KEY] as DailyMemoryStore | undefined;
  if (!existing || existing.date !== today) {
    // 하루가 지나면 메모리 기록도 즉시 초기화
    const fresh: DailyMemoryStore = {
      date: today,
      byIp: new Map<string, DailyVisitorLogEntry>(),
    };
    g[MEMORY_STORE_KEY] = fresh;
    return fresh;
  }
  return existing;
};

const getAdminExclusionStore = (today: string): DailyAdminExclusionStore => {
  const g = globalThis as Record<string, any>;
  const existing = g[ADMIN_EXCLUSION_STORE_KEY] as DailyAdminExclusionStore | undefined;
  if (!existing || existing.date !== today) {
    const fresh: DailyAdminExclusionStore = {
      date: today,
      ips: new Set<string>(),
      visitorIds: new Set<string>(),
    };
    g[ADMIN_EXCLUSION_STORE_KEY] = fresh;
    return fresh;
  }
  return existing;
};

const markAndPurgeAdminVisitorInMemory = (today: string, ip?: string, visitorId?: string): void => {
  const exclusion = getAdminExclusionStore(today);
  const cleanIp = String(ip || '').trim();
  const cleanVid = String(visitorId || '').trim();
  if (cleanIp) exclusion.ips.add(cleanIp);
  if (cleanVid) exclusion.visitorIds.add(cleanVid);

  const memory = getMemoryStore(today);
  if (cleanIp) {
    memory.byIp.delete(cleanIp);
  }
  if (cleanVid) {
    for (const [entryIp, entry] of memory.byIp.entries()) {
      if (entry.visitorId === cleanVid) {
        memory.byIp.delete(entryIp);
      }
    }
  }
};

const isAdminExcludedInMemory = (today: string, ip?: string, visitorId?: string): boolean => {
  const exclusion = getAdminExclusionStore(today);
  const cleanIp = String(ip || '').trim();
  const cleanVid = String(visitorId || '').trim();
  if (cleanIp && exclusion.ips.has(cleanIp)) return true;
  if (cleanVid && exclusion.visitorIds.has(cleanVid)) return true;
  return false;
};

const upsertMemoryVisitorLog = (entry: Omit<DailyVisitorLogEntry, 'visitCount' | 'firstSeenAt' | 'lastSeenAt'>) => {
  const store = getMemoryStore(entry.visitDate);
  const nowIso = new Date().toISOString();
  const prev = store.byIp.get(entry.ip);
  if (prev) {
    store.byIp.set(entry.ip, {
      ...prev,
      countryCode: entry.countryCode !== 'UNKNOWN' ? entry.countryCode : prev.countryCode,
      countryName: entry.countryName !== '알 수 없음' ? entry.countryName : prev.countryName,
      region: entry.region || prev.region,
      city: entry.city || prev.city,
      isp: entry.isp || prev.isp,
      deviceType: entry.deviceType || prev.deviceType,
      browserName: entry.browserName || prev.browserName,
      visitorId: entry.visitorId || prev.visitorId,
      visitCount: prev.visitCount + 1,
      lastSeenAt: nowIso,
    });
  } else {
    store.byIp.set(entry.ip, {
      ...entry,
      visitCount: 1,
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
    });
  }
};

const getServerSupabaseConfig = () => {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  return { url, serviceKey, anonKey };
};

const safeDecodeHeaderText = (val: string): string => {
  if (!val) return '';
  try {
    return decodeURIComponent(val).trim();
  } catch {
    return val.trim();
  }
};

export async function recordRealVisitorVisit(params: {
  headers: IncomingHttpHeaders;
  remoteAddress?: string;
  visitorId?: string;
  isAdminHint?: boolean;
}): Promise<{
  success: boolean;
  recorded: boolean;
  isBot: boolean;
  isAdmin?: boolean;
  botReason?: string;
  visitDate: string;
  savedToCloud: boolean;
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
}> {
  const today = getKstDateString();
  const ua = getHeaderValue(params.headers, 'user-agent');
  const clientIp = extractClientIp(params.headers, params.remoteAddress);
  const cleanVisitorId = String(params.visitorId || '').trim().slice(0, 128);
  const callerToken = extractAdminTokenFromHeaders(params.headers);

  if (params.isAdminHint || Boolean(callerToken) || isAdminExcludedInMemory(today, clientIp, cleanVisitorId)) {
    return {
      success: true,
      recorded: false,
      isBot: false,
      isAdmin: true,
      visitDate: today,
      savedToCloud: false,
    };
  }

  if (isBotUserAgent(ua)) {
    return { success: true, recorded: false, isBot: true, botReason: 'BOT_USER_AGENT', visitDate: today, savedToCloud: false };
  }

  if (!clientIp) {
    return { success: true, recorded: false, isBot: true, botReason: 'MISSING_IP', visitDate: today, savedToCloud: false };
  }

  if (isKnownCrawlerIpPrefix(clientIp)) {
    return { success: true, recorded: false, isBot: true, botReason: 'KNOWN_CRAWLER_IP', visitDate: today, savedToCloud: false };
  }

  const isPtrBot = await checkBotReverseDns(clientIp);
  if (isPtrBot) {
    return { success: true, recorded: false, isBot: true, botReason: 'BOT_PTR_HOSTNAME', visitDate: today, savedToCloud: false };
  }

  // Edge proxy headers (Vercel / Cloudflare / AppEngine)
  const headerCountryCode = (
    getHeaderValue(params.headers, 'x-vercel-ip-country') ||
    getHeaderValue(params.headers, 'cf-ipcountry') ||
    getHeaderValue(params.headers, 'x-appengine-country')
  ).toUpperCase();
  const headerRegion = safeDecodeHeaderText(getHeaderValue(params.headers, 'x-vercel-ip-country-region'));
  const headerCity = safeDecodeHeaderText(getHeaderValue(params.headers, 'x-vercel-ip-city'));

  let countryCode = headerCountryCode && headerCountryCode !== 'XX' ? headerCountryCode : '';
  let countryName = countryCode ? resolveCountryNameKo(countryCode) : '';
  let region = headerRegion;
  let city = headerCity;
  let isp = '';

  if (isPublicIp(clientIp)) {
    const geo = await lookupGeoIp(clientIp);
    if (geo) {
      const orgSummary = `${geo.isp} ${geo.org} ${geo.domain}`.trim();
      // Allow Apple iCloud Private Relay or Cloudflare WARP real users, block hosting/VPS scraper bots
      if (orgSummary && DATACENTER_BOT_ORG_REGEX.test(orgSummary) && !/icloud|private relay/i.test(orgSummary)) {
        return {
          success: true,
          recorded: false,
          isBot: true,
          botReason: 'DATACENTER_BOT_IP',
          visitDate: today,
          savedToCloud: false,
        };
      }
      if (!countryCode || countryCode === 'UNKNOWN') {
        countryCode = geo.countryCode;
        countryName = geo.countryName;
      }
      if (!region) region = geo.region;
      if (!city) city = geo.city;
      isp = geo.isp || geo.org || '';
    }
  } else {
    countryCode = 'LOCAL';
    countryName = '로컬 접속';
    region = 'DEV';
    city = 'Localhost';
    isp = 'Local Network';
  }

  if (!countryCode) countryCode = 'UNKNOWN';
  if (!countryName) countryName = resolveCountryNameKo(countryCode);

  const { deviceType, browserName } = parseDeviceAndBrowser(ua);

  upsertMemoryVisitorLog({
    visitDate: today,
    ip: clientIp,
    countryCode,
    countryName,
    region,
    city,
    isp,
    deviceType,
    browserName,
    visitorId: cleanVisitorId,
  });

  // Persist to Supabase when configured on server
  let savedToCloud = false;
  const { url, serviceKey, anonKey } = getServerSupabaseConfig();
  const writeKey = serviceKey || anonKey;
  if (url && writeKey && url.startsWith('https://')) {
    try {
      const supabase = createClient(url, writeKey, {
        auth: { persistSession: false },
      });

      const { data: rpcRes, error: rpcErr } = await supabase.rpc('record_daily_visitor_log', {
        p_visit_date: today,
        p_ip_address: clientIp,
        p_country_code: countryCode,
        p_country_name: countryName,
        p_region: region,
        p_city: city,
        p_isp: isp,
        p_device_type: deviceType,
        p_browser_name: browserName,
        p_visitor_id: cleanVisitorId,
      });

      if (!rpcErr && rpcRes?.success !== false) {
        savedToCloud = true;
      } else {
        // Fallback: store once per day per IP in existing inquiries table before new SQL is run
        const nowIso = new Date().toISOString();
        if (serviceKey) {
          const { data: existingRows } = await supabase
            .from('inquiries')
            .select('id, data')
            .contains('data', { type: '__visitor_ip_log__', visitDate: today, ip: clientIp })
            .limit(1);

          if (existingRows && existingRows.length > 0) {
            const row = existingRows[0];
            const prevData = (row.data || {}) as Record<string, any>;
            await supabase
              .from('inquiries')
              .update({
                data: {
                  ...prevData,
                  countryCode: countryCode !== 'UNKNOWN' ? countryCode : prevData.countryCode,
                  countryName: countryName !== '알 수 없음' ? countryName : prevData.countryName,
                  region: region || prevData.region || '',
                  city: city || prevData.city || '',
                  isp: isp || prevData.isp || '',
                  deviceType: deviceType || prevData.deviceType || 'PC',
                  browserName: browserName || prevData.browserName || '',
                  visitCount: (Number(prevData.visitCount) || 1) + 1,
                  lastSeenAt: nowIso,
                },
              })
              .eq('id', row.id);
            savedToCloud = true;
          } else {
            const { error: insertErr } = await supabase.from('inquiries').insert([
              {
                data: {
                  type: '__visitor_ip_log__',
                  visitDate: today,
                  ip: clientIp,
                  countryCode,
                  countryName,
                  region,
                  city,
                  isp,
                  deviceType,
                  browserName,
                  visitorId: cleanVisitorId,
                  visitCount: 1,
                  firstSeenAt: nowIso,
                  lastSeenAt: nowIso,
                },
                created_at: nowIso,
              },
            ]);
            if (!insertErr) savedToCloud = true;
          }
        } else {
          const { error: insertErr } = await supabase.from('inquiries').insert([
            {
              data: {
                type: '__visitor_ip_log__',
                visitDate: today,
                ip: clientIp,
                countryCode,
                countryName,
                region,
                city,
                isp,
                deviceType,
                browserName,
                visitorId: cleanVisitorId,
                visitCount: 1,
                firstSeenAt: nowIso,
                lastSeenAt: nowIso,
              },
              created_at: nowIso,
            },
          ]);
          if (!insertErr) savedToCloud = true;
        }
      }
    } catch (err) {
      console.warn('[visitorTrackerService] Supabase record failed:', err);
    }
  }

  return {
    success: true,
    recorded: true,
    isBot: false,
    visitDate: today,
    savedToCloud,
    visitor: {
      ip: clientIp,
      countryCode,
      countryName,
      region,
      city,
      isp,
      deviceType,
      browserName,
    },
  };
}

const sha256HexServer = (value: string): string =>
  crypto.createHash('sha256').update(value, 'utf8').digest('hex');

const timingSafeEqualStrings = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

export const extractAdminTokenFromHeaders = (headers: IncomingHttpHeaders): string => {
  const xKey = getHeaderValue(headers, 'x-mango-admin-key');
  if (xKey) return xKey;
  const auth = getHeaderValue(headers, 'authorization');
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
};

const mergeDailyLogEntries = (lists: DailyVisitorLogEntry[][]): DailyVisitorLogEntry[] => {
  const byIp = new Map<string, DailyVisitorLogEntry>();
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

const filterExcludedAdminLogs = (
  today: string,
  entries: DailyVisitorLogEntry[],
  currentAdminIp?: string
): DailyVisitorLogEntry[] => {
  return entries.filter((item) => {
    if (!item?.ip) return false;
    if (currentAdminIp && item.ip === currentAdminIp) return false;
    if (isAdminExcludedInMemory(today, item.ip, item.visitorId)) return false;
    return true;
  });
};

const purgeAdminVisitorFromSupabase = async (params: {
  supabase: ReturnType<typeof createClient<any, any, any>>;
  today: string;
  ip: string;
  visitorId: string;
  useServiceKey: boolean;
}): Promise<{ deletedVisitorsTable: boolean; deletedLogs: boolean }> => {
  const { supabase, today, ip, visitorId, useServiceKey } = params;
  let deletedVisitorsTable = false;
  let deletedLogs = false;

  try {
    const { data: rpcRes, error: rpcErr } = await supabase.rpc('exclude_admin_visitor', {
      p_visit_date: today,
      p_ip_address: ip,
      p_visitor_id: visitorId,
    });
    if (!rpcErr && rpcRes?.success !== false) {
      deletedVisitorsTable = true;
      deletedLogs = true;
    }
  } catch {
    // fallback below
  }

  if (!deletedVisitorsTable && visitorId) {
    try {
      const { error } = await supabase
        .from('site_visitors')
        .delete()
        .eq('visit_date', today)
        .eq('visitor_id', visitorId);
      if (!error) deletedVisitorsTable = true;
    } catch {
      // ignore
    }
  }

  if (!deletedLogs || useServiceKey) {
    if (ip) {
      try {
        const { error } = await supabase
          .from('site_visitor_daily_logs')
          .delete()
          .eq('visit_date', today)
          .eq('ip_address', ip);
        if (!error) deletedLogs = true;
      } catch {
        // ignore
      }
    }
    if (visitorId) {
      try {
        const { error } = await supabase
          .from('site_visitor_daily_logs')
          .delete()
          .eq('visit_date', today)
          .eq('visitor_id', visitorId);
        if (!error) deletedLogs = true;
      } catch {
        // ignore
      }
    }
  }

  // Fallback inquiries cleanup (__visitor_ping__ / __visitor_ip_log__)
  try {
    const { data: pingRows } = await supabase
      .from('inquiries')
      .select('id, data')
      .contains('data', { type: '__visitor_ping__', visitDate: today })
      .limit(500);
    if (Array.isArray(pingRows) && visitorId) {
      const idsToDelete = pingRows
        .filter((r: any) => String(r?.data?.visitorId || '').trim() === visitorId)
        .map((r: any) => r.id);
      if (idsToDelete.length > 0) {
        await supabase.from('inquiries').delete().in('id', idsToDelete);
        deletedVisitorsTable = true;
      }
    }
  } catch {
    // ignore
  }

  try {
    const { data: ipRows } = await supabase
      .from('inquiries')
      .select('id, data')
      .contains('data', { type: '__visitor_ip_log__', visitDate: today })
      .limit(500);
    if (Array.isArray(ipRows)) {
      const idsToDelete = ipRows
        .filter((r: any) => {
          const d = r?.data || {};
          return (ip && d.ip === ip) || (visitorId && String(d.visitorId || '').trim() === visitorId);
        })
        .map((r: any) => r.id);
      if (idsToDelete.length > 0) {
        await supabase.from('inquiries').delete().in('id', idsToDelete);
        deletedLogs = true;
      }
    }
  } catch {
    // ignore
  }

  return { deletedVisitorsTable, deletedLogs };
};

export async function excludeAdminVisitorAuthorized(params: {
  headers: IncomingHttpHeaders;
  remoteAddress?: string;
  visitorId?: string;
}): Promise<{
  statusCode: number;
  success: boolean;
  visitDate: string;
  currentAdminIp: string;
  deletedVisitorsTable: boolean;
  deletedLogs: boolean;
}> {
  const today = getKstDateString();
  const currentAdminIp = extractClientIp(params.headers, params.remoteAddress);
  const cleanVisitorId = String(params.visitorId || '').trim().slice(0, 128);
  const callerToken = extractAdminTokenFromHeaders(params.headers);

  if (!callerToken) {
    return {
      statusCode: 401,
      success: false,
      visitDate: today,
      currentAdminIp,
      deletedVisitorsTable: false,
      deletedLogs: false,
    };
  }

  const envAdminPassword = (process.env.VITE_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '').trim();
  const envVerified = Boolean(
    envAdminPassword && timingSafeEqualStrings(callerToken, sha256HexServer(`mango-admin-api:${envAdminPassword}`))
  );

  const { url, serviceKey, anonKey } = getServerSupabaseConfig();
  let dbVerified = false;
  let deletedVisitorsTable = false;
  let deletedLogs = false;

  if (url && (serviceKey || anonKey) && url.startsWith('https://')) {
    try {
      const useServiceKey = envVerified && Boolean(serviceKey);
      const clientKey = useServiceKey ? serviceKey : anonKey || serviceKey;
      const supabase = createClient(url, clientKey, {
        auth: { persistSession: false },
        global: useServiceKey
          ? undefined
          : {
              headers: {
                'x-mango-admin-key': callerToken,
              },
            },
      });

      if (!useServiceKey) {
        const { data: isAdminAllowed } = await supabase.rpc('is_mango_admin');
        dbVerified = isAdminAllowed === true;
      }

      if (envVerified || dbVerified) {
        markAndPurgeAdminVisitorInMemory(today, currentAdminIp, cleanVisitorId);
        const purgeRes = await purgeAdminVisitorFromSupabase({
          supabase,
          today,
          ip: currentAdminIp,
          visitorId: cleanVisitorId,
          useServiceKey,
        });
        deletedVisitorsTable = purgeRes.deletedVisitorsTable;
        deletedLogs = purgeRes.deletedLogs;
      }
    } catch (err) {
      console.warn('[visitorTrackerService] excludeAdminVisitorAuthorized failed:', err);
    }
  } else if (envVerified) {
    markAndPurgeAdminVisitorInMemory(today, currentAdminIp, cleanVisitorId);
  }

  if (!envVerified && !dbVerified) {
    return {
      statusCode: 401,
      success: false,
      visitDate: today,
      currentAdminIp,
      deletedVisitorsTable: false,
      deletedLogs: false,
    };
  }

  return {
    statusCode: 200,
    success: true,
    visitDate: today,
    currentAdminIp,
    deletedVisitorsTable,
    deletedLogs,
  };
}

export async function fetchDailyVisitorLogsAuthorized(params: {
  headers: IncomingHttpHeaders;
  remoteAddress?: string;
}): Promise<{
  statusCode: number;
  success: boolean;
  visitDate: string;
  currentAdminIp: string;
  logs: DailyVisitorLogEntry[];
  source: 'supabase' | 'supabase-fallback' | 'memory';
  requiresAdminAuth?: boolean;
  error?: string;
}> {
  const today = getKstDateString();
  const currentAdminIp = extractClientIp(params.headers, params.remoteAddress);
  const callerToken = extractAdminTokenFromHeaders(params.headers);

  if (!callerToken) {
    return {
      statusCode: 401,
      success: false,
      visitDate: today,
      currentAdminIp,
      logs: [],
      source: 'memory',
      requiresAdminAuth: true,
      error: '관리자 인증이 필요합니다.',
    };
  }

  const envAdminPassword = (process.env.VITE_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '').trim();
  const envVerified = Boolean(
    envAdminPassword && timingSafeEqualStrings(callerToken, sha256HexServer(`mango-admin-api:${envAdminPassword}`))
  );

  const { url, serviceKey, anonKey } = getServerSupabaseConfig();

  if (url && (serviceKey || anonKey) && url.startsWith('https://')) {
    try {
      // If env password verified, we can use serviceKey (or anonKey + callerToken);
      // otherwise forward caller's x-mango-admin-key so Supabase is_mango_admin() enforces auth!
      const useServiceKey = envVerified && Boolean(serviceKey);
      const clientKey = useServiceKey ? serviceKey : anonKey || serviceKey;
      const supabase = createClient(url, clientKey, {
        auth: { persistSession: false },
        global: useServiceKey
          ? undefined
          : {
              headers: {
                'x-mango-admin-key': callerToken,
              },
            },
      });

      const { data: rpcData, error: rpcError } = await supabase.rpc('get_daily_visitor_logs', {
        p_today: today,
      });

      if (!rpcError && rpcData) {
        markAndPurgeAdminVisitorInMemory(today, currentAdminIp, '');
        const memoryLogs = Array.from(getMemoryStore(today).byIp.values());
        const cloudLogs = Array.isArray(rpcData.logs) ? (rpcData.logs as DailyVisitorLogEntry[]) : [];
        const filtered = filterExcludedAdminLogs(
          today,
          mergeDailyLogEntries([cloudLogs, memoryLogs]),
          currentAdminIp
        );
        if (currentAdminIp && cloudLogs.some((item) => item?.ip === currentAdminIp)) {
          void purgeAdminVisitorFromSupabase({
            supabase,
            today,
            ip: currentAdminIp,
            visitorId: '',
            useServiceKey,
          });
        }
        return {
          statusCode: 200,
          success: true,
          visitDate: String(rpcData.visitDate || today),
          currentAdminIp,
          logs: filtered,
          source: 'supabase',
        };
      }

      const rpcMsg = String(rpcError?.message || '');
      const rpcCode = String(rpcError?.code || '');
      if (rpcCode === '42501' || rpcMsg.toLowerCase().includes('admin authentication')) {
        if (!envVerified) {
          return {
            statusCode: 401,
            success: false,
            visitDate: today,
            currentAdminIp,
            logs: [],
            source: 'supabase',
            requiresAdminAuth: true,
            error: '관리자 인증 토큰이 유효하지 않습니다. 다시 로그인해 주세요.',
          };
        }
      }

      // Fallback: read today's rows from inquiries (__visitor_ip_log__) if new SQL hasn't been executed yet
      const { data: rows, error: rowsErr } = await supabase
        .from('inquiries')
        .select('id, data, created_at')
        .contains('data', { type: '__visitor_ip_log__', visitDate: today })
        .order('id', { ascending: false })
        .limit(2000);

      if (rowsErr) {
        if (String(rowsErr.code || '') === '42501' && !envVerified) {
          return {
            statusCode: 401,
            success: false,
            visitDate: today,
            currentAdminIp,
            logs: [],
            source: 'supabase-fallback',
            requiresAdminAuth: true,
            error: '관리자 인증 후 방문자 IP 내역을 조회할 수 있습니다.',
          };
        }
      } else if (Array.isArray(rows)) {
        // PostgreSQL RLS SELECT returns 0 rows instead of 42501 when is_mango_admin() is false
        if (rows.length === 0 && !useServiceKey) {
          const { data: isAdminAllowed } = await supabase.rpc('is_mango_admin');
          if (isAdminAllowed === false && !envVerified) {
            return {
              statusCode: 401,
              success: false,
              visitDate: today,
              currentAdminIp,
              logs: [],
              source: 'supabase-fallback',
              requiresAdminAuth: true,
              error: 'Supabase 관리자 인증(set_mango_admin_password)이 환경변수와 일치하지 않아 조회할 수 없습니다.',
            };
          }
        }

        markAndPurgeAdminVisitorInMemory(today, currentAdminIp, '');
        const memoryLogs = Array.from(getMemoryStore(today).byIp.values());
        const todayRows: DailyVisitorLogEntry[] = [];
        const adminRowIds: number[] = [];
        for (const r of rows as Array<{ id: number; data?: any; created_at?: string }>) {
          const d = r.data || {};
          const rowDate = typeof d.visitDate === 'string' ? d.visitDate : '';
          if (rowDate !== today || !d.ip) continue;
          const rowIp = String(d.ip);
          const rowVid = typeof d.visitorId === 'string' ? d.visitorId : '';
          if (rowIp === currentAdminIp || isAdminExcludedInMemory(today, rowIp, rowVid)) {
            adminRowIds.push(r.id);
            continue;
          }
          todayRows.push({
            visitDate: today,
            ip: rowIp,
            countryCode: String(d.countryCode || 'UNKNOWN'),
            countryName: String(d.countryName || resolveCountryNameKo(d.countryCode)),
            region: String(d.region || ''),
            city: String(d.city || ''),
            isp: String(d.isp || ''),
            deviceType: String(d.deviceType || 'PC'),
            browserName: String(d.browserName || ''),
            visitorId: rowVid,
            visitCount: Number(d.visitCount) || 1,
            firstSeenAt: String(d.firstSeenAt || r.created_at || new Date().toISOString()),
            lastSeenAt: String(d.lastSeenAt || r.created_at || new Date().toISOString()),
          });
        }

        // Background cleanup of expired IP logs and current admin IP logs
        void (async () => {
          try {
            if (adminRowIds.length > 0) {
              await supabase.from('inquiries').delete().in('id', adminRowIds);
            }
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

        return {
          statusCode: 200,
          success: true,
          visitDate: today,
          currentAdminIp,
          logs: filterExcludedAdminLogs(today, mergeDailyLogEntries([todayRows, memoryLogs]), currentAdminIp),
          source: 'supabase-fallback',
        };
      }
    } catch (err) {
      console.warn('[visitorTrackerService] Supabase fetch failed:', err);
    }
  }

  if (!envVerified) {
    return {
      statusCode: 401,
      success: false,
      visitDate: today,
      currentAdminIp,
      logs: [],
      source: 'memory',
      requiresAdminAuth: true,
      error: '관리자 인증이 확인되지 않았습니다.',
    };
  }

  markAndPurgeAdminVisitorInMemory(today, currentAdminIp, '');
  const memoryLogs = Array.from(getMemoryStore(today).byIp.values());

  return {
    statusCode: 200,
    success: true,
    visitDate: today,
    currentAdminIp,
    logs: filterExcludedAdminLogs(today, mergeDailyLogEntries([memoryLogs]), currentAdminIp),
    source: 'memory',
  };
}
