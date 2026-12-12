import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Globe,
  MapPin,
  Monitor,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
  Wifi,
} from 'lucide-react';
import {
  DailyVisitorLog,
  DailyVisitorLogsResponse,
  getKstDateString,
  supabaseService,
} from '../services/supabaseService';
import { ADMIN_TOKEN_UPDATED_EVENT } from '../services/supabaseClient';

interface Props {
  onBack: () => void;
  onRequestAdminReauth?: () => void;
  onLogsRefreshed?: () => void;
  todayVisitorsCount?: number;
}

const getCountryFlagEmoji = (countryCode?: string): string => {
  const code = String(countryCode || '').trim().toUpperCase();
  if (code === 'LOCAL') return '🏠';
  if (!/^[A-Z]{2}$/.test(code)) return '🌐';
  try {
    return String.fromCodePoint(
      ...[...code].map((char) => 127397 + char.charCodeAt(0))
    );
  } catch {
    return '🌐';
  }
};

const formatKstTime = (iso?: string): string => {
  if (!iso) return '-';
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '-';
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return '-';
  }
};

const getKstResetCountdown = (): string => {
  try {
    const now = new Date();
    const kstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const secondsPassedToday =
      kstNow.getUTCHours() * 3600 + kstNow.getUTCMinutes() * 60 + kstNow.getUTCSeconds();
    const remainingSeconds = Math.max(0, 86400 - secondsPassedToday);
    const hours = Math.floor(remainingSeconds / 3600);
    const minutes = Math.floor((remainingSeconds % 3600) / 60);
    return `${hours}시간 ${minutes}분 후 자동 초기화`;
  } catch {
    return '매일 00:00 (KST) 자동 초기화';
  }
};

