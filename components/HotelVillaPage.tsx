import React, { useState, useEffect } from 'react';
import { PageContent, Product, PageSection } from '../types';
import SectionDetailModal from './SectionDetailModal';
import SliderPopup from './SliderPopup';
import { getFreshImageUrl } from '../utils/imageUtils';
import { stripHtmlToPlainText } from '../utils/richTextUtils';
import { Compass, ArrowRight } from 'lucide-react';

interface Props {
  content: PageContent;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  onBack?: () => void;
}

const extractFirstImgSrc = (html: string): string | null => {
  if (!html) return null;
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match && match[1] ? match[1] : null;
};

const MagazineCard: React.FC<{
  section: PageSection;
  badgeLabel: string;
  fallbackImage: string;
  onClick: () => void;
}> = ({ section, badgeLabel, fallbackImage, onClick }) => {
  const [imgBroken, setImgBroken] = useState(false);
  const htmlImg =
    extractFirstImgSrc(section.detailContent || '') ||
    extractFirstImgSrc(section.content || '');
  const coverImg = htmlImg || section.detailImages?.[0] || fallbackImage;
  const imageUrl = getFreshImageUrl(coverImg);
  const previewText = stripHtmlToPlainText(section.content || section.detailContent || '');

  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left bg-white rounded-3xl border border-black/[0.08] overflow-hidden hover:-translate-y-1 hover:shadow-xl transition-all duration-300 flex flex-col cursor-pointer"
    >
      <div className="relative w-full aspect-video bg-gray-900 overflow-hidden">
        {imageUrl && !imgBroken ? (
          <img
            src={imageUrl}
            alt={section.title}
            referrerPolicy="no-referrer"
            onError={() => setImgBroken(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#064e3b] via-[#0a5c44] to-[#022c22] flex flex-col items-center justify-center p-4 text-center text-white/90">
            <Compass className="w-8 h-8 text-amber-300 mb-2 animate-pulse" />
            <span className="text-xs font-bold line-clamp-2">{section.title}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <span className="absolute top-3 left-3 bg-[#0A7E54] text-white text-[11px] font-extrabold px-3 py-1 rounded-full shadow-md">
          {badgeLabel}
        </span>
      </div>

      <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
        <div>
          <h3 className="text-lg sm:text-xl font-black text-gray-900 group-hover:text-[#0A7E54] transition-colors leading-snug line-clamp-2">
            {section.title}
          </h3>
          <p className="mt-2 text-sm text-gray-600 line-clamp-3 font-normal leading-relaxed">
            {previewText || '프리미엄 큐레이션 스토리를 만나보세요.'}
          </p>
        </div>

        <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
          <span className="text-xs font-bold text-[#0A7E54] flex items-center gap-1 group-hover:translate-x-1 transition-transform">
            <span>스토리 자세히 읽기</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </button>
  );
};

const GenericMagazinePage: React.FC<Props & { badgeLabel: string; pageLabel: string }> = ({
  content,
  badgeLabel,
  pageLabel,
}) => {
  const [selectedSection, setSelectedSection] = useState<PageSection | null>(null);
  const [isSliderOpen, setIsSliderOpen] = useState(false);

  useEffect(() => {
    const handleSubViewBack = (e: any) => {
      if (selectedSection) {
        setSelectedSection(null);
        e?.detail?.handled?.();
        return;
      }
      if (isSliderOpen) {
        setIsSliderOpen(false);
        e?.detail?.handled?.();
        return;
      }
    };
    window.addEventListener('mango_subview_back', handleSubViewBack as EventListener);
    return () => window.removeEventListener('mango_subview_back', handleSubViewBack as EventListener);
  }, [selectedSection, isSliderOpen]);

  const defaultHero = content.heroImage || '/assets/images/og_share_banner_1794831190273.jpg';
  const gallery = content.galleryImages || [];
  const sections = content.sections || [];

  return (
    <div className="bg-[#F2F2F7] text-[#3A3A3C] font-sans min-h-screen pb-16">
      {/* Slim Hero Banner (h-48 md:h-64) */}
      <div className="w-full bg-[#F2F2F7] pb-2 md:pb-4">
        <div className="max-w-7xl mx-auto px-0 md:px-4 pt-0 md:pt-3">
          <section
            className="relative h-48 md:h-64 flex items-center justify-center overflow-hidden bg-black rounded-none md:rounded-[24px] shadow-sm"
            style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
          >
            <div className="absolute inset-0 z-0 bg-cover bg-center">
              <img
                src={getFreshImageUrl(defaultHero)}
                alt={pageLabel}
                className="w-full h-full object-cover object-center opacity-65"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/30"></div>
            </div>

            <div className="relative z-10 text-center px-4 max-w-3xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 backdrop-blur-md text-emerald-300 text-xs font-extrabold mb-2 border border-emerald-400/30">
                <Compass className="w-3.5 h-3.5" />
                <span>{badgeLabel}</span>
              </span>
              <h1 className="text-xl xs:text-2xl sm:text-3xl md:text-4xl font-black text-white mb-2 tracking-tight drop-shadow-md">
                {content.heroTitle || `${pageLabel} 큐레이션 매거진`}
              </h1>
              <p className="text-xs sm:text-sm font-medium text-emerald-100 tracking-wide">
                {content.heroSubtitle || '망고투어가 엄선한 프리미엄 베트남 여행 가이드북'}
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 space-y-6">
        {/* Intro Box */}
        <div className="bg-white rounded-3xl shadow-xs p-6 sm:p-8 md:p-10 border border-black/[0.04] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {content.introImage && (
            <div className="lg:col-span-5 rounded-2xl overflow-hidden aspect-video bg-gray-100 shadow-sm">
              <img
                src={getFreshImageUrl(content.introImage)}
                alt="Intro"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className={`${content.introImage ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-3`}>
            <span className="text-xs font-extrabold text-[#0A7E54] tracking-widest uppercase">
              EDITORIAL INTRODUCTION
            </span>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-gray-900 leading-tight">
              {content.introTitle || `${pageLabel} 특별 스토리`}
            </h2>
            <p className="text-sm sm:text-base text-gray-700 leading-relaxed font-normal whitespace-pre-line">
              {content.introText || '베트남 현지에서 경험하는 가장 특별하고 가치 있는 여정을 만나보세요.'}
            </p>
          </div>
        </div>

        {/* Sections Grid */}
        {sections.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {sections.map((sec, idx) => {
              const fallback = gallery[idx % gallery.length] || defaultHero;
              return (
                <MagazineCard
                  key={idx}
                  section={sec}
                  badgeLabel={badgeLabel}
                  fallbackImage={fallback}
                  onClick={() => setSelectedSection(sec)}
                />
              );
            })}
          </div>
        )}

        {/* Lookbook Slides CTA */}
        {content.slides && content.slides.length > 0 && (
          <div className="bg-white rounded-3xl p-8 text-center border border-black/[0.04] space-y-3">
            <h3 className="text-lg font-black text-gray-900">{pageLabel.toUpperCase()} LOOKBOOK</h3>
            <p className="text-xs sm:text-sm text-gray-600">생생한 현장 화보와 룩북 슬라이드를 통해 베트남의 아름다운 풍경을 확인해 보세요.</p>
            <button
              type="button"
              onClick={() => setIsSliderOpen(true)}
              className="inline-flex items-center justify-center px-6 py-3 bg-[#0A7E54] hover:bg-[#086945] text-white rounded-2xl text-xs sm:text-sm font-extrabold transition shadow-sm cursor-pointer"
            >
              화보 룩북 슬라이드 전체보기
            </button>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedSection && (
        <SectionDetailModal
          section={selectedSection}
          pageLabel={pageLabel}
          onClose={() => setSelectedSection(null)}
        />
      )}

      {/* Lookbook Slider Popup */}
      {isSliderOpen && content.slides && (
        <SliderPopup slides={content.slides} onClose={() => setIsSliderOpen(false)} />
      )}
    </div>
  );
};

export const HotelVillaPage: React.FC<Props> = (props) => (
  <GenericMagazinePage {...props} badgeLabel="Stay Magazine" pageLabel="호텔&빌라" />
);
export default HotelVillaPage;

export const TourPage: React.FC<Props> = (props) => (
  <GenericMagazinePage {...props} badgeLabel="Travel Magazine" pageLabel="관광" />
);

export const FoodPage: React.FC<Props> = (props) => (
  <GenericMagazinePage {...props} badgeLabel="Gourmet Magazine" pageLabel="먹거리" />
);

export const CulturePage: React.FC<Props> = (props) => (
  <GenericMagazinePage {...props} badgeLabel="Culture Magazine" pageLabel="베트남 문화" />
);

export const ForMenPage: React.FC<Props> = (props) => (
  <GenericMagazinePage {...props} badgeLabel="Gentleman's Magazine" pageLabel="FOR MEN" />
);

export const BusinessPage: React.FC<Props> = (props) => (
  <GenericMagazinePage {...props} badgeLabel="Business Magazine" pageLabel="비지니스" />
);

export const EventPage: React.FC<Props> = (props) => (
  <GenericMagazinePage {...props} badgeLabel="Special Issue" pageLabel="이벤트" />
);
