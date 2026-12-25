import { getAdminSessionToken, getSupabase, isSupabaseConfigured } from '../services/supabaseClient';
import { getKstDateString, supabaseService } from '../services/supabaseService';

export const VISITOR_SESSION_ID_KEY = 'visitor_session_id';
const VISITOR_JOURNEY_META_KEY = 'mango_visitor_journey_meta_v1';
const VISITOR_UID_KEY = 'mango_visitor_uid_v1';
const MAX_STORED_STEPS = 100;

export interface VisitorJourneyStep {
  step: number;
  action_type: string;
  target_name: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

interface VisitorSessionMeta {
  sessionId: string;
  startedAt: string;
  referrer: string;
  referrerSource: string;
  landingPath: string;
  deviceType: string;
  steps: VisitorJourneyStep[];
  hasDiyQuote: boolean;
  hasTelegramSent: boolean;
  statsSyncedDate: string;
}

let memorySessionMeta: VisitorSessionMeta | null = null;
let initSessionPromise: Promise<void> | null = null;
let journeySyncQueue: Promise<void> = Promise.resolve();
let visitorStatsTableMissing = false;
let visitorJourneysTableMissing = false;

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

const createUniqueId = (prefix: string): string => {
  try {
    if (typeof globalThis !== 'undefined' && typeof globalThis.crypto?.randomUUID === 'function') {
      return `${prefix}_${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // fallback below
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
};

const getVisitorUid = (): string => {
  try {
    return (localStorage.getItem(VISITOR_UID_KEY) || '').trim();
  } catch {
    return '';
  }
};

export const classifyReferrerSource = (rawReferrer: string): string => {
  const trimmed = (rawReferrer || '').trim();
  if (!trimmed) return '직접 유입';

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    const currentHost =
      typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';

    if (
      (currentHost && host === currentHost) ||
      host.includes('mangotour.co.kr')
    ) {
      return '직접 유입';
    }
    if (host.includes('blog.naver.com')) return '네이버 블로그';
    if (host.includes('cafe.naver.com')) return '네이버 카페';
    if (host.includes('search.naver.com') || host === 'naver.com' || host.endsWith('.naver.com')) {
      return '네이버 검색';
    }
    if (host.includes('google.')) return '구글 검색';
    if (host.includes('kakao') || host.includes('kakaotalk')) return '카카오톡';
    if (host.includes('daum.net')) return '다음 검색';
    if (host.includes('instagram.')) return '인스타그램';
    if (host.includes('youtube.') || host.includes('youtu.be')) return '유튜브';
    if (host.includes('facebook.') || host.includes('fb.')) return '페이스북';
    if (host.includes('bing.com')) return '빙 검색';
    return host;
  } catch {
    return '외부 유입';
  }
};

const detectDeviceType = (): string => {
  if (typeof navigator === 'undefined') return 'PC';
  const ua = String(navigator.userAgent || '');
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) return '태블릿';
  if (/mobi|iphone|ipod|android/i.test(ua)) return '모바일';
  return 'PC';
};

const persistSessionMeta = (meta: VisitorSessionMeta): void => {
  memorySessionMeta = meta;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(VISITOR_SESSION_ID_KEY, meta.sessionId);
      sessionStorage.setItem(VISITOR_JOURNEY_META_KEY, JSON.stringify(meta));
    }
  } catch {
    // ignore sessionStorage restrictions
  }
};

const ensureSessionMeta = (): VisitorSessionMeta => {
  let sessionId = '';
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionId = (sessionStorage.getItem(VISITOR_SESSION_ID_KEY) || '').trim();
    }
  } catch {
    sessionId = '';
  }

  if (memorySessionMeta && (!sessionId || memorySessionMeta.sessionId === sessionId)) {
    return memorySessionMeta;
  }

  try {
    if (typeof sessionStorage !== 'undefined') {
      const rawMeta = sessionStorage.getItem(VISITOR_JOURNEY_META_KEY);
      if (rawMeta) {
        const parsed = JSON.parse(rawMeta) as Partial<VisitorSessionMeta> | null;
        if (parsed && typeof parsed.sessionId === 'string' && parsed.sessionId.trim()) {
          const resolvedId = sessionId || parsed.sessionId.trim();
          const restored: VisitorSessionMeta = {
            sessionId: resolvedId,
            startedAt: parsed.startedAt || new Date().toISOString(),
            referrer: typeof parsed.referrer === 'string' ? parsed.referrer : '',
            referrerSource:
              typeof parsed.referrerSource === 'string' && parsed.referrerSource
                ? parsed.referrerSource
                : classifyReferrerSource(typeof parsed.referrer === 'string' ? parsed.referrer : ''),
            landingPath:
              typeof parsed.landingPath === 'string' && parsed.landingPath
                ? parsed.landingPath
                : '/',
            deviceType:
              typeof parsed.deviceType === 'string' && parsed.deviceType
                ? parsed.deviceType
                : detectDeviceType(),
            steps: Array.isArray(parsed.steps) ? parsed.steps : [],
            hasDiyQuote: Boolean(parsed.hasDiyQuote),
            hasTelegramSent: Boolean(parsed.hasTelegramSent),
            statsSyncedDate: typeof parsed.statsSyncedDate === 'string' ? parsed.statsSyncedDate : '',
          };
          persistSessionMeta(restored);
          return restored;
        }
      }
    }
  } catch {
    // ignore malformed storage and recreate
  }

  const finalSessionId = sessionId || createUniqueId('sess');
  const rawReferrer = typeof document !== 'undefined' ? String(document.referrer || '') : '';
  const landingPath =
    typeof window !== 'undefined'
      ? `${window.location.pathname || '/'}${window.location.search || ''}`
      : '/';

  const created: VisitorSessionMeta = {
    sessionId: finalSessionId,
    startedAt: new Date().toISOString(),
    referrer: rawReferrer,
    referrerSource: classifyReferrerSource(rawReferrer),
    landingPath,
    deviceType: detectDeviceType(),
    steps: [],
    hasDiyQuote: false,
    hasTelegramSent: false,
    statsSyncedDate: '',
  };

  persistSessionMeta(created);
  return created;
};

const syncVisitorStatsSnapshot = async (meta: VisitorSessionMeta): Promise<void> => {
  if (visitorStatsTableMissing) return;
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured) return;

  const today = getKstDateString();
  if (meta.statsSyncedDate === today) return;

  try {
    const stats = await supabaseService.getVisitorStats();
    if (!stats || stats.requiresAdminAuth) return;

    const dailyVisitors = Math.max(0, Number(stats.todayVisitors) || 0);
    const totalVisitors = Math.max(dailyVisitors, Number(stats.totalVisitors) || 0);

    if (dailyVisitors === 0 && totalVisitors === 0) {
      return;
    }

    const { error } = await supabase
      .from('visitor_stats')
      .upsert(
        [
          {
            stat_date: stats.todayDate || today,
            daily_visitors: dailyVisitors,
            total_visitors: totalVisitors,
            updated_at: new Date().toISOString(),
          },
        ],
        { onConflict: 'stat_date' }
      );

    if (error) {
      if (isMissingTableError(error, 'visitor_stats')) {
        visitorStatsTableMissing = true;
      }
      return;
    }

    const latestMeta = ensureSessionMeta();
    if (latestMeta.statsSyncedDate !== today) {
      persistSessionMeta({ ...latestMeta, statsSyncedDate: today });
    }
  } catch {
    // non-blocking background analytics
  }
};

const pushJourneySnapshotToSupabase = async (): Promise<void> => {
  if (visitorJourneysTableMissing) return;
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured) return;

  const meta = ensureSessionMeta();
  const lastStep = meta.steps[meta.steps.length - 1];

  try {
    const { error } = await supabase
      .from('visitor_journeys')
      .upsert(
        [
          {
            session_id: meta.sessionId,
            visitor_id: getVisitorUid(),
            visit_date: getKstDateString(),
            started_at: meta.startedAt,
            last_action_at: lastStep?.timestamp || meta.startedAt,
            referrer: meta.referrer,
            referrer_source: meta.referrerSource,
            landing_path: meta.landingPath,
            device_type: meta.deviceType,
            steps: meta.steps,
            total_steps: meta.steps.length,
            latest_action_type: lastStep?.action_type || 'session_start',
            latest_target_name: lastStep?.target_name || '사이트 접속',
            has_diy_quote: meta.hasDiyQuote,
            has_telegram_sent: meta.hasTelegramSent,
            updated_at: new Date().toISOString(),
          },
        ],
        { onConflict: 'session_id' }
      );

    if (error && isMissingTableError(error, 'visitor_journeys')) {
      visitorJourneysTableMissing = true;
    }
  } catch {
    // silent fail to protect UX
  }
};

const enqueueJourneySync = (): Promise<void> => {
  journeySyncQueue = journeySyncQueue
    .then(() => pushJourneySnapshotToSupabase())
    .catch(() => {
      // swallow to keep queue alive
    });
  return journeySyncQueue;
};

/**
 * 첫 접속 시 세션 ID·유입 경로를 생성하고 Supabase visitor_stats(일일/전체 방문자 수) 및 visitor_journeys를 초기화합니다.
 */
export const initVisitorAnalyticsSession = async (): Promise<void> => {
  try {
    if (isBotOrAdminSession()) return;
    if (initSessionPromise) {
      await initSessionPromise;
      return;
    }

    initSessionPromise = (async () => {
      const meta = ensureSessionMeta();
      await Promise.allSettled([
        syncVisitorStatsSnapshot(meta),
        enqueueJourneySync(),
      ]);
    })().finally(() => {
      initSessionPromise = null;
    });

    await initSessionPromise;
  } catch {
    // silent fail
  }
};

/**
 * 고객의 주요 이동 경로(메뉴 이동, 상품 상세 열람, 필터/검색, DIY 견적, 텔레그램 전송 등)를 백그라운드 기록합니다.
 */
export const trackVisitorAction = async (
  actionType: string,
  targetName: string,
  metadata?: Record<string, unknown>
): Promise<void> => {
  try {
    if (isBotOrAdminSession()) return;

    const cleanActionType = String(actionType || '').trim();
    const cleanTargetName = String(targetName || '').trim();
    if (!cleanActionType || !cleanTargetName) return;

    const meta = ensureSessionMeta();
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();
    const prevStep = meta.steps[meta.steps.length - 1];

    if (prevStep) {
      const prevMs = Date.parse(prevStep.timestamp);
      if (
        prevStep.action_type === cleanActionType &&
        prevStep.target_name === cleanTargetName &&
        Number.isFinite(prevMs) &&
        nowMs - prevMs < 1500
      ) {
        return;
      }
    }

    const nextStepNumber = prevStep ? prevStep.step + 1 : 1;
    const nextStep: VisitorJourneyStep = {
      step: nextStepNumber,
      action_type: cleanActionType,
      target_name: cleanTargetName,
      timestamp: nowIso,
      ...(metadata && Object.keys(metadata).length > 0 ? { metadata } : {}),
    };

    const nextSteps = [...meta.steps, nextStep].slice(-MAX_STORED_STEPS);
    const hasDiyQuote =
      meta.hasDiyQuote ||
      cleanActionType === 'diy_quote' ||
      cleanActionType === 'quote_view' ||
      cleanTargetName.includes('DIY 견적') ||
      cleanTargetName.includes('A4 견적서');
    const hasTelegramSent =
      meta.hasTelegramSent ||
      cleanActionType === 'telegram_send' ||
      cleanTargetName.includes('텔레그램 전송');

    const updatedMeta: VisitorSessionMeta = {
      ...meta,
      steps: nextSteps,
      hasDiyQuote,
      hasTelegramSent,
    };

    persistSessionMeta(updatedMeta);

    const today = getKstDateString();
    if (updatedMeta.statsSyncedDate !== today) {
      void syncVisitorStatsSnapshot(updatedMeta);
    }

    await enqueueJourneySync();
  } catch {
    // silent fail
  }
};

export const getVisitorSessionSummary = (): {
  sessionId: string;
  startedAt: string;
  referrer: string;
  referrerSource: string;
  steps: VisitorJourneyStep[];
} | null => {
  try {
    if (typeof window === 'undefined') return null;
    const meta = ensureSessionMeta();
    return {
      sessionId: meta.sessionId,
      startedAt: meta.startedAt,
      referrer: meta.referrer,
      referrerSource: meta.referrerSource,
      steps: [...meta.steps],
    };
  } catch {
    return null;
  }
};
