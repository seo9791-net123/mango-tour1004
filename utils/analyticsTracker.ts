import { getAdminSessionToken } from '../services/supabaseClient';
import { getErpSupabaseClient } from './supabaseClient';

export const VISITOR_SESSION_ID_KEY = 'visitor_session_id';
export const VISITOR_REFERRER_KEY = 'visitor_referrer';
const VISITOR_SESSION_COUNTED_DATE_KEY = 'visitor_session_counted_date';
const ERP_VISITOR_STATS_CACHE_KEY = 'mango_erp_visitor_stats_cache_v1';
const LOCAL_VISITOR_STATS_KEY = 'mango_local_visitor_stats_v1';
export const VISITOR_STATS_SYNCED_EVENT = 'mango_visitor_stats_synced';

export interface SyncedVisitorStatsSnapshot {
  todayVisitors: number;
  totalVisitors: number;
  todayDate: string;
  startDate: string;
}

let initSessionPromise: Promise<SyncedVisitorStatsSnapshot | null> | null = null;
let visitorStatsTableMissing = false;
let visitorJourneysTableMissing = false;
let lastTrackedActionKey = '';
let lastTrackedActionAt = 0;

const getKstDate = (date: Date = new Date()): string => {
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

const isMissingTableError = (err: unknown, tableName: string): boolean => {
  const e = err as { code?: string; message?: string } | null;
  const code = String(e?.code || '');
  const msg = String(e?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes(`relation "public.${tableName}" does not exist`) ||
    msg.includes(`could not find the table 'public.${tableName}'`) ||
    msg.includes(`could not find the table '${tableName}'`)
  );
};

const isMissingRpcError = (err: unknown): boolean => {
  const e = err as { code?: string; message?: string } | null;
  const code = String(e?.code || '');
  const msg = String(e?.message || '').toLowerCase();
  return code === 'PGRST202' || code === '42883' || msg.includes('could not find the function');
};

const isBotOrAdminSession = (): boolean => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return true;
  if ((navigator as unknown as { webdriver?: boolean }).webdriver) return true;
  const ua = String(navigator.userAgent || '');
  if (!ua) return true;
  if (
    /bot|crawl|spider|slurp|mediapartners|bingpreview|headless|lighthouse|pingdom|uptime|pagespeed|gtmetrix|facebookexternalhit|kakaotalk-scrap|yeti|naverbot|daumoa|python-requests|curl\/|wget\//i.test(
      ua
    )
  ) {
    return true;
  }

  try {
    if (getAdminSessionToken()) return true;
    const rawUser = localStorage.getItem('mango_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as { role?: string } | null;
      if (parsed?.role === 'admin') return true;
    }
  } catch {
    // ignore storage access issues
  }

  return false;
};

const generateVisitorSessionId = (): string => {
  const numPart = Math.floor(1000 + Math.random() * 9000);
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `V-${numPart}-${randPart}`;
};

export const classifyReferrerSource = (rawReferrer: string): string => {
  const trimmed = (rawReferrer || '').trim();
  if (!trimmed) return '직접 유입';

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    const currentHost =
      typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';

    if ((currentHost && host === currentHost) || host.includes('mangotour.co.kr')) {
      return '직접 유입';
    }
    if (host.includes('blog.naver.com') || host.includes('cafe.naver.com') || host.includes('naver.com')) {
      return '네이버 블로그/검색';
    }
    if (host.includes('google.')) return '구글 검색';
    if (host.includes('kakao') || host.includes('kakaotalk') || host.includes('daum.net')) {
      return '카카오톡';
    }
    if (host.includes('instagram.')) return '인스타그램';
    if (host.includes('youtube.') || host.includes('youtu.be')) return '유튜브';
    if (host.includes('facebook.') || host.includes('fb.')) return '페이스북';
    if (host.includes('bing.com')) return '빙 검색';
    return host;
  } catch {
    return '외부 유입';
  }
};

export const ensureVisitorSessionContext = (): { sessionId: string; referrer: string } => {
  let sessionId = '';
  let referrer = '';

  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionId = (sessionStorage.getItem(VISITOR_SESSION_ID_KEY) || '').trim();
      referrer = (sessionStorage.getItem(VISITOR_REFERRER_KEY) || '').trim();
    }
  } catch {
    // ignore storage read errors
  }

  if (!sessionId) {
    sessionId = generateVisitorSessionId();
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(VISITOR_SESSION_ID_KEY, sessionId);
      }
    } catch {
      // ignore storage write errors
    }
  }

  if (!referrer) {
    const rawReferrer = typeof document !== 'undefined' ? String(document.referrer || '') : '';
    referrer = classifyReferrerSource(rawReferrer);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(VISITOR_REFERRER_KEY, referrer);
      }
    } catch {
      // ignore storage write errors
    }
  }

  return { sessionId, referrer };
};

const extractRowDate = (row: Record<string, unknown>): string => {
  const raw = row.stat_date ?? row.visit_date ?? row.date ?? '';
  return String(raw).slice(0, 10);
};

const extractRowDailyCount = (row: Record<string, unknown>): number => {
  const raw = row.daily_visitors ?? row.visit_count ?? row.count ?? 0;
  return Math.max(0, Number(raw) || 0);
};

