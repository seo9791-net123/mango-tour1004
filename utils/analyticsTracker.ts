import { getSupabase, isSupabaseConfigured, getAdminSessionToken } from '../services/supabaseClient';
import { getKstDateString, supabaseService, VisitorStats } from '../services/supabaseService';

export const VISITOR_SESSION_ID_KEY = 'visitor_session_id';
export const VISITOR_CODE_KEY = 'visitor_code';
export const VISITOR_DISPLAY_ID_KEY = 'visitor_id';
export const VISITOR_REFERRER_KEY = 'visitor_referrer';
export const VISITOR_SOURCE_KEY = 'visitor_source';
const VISITOR_STEP_COUNT_KEY = 'visitor_step_count';
const LOCAL_VISITOR_JOURNEYS_KEY = 'mango_visitor_journeys_v1';
const LOCAL_VISITOR_STATS_KEY = 'mango_local_visitor_stats_v1';
const MAX_LOCAL_JOURNEY_EVENTS = 600;

export const VISITOR_STATS_SYNCED_EVENT = 'mango_visitor_stats_synced';
export const VISITOR_JOURNEY_UPDATED_EVENT = 'mango_visitor_journey_updated';

export interface SyncedVisitorStatsSnapshot {
  todayVisitors: number;
  totalVisitors: number;
  todayDate: string;
  startDate: string;
}

export interface VisitorJourneyEvent {
  event_id: string;
  session_id: string;
  visitor_id: string;
  referrer: string;
  source: string;
  action_type: string;
  target_name: string;
  step_label: string;
  visit_date: string;
  created_at: string;
}

export interface DailyVisitorTrendItem {
  date: string;
  shortLabel: string;
  weekdayLabel: string;
  count: number;
  isToday: boolean;
}

export interface PopularProductStat {
  productName: string;
  views: number;
}

export interface FormattedJourneyStep {
  eventId: string;
  actionType: string;
  targetName: string;
  displayLabel: string;
  icon: string;
  createdAt: string;
  isConversion: boolean;
  isTelegramSent: boolean;
}

export interface VisitorSessionTimeline {
  sessionId: string;
  visitorId: string;
  referrer: string;
  source: string;
  visitDate: string;
  startedAt: string;
  lastActivityAt: string;
  stepCount: number;
  hasConversion: boolean;
  hasTelegramSent: boolean;
  steps: FormattedJourneyStep[];
}

export interface AdminAnalyticsDashboardData {
  visitorStats: VisitorStats;
  dailyTrend7Days: DailyVisitorTrendItem[];
  topProductsToday: PopularProductStat[];
  todayConversionCount: number;
  totalConversionCount: number;
  todayTelegramSentCount: number;
  totalTelegramSentCount: number;
  sessions: VisitorSessionTimeline[];
  dataSource: 'supabase' | 'local';
  lastUpdatedAt: string;
}

let initSessionPromise: Promise<SyncedVisitorStatsSnapshot | null> | null = null;
let lastTrackedActionKey = '';
let lastTrackedActionAt = 0;
let visitorJourneysTableUnsupported = false;
let visitorJourneysExtendedColsUnsupported = false;