const AdminVisitorLogsPage: React.FC<Props> = ({
  onBack,
  onRequestAdminReauth,
  onLogsRefreshed,
  todayVisitorsCount = 0,
}) => {
  const [data, setData] = useState<DailyVisitorLogsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCountry, setSelectedCountry] = useState<string>('ALL');
  const [selectedDevice, setSelectedDevice] = useState<string>('ALL');
  const [copiedIp, setCopiedIp] = useState<string>('');
  const [countdownText, setCountdownText] = useState<string>(() => getKstResetCountdown());
  const [currentKstDate, setCurrentKstDate] = useState<string>(() => getKstDateString());

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const res = await supabaseService.getDailyVisitorLogs();
      setData(res);
      setCurrentKstDate(res.visitDate || getKstDateString());
      onLogsRefreshed?.();
    } catch (err) {
      console.warn('Failed to load daily visitor logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs();

    const handleFocus = () => {
      void loadLogs();
    };
    const handleTokenUpdated = () => {
      void loadLogs();
    };

    window.addEventListener('focus', handleFocus);
    window.addEventListener(ADMIN_TOKEN_UPDATED_EVENT, handleTokenUpdated);

    const refreshTimer = window.setInterval(() => {
      void loadLogs();
    }, 30000);

    const clockTimer = window.setInterval(() => {
      setCountdownText(getKstResetCountdown());
      const latestDate = getKstDateString();
      if (latestDate !== currentKstDate) {
        setCurrentKstDate(latestDate);
        setSelectedCountry('ALL');
        setSelectedDevice('ALL');
        void loadLogs();
      }
    }, 15000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener(ADMIN_TOKEN_UPDATED_EVENT, handleTokenUpdated);
      window.clearInterval(refreshTimer);
      window.clearInterval(clockTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const logs: DailyVisitorLog[] = data?.logs || [];

  const countrySummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        countryCode: string;
        countryName: string;
        count: number;
        totalHits: number;
      }
    >();

    for (const item of logs) {
      const code = (item.countryCode || 'UNKNOWN').toUpperCase();
      const name = item.countryName || '알 수 없음';
      const prev = map.get(code);
      if (prev) {
        prev.count += 1;
        prev.totalHits += Number(item.visitCount) || 1;
      } else {
        map.set(code, {
          countryCode: code,
          countryName: name,
          count: 1,
          totalHits: Number(item.visitCount) || 1,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [logs]);

  const deviceSummary = useMemo(() => {
    let mobile = 0;
    let pc = 0;
    let tablet = 0;
    for (const item of logs) {
      if (item.deviceType === '모바일') mobile += 1;
      else if (item.deviceType === '태블릿') tablet += 1;
      else pc += 1;
    }
    return { mobile, pc, tablet };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((item) => {
      if (selectedCountry !== 'ALL' && (item.countryCode || 'UNKNOWN').toUpperCase() !== selectedCountry) {
        return false;
      }
      if (selectedDevice !== 'ALL' && item.deviceType !== selectedDevice) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.ip,
        item.countryName,
        item.countryCode,
        item.region,
        item.city,
        item.isp,
        item.deviceType,
        item.browserName,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [logs, searchQuery, selectedCountry, selectedDevice]);

  const handleCopyIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip);
      setCopiedIp(ip);
      window.setTimeout(() => {
        setCopiedIp((prev) => (prev === ip ? '' : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const renderDeviceIcon = (deviceType: string) => {
    if (deviceType === '모바일') return <Smartphone className="w-3.5 h-3.5 text-emerald-700" />;
    if (deviceType === '태블릿') return <Tablet className="w-3.5 h-3.5 text-teal-700" />;
    return <Monitor className="w-3.5 h-3.5 text-slate-600" />;
  };

  const topCountry = countrySummaries[0];

  return (
    <div className="animate-fade-in-up px-3 sm:px-0 space-y-5">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-gray-200 pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>관리 메뉴로 돌아가기</span>
            </button>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>봇 · 크롤러 · 데이터센터 IP 자동 제외</span>
            </span>
          </div>

          <h3 className="text-lg sm:text-2xl font-extrabold text-gray-900 flex items-center gap-2 pt-1">
            <Globe className="w-6 h-6 text-deepgreen shrink-0" />
            <span>오늘 실제 방문자 국가 · IP 현황</span>
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-bold text-gray-700">집계 일자: {data?.visitDate || currentKstDate} (한국시간)</span>
            <span className="text-gray-300">|</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <Clock className="w-3.5 h-3.5" />
              <span>매일 00:00 초기화 ({countdownText})</span>
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data?.requiresAdminAuth && onRequestAdminReauth && (
            <button
              type="button"
              onClick={onRequestAdminReauth}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
            >
              🔑 관리자 재인증 후 조회
            </button>
          )}
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadLogs()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-deepgreen hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition disabled:opacity-60 cursor-pointer shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? '조회 중...' : '새로고침'}</span>
          </button>
        </div>
      </div>

      {/* Auth Warning */}
      {data?.requiresAdminAuth && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-bold">관리자 인증이 필요합니다</p>
            <p className="text-xs text-rose-700 mt-0.5">
              {data.errorMessage || '실제 방문자 IP와 국가 내역은 보안상 관리자 인증 후에만 확인할 수 있습니다.'}
            </p>
          </div>
          {onRequestAdminReauth && (
            <button
              type="button"
              onClick={onRequestAdminReauth}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition shrink-0 cursor-pointer"
            >
              관리자 재인증하기
            </button>
          )}
        </div>
      )}

      {/* Diagnostic Error Warning */}
      {!data?.requiresAdminAuth && data?.errorMessage && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">방문자 IP 로그 조회 중 확인이 필요한 항목이 있습니다</p>
            <p className="text-xs text-amber-800 leading-relaxed">{data.errorMessage}</p>
          </div>
        </div>
      )}

      {/* Count vs IP Logs Mismatch Notice */}
      {!isLoading &&
        !data?.requiresAdminAuth &&
        !data?.errorMessage &&
        logs.length === 0 &&
        todayVisitorsCount > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs sm:text-sm text-amber-900 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">
                오늘 일일 방문자 수({todayVisitorsCount.toLocaleString()}명)는 집계되었으나, 아직 표시할 IP 로그가 없습니다.
              </p>
              <p className="text-xs text-amber-800 leading-relaxed">
                기능 반영 전에 이미 접속한 방문자는 기존 방문자 수에만 포함되어 IP가 기록되지 않았을 수 있습니다.
                고객이 새로 접속하거나 페이지를 새로고침하면 이후 접속분부터 국가와 IP가 즉시 기록됩니다.
              </p>
            </div>
          </div>
        )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <div className="text-xs font-bold text-emerald-900">오늘 실제 접속 IP</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="text-2xl sm:text-3xl font-black text-deepgreen tabular-nums">
              {data?.requiresAdminAuth ? '-' : logs.length.toLocaleString()}
            </span>
            {!data?.requiresAdminAuth && (
              <span className="text-xs font-bold text-emerald-800">개 IP</span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-emerald-700">00:00 이후 봇 제외 고유 IP</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="text-xs font-bold text-slate-700">방문 국가 수</div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
              {data?.requiresAdminAuth ? '-' : countrySummaries.length.toLocaleString()}
            </span>
            {!data?.requiresAdminAuth && (
              <span className="text-xs font-bold text-slate-700">개국</span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">실시간 국가별 자동 판별</p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4">
          <div className="text-xs font-bold text-amber-900">최다 접속 국가</div>
          <div className="mt-1.5 text-base sm:text-lg font-extrabold text-gray-900 truncate">
            {topCountry ? (
              <span className="inline-flex items-center gap-1.5">
                <span>{getCountryFlagEmoji(topCountry.countryCode)}</span>
                <span>{topCountry.countryName}</span>
              </span>
            ) : (
              <span className="text-gray-400 text-sm">집계 대기 중</span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-amber-800">
            {topCountry && logs.length > 0
              ? `${topCountry.count}개 IP (${Math.round((topCountry.count / logs.length) * 100)}%)`
              : '오늘 접속 내역 없음'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-bold text-slate-700">접속 기기 비율</div>
          <div className="mt-1.5 text-base sm:text-lg font-extrabold text-slate-900 tabular-nums">
            모바일 {deviceSummary.mobile} · PC {deviceSummary.pc + deviceSummary.tablet}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {logs.length > 0
              ? `모바일 ${Math.round((deviceSummary.mobile / logs.length) * 100)}%`
              : '오늘 접속 내역 없음'}
          </p>
        </div>
      </div>

      {/* Country Distribution Section */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h4 className="text-sm sm:text-base font-extrabold text-gray-800 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-deepgreen" />
            <span>국가별 접속 분포</span>
          </h4>
          {selectedCountry !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedCountry('ALL')}
              className="text-xs font-bold text-deepgreen hover:underline cursor-pointer"
            >
              전체 국가 보기 ({logs.length}건)
            </button>
          )}
        </div>

        {countrySummaries.length === 0 ? (
          <p className="text-xs text-gray-500 py-3">
            오늘 집계된 국가별 접속 데이터가 아직 없습니다.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {countrySummaries.map((country) => {
              const pct = logs.length > 0 ? Math.round((country.count / logs.length) * 1000) / 10 : 0;
              const isSelected = selectedCountry === country.countryCode;
              return (
                <button
                  key={country.countryCode}
                  type="button"
                  onClick={() =>
                    setSelectedCountry((prev) =>
                      prev === country.countryCode ? 'ALL' : country.countryCode
                    )
                  }
                  className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                    isSelected
                      ? 'border-deepgreen bg-emerald-50/80 ring-2 ring-emerald-500/20'
                      : 'border-gray-200 hover:border-emerald-300 hover:bg-gray-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">
                        {getCountryFlagEmoji(country.countryCode)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-extrabold text-gray-900 truncate">
                          {country.countryName}
                        </div>
                        <div className="text-[10px] font-semibold text-gray-400">
                          {country.countryCode}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-black text-deepgreen tabular-nums">
                        {country.count}명
                      </div>
                      <div className="text-[10px] font-semibold text-gray-500 tabular-nums">
                        {pct}%
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-deepgreen transition-all duration-300"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Filter & IP Table */}
      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/60">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-deepgreen" />
            <h4 className="text-sm sm:text-base font-extrabold text-gray-800">
              실제 방문 고객 IP 목록 ({filteredLogs.length}건)
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="IP, 국가, 도시, 통신사 검색..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-deepgreen"
              />
            </div>

            <select
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="ALL">전체 국가</option>
              {countrySummaries.map((c) => (
                <option key={c.countryCode} value={c.countryCode}>
                  {c.countryName} ({c.count})
                </option>
              ))}
            </select>

            <select
              value={selectedDevice}
              onChange={(e) => setSelectedDevice(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="ALL">전체 기기</option>
              <option value="모바일">모바일</option>
              <option value="PC">PC</option>
              <option value="태블릿">태블릿</option>
            </select>
          </div>
        </div>

        {isLoading && logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            오늘 접속한 고객의 국가와 IP 정보를 불러오는 중입니다...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-3xl">🌐</div>
            <p className="text-sm font-bold text-gray-700">
              {logs.length === 0
                ? `${data?.visitDate || currentKstDate} 오늘 집계된 실제 방문 고객 IP가 아직 없습니다.`
                : '검색/필터 조건에 일치하는 접속 기록이 없습니다.'}
            </p>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              검색 엔진 봇(Google, Naver 등), 크롤러, 서버 자동 접속은 필터링되어 제외되며, 매일 한국시간 00:00에 목록이 초기화되어 새로 시작됩니다.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-bold text-gray-500">
                    <th className="py-3 px-4 w-12 text-center">#</th>
                    <th className="py-3 px-4">국가 / 지역</th>
                    <th className="py-3 px-4">실제 IP 주소</th>
                    <th className="py-3 px-4">통신사 / 네트워크</th>
                    <th className="py-3 px-4">접속 기기 · 브라우저</th>
                    <th className="py-3 px-4 text-right">최초 / 최근 접속 (KST)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {filteredLogs.map((item, idx) => {
                    const isSelf = Boolean(data?.currentAdminIp && data.currentAdminIp === item.ip);
                    const locationParts = [item.city, item.region].filter(
                      (v, i, arr) => Boolean(v) && arr.indexOf(v) === i
                    );
                    return (
                      <tr key={`${item.visitDate}-${item.ip}`} className="hover:bg-emerald-50/30 transition">
                        <td className="py-3 px-4 text-center font-bold text-gray-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="text-lg shrink-0">
                              {getCountryFlagEmoji(item.countryCode)}
                            </span>
                            <div>
                              <div className="font-bold text-gray-900">
                                {item.countryName || '알 수 없음'}
                                <span className="ml-1 text-[10px] font-semibold text-gray-400">
                                  ({item.countryCode || 'UNKNOWN'})
                                </span>
                              </div>
                              {locationParts.length > 0 && (
                                <div className="text-[11px] text-gray-500">
                                  {locationParts.join(' · ')}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-slate-800 tabular-nums">
                              {item.ip}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyIp(item.ip)}
                              title="IP 복사"
                              className="p-1 rounded-md hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition cursor-pointer"
                            >
                              {copiedIp === item.ip ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                현재 내 IP
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-gray-600 max-w-[220px] truncate" title={item.isp || '-'}>
                          {item.isp || '-'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1.5 text-gray-700 font-medium">
                            {renderDeviceIcon(item.deviceType)}
                            <span>{item.deviceType || 'PC'}</span>
                            {item.browserName && (
                              <span className="text-gray-400 text-[11px]">· {item.browserName}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          <div className="font-bold text-gray-800">
                            {formatKstTime(item.lastSeenAt)}
                            {item.visitCount > 1 && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                                {item.visitCount}회
                              </span>
                            )}
                          </div>
                          {item.firstSeenAt && item.firstSeenAt !== item.lastSeenAt && (
                            <div className="text-[10px] text-gray-400">
                              최초 {formatKstTime(item.firstSeenAt)}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-gray-100">
              {filteredLogs.map((item, idx) => {
                const isSelf = Boolean(data?.currentAdminIp && data.currentAdminIp === item.ip);
                const locationParts = [item.city, item.region].filter(
                  (v, i, arr) => Boolean(v) && arr.indexOf(v) === i
                );
                return (
                  <div key={`${item.visitDate}-${item.ip}`} className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-gray-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        <span className="text-lg shrink-0">
                          {getCountryFlagEmoji(item.countryCode)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-gray-900 truncate">
                            {item.countryName || '알 수 없음'}{' '}
                            <span className="text-[10px] text-gray-400">({item.countryCode})</span>
                          </div>
                          {locationParts.length > 0 && (
                            <div className="text-[11px] text-gray-500 truncate">
                              {locationParts.join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right text-[11px] font-bold text-gray-700 tabular-nums shrink-0">
                        {formatKstTime(item.lastSeenAt)}
                        {item.visitCount > 1 && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px]">
                            {item.visitCount}회
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 rounded-xl px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-800 tabular-nums">
                          {item.ip}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyIp(item.ip)}
                          className="p-1 rounded hover:bg-gray-200 text-gray-500 cursor-pointer"
                          title="IP 복사"
                        >
                          {copiedIp === item.ip ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {isSelf && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            현재 내 IP
                          </span>
                        )}
                      </div>
                      <div className="inline-flex items-center gap-1 text-[11px] text-gray-600 font-medium">
                        {renderDeviceIcon(item.deviceType)}
                        <span>{item.deviceType}</span>
                      </div>
                    </div>

                    {(item.isp || item.browserName) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
                        <span className="truncate">{item.isp || '-'}</span>
                        <span>{item.browserName}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AdminVisitorLogsPage;
