import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdminAnalyticsDashboardData,
  fetchAdminAnalyticsDashboardData,
  VISITOR_JOURNEY_UPDATED_EVENT,
  VISITOR_STATS_SYNCED_EVENT,
  VisitorSessionTimeline,
} from '../utils/analyticsTracker';
import { ADMIN_TOKEN_UPDATED_EVENT } from '../services/supabaseClient';

interface Props {
  onRefreshStats?: () => void;
  onRequestAdminReauth?: () => void;
}

type JourneyFilterMode = 'all' | 'today' | 'converted';

const formatKstDateTime = (iso?: string): string => {
  if (!iso) return '-';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '-';
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(dt);
  } catch {
    return '-';
  }
};

const formatKstTimeOnly = (iso?: string): string => {
  if (!iso) return '';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(dt);
  } catch {
    return '';
  }
};

const getSourceBadgeStyle = (source: string): string => {
  if (source.includes('네이버')) return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  if (source.includes('구글')) return 'bg-sky-100 text-sky-800 border-sky-200';
  if (source.includes('카카오')) return 'bg-amber-100 text-amber-900 border-amber-200';
  if (source.includes('인스타')) return 'bg-pink-100 text-pink-800 border-pink-200';
  if (source.includes('유튜브')) return 'bg-rose-100 text-rose-800 border-rose-200';
  return 'bg-gray-100 text-gray-700 border-gray-200';
};

