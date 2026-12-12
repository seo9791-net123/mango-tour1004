import crypto from 'node:crypto';
import net from 'node:net';
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from 'node:http';
import { createClient } from '@supabase/supabase-js';

interface VercelLikeResponse extends ServerResponse {
  status?: (statusCode: number) => VercelLikeResponse;
  json?: (body: unknown) => VercelLikeResponse | void;
}

interface DailyVisitorLogEntry {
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

interface DailyMemoryStore {
  date: string;
  byIp: Map<string, DailyVisitorLogEntry>;
}

const MEMORY_STORE_KEY = '__MANGO_DAILY_VISITOR_LOG_STORE__';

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

const getKstDateString = (date: Date = new Date()): string => {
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

const resolveCountryNameKo = (rawCode?: string, fallbackEnglish?: string): string => {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return fallbackEnglish || '알 수 없음';
  if (COUNTRY_NAME_KO_MAP[code]) return COUNTRY_NAME_KO_MAP[code];
  if (/^[A-Z]{2}$/.test(code)) {
    try {
      const displayNames = new Intl.DisplayNames(['ko'], { type: 'region' });
      const localized = displayNames.of(code);
      if (localized && localized !== code) return localized;
    } catch {
      // ignore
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
  if (candidate.startsWith('[')) {
    const endBracket = candidate.indexOf(']');
    if (endBracket > 0) candidate = candidate.slice(1, endBracket);
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    candidate = candidate.split(':')[0];
  }
  if (candidate.toLowerCase().startsWith('::ffff:')) {
    candidate = candidate.slice(7);
  }
  return net.isIP(candidate) !== 0 ? candidate : '';
};

const isPublicIp = (ip: string): boolean => {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a >= 224) return false;
    return true;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return false;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return false;
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return false;
    if (lower.startsWith('ff')) return false;
    return true;
  }
  return false;
};

const extractClientIp = (headers: IncomingHttpHeaders, remoteAddress?: string): string => {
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
  return candidates.find((ip) => isPublicIp(ip)) || candidates[0] || '';
};

const sha256HexServer = (value: string): string =>
  crypto.createHash('sha256').update(value, 'utf8').digest('hex');

const timingSafeEqualStrings = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const extractAdminTokenFromHeaders = (headers: IncomingHttpHeaders): string => {
  const xKey = getHeaderValue(headers, 'x-mango-admin-key');
  if (xKey) return xKey;
  const auth = getHeaderValue(headers, 'authorization');
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return '';
};

const getMemoryStore = (today: string): DailyMemoryStore => {
  const g = globalThis as Record<string, any>;
  const existing = g[MEMORY_STORE_KEY] as DailyMemoryStore | undefined;
  if (!existing || existing.date !== today) {
    const fresh: DailyMemoryStore = {
      date: today,
      byIp: new Map<string, DailyVisitorLogEntry>(),
    };
    g[MEMORY_STORE_KEY] = fresh;
    return fresh;
  }
  return existing;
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

const sendJson = (res: VercelLikeResponse, statusCode: number, payload: unknown) => {
  if (typeof res.status === 'function') {
    const withStatus = res.status(statusCode);
    if (typeof withStatus?.json === 'function') {
      withStatus.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
};

export default async function handler(req: IncomingMessage, res: VercelLikeResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    sendJson(res, 405, { success: false, error: 'Method Not Allowed' });
    return;
  }

  try {
    const today = getKstDateString();
    const currentAdminIp = extractClientIp(req.headers, req.socket?.remoteAddress);
    const callerToken = extractAdminTokenFromHeaders(req.headers);

    if (!callerToken) {
      sendJson(res, 401, {
        success: false,
        visitDate: today,
        currentAdminIp,
        logs: [],
        source: 'memory',
        requiresAdminAuth: true,
        error: '관리자 인증이 필요합니다.',
      });
      return;
    }

    const envAdminPassword = (process.env.VITE_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '').trim();
    const envVerified = Boolean(
      envAdminPassword && timingSafeEqualStrings(callerToken, sha256HexServer(`mango-admin-api:${envAdminPassword}`))
    );

    const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
    const memoryLogs = Array.from(getMemoryStore(today).byIp.values());

    if (supabaseUrl && (serviceKey || anonKey) && supabaseUrl.startsWith('https://')) {
      try {
        const useServiceKey = envVerified && Boolean(serviceKey);
        const clientKey = useServiceKey ? serviceKey : anonKey || serviceKey;
        const supabase = createClient(supabaseUrl, clientKey, {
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
          const cloudLogs = Array.isArray(rpcData.logs) ? (rpcData.logs as DailyVisitorLogEntry[]) : [];
          sendJson(res, 200, {
            success: true,
            visitDate: String(rpcData.visitDate || today),
            currentAdminIp,
            logs: mergeDailyLogEntries([cloudLogs, memoryLogs]),
            source: 'supabase',
          });
          return;
        }

        const rpcMsg = String(rpcError?.message || '');
        const rpcCode = String(rpcError?.code || '');
        if ((rpcCode === '42501' || rpcMsg.toLowerCase().includes('admin authentication')) && !envVerified) {
          sendJson(res, 401, {
            success: false,
            visitDate: today,
            currentAdminIp,
            logs: [],
            source: 'supabase',
            requiresAdminAuth: true,
            error: '관리자 인증 토큰이 유효하지 않습니다. 다시 로그인해 주세요.',
          });
          return;
        }

        const { data: rows, error: rowsErr } = await supabase
          .from('inquiries')
          .select('id, data, created_at')
          .contains('data', { type: '__visitor_ip_log__', visitDate: today })
          .order('id', { ascending: false })
          .limit(2000);

        if (rowsErr) {
          if (String(rowsErr.code || '') === '42501' && !envVerified) {
            sendJson(res, 401, {
              success: false,
              visitDate: today,
              currentAdminIp,
              logs: [],
              source: 'supabase-fallback',
              requiresAdminAuth: true,
              error: '관리자 인증 후 방문자 IP 내역을 조회할 수 있습니다.',
            });
            return;
          }
        } else if (Array.isArray(rows)) {
          if (rows.length === 0 && !useServiceKey) {
            const { data: isAdminAllowed } = await supabase.rpc('is_mango_admin');
            if (isAdminAllowed === false && !envVerified) {
              sendJson(res, 401, {
                success: false,
                visitDate: today,
                currentAdminIp,
                logs: [],
                source: 'supabase-fallback',
                requiresAdminAuth: true,
                error: 'Supabase 관리자 인증(set_mango_admin_password)이 환경변수와 일치하지 않아 조회할 수 없습니다.',
              });
              return;
            }
          }

          const todayRows: DailyVisitorLogEntry[] = [];
          for (const r of rows as Array<{ id: number; data?: any; created_at?: string }>) {
            const d = r.data || {};
            const rowDate = typeof d.visitDate === 'string' ? d.visitDate : '';
            if (rowDate !== today || !d.ip) continue;
            todayRows.push({
              visitDate: today,
              ip: String(d.ip),
              countryCode: String(d.countryCode || 'UNKNOWN'),
              countryName: String(d.countryName || resolveCountryNameKo(d.countryCode)),
              region: String(d.region || ''),
              city: String(d.city || ''),
              isp: String(d.isp || ''),
              deviceType: String(d.deviceType || 'PC'),
              browserName: String(d.browserName || ''),
              visitorId: typeof d.visitorId === 'string' ? d.visitorId : '',
              visitCount: Number(d.visitCount) || 1,
              firstSeenAt: String(d.firstSeenAt || r.created_at || new Date().toISOString()),
              lastSeenAt: String(d.lastSeenAt || r.created_at || new Date().toISOString()),
            });
          }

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
              // ignore cleanup
            }
          })();

          sendJson(res, 200, {
            success: true,
            visitDate: today,
            currentAdminIp,
            logs: mergeDailyLogEntries([todayRows, memoryLogs]),
            source: 'supabase-fallback',
          });
          return;
        }
      } catch (err) {
        console.warn('[api/visitors/daily] Supabase fetch failed:', err);
      }
    }

    if (!envVerified) {
      sendJson(res, 401, {
        success: false,
        visitDate: today,
        currentAdminIp,
        logs: [],
        source: 'memory',
        requiresAdminAuth: true,
        error: '관리자 인증이 확인되지 않았습니다.',
      });
      return;
    }

    sendJson(res, 200, {
      success: true,
      visitDate: today,
      currentAdminIp,
      logs: mergeDailyLogEntries([memoryLogs]),
      source: 'memory',
    });
  } catch (err: any) {
    console.warn('[api/visitors/daily] error:', err);
    sendJson(res, 500, {
      success: false,
      logs: [],
      error: '일일 방문자 IP/국가 내역을 불러오는 중 오류가 발생했습니다.',
    });
  }
}