const hasAdminSessionToken = (): boolean => {
  try {
    return Boolean(getAdminSessionToken());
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

const generateVisitorNumber = (): string => {
  const numPart = Math.floor(1000 + Math.random() * 9000);
  return String(numPart);
};

const generateVisitorSessionId = (numPart: string): string => {
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `V-${numPart}-${randPart}`;
};

const generateEventId = (): string => {
  return `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
};

export const classifyReferrerSource = (rawReferrer: string): string => {
  const trimmed = (rawReferrer || '').trim();
  if (!trimmed || trimmed === '직접 유입') return '직접 유입';

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    const currentHost =
      typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';

    if ((currentHost && host === currentHost) || host.includes('mangotour.co.kr')) {
      return '직접 유입';
    }
    if (host.includes('naver.com')) return '네이버';
    if (host.includes('google.')) return '구글';
    if (host.includes('kakao') || host.includes('kakaotalk') || host.includes('daum.net')) {
      return '카카오톡';
    }
    if (host.includes('instagram.')) return '인스타그램';
    if (host.includes('youtube.') || host.includes('youtu.be')) return '유튜브';
    if (host.includes('facebook.') || host.includes('fb.')) return '페이스북';
    if (host.includes('bing.com')) return '빙';
    return host;
  } catch {
    return '외부 유입';
  }
};

export const ensureVisitorSessionContext = (): {
  sessionId: string;
  visitorId: string;
  visitorCode: string;
  referrer: string;
  source: string;
} => {
  let visitorId = '';
  let visitorCode = '';
  let sessionId = '';
  let referrer = '';
  let source = '';

  try {
    if (typeof sessionStorage !== 'undefined') {
      visitorId = (sessionStorage.getItem(VISITOR_DISPLAY_ID_KEY) || '').trim();
      visitorCode = (sessionStorage.getItem(VISITOR_CODE_KEY) || '').trim();
      sessionId = (sessionStorage.getItem(VISITOR_SESSION_ID_KEY) || '').trim();
      referrer = (sessionStorage.getItem(VISITOR_REFERRER_KEY) || '').trim();
      source = (sessionStorage.getItem(VISITOR_SOURCE_KEY) || '').trim();
    }
  } catch {
    // ignore storage read errors
  }

  let numPart = '';
  const codeMatch = visitorCode.match(/(\d{4})/);
  const idMatch = visitorId.match(/(\d{4})/);
  const sessionMatch = sessionId.match(/(\d{4})/);
  numPart = codeMatch?.[1] || idMatch?.[1] || sessionMatch?.[1] || generateVisitorNumber();

  if (!visitorCode) {
    visitorCode = `V-${numPart}`;
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(VISITOR_CODE_KEY, visitorCode);
      }
    } catch {
      // ignore
    }
  }

  if (!visitorId) {
    visitorId = `방문자 #${numPart}`;
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(VISITOR_DISPLAY_ID_KEY, visitorId);
      }
    } catch {
      // ignore
    }
  }

  if (!sessionId) {
    sessionId = generateVisitorSessionId(numPart);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(VISITOR_SESSION_ID_KEY, sessionId);
      }
    } catch {
      // ignore
    }
  }

  if (!referrer || !source) {
    const rawReferrer =
      typeof document !== 'undefined' ? String(document.referrer || '').trim() : '';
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
      // ignore
    }
  }

  return { sessionId, visitorId, visitorCode, referrer, source };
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

const readLocalJourneys = (): VisitorJourneyEvent[] => {
  try {
    const raw = localStorage.getItem(LOCAL_VISITOR_JOURNEYS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is VisitorJourneyEvent =>
        Boolean(item && typeof item === 'object' && item.session_id && item.action_type)
    );
  } catch {
    return [];
  }
};

const appendLocalJourney = (event: VisitorJourneyEvent): void => {
  try {
    const existing = readLocalJourneys();
    const next = [...existing, event].slice(-MAX_LOCAL_JOURNEY_EVENTS);
    localStorage.setItem(LOCAL_VISITOR_JOURNEYS_KEY, JSON.stringify(next));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(VISITOR_JOURNEY_UPDATED_EVENT, { detail: event }));
    }
  } catch {
    // ignore localStorage quota or restricted mode errors
  }
};

const isMissingRelationOrDeniedError = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; status?: number; message?: string };
  const code = String(e.code || '');
  const msg = String(e.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === '42501' ||
    e.status === 404 ||
    e.status === 403 ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('permission denied')
  );
};

const isMissingColumnError = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  const code = String(e.code || '');
  const msg = String(e.message || '').toLowerCase();
  return code === '42703' || code === 'PGRST204' || msg.includes('column') && msg.includes('does not exist');
};

const formatVisitorIdFromCode = (visitorCodeOrId: string, sessionId: string): string => {
  const clean = String(visitorCodeOrId || '').trim();
  if (clean.startsWith('방문자 #')) return clean;
  const match = clean.match(/(\d{4})/) || String(sessionId || '').match(/(\d{4})/);
  if (match?.[1]) return `방문자 #${match[1]}`;
  return clean || sessionId || '방문자';
};