const AdminAnalyticsTab: React.FC<Props> = ({ onRefreshStats, onRequestAdminReauth }) => {
  const [data, setData] = useState<AdminAnalyticsDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [expandedSessionIds, setExpandedSessionIds] = useState<Record<string, boolean>>({});
  const [filterMode, setFilterMode] = useState<JourneyFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const onRefreshStatsRef = React.useRef(onRefreshStats);
  onRefreshStatsRef.current = onRefreshStats;

  const isMountedRef = React.useRef(true);
  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadAnalytics = useCallback(async (syncParentStats: boolean = false) => {
    setIsLoading(true);
    try {
      const result = await fetchAdminAnalyticsDashboardData();
      if (!isMountedRef.current) return;
      setData(result);
      setExpandedSessionIds((prev) => {
        if (Object.keys(prev).length > 0 || result.sessions.length === 0) {
          return prev;
        }
        return { [result.sessions[0].sessionId]: true };
      });
      if (syncParentStats) {
        try {
          onRefreshStatsRef.current?.();
        } catch {
          // ignore parent refresh errors
        }
      }
    } catch (err) {
      console.warn('[AdminAnalyticsTab] 분석 데이터 조회 실패:', err);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(false);

    const handleRealtimeRefresh = () => {
      void loadAnalytics(false);
    };

    window.addEventListener(VISITOR_JOURNEY_UPDATED_EVENT, handleRealtimeRefresh);
    window.addEventListener(VISITOR_STATS_SYNCED_EVENT, handleRealtimeRefresh);
    window.addEventListener(ADMIN_TOKEN_UPDATED_EVENT, handleRealtimeRefresh);

    return () => {
      window.removeEventListener(VISITOR_JOURNEY_UPDATED_EVENT, handleRealtimeRefresh);
      window.removeEventListener(VISITOR_STATS_SYNCED_EVENT, handleRealtimeRefresh);
      window.removeEventListener(ADMIN_TOKEN_UPDATED_EVENT, handleRealtimeRefresh);
    };
  }, [loadAnalytics]);

  const toggleSession = (sessionId: string) => {
    setExpandedSessionIds((prev) => ({
      ...prev,
      [sessionId]: !prev[sessionId],
    }));
  };

  const filteredSessions = useMemo<VisitorSessionTimeline[]>(() => {
    if (!data) return [];
    const todayDate = data.visitorStats.todayDate;
    const q = searchQuery.trim().toLowerCase();

    return data.sessions.filter((session) => {
      if (filterMode === 'today' && session.visitDate !== todayDate) return false;
      if (filterMode === 'converted' && !session.hasConversion) return false;
      if (!q) return true;

      const haystack = [
        session.visitorId,
        session.sessionId,
        session.source,
        session.referrer,
        ...session.steps.map((s) => `${s.displayLabel} ${s.targetName}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data, filterMode, searchQuery]);

  const maxDailyCount = useMemo(() => {
    if (!data?.dailyTrend7Days?.length) return 1;
    return Math.max(1, ...data.dailyTrend7Days.map((item) => item.count));
  }, [data]);

  const stats = data?.visitorStats;

  return (
    <div className="animate-fade-in-up px-2.5 sm:px-0 space-y-6">
      {/* 상단 헤더 + 새로고침 버튼 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg sm:text-2xl font-bold text-gray-800">
              📊 방문자 · 이동경로 실시간 분석
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                data?.dataSource === 'supabase'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {data?.dataSource === 'supabase' ? 'Supabase DB 연동' : '브라우저 로컬 저장소'}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            홈페이지 접속자 수와 고객의 메뉴 이동, 상품 조회, DIY 견적 및 담당자 텔레그램 전송 경로를 한눈에 확인합니다.
            {data?.lastUpdatedAt ? ` · 마지막 갱신: ${formatKstTimeOnly(data.lastUpdatedAt)}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {stats?.requiresAdminAuth && onRequestAdminReauth && (
            <button
              type="button"
              onClick={onRequestAdminReauth}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              🔐 관리자 인증
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadAnalytics(true)}
            disabled={isLoading}
            className="px-4 py-2 rounded-xl bg-deepgreen hover:bg-emerald-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
          >
            <span className={isLoading ? 'inline-block animate-spin' : ''}>🔄</span>
            <span>{isLoading ? '불러오는 중...' : '새로고침'}</span>
          </button>
        </div>
      </div>

      {/* 1. 상단 KPI 요약 카드 4종 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {/* 오늘 일일 방문자 수 */}
        <div className="bg-gradient-to-br from-emerald-50 to-white border border-emerald-200/80 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-700">오늘 일일 방문자 수</span>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-lg">
              {stats?.todayDate || '-'}
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-deepgreen tracking-tight">
              {(stats?.todayVisitors ?? 0).toLocaleString()}
            </span>
            <span className="text-sm font-bold text-gray-500">명</span>
          </div>
          <p className="text-[11px] text-gray-500 mt-1.5">
            메인 집계 및 봇 제외 기준 실시간 동기화
          </p>
        </div>

        {/* 전체 누적 방문자 수 */}
        <div className="bg-gradient-to-br from-sky-50 to-white border border-sky-200/80 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-sky-700">전체 누적 방문자 수</span>
            <span className="text-[11px] font-semibold text-sky-700 bg-sky-100 px-2 py-0.5 rounded-lg">
              {stats?.startDate ? `${stats.startDate} ~` : '누적'}
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-sky-900 tracking-tight">
              {(stats?.totalVisitors ?? 0).toLocaleString()}
            </span>
            <span className="text-sm font-bold text-gray-500">명</span>
          </div>
          <p className="text-[11px] text-gray-500 mt-1.5">
            기록된 방문 세션 수 총 {data?.sessions.length ?? 0}건
          </p>
        </div>

        {/* 오늘 가장 많이 본 인기 상품 TOP 3 */}
        <div className="bg-gradient-to-br from-amber-50/80 to-white border border-amber-200/80 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-amber-800">오늘 인기 상품 TOP 3</span>
            <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-lg">
              상품 조회 기준
            </span>
          </div>
          {data?.topProductsToday && data.topProductsToday.length > 0 ? (
            <ul className="space-y-1.5">
              {data.topProductsToday.map((item, idx) => (
                <li
                  key={item.productName}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="truncate font-semibold text-gray-800">
                    <span className="inline-block w-4 font-black text-amber-700">
                      {idx + 1}.
                    </span>
                    {item.productName}
                  </span>
                  <span className="shrink-0 font-bold text-amber-800 bg-amber-100/80 px-1.5 py-0.5 rounded-md text-[11px]">
                    {item.views}회
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-gray-400 mt-3">
              오늘 아직 조회된 상품 내역이 없습니다.
            </p>
          )}
        </div>

        {/* 견적서 / 텔레그램 문의 전환 수 */}
        <div className="bg-gradient-to-br from-purple-50/80 to-white border border-purple-200/80 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-purple-800">견적 · 텔레그램 문의 전환</span>
            <span className="text-[11px] font-semibold text-purple-800 bg-purple-100 px-2 py-0.5 rounded-lg">
              오늘 / 누적
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-3xl font-black text-purple-900 tracking-tight">
              {(data?.todayConversionCount ?? 0).toLocaleString()}
            </span>
            <span className="text-xs font-bold text-gray-500">
              건 (누적 {(data?.totalConversionCount ?? 0).toLocaleString()}건)
            </span>
          </div>
          <p className="text-[11px] text-purple-700 font-semibold mt-1.5">
            📨 담당자 텔레그램 전송: 오늘 {data?.todayTelegramSentCount ?? 0}건 · 누적{' '}
            {data?.totalTelegramSentCount ?? 0}건
          </p>
        </div>
      </div>

      {/* 2. 최근 7일간 일별 방문자 추이 막대 그래프 */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h4 className="text-sm sm:text-base font-bold text-gray-800">
              📈 최근 7일간 일별 방문자 추이
            </h4>
            <p className="text-[11px] text-gray-500 mt-0.5">
              한국 표준시(KST) 기준 최근 7일 일일 방문자 변화
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-gray-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 inline-block" />
              지난 날짜
            </span>
            <span className="flex items-center gap-1.5 font-bold text-deepgreen">
              <span className="w-2.5 h-2.5 rounded-xs bg-deepgreen inline-block" />
              오늘
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-44 pt-6 pb-1 px-1 sm:px-4 bg-gray-50/70 rounded-xl border border-gray-100">
          {(data?.dailyTrend7Days || []).map((day) => {
            const heightPct =
              day.count > 0 ? Math.max(12, Math.round((day.count / maxDailyCount) * 100)) : 4;
            return (
              <div
                key={day.date}
                className="flex flex-col items-center justify-end h-full gap-1.5 group"
                title={`${day.date} (${day.weekdayLabel}): ${day.count}명`}
              >
                <span
                  className={`text-[11px] sm:text-xs font-extrabold ${
                    day.isToday ? 'text-deepgreen' : 'text-gray-600'
                  }`}
                >
                  {day.count}
                </span>
                <div className="w-full max-w-[44px] flex-1 flex items-end justify-center">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      day.isToday
                        ? 'bg-deepgreen shadow-sm'
                        : day.count > 0
                          ? 'bg-emerald-400 group-hover:bg-emerald-500'
                          : 'bg-gray-200'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <div className="text-center leading-tight">
                  <div
                    className={`text-[11px] font-bold ${
                      day.isToday ? 'text-deepgreen' : 'text-gray-700'
                    }`}
                  >
                    {day.shortLabel}
                  </div>
                  <div className="text-[10px] text-gray-400">({day.weekdayLabel})</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. 실시간 고객 이동 경로 타임라인 리스트 */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm sm:text-base font-bold text-gray-800">
              🧭 실시간 고객 이동 경로 타임라인 ({filteredSessions.length}명)
            </h4>
            <p className="text-[11px] text-gray-500 mt-0.5">
              최신 접속 고객부터 순서대로 표시됩니다. 각 방문자 행을 클릭하면 이동 단계별 상세 경로가 펼쳐집니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200">
              {[
                { id: 'all', label: '전체' },
                { id: 'today', label: '오늘 접속' },
                { id: 'converted', label: '견적·전송만' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setFilterMode(btn.id as JourneyFilterMode)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    filterMode === btn.id
                      ? 'bg-deepgreen text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="방문자 ID, 유입 경로, 상품명 검색..."
              className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-deepgreen/30 focus:border-deepgreen w-full sm:w-56"
            />
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="py-12 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
            <p className="text-sm font-bold text-gray-500">
              {isLoading
                ? '고객 이동 경로 데이터를 불러오는 중입니다...'
                : '조건에 일치하는 고객 이동 경로 기록이 아직 없습니다.'}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              방문자가 메인 페이지 접속, 상품 클릭, DIY 견적 또는 텔레그램 전송을 실행하면 자동으로 기록됩니다.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredSessions.map((session) => {
              const isExpanded = Boolean(expandedSessionIds[session.sessionId]);
              return (
                <div
                  key={session.sessionId}
                  className={`rounded-2xl border transition-all overflow-hidden ${
                    session.hasTelegramSent
                      ? 'border-emerald-300 bg-emerald-50/20'
                      : session.hasConversion
                        ? 'border-amber-200 bg-amber-50/15'
                        : 'border-gray-200 bg-white'
                  }`}
                >
                  {/* 방문자 요약 헤더 행 */}
                  <button
                    type="button"
                    onClick={() => toggleSession(session.sessionId)}
                    className="w-full px-3.5 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-gray-50/80 transition cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-deepgreen text-white text-xs font-extrabold shrink-0">
                        <span>👤</span>
                        <span>{session.visitorId}</span>
                      </span>

                      <span className="text-xs font-semibold text-gray-600 shrink-0">
                        🕒 {formatKstDateTime(session.startedAt)}
                      </span>

                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border shrink-0 ${getSourceBadgeStyle(
                          session.source
                        )}`}
                        title={session.referrer}
                      >
                        유입: {session.source}
                      </span>

                      {session.hasTelegramSent ? (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold shrink-0">
                          📨 담당자 전송 완료
                        </span>
                      ) : session.hasConversion ? (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold shrink-0">
                          🧮 견적 진행
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs font-bold">
                        총 {session.stepCount}단계
                      </span>
                      <span className="text-xs font-bold text-gray-400">
                        {isExpanded ? '▲ 접기' : '▼ 경로 보기'}
                      </span>
                    </div>
                  </button>

                  {/* 펼쳐지는 시간순 이동 경로 타임라인 */}
                  {isExpanded && (
                    <div className="px-3.5 sm:px-5 py-3.5 bg-gray-50/80 border-t border-gray-100">
                      <div className="flex flex-wrap items-center gap-y-2 gap-x-1.5">
                        {session.steps.map((step, idx) => (
                          <React.Fragment key={`${step.eventId}_${idx}`}>
                            <div
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold shadow-2xs ${
                                step.isTelegramSent
                                  ? 'bg-emerald-600 text-white border-emerald-700'
                                  : step.isConversion
                                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                                    : 'bg-white text-gray-800 border-gray-200'
                              }`}
                              title={`${formatKstTimeOnly(step.createdAt)} · ${step.actionType}`}
                            >
                              <span>{step.icon}</span>
                              <span className="max-w-[220px] truncate">{step.displayLabel}</span>
                              <span
                                className={`text-[10px] font-medium ${
                                  step.isTelegramSent ? 'text-emerald-100' : 'text-gray-400'
                                }`}
                              >
                                {formatKstTimeOnly(step.createdAt)}
                              </span>
                            </div>
                            {idx < session.steps.length - 1 && (
                              <span className="text-gray-400 font-black text-xs px-0.5">→</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                      {session.referrer && session.referrer !== '직접 유입' && (
                        <p className="mt-2 text-[11px] text-gray-400 truncate">
                          상세 유입 URL: {session.referrer}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminAnalyticsTab;
