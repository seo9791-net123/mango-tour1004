import React from 'react';
import { PageContent } from '../types';
import PageSectionList from './PageSectionList';
import BackButton from './BackButton';
import { getFreshImageUrl } from '../utils/imageUtils';

interface Props {
  content: PageContent;
  onBack: () => void;
}

const FoodPage: React.FC<Props> = ({ content, onBack }) => {
  return (
    <div className="bg-[#F2F2F7] text-[#3A3A3C] font-sans">
      {/* Compact Hero (non-sticky on mobile to prevent scroll jitter) */}
      <div className="md:sticky md:top-[var(--site-header-height,53px)] md:z-20 w-full bg-[#F2F2F7] pb-2 md:pb-3">
        <div className="max-w-7xl mx-auto px-0 md:px-4 pt-0 md:pt-3">
          <section
            className="relative h-[220px] md:h-[240px] lg:h-[260px] flex items-center justify-center overflow-hidden bg-black rounded-none md:rounded-[20px] shadow-none md:shadow-sm"
            style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
          >
            <div
              className="absolute inset-0 z-0 bg-cover bg-center"
              style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
            >
              <img src={getFreshImageUrl(content.heroImage)} alt="Hero" className="w-full h-full object-cover object-center opacity-60" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/25"></div>
            </div>
            
            <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-50">
              <BackButton onClick={onBack} variant="hero" label="뒤로가기" />
            </div>

            <div className="relative z-10 text-center px-4 pt-4 sm:pt-2 md:pt-0">
               <h1 className="text-xl xs:text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-0.5 sm:mb-1 uppercase drop-shadow tracking-tight">{content.heroTitle}</h1>
               <p className="text-[10px] xs:text-[11px] md:text-sm text-emerald-300 font-semibold tracking-widest">{content.heroSubtitle}</p>
            </div>
          </section>
        </div>
      </div>

      <section className="pt-0 pb-0 max-w-7xl mx-auto px-0 md:px-4 space-y-2.5 md:space-y-4">
        <div className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm p-5 sm:p-6 md:p-7 text-left">
           <h2 className="text-xl xs:text-2xl md:text-3xl font-bold uppercase mb-2 text-gray-900 tracking-tight">{content.introTitle}</h2>
           <p className="text-sm xs:text-base md:text-lg leading-relaxed text-[#3A3A3C] font-normal whitespace-pre-line">{content.introText}</p>
        </div>
           
        <PageSectionList sections={content.sections} pageLabel="먹거리" />

        <div className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm p-4 sm:p-5 space-y-3.5">
           <div className="w-full relative h-[220px] xs:h-[260px] md:h-[320px] overflow-hidden rounded-2xl group">
              <img src={getFreshImageUrl(content.introImage)} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" alt="Main Food" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex items-end p-5">
                 <div className="text-white">
                    <h3 className="text-lg xs:text-2xl font-bold mb-1 tracking-tight">Signature Vietnamese Dish</h3>
                    <p className="text-xs xs:text-sm font-normal opacity-90">베트남의 영혼을 담은 최고의 요리를 만나보세요.</p>
                 </div>
              </div>
           </div>

           <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
               {content.galleryImages.map((img, idx) => (
                   <div key={idx} className="group overflow-hidden rounded-2xl h-32 xs:h-36 sm:h-40 relative bg-[#F2F2F7]">
                      <img src={getFreshImageUrl(img)} className="w-full h-full object-cover transform group-hover:scale-105 transition duration-500" alt={`Food Gallery ${idx}`} />
                   </div>
               ))}
           </div>
        </div>
      
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-4 text-center">
           <div className="p-5 bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm space-y-1.5">
              <div className="text-2xl">🍜</div>
              <h4 className="text-sm font-bold text-gray-900">오리지널 쌀국수</h4>
              <p className="text-[#8E8E93] text-xs leading-relaxed">깊고 진한 육수의 베트남 전통 맛집만을 엄선하여 안내합니다.</p>
           </div>
           <div className="p-5 bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm space-y-1.5">
              <div className="text-2xl">🦞</div>
              <h4 className="text-sm font-bold text-gray-900">붕따우 해산물</h4>
              <p className="text-[#8E8E93] text-xs leading-relaxed">항구 도시 붕따우의 신선한 해산물을 즐기세요.</p>
           </div>
           <div className="p-5 bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm space-y-1.5">
              <div className="text-2xl">🍹</div>
              <h4 className="text-sm font-bold text-gray-900">루프탑 디너</h4>
              <p className="text-[#8E8E93] text-xs leading-relaxed">호치민 시내의 화려한 야경과 함께하는 로맨틱한 정찬입니다.</p>
           </div>
        </div>
      </section>
    </div>
  );
};

export default FoodPage;