/**
 * 홈페이지 자체 DB 및 세션 초기화
 * - sessionStorage에 visitor_id(방문자 #8492), visitor_session_id, 유입 경로 저장
 * - 기존 supabaseService.getVisitorStats()와 동기화하여 일일/전체 방문자 수 반환
 */
export const initVisitorAnalyticsSession = async (): Promise<SyncedVisitorStatsSnapshot | null> => {
  try {
    if (isBotOrAdminSession()) return null;
    if (initSessionPromise) {
      return await initSessionPromise;
    }

    initSessionPromise = (async () => {
      ensureVisitorSessionContext();

      try {
        const stats = await supabaseService.getVisitorStats();
        const snapshot: SyncedVisitorStatsSnapshot = {
          todayVisitors: stats.todayVisitors,
          totalVisitors: stats.totalVisitors,
          todayDate: stats.todayDate,
          startDate: stats.startDate,
        };
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(VISITOR_STATS_SYNCED_EVENT, { detail: snapshot }));
        }
        return snapshot;
      } catch {
        return null;
      }
    })().finally(() => {
      initSessionPromise = null;
    });

    return await initSessionPromise;
  } catch (err) {
    console.warn('[analyticsTracker] 세션 초기화 예외:', err);
    return null;
  }
};

/**
 * 고객 행동 발생 시:
 * 1) localStorage 백업(mango_visitor_journeys_v1)에 즉시 기록
 * 2) 홈페이지 자체 Supabase (visitor_journeys 테이블 → 미생성 시 inquiries __visitor_journey__ 폴백)에 비동기 기록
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

    const { sessionId, visitorId, visitorCode, referrer, source } = ensureVisitorSessionContext();
    const stepLabel = getNextStepLabel(cleanActionType, cleanTargetName);
    const visitDate = getKstDateString();
    const createdAt = new Date().toISOString();
    const eventId = generateEventId();

    const localEvent: VisitorJourneyEvent = {
      event_id: eventId,
      session_id: sessionId,
      visitor_id: visitorId,
      referrer,
      source,
      action_type: cleanActionType,
      target_name: cleanTargetName,
      step_label: stepLabel,
      visit_date: visitDate,
      created_at: createdAt,
    };

    appendLocalJourney(localEvent);

    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured) return;

    if (!visitorJourneysTableUnsupported) {
      const insertRow = visitorJourneysExtendedColsUnsupported
        ? {
            session_id: sessionId,
            visitor_code: visitorId || visitorCode,
            referrer,
            source,
            action_type: cleanActionType,
            target_name: cleanTargetName,
            step_label: stepLabel,
          }
        : {
            event_id: eventId,
            session_id: sessionId,
            visitor_code: visitorId || visitorCode,
            referrer,
            source,
            action_type: cleanActionType,
            target_name: cleanTargetName,
            step_label: stepLabel,
            visit_date: visitDate,
            created_at: createdAt,
          };

      const { error } = await supabase.from('visitor_journeys').insert([insertRow]);

      if (!error) {
        return;
      }

      if (isMissingColumnError(error) && !visitorJourneysExtendedColsUnsupported) {
        visitorJourneysExtendedColsUnsupported = true;
        const { error: retryErr } = await supabase.from('visitor_journeys').insert([
          {
            session_id: sessionId,
            visitor_code: visitorId || visitorCode,
            referrer,
            source,
            action_type: cleanActionType,
            target_name: cleanTargetName,
            step_label: stepLabel,
          },
        ]);
        if (!retryErr) return;
      }

      if (isMissingRelationOrDeniedError(error)) {
        visitorJourneysTableUnsupported = true;
      }
    }

    // 폴백: 기존 inquiries 테이블(public INSERT 허용)에 __visitor_journey__ 로 기록
    await supabase.from('inquiries').insert([
      {
        data: {
          type: '__visitor_journey__',
          ...localEvent,
        },
      },
    ]);
  } catch (err) {
    console.warn('[analyticsTracker] 이동 경로 기록 건너뜀:', err);
  }
};

const getPastKstDates = (days: number): string[] => {
  const todayStr = getKstDateString();
  const [y, m, d] = todayStr.split('-').map((n) => parseInt(n, 10));
  const baseUtc = Date.UTC(y, (m || 1) - 1, d || 1);
  const result: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(baseUtc - i * 86400 * 1000);
    result.push(dt.toISOString().slice(0, 10));
  }
  return result;
};

const formatDateShortAndWeekday = (dateStr: string): { shortLabel: string; weekdayLabel: string } => {
  try {
    const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    const shortLabel = `${m}/${d}`;
    const weekdayLabel = weekdays[dt.getUTCDay()] || '';
    return { shortLabel, weekdayLabel };
  } catch {
    return { shortLabel: dateStr.slice(5), weekdayLabel: '' };
  }
};

const formatStepForTimeline = (event: VisitorJourneyEvent): FormattedJourneyStep => {
  const action = String(event.action_type || '').trim();
  const target = String(event.target_name || '').trim();

  if (action === '메뉴 이동') {
    if (target === '메인' || target === 'home') {
      return {
        eventId: event.event_id,
        actionType: action,
        targetName: target,
        displayLabel: '메인 접속',
        icon: '🏠',
        createdAt: event.created_at,
        isConversion: false,
        isTelegramSent: false,
      };
    }
    if (target.includes('골프')) {
      return {
        eventId: event.event_id,
        actionType: action,
        targetName: target,
        displayLabel: `${target} 메뉴`,
        icon: '⛳',
        createdAt: event.created_at,
        isConversion: false,
        isTelegramSent: false,
      };
    }
    if (target.includes('호텔') || target.includes('빌라') || target.includes('숙소')) {
      return {
        eventId: event.event_id,
        actionType: action,
        targetName: target,
        displayLabel: `${target} 메뉴`,
        icon: '🏨',
        createdAt: event.created_at,
        isConversion: false,
        isTelegramSent: false,
      };
    }
    if (target.includes('관광') || target.includes('투어')) {
      return {
        eventId: event.event_id,
        actionType: action,
        targetName: target,
        displayLabel: `${target} 메뉴`,
        icon: '🗺️',
        createdAt: event.created_at,
        isConversion: false,
        isTelegramSent: false,
      };
    }
    if (target.includes('커뮤니티') || target.includes('후기')) {
      return {
        eventId: event.event_id,
        actionType: action,
        targetName: target,
        displayLabel: target.startsWith('커뮤니티 후기') ? target : `${target} 메뉴`,
        icon: '💬',
        createdAt: event.created_at,
        isConversion: false,
        isTelegramSent: false,
      };
    }
    if (target.includes('여행 만들기') || target.includes('맞춤')) {
      return {
        eventId: event.event_id,
        actionType: action,
        targetName: target,
        displayLabel: '여행 만들기',
        icon: '✨',
        createdAt: event.created_at,
        isConversion: false,
        isTelegramSent: false,
      };
    }
    return {
      eventId: event.event_id,
      actionType: action,
      targetName: target,
      displayLabel: `${target} 메뉴`,
      icon: '🧭',
      createdAt: event.created_at,
      isConversion: false,
      isTelegramSent: false,
    };
  }

  if (action === '상품 조회') {
    const cleanName = target.replace(/^\[상품\]\s*/, '').trim();
    return {
      eventId: event.event_id,
      actionType: action,
      targetName: cleanName,
      displayLabel: `상품 상세 (${cleanName})`,
      icon: '📄',
      createdAt: event.created_at,
      isConversion: false,
      isTelegramSent: false,
    };
  }

  if (action === '필터/검색') {
    return {
      eventId: event.event_id,
      actionType: action,
      targetName: target,
      displayLabel: `검색·필터 (${target})`,
      icon: '🔍',
      createdAt: event.created_at,
      isConversion: false,
      isTelegramSent: false,
    };
  }

  if (action === '견적/문의') {
    const isTelegramSent = target.includes('텔레그램') || target.includes('전송 완료');
    if (isTelegramSent) {
      return {
        eventId: event.event_id,
        actionType: action,
        targetName: target,
        displayLabel: '담당자 전송 완료',
        icon: '📨',
        createdAt: event.created_at,
        isConversion: true,
        isTelegramSent: true,
      };
    }
    if (target.includes('A4')) {
      return {
        eventId: event.event_id,
        actionType: action,
        targetName: target,
        displayLabel: 'A4 견적서 열람',
        icon: '📑',
        createdAt: event.created_at,
        isConversion: true,
        isTelegramSent: false,
      };
    }
    return {
      eventId: event.event_id,
      actionType: action,
      targetName: target,
      displayLabel: 'DIY 맞춤 견적',
      icon: '🧮',
      createdAt: event.created_at,
      isConversion: true,
      isTelegramSent: false,
    };
  }

  return {
    eventId: event.event_id,
    actionType: action,
    targetName: target,
    displayLabel: `${action}: ${target}`,
    icon: '📍',
    createdAt: event.created_at,
    isConversion: false,
    isTelegramSent: false,
  };
};