const syncLocalStatsCache = (snapshot: SyncedVisitorStatsSnapshot): void => {
  try {
    localStorage.setItem(ERP_VISITOR_STATS_CACHE_KEY, JSON.stringify(snapshot));

    const rawLocal = localStorage.getItem(LOCAL_VISITOR_STATS_KEY);
    let parsedLocal: { startDate?: string; dailyCounts?: Record<string, number> } = {};
    if (rawLocal) {
      try {
        parsedLocal = JSON.parse(rawLocal) || {};
      } catch {
        parsedLocal = {};
      }
    }
    const dailyCounts: Record<string, number> =
      parsedLocal.dailyCounts && typeof parsedLocal.dailyCounts === 'object'
        ? { ...parsedLocal.dailyCounts }
        : {};
    dailyCounts[snapshot.todayDate] = Math.max(
      Number(dailyCounts[snapshot.todayDate]) || 0,
      snapshot.todayVisitors
    );
    localStorage.setItem(
      LOCAL_VISITOR_STATS_KEY,
      JSON.stringify({
        startDate: snapshot.startDate || parsedLocal.startDate || snapshot.todayDate,
        dailyCounts,
      })
    );

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(VISITOR_STATS_SYNCED_EVENT, { detail: snapshot }));
    }
  } catch {
    // ignore storage/event errors
  }
};

export const fetchSyncedVisitorStats = async (): Promise<SyncedVisitorStatsSnapshot | null> => {
  if (visitorStatsTableMissing) return null;
  const erpSupabase = getErpSupabaseClient();
  if (!erpSupabase) return null;

  const today = getKstDate();
  try {
    const { data, error } = await erpSupabase.from('visitor_stats').select('*');
    if (error) {
      if (isMissingTableError(error, 'visitor_stats')) {
        visitorStatsTableMissing = true;
      }
      return null;
    }

    const rows = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
    let todayVisitors = 0;
    let sumDaily = 0;
    let maxTotal = 0;
    let minDate = '';

    for (const row of rows) {
      const rowDate = extractRowDate(row);
      const daily = extractRowDailyCount(row);
      const storedTotal = Math.max(0, Number(row.total_visitors) || 0);

      sumDaily += daily;
      if (storedTotal > maxTotal) maxTotal = storedTotal;
      if (rowDate === today) {
        todayVisitors = Math.max(todayVisitors, daily);
      }
      if (rowDate && (!minDate || rowDate < minDate)) {
        minDate = rowDate;
      }
    }

    const totalVisitors = Math.max(todayVisitors, sumDaily, maxTotal);
    const snapshot: SyncedVisitorStatsSnapshot = {
      todayVisitors,
      totalVisitors,
      todayDate: today,
      startDate: minDate || today,
    };

    syncLocalStatsCache(snapshot);
    return snapshot;
  } catch {
    return null;
  }
};

/**
 * 세션 첫 접속 시:
 * 1) sessionStorage에 익명 visitor_session_id 및 유입 경로(referrer) 생성
 * 2) Supabase increment_visitor_count RPC 호출로 오늘 방문자 수 +1 집계
 * 3) visitor_stats 테이블의 오늘/전체 방문자 수 합계를 불러와 동기화
 */
export const initVisitorAnalyticsSession = async (): Promise<SyncedVisitorStatsSnapshot | null> => {
  try {
    if (isBotOrAdminSession()) return null;
    if (initSessionPromise) {
      return await initSessionPromise;
    }

    initSessionPromise = (async () => {
      ensureVisitorSessionContext();

      const erpSupabase = getErpSupabaseClient();
      if (!erpSupabase) return null;

      const today = getKstDate();
      let alreadyCountedSession = false;
      try {
        alreadyCountedSession =
          typeof sessionStorage !== 'undefined' &&
          sessionStorage.getItem(VISITOR_SESSION_COUNTED_DATE_KEY) === today;
      } catch {
        alreadyCountedSession = false;
      }

      if (!alreadyCountedSession) {
        let rpcSucceeded = false;
        try {
          const { error: rpcError } = await erpSupabase.rpc('increment_visitor_count');
          if (!rpcError) {
            rpcSucceeded = true;
          } else if (isMissingRpcError(rpcError)) {
            const { error: paramRpcErr } = await erpSupabase.rpc('increment_visitor_count', {
              p_date: today,
            });
            if (!paramRpcErr) {
              rpcSucceeded = true;
            }
          }
        } catch {
          // ignore RPC failure and proceed safely
        }

        if (rpcSucceeded) {
          try {
            if (typeof sessionStorage !== 'undefined') {
              sessionStorage.setItem(VISITOR_SESSION_COUNTED_DATE_KEY, today);
            }
          } catch {
            // ignore storage write error
          }
        }
      }

      return await fetchSyncedVisitorStats();
    })().finally(() => {
      initSessionPromise = null;
    });

    return await initSessionPromise;
  } catch {
    return null;
  }
};

/**
 * 고객 행동 발생 시 visitor_journeys 테이블에 (session_id, referrer, action_type, target_name)을 비동기로 기록합니다.
 */
export const trackVisitorAction = async (
  actionType: string,
  targetName: string
): Promise<void> => {
  try {
    if (isBotOrAdminSession()) return;
    if (visitorJourneysTableMissing) return;

    const cleanActionType = String(actionType || '').trim();
    const cleanTargetName = String(targetName || '').trim();
    if (!cleanActionType || !cleanTargetName) return;

    const nowMs = Date.now();
    const dedupKey = `${cleanActionType}::${cleanTargetName}`;
    if (dedupKey === lastTrackedActionKey && nowMs - lastTrackedActionAt < 1200) {
      return;
    }
    lastTrackedActionKey = dedupKey;
    lastTrackedActionAt = nowMs;

    const { sessionId, referrer } = ensureVisitorSessionContext();
    const erpSupabase = getErpSupabaseClient();
    if (!erpSupabase) return;

    const { error } = await erpSupabase.from('visitor_journeys').insert([
      {
        session_id: sessionId,
        referrer,
        action_type: cleanActionType,
        target_name: cleanTargetName,
      },
    ]);

    if (error && isMissingTableError(error, 'visitor_journeys')) {
      visitorJourneysTableMissing = true;
    }
  } catch {
    // silent fail so UI is never affected
  }
};
