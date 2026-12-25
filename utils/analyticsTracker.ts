import { createClient, SupabaseClient } from '@supabase/supabase-js';

// ERP 전용 독립 Supabase 클라이언트 (기존 홈페이지 DB 설정과 완전 분리)
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
const erpSupabaseUrl =
  (env?.VITE_ERP_SUPABASE_URL || '').trim() || 'https://pmadzvwquvguplghsona.supabase.co';
const erpSupabaseAnonKey = (env?.VITE_ERP_SUPABASE_ANON_KEY || '').trim();

const erpSupabase: SupabaseClient | null =
  erpSupabaseUrl && erpSupabaseAnonKey
    ? createClient(erpSupabaseUrl, erpSupabaseAnonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null;

export const VISITOR_SESSION_ID_KEY = 'visitor_session_id';
export const VISITOR_CODE_KEY = 'visitor_code';
export const VISITOR_REFERRER_KEY = 'visitor_referrer';
export const VISITOR_SOURCE_KEY = 'visitor_source';
const VISITOR_STEP_COUNT_KEY = 'visitor_step_count';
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
let lastTrackedActionKey = '';
let lastTrackedActionAt = 0;
let hasWarnedMissingKey = false;

const getErpClientOrWarn = (): SupabaseClient | null => {
  if (!erpSupabase) {
    if (!hasWarnedMissingKey && typeof console !== 'undefined') {
      hasWarnedMissingKey = true;
      console.warn(
        '[analyticsTracker] VITE_ERP_SUPABASE_ANON_KEY 환경 변수가 비어 있어 ERP Supabase 전송을 건너뜁니다.',
        { erpSupabaseUrl }
      );
    }
    return null;
  }
  return erpSupabase;
};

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

const hasAdminSessionToken = (): boolean => {
  try {
    const fromSession =
      typeof sessionStorage !== 'undefined'
        ? (sessionStorage.getItem('mango_admin_api_token') || '').trim()
        : '';
    const fromLocal =
      typeof localStorage !== 'undefined'
        ? (localStorage.getItem('mango_admin_api_token') || '').trim()
        : '';
    return Boolean(fromSession || fromLocal);
  } catch {
    return false;
  }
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
    if (hasAdminSessionToken()) return true;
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

const generateVisitorCode = (): string => {
  const numPart = Math.floor(1000 + Math.random() * 9000);
  return `V-${numPart}`;
};

const generateVisitorSessionId = (visitorCode: string): string => {
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${visitorCode}-${randPart}`;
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

export const ensureVisitorSessionContext = (): {
  sessionId: string;
  visitorCode: string;
  referrer: string;
  source: string;
} => {
  let visitorCode = '';
  let sessionId = '';
  let referrer = '';
  let source = '';

  try {
    if (typeof sessionStorage !== 'undefined') {
      visitorCode = (sessionStorage.getItem(VISITOR_CODE_KEY) || '').trim();
      sessionId = (sessionStorage.getItem(VISITOR_SESSION_ID_KEY) || '').trim();
      referrer = (sessionStorage.getItem(VISITOR_REFERRER_KEY) || '').trim();
      source = (sessionStorage.getItem(VISITOR_SOURCE_KEY) || '').trim();
    }
  } catch {
    // ignore storage read errors
  }

  if (!visitorCode) {
    visitorCode = sessionId && /^V-\d{4}/.test(sessionId) ? sessionId.slice(0, 6) : generateVisitorCode();
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(VISITOR_CODE_KEY, visitorCode);
      }
    } catch {
      // ignore storage write errors
    }
  }

  if (!sessionId) {
    sessionId = generateVisitorSessionId(visitorCode);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(VISITOR_SESSION_ID_KEY, sessionId);
      }
    } catch {
      // ignore storage write errors
    }
  }

  if (!referrer || !source) {
    const rawReferrer = typeof document !== 'undefined' ? String(document.referrer || '').trim() : '';
    const resolvedReferrer = rawReferrer || '직접 유입';
    const resolvedSource = classifyReferrerSource(rawReferrer);
    if (!referrer) referrer = resolvedReferrer;
    if (!source) source = resolvedSource;

    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(VISITOR_REFERRER_KEY, referrer);
        sessionStorage.setItem(VISITOR_SOURCE_KEY, source);
      }
    } catch {
      // ignore storage write errors
    }
  }

  return { sessionId, visitorCode, referrer, source };
};

const getNextStepLabel = (actionType: string, targetName: string): string => {
  let nextStep = 1;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const current = parseInt(sessionStorage.getItem(VISITOR_STEP_COUNT_KEY) || '0', 10) || 0;
      nextStep = current + 1;
      sessionStorage.setItem(VISITOR_STEP_COUNT_KEY, String(nextStep));
    }
  } catch {
    nextStep = 1;
  }
  return `${nextStep}단계 · ${actionType}: ${targetName}`;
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
  const client = getErpClientOrWarn();
  if (!client) return null;

  const today = getKstDate();
  try {
    const { data, error } = await client
      .from('visitor_stats')
      .select('stat_date, daily_count');

    if (error) {
      console.error('[analyticsTracker] visitor_stats 집계 조회 실패:', error);
      return null;
    }

    const rows = Array.isArray(data)
      ? (data as Array<{ stat_date?: string; daily_count?: number }>)
      : [];

    let todayVisitors = 0;
    let totalVisitors = 0;
    let minDate = '';

    for (const row of rows) {
      const rowDate = String(row.stat_date || '').slice(0, 10);
      const count = Math.max(0, Number(row.daily_count) || 0);
      totalVisitors += count;
      if (rowDate === today) {
        todayVisitors = Math.max(todayVisitors, count);
      }
      if (rowDate && (!minDate || rowDate < minDate)) {
        minDate = rowDate;
      }
    }

    const snapshot: SyncedVisitorStatsSnapshot = {
      todayVisitors,
      totalVisitors: Math.max(todayVisitors, totalVisitors),
      todayDate: today,
      startDate: minDate || today,
    };

    syncLocalStatsCache(snapshot);
    return snapshot;
  } catch (err) {
    console.error('[analyticsTracker] visitor_stats 집계 조회 예외:', err);
    return null;
  }
};

const upsertDailyVisitorStatsCount = async (today: string): Promise<boolean> => {
  const client = getErpClientOrWarn();
  if (!client) return false;

  try {
    const { data: existingRow, error: selectErr } = await client
      .from('visitor_stats')
      .select('stat_date, daily_count')
      .eq('stat_date', today)
      .maybeSingle();

    if (selectErr) {
      console.error('[analyticsTracker] visitor_stats 오늘 날짜 조회 실패:', selectErr);
      return false;
    }

    if (existingRow) {
      const nextDailyCount = Math.max(0, Number(existingRow.daily_count) || 0) + 1;
      const { error: updateErr } = await client
        .from('visitor_stats')
        .update({ daily_count: nextDailyCount })
        .eq('stat_date', today);

      if (updateErr) {
        console.error('[analyticsTracker] visitor_stats daily_count +1 업데이트 실패:', updateErr);
        return false;
      }
      return true;
    }

    const { error: insertErr } = await client
      .from('visitor_stats')
      .insert([{ stat_date: today, daily_count: 1 }]);

    if (insertErr) {
      if (String((insertErr as { code?: string }).code || '') === '23505') {
        const { data: retryRow, error: retrySelectErr } = await client
          .from('visitor_stats')
          .select('stat_date, daily_count')
          .eq('stat_date', today)
          .maybeSingle();

        if (!retrySelectErr && retryRow) {
          const retryCount = Math.max(0, Number(retryRow.daily_count) || 0) + 1;
          const { error: retryUpdateErr } = await client
            .from('visitor_stats')
            .update({ daily_count: retryCount })
            .eq('stat_date', today);

          if (!retryUpdateErr) return true;
          console.error('[analyticsTracker] visitor_stats 재시도 업데이트 실패:', retryUpdateErr);
          return false;
        }
      }
      console.error('[analyticsTracker] visitor_stats 신규 행 삽입 실패:', insertErr);
      return false;
    }

    return true;
  } catch (err) {
    console.error('[analyticsTracker] visitor_stats 업데이트 예외:', err);
    return false;
  }
};

/**
 * 세션 첫 접속 시:
 * 1) sessionStorage에 익명 visitor_session_id, visitor_code, referrer, source 저장
 * 2) 독립 ERP Supabase(VITE_ERP_SUPABASE_URL)의 visitor_stats 테이블(stat_date, daily_count) 업데이트
 * 3) visitor_stats 전체 집계를 동기화
 */
export const initVisitorAnalyticsSession = async (): Promise<SyncedVisitorStatsSnapshot | null> => {
  try {
    if (isBotOrAdminSession()) return null;
    if (initSessionPromise) {
      return await initSessionPromise;
    }

    initSessionPromise = (async () => {
      ensureVisitorSessionContext();

      const client = getErpClientOrWarn();
      if (!client) return null;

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
        const updated = await upsertDailyVisitorStatsCount(today);
        if (updated) {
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
  } catch (err) {
    console.error('[analyticsTracker] 세션 초기화 예외:', err);
    return null;
  }
};

/**
 * 고객 행동 발생 시 독립 ERP Supabase(VITE_ERP_SUPABASE_URL)의 visitor_journeys 테이블에
 * (session_id, visitor_code, referrer, source, action_type, target_name, step_label)을 비동기로 기록합니다.
 */
export const trackVisitorAction = async (
  actionType: string,
  targetName: string
): Promise<void> => {
  try {
    if (isBotOrAdminSession()) return;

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

    const { sessionId, visitorCode, referrer, source } = ensureVisitorSessionContext();
    const client = getErpClientOrWarn();
    if (!client) return;

    const stepLabel = getNextStepLabel(cleanActionType, cleanTargetName);
    const payload = {
      session_id: sessionId,
      visitor_code: visitorCode,
      referrer,
      source,
      action_type: cleanActionType,
      target_name: cleanTargetName,
      step_label: stepLabel,
    };

    const { error } = await client.from('visitor_journeys').insert([payload]);

    if (error) {
      console.error('[analyticsTracker] visitor_journeys 기록 실패:', error, payload);
    }
  } catch (err) {
    console.error('[analyticsTracker] visitor_journeys 예외 발생:', err);
  }
};