/**
 * 관리자 대시보드 [방문자 · 이동경로] 탭용 통합 분석 데이터 조회
 */
export const fetchAdminAnalyticsDashboardData = async (): Promise<AdminAnalyticsDashboardData> => {
  const today = getKstDateString();
  const last7Dates = getPastKstDates(7);
  const startDate7d = last7Dates[0];

  const visitorStats = await supabaseService.getVisitorStats();
  const supabase = getSupabase();
  const hasCloud = Boolean(supabase && isSupabaseConfigured);

  const cloudEvents: VisitorJourneyEvent[] = [];
  const dailyVisitorsMap: Record<string, Set<string>> = {};
  for (const d of last7Dates) {
    dailyVisitorsMap[d] = new Set<string>();
  }

  // 1) localStorage의 방문자 수 캐시 병합
  const localDailyCounts: Record<string, number> = {};
  try {
    const rawStats = localStorage.getItem(LOCAL_VISITOR_STATS_KEY);
    if (rawStats) {
      const parsed = JSON.parse(rawStats) as { dailyCounts?: Record<string, number> };
      if (parsed?.dailyCounts && typeof parsed.dailyCounts === 'object') {
        for (const [d, cnt] of Object.entries(parsed.dailyCounts)) {
          localDailyCounts[d] = Math.max(0, Number(cnt) || 0);
        }
      }
    }
  } catch {
    // ignore
  }

  if (hasCloud && supabase) {
    // 2) 최근 7일 일별 방문자 추이 조회 (site_visitors → 폴백 inquiries __visitor_ping__)
    try {
      const { data: siteRows, error: siteErr } = await supabase
        .from('site_visitors')
        .select('visit_date, visitor_id')
        .gte('visit_date', startDate7d)
        .lte('visit_date', today)
        .limit(5000);

      if (!siteErr && Array.isArray(siteRows)) {
        for (const row of siteRows as Array<{ visit_date?: string; visitor_id?: string }>) {
          const d = String(row.visit_date || '').slice(0, 10);
          const v = String(row.visitor_id || '').trim();
          if (d && v && dailyVisitorsMap[d]) {
            dailyVisitorsMap[d].add(v);
          }
        }
      } else if (siteErr && isMissingRelationOrDeniedError(siteErr)) {
        const { data: pingRows } = await supabase
          .from('inquiries')
          .select('data, created_at')
          .contains('data', { type: '__visitor_ping__' })
          .order('id', { ascending: false })
          .limit(3000);

        if (Array.isArray(pingRows)) {
          for (const row of pingRows as Array<{ data?: Record<string, unknown>; created_at?: string }>) {
            const payload = row?.data || {};
            const d =
              typeof payload.visitDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.visitDate)
                ? payload.visitDate
                : row.created_at
                  ? getKstDateString(new Date(row.created_at))
                  : '';
            const v = typeof payload.visitorId === 'string' ? payload.visitorId.trim() : '';
            if (d && v && dailyVisitorsMap[d]) {
              dailyVisitorsMap[d].add(v);
            }
          }
        }
      }
    } catch {
      // ignore 7-day visitor query failures
    }

    // 3) Supabase visitor_journeys 조회
    if (!visitorJourneysTableUnsupported) {
      try {
        const { data: jRows, error: jErr } = await supabase
          .from('visitor_journeys')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(600);

        if (!jErr && Array.isArray(jRows)) {
          for (const row of jRows as Array<Record<string, unknown>>) {
            const createdAt = String(row.created_at || new Date().toISOString());
            const visitDate =
              typeof row.visit_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.visit_date)
                ? row.visit_date
                : getKstDateString(new Date(createdAt));
            const sessionId = String(row.session_id || '').trim();
            if (!sessionId) continue;

            cloudEvents.push({
              event_id: String(row.event_id || row.id || `${sessionId}_${createdAt}`),
              session_id: sessionId,
              visitor_id: formatVisitorIdFromCode(String(row.visitor_code || ''), sessionId),
              referrer: String(row.referrer || '직접 유입'),
              source: String(row.source || '직접 유입'),
              action_type: String(row.action_type || ''),
              target_name: String(row.target_name || ''),
              step_label: String(row.step_label || ''),
              visit_date: visitDate,
              created_at: createdAt,
            });
          }
        } else if (jErr && isMissingRelationOrDeniedError(jErr)) {
          visitorJourneysTableUnsupported = true;
        }
      } catch {
        // ignore visitor_journeys read failure
      }
    }

    // 4) Supabase inquiries 폴백(__visitor_journey__) 조회 (항상 병합해 누락 방지)
    try {
      const { data: fallbackRows, error: fbErr } = await supabase
        .from('inquiries')
        .select('id, data, created_at')
        .contains('data', { type: '__visitor_journey__' })
        .order('id', { ascending: false })
        .limit(600);

      if (!fbErr && Array.isArray(fallbackRows)) {
        for (const row of fallbackRows as Array<{ id: number; data?: Record<string, unknown>; created_at?: string }>) {
          const d = row?.data || {};
          const createdAt = String(d.created_at || row.created_at || new Date().toISOString());
          const visitDate =
            typeof d.visit_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.visit_date)
              ? d.visit_date
              : getKstDateString(new Date(createdAt));
          const sessionId = String(d.session_id || '').trim();
          if (!sessionId) continue;

          cloudEvents.push({
            event_id: String(d.event_id || `inq_${row.id}`),
            session_id: sessionId,
            visitor_id: formatVisitorIdFromCode(
              String(d.visitor_id || d.visitor_code || ''),
              sessionId
            ),
            referrer: String(d.referrer || '직접 유입'),
            source: String(d.source || '직접 유입'),
            action_type: String(d.action_type || ''),
            target_name: String(d.target_name || ''),
            step_label: String(d.step_label || ''),
            visit_date: visitDate,
            created_at: createdAt,
          });
        }
      }
    } catch {
      // ignore fallback read failure
    }
  }

  // 5) localStorage 백업과 클라우드 이벤트 병합 및 중복 제거
  const localEvents = readLocalJourneys();
  const mergedMap = new Map<string, VisitorJourneyEvent>();

  for (const ev of [...cloudEvents, ...localEvents]) {
    if (!ev.session_id || !ev.action_type) continue;
    const dedupKey =
      ev.event_id && !ev.event_id.startsWith('inq_')
        ? ev.event_id
        : `${ev.session_id}::${ev.action_type}::${ev.target_name}::${ev.created_at.slice(0, 19)}`;
    if (!mergedMap.has(dedupKey)) {
      mergedMap.set(dedupKey, ev);
    }
  }

  const allEvents = Array.from(mergedMap.values());

  // 6) 최근 7일 일별 추이 계산
  const journeySessionsByDate: Record<string, Set<string>> = {};
  for (const d of last7Dates) {
    journeySessionsByDate[d] = new Set<string>();
  }
  for (const ev of allEvents) {
    const d = ev.visit_date || getKstDateString(new Date(ev.created_at));
    if (journeySessionsByDate[d]) {
      journeySessionsByDate[d].add(ev.session_id);
    }
  }

  const dailyTrend7Days: DailyVisitorTrendItem[] = last7Dates.map((d) => {
    const { shortLabel, weekdayLabel } = formatDateShortAndWeekday(d);
    const cloudDayCount = dailyVisitorsMap[d]?.size || 0;
    const localDayCount = localDailyCounts[d] || 0;
    const journeyDayCount = journeySessionsByDate[d]?.size || 0;
    const isToday = d === today;
    const count = isToday
      ? Math.max(visitorStats.todayVisitors, cloudDayCount, localDayCount, journeyDayCount)
      : Math.max(cloudDayCount, localDayCount, journeyDayCount);

    return {
      date: d,
      shortLabel,
      weekdayLabel,
      count,
      isToday,
    };
  });

  // 7) 오늘 가장 많이 본 인기 상품 TOP 3 & 견적/텔레그램 전환 수
  const productViewsTodayMap = new Map<string, number>();
  let todayConversionCount = 0;
  let totalConversionCount = 0;
  let todayTelegramSentCount = 0;
  let totalTelegramSentCount = 0;

  for (const ev of allEvents) {
    const evDate = ev.visit_date || getKstDateString(new Date(ev.created_at));
    const isTodayEv = evDate === today;

    if (ev.action_type === '상품 조회' && ev.target_name) {
      const cleanName = ev.target_name.replace(/^\[상품\]\s*/, '').trim();
      if (isTodayEv && cleanName) {
        productViewsTodayMap.set(cleanName, (productViewsTodayMap.get(cleanName) || 0) + 1);
      }
    }

    if (ev.action_type === '견적/문의') {
      totalConversionCount += 1;
      if (isTodayEv) todayConversionCount += 1;

      const isTelegram =
        ev.target_name.includes('텔레그램') || ev.target_name.includes('전송 완료');
      if (isTelegram) {
        totalTelegramSentCount += 1;
        if (isTodayEv) todayTelegramSentCount += 1;
      }
    }
  }

  const topProductsToday: PopularProductStat[] = Array.from(productViewsTodayMap.entries())
    .map(([productName, views]) => ({ productName, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 3);

  // 8) 방문자 세션별 타임라인 그룹핑 (최신 접속자 최상단)
  const sessionGroups = new Map<string, VisitorJourneyEvent[]>();
  for (const ev of allEvents) {
    const list = sessionGroups.get(ev.session_id) || [];
    list.push(ev);
    sessionGroups.set(ev.session_id, list);
  }

  const sessions: VisitorSessionTimeline[] = Array.from(sessionGroups.entries())
    .map(([sessionId, events]) => {
      const sortedAsc = [...events].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      const first = sortedAsc[0];
      const last = sortedAsc[sortedAsc.length - 1];
      const steps = sortedAsc.map(formatStepForTimeline);
      const hasConversion = steps.some((s) => s.isConversion);
      const hasTelegramSent = steps.some((s) => s.isTelegramSent);

      return {
        sessionId,
        visitorId: formatVisitorIdFromCode(first.visitor_id, sessionId),
        referrer: first.referrer || '직접 유입',
        source: first.source || '직접 유입',
        visitDate: first.visit_date || getKstDateString(new Date(first.created_at)),
        startedAt: first.created_at,
        lastActivityAt: last.created_at,
        stepCount: steps.length,
        hasConversion,
        hasTelegramSent,
        steps,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime()
    );

  return {
    visitorStats,
    dailyTrend7Days,
    topProductsToday,
    todayConversionCount,
    totalConversionCount,
    todayTelegramSentCount,
    totalTelegramSentCount,
    sessions,
    dataSource: hasCloud ? 'supabase' : 'local',
    lastUpdatedAt: new Date().toISOString(),
  };
};
