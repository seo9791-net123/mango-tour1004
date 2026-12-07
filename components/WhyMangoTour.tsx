import React from 'react';
import { Building2, Calculator, Headphones, ShieldCheck } from 'lucide-react';

interface WhyMangoTourProps {
  onCreateTripClick: () => void;
  onViewReviewsClick: () => void;
}

interface PromiseCard {
  point: string;
  title: string;
  subtitle: string;
  description: string;
  Icon: React.FC<{ className?: string }>;
}

const PROMISE_CARDS: PromiseCard[] = [
  {
    point: 'POINT 01',
    title: '100% 호치민 현지 직영',
    subtitle: '중간 수수료 없는 투명한 견적',
    description:
      '한국 대형 여행사의 하청을 거치지 않고 호치민 현지에 상주하는 전담팀이 직접 운영합니다. 불필요한 유통 마진을 뺀 합리적인 가격으로 명문 구장 티오프와 최고급 숙소를 선점해 드립니다.',
    Icon: Building2,
  },
  {
    point: 'POINT 02',
    title: '우리 일행만 단독 진행',
    subtitle: '노쇼핑 · 노옵션 · 프라이빗 의전',
    description:
      '모르는 사람들과 섞이는 패키지 일정은 없습니다. 공항 VIP 패스트트랙부터 전 일정 최신형 9인승 리무진 전용 차량, 한국어 가능 전담 가이드까지 오직 우리 팀만 케어합니다.',
    Icon: ShieldCheck,
  },
  {
    point: 'POINT 03',
    title: '국내 유일 1분 DIY 맞춤 견적',
    subtitle: '원하는 대로 고르고 즉시 PDF 확인',
    description:
      '견적 받는데 며칠씩 기다리지 마세요. 원하는 골프장, 숙소, 차량을 직접 선택하면 실시간 예상 견적과 상세 일정표가 즉시 생성되어 일행들과 PDF로 바로 공유할 수 있습니다.',
    Icon: Calculator,
  },
  {
    point: 'POINT 04',
    title: '호치민 상주 한국인 매니저',
    subtitle: '24시간 실시간 케어 & 안심 결제',
    description:
      '여행 중 갑작스러운 일정 변경이나 티오프 조율도 호치민 현지에 상주하는 한국인 담당자가 즉각 해결합니다. 원화(KRW) 국내 계좌이체 지원으로 편리하고 안전하게 예약하실 수 있습니다.',
    Icon: Headphones,
  },
];

const WhyMangoTour: React.FC<WhyMangoTourProps> = ({
  onCreateTripClick,
  onViewReviewsClick,
}) => {
  return (
    <section
      aria-labelledby="why-mango-tour-heading"
      className="w-full max-w-7xl mx-auto px-0 md:px-4 shrink-0"
    >
      <div className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm px-4 md:px-6 py-6 sm:py-8">
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-7">
          <span className="inline-block text-[11px] font-bold tracking-[0.18em] text-[#C5A028] uppercase mb-1.5">
            WHY MANGO TOUR
          </span>
          <h2
            id="why-mango-tour-heading"
            className="text-lg sm:text-2xl font-extrabold tracking-tight text-gray-900 leading-snug break-keep"
          >
            베트남 현지 직영의 품격, 왜 망고투어일까요?
          </h2>
          <p className="text-xs sm:text-sm text-[#5A5A60] mt-2 leading-relaxed break-keep">
            거품 없는 현지 직영가부터 100% 프라이빗 VIP 의전까지, 오직 당신만을 위한 여행을 설계합니다.
          </p>
        </div>

        {/* 4-Card Responsive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4">
          {PROMISE_CARDS.map(({ point, title, subtitle, description, Icon }) => (
            <article
              key={point}
              className="rounded-2xl border border-[#0B5D3B]/12 bg-[#FAFDFB] p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 hover:border-[#0B5D3B]/35 hover:shadow-md"
            >
              <div>
                {/* Top Row: POINT Badge + Minimal Emerald/Gold Icon */}
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#FFFDF4] border border-[#D4AF37]/45 text-[11px] font-extrabold tracking-wider text-[#8A6D1B] tabular-nums">
                    {point}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] border border-[#0B5D3B]/15 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#0B5D3B] stroke-[1.8]" aria-hidden="true" />
                  </div>
                </div>

                {/* Card Title & Sub-caption */}
                <h3 className="text-[15px] sm:text-base font-extrabold text-gray-900 tracking-tight leading-snug break-keep">
                  {title}
                </h3>
                <p className="text-xs font-bold text-[#0B5D3B] mt-1 break-keep">
                  {subtitle}
                </p>

                {/* Body Copy */}
                <p className="mt-3 pt-3 border-t border-black/[0.06] text-xs sm:text-[13px] text-[#4A4A50] leading-relaxed font-normal break-keep">
                  {description}
                </p>
              </div>
            </article>
          ))}
        </div>

        {/* Centered Dual CTA Buttons */}
        <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onCreateTripClick}
            className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-[#0B5D3B] hover:bg-[#084A2F] text-white font-bold text-xs sm:text-sm shadow-sm transition-all duration-200 active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            내 맘대로 1분 맞춤 견적 내보기 →
          </button>
          <button
            type="button"
            onClick={onViewReviewsClick}
            className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-white hover:bg-[#ECFDF5] text-[#0B5D3B] border border-[#0B5D3B] font-bold text-xs sm:text-sm transition-all duration-200 active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            실제 고객 라운딩 후기 보기
          </button>
        </div>
      </div>
    </section>
  );
};

export default WhyMangoTour;
