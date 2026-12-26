
import React, { useState, useEffect, useRef, useCallback } from 'react';
import HeroSlider from './components/HeroSlider';
import NoticeBar from './components/NoticeBar';
import IconMenu from './components/IconMenu';
import HomeFeaturedProducts from './components/HomeFeaturedProducts';
import HomeFeaturedReviews from './components/HomeFeaturedReviews';
import HomePostDetailModal from './components/HomePostDetailModal';
import ProductDetailModal from './components/ProductDetailModal';
import VideoGallery from './components/VideoGallery';
import CommunityBoard from './components/CommunityBoard';
import ChatRoom from './components/ChatRoom';
import ChatNotificationToast from './components/ChatNotificationToast';
import QuotationModal from './components/QuotationModal';
import AdminDashboard from './components/AdminDashboard';
import CategoryPage from './components/CategoryPage';
import BusinessPage from './components/BusinessPage';
import HotelVillaPage from './components/HotelVillaPage';
import GolfPage from './components/GolfPage';
import FoodPage from './components/FoodPage';
import CulturePage from './components/CulturePage';
import ForMenPage from './components/ForMenPage';
import TourPage from './components/TourPage';
import EventPage from './components/EventPage';
import TripPlanner from './components/TripPlanner';
import BottomNav from './components/BottomNav';
import Privacy from './components/Privacy';
import Terms from './components/Terms';
import SplashScreen from './components/SplashScreen';
import VietnamWeatherBadge from './components/VietnamWeatherBadge';
import TravelStyleTestModal from './components/TravelStyleTestModal';
import { COMPANY_INFO, INITIAL_PRODUCTS, INITIAL_VIDEOS, INITIAL_POSTS, HERO_IMAGES, SUB_MENU_ITEMS, normalizeMenuItemsOrder, INITIAL_PAGE_CONTENTS, INITIAL_POPUP, INITIAL_RECOMMENDED_DISCOUNT_POPUP, INITIAL_NOTICES, INITIAL_CUSTOM_PACKAGES, INITIAL_MASTER_OPTION_POOL } from './constants';
import { User, Product, VideoItem, CommunityPost, Comment as PostComment, PageContent, MenuItem, PopupNotification, RecommendedDiscountPopup, NoticeItem, CustomTripPackage, MasterOptionPool, ChatMessage, QuotationVisibilitySettings, TravelStyleDiyTransfer } from './types';
import { supabaseService } from './services/supabaseService';
import { fetchProductsFromCsvSheet, getProductsSheetUrl, mergeProductsWithSupabaseOverrides } from './services/googleSheetService';
import { updateSupabaseCredentials, clearAdminSessionToken, isSupabaseConfigured } from './services/supabaseClient';
import { setCloudinaryConfig, getCloudinaryConfig } from './services/uploadService';
import { debounce } from './utils/debounce';
import { normalizeProductFiveStarText, replaceFiveStarWithLuxuryHotel, unifyDinnerText } from './utils/productDisplayUtils';
import CustomDialogHost from './components/CustomDialogHost';
import BackButton from './components/BackButton';
import WelcomePopupModal from './components/WelcomePopupModal';
import { appAlert } from './services/dialogService';
import { initVisitorAnalyticsSession, trackVisitorAction } from './utils/analyticsTracker';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  
  // Routing State & Privacy / Terms Route Detection
  type PageType = 'home' | 'admin' | 'category' | 'privacy' | 'terms';

  interface HistoryEntry {
    page: PageType;
    category: string | null;
  }

  // 개인정보 주소 (/privacy, /policy 등) 접근 시 개인정보처리방침 감지
  const checkIsPrivacyRoute = (): boolean => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    const search = window.location.search.toLowerCase();
    const hash = window.location.hash.toLowerCase();

    // 기본 루트 ('/' 또는 '') 접속 시에는 메인 화면 표시
    if (path === '/' || path === '') {
      if (search.includes('page=privacy') || hash === '#privacy') return true;
      return false;
    }

    return (
      path.startsWith('/privacy') ||
      path.startsWith('/policy') ||
      search.includes('page=privacy') ||
      hash === '#privacy'
    );
  };

  // 이용약관 주소 (/terms, /tos 등) 접근 시 이용약관 감지
  const checkIsTermsRoute = (): boolean => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    const search = window.location.search.toLowerCase();
    const hash = window.location.hash.toLowerCase();

    // 기본 루트 ('/' 또는 '') 접속 시에는 메인 화면 표시
    if (path === '/' || path === '') {
      if (search.includes('page=terms') || hash === '#terms') return true;
      return false;
    }

    return (
      path.startsWith('/terms') ||
      path.startsWith('/tos') ||
      search.includes('page=terms') ||
      hash === '#terms'
    );
  };

  const getInitialPage = (): PageType => {
    if (checkIsPrivacyRoute()) return 'privacy';
    if (checkIsTermsRoute()) return 'terms';
    return 'home';
  };

  const [currentPage, setCurrentPage] = useState<PageType>(() => getInitialPage());
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [navHistory, setNavHistory] = useState<HistoryEntry[]>(() => [
    { page: getInitialPage(), category: null }
  ]);

  // Data State
  const [heroImages, setHeroImages] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('mango_hero_images_db');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return HERO_IMAGES;
  });
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    try {
      const saved = localStorage.getItem('mango_menu_items_db');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return normalizeMenuItemsOrder(parsed);
      }
    } catch {}
    return SUB_MENU_ITEMS;
  });
  const extractTourIdFromLocation = (): string | null => {
    if (typeof window === 'undefined') return null;
    const match = window.location.pathname.match(/^\/tour\/([^/?#]+)/i);
    if (!match || !match[1]) return null;
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  };

  const [pendingTourId, setPendingTourId] = useState<string | null>(() => extractTourIdFromLocation());
  const preTourPathRef = useRef<string>('/');

  const PRODUCT_OVERRIDES_CACHE_KEY = 'mango_product_overrides_v1';
  const loadCachedProductOverrides = (): Product[] => {
    try {
      const raw = localStorage.getItem(PRODUCT_OVERRIDES_CACHE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  const saveCachedProductOverrides = (items: Product[]) => {
    try {
      localStorage.setItem(PRODUCT_OVERRIDES_CACHE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('Failed to cache product overrides:', e);
    }
  };

  const sheetProductsRef = useRef<Product[]>([]);
  const dbOverridesRef = useRef<Product[]>(loadCachedProductOverrides());

  const [products, setProducts] = useState<Product[]>(() => {
    if (getProductsSheetUrl()) {
      return [];
    }
    const saved = localStorage.getItem('mango_products_db');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((p: Product) => normalizeProductFiveStarText(p));
        }
      } catch {
        // fallback
      }
    }
    return INITIAL_PRODUCTS.map((p) => normalizeProductFiveStarText(p));
  });
  const productsRef = useRef<Product[]>(products);
  productsRef.current = products;
  const [isProductsLoading, setIsProductsLoading] = useState<boolean>(() => Boolean(getProductsSheetUrl()));
  const [videos, setVideos] = useState<VideoItem[]>(() => {
    try {
      const saved = localStorage.getItem('mango_videos_db');
      if (saved) {
        const parsed = JSON.parse(saved);
        const cleaned = Array.isArray(parsed) ? parsed.filter((v: any) => v?.url && !v.url.startsWith('blob:')) : [];
        if (cleaned.length > 0) return cleaned;
      }
    } catch {
      // ignore
    }
    return INITIAL_VIDEOS;
  });
  const [posts, setPosts] = useState<CommunityPost[]>(INITIAL_POSTS);
  const [pageContents, setPageContents] = useState<Record<string, PageContent>>(() => {
    try {
      const saved = localStorage.getItem('mango_page_contents_db');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          return { ...INITIAL_PAGE_CONTENTS, ...parsed };
        }
      }
    } catch {}
    return INITIAL_PAGE_CONTENTS;
  });
  const cleanCustomPackages = (pkgs: CustomTripPackage[]): CustomTripPackage[] => {
    return pkgs.map(pkg => {
      // Find matching template in INITIAL_CUSTOM_PACKAGES if it's one of preset packages (pkg-1 ~ pkg-10)
      const template = INITIAL_CUSTOM_PACKAGES.find(t => t.id === pkg.id);
      
      let baseOptions = template && pkg.id.startsWith('pkg-')
        ? [...template.options] 
        : [...(pkg.options || [])];

      // Filter out caddy/cart if any
      baseOptions = baseOptions.filter(
        opt => !opt.name.includes('전동카트') && !opt.name.includes('캐디 피') && !opt.name.includes('캐디피')
      );

      // 1. Ensure Fast Track option exists ($60/person)
      const hasFastTrack = baseOptions.some(opt => 
        opt.name.includes('패스트 트랙') || opt.name.includes('Fast Track') || opt.id.includes('fasttrack')
      );
      if (!hasFastTrack) {
        baseOptions.push({
          id: `opt-${pkg.id}-fasttrack`,
          category: 'etc',
          name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)',
          description: '공항 도착 시 VIP 전용 패스트트랙 라인으로 대기 없이 초고속 입국 심사 및 수하물 수취 케어',
          priceUSD: 60,
          isDefaultIncluded: false
        });
      } else {
        baseOptions = baseOptions.map(opt => {
          if (opt.name.includes('패스트 트랙') || opt.name.includes('Fast Track') || opt.id.includes('fasttrack')) {
            return {
              ...opt,
              name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)',
              description: '공항 도착 시 VIP 전용 패스트트랙 라인으로 대기 없이 초고속 입국 심사 및 수하물 수취 케어',
              priceUSD: 60,
              isDefaultIncluded: false
            };
          }
          return opt;
        });
      }

      // 2. Ensure Vehicle option matches 5-day travel schedule (1대 1일 $100 기준, 5일간 $500 -> 4인 기준 1인 $125)
      baseOptions = baseOptions.map(opt => {
        if (opt.category === 'vehicle') {
          return {
            ...opt,
            name: '전 일정 단독 VIP 전용 리무진 밴 (5일간 / 1일 $100 기준)',
            description: '공항 픽업/샌딩 + 골프장 + 시내 투어 기사/유류비 포함 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)',
            priceUSD: 125,
            isDefaultIncluded: true
          };
        }
        return opt;
      });

      // 3. Ensure Guide option matches 5-day travel schedule (1일 $120 기준, 5일간 $600 -> 4인 기준 1인 $150)
      baseOptions = baseOptions.map(opt => {
        if (opt.category === 'guide' || opt.name.includes('가이드')) {
          return {
            ...opt,
            name: '한국어 전문 가이드 전 일정 동행 (5일간 / 1일 기준 $120)',
            description: '골프 체크인/아웃 지원, 일정 조율 및 시내 올케어 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)',
            priceUSD: 150
          };
        }
        return opt;
      });

      // 4. Ensure Lodging option is 1인 객실 기준 (1인 1실) and 5성급 is updated to 고급 호텔
      baseOptions = baseOptions.map(opt => {
        if (opt.category === 'hotel') {
          let updatedName = opt.name
            .replace(/5성급\s*호텔/g, '고급 호텔')
            .replace(/5성급/g, '고급')
            .replace(/2인\s*1실/g, '1인 객실 기준')
            .replace(/2인1실/g, '1인 객실 기준');
          if (!updatedName.includes('1인')) {
            updatedName = `${updatedName} (1인 객실 기준)`;
          }
          let updatedDesc = (opt.description || '')
            .replace(/5성급\s*호텔/g, '고급 호텔')
            .replace(/5성급/g, '고급');
          if (!updatedDesc.includes('1인 1실') && !updatedDesc.includes('1인실')) {
            updatedDesc = updatedDesc ? `${updatedDesc} (전 일정 1인 1실 단독 객실)` : '전 일정 1인 1실 단독 객실 사용 & 조식 포함';
          }
          return {
            ...opt,
            name: updatedName,
            description: updatedDesc
          };
        }
        return opt;
      });

      // 5. Ensure Massage option is default included ($50)
      const hasMassage = baseOptions.some(opt => opt.name.includes('마사지') || opt.id.includes('spa'));
      if (!hasMassage) {
        baseOptions.push({
          id: `opt-${pkg.id}-spa`,
          category: 'activity',
          name: 'VIP 전신 힐링 마사지 (90분)',
          description: '골프 라운딩 후 피로를 풀어주는 프리미엄 마사지 & 스파 케어 (기본 선택 포함)',
          priceUSD: 50,
          isDefaultIncluded: true
        });
      } else {
        baseOptions = baseOptions.map(opt => {
          if (opt.name.includes('마사지') || opt.id.includes('spa')) {
            const desc = opt.description || '골프 라운딩 후 피로를 풀어주는 프리미엄 마사지 & 스파 케어';
            return {
              ...opt,
              category: 'activity',
              name: opt.name.includes('VIP') ? opt.name : 'VIP 전신 힐링 마사지 (90분)',
              description: desc.includes('기본 선택 포함') ? desc : `${desc} (기본 선택 포함)`,
              priceUSD: 50,
              isDefaultIncluded: true
            };
          }
          return opt;
        });
      }

      // 6. Ensure Meal option is selectable (isDefaultIncluded: false) with 1일 $50 × 4일 = $200 pricing
      const hasMeal = baseOptions.some(opt => opt.category === 'meal' || opt.name.includes('특식') || opt.name.includes('석식'));
      if (!hasMeal) {
        baseOptions.push({
          id: `opt-${pkg.id}-meal`,
          category: 'meal',
          name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)',
          description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)',
          priceUSD: 200,
          isDefaultIncluded: false
        });
      } else {
        baseOptions = baseOptions.map(opt => {
          if (opt.category === 'meal' || opt.name.includes('특식') || opt.name.includes('석식')) {
            return {
              ...opt,
              category: 'meal',
              name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)',
              description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)',
              priceUSD: 200,
              isDefaultIncluded: false
            };
          }
          return opt;
        });
      }

      // 7. Sort options order: golf (1) -> hotel (2) -> vehicle (3) -> guide (4) -> etc (5) -> activity/massage (6) -> meal (7) -> other (8)
      const catOrder: Record<string, number> = {
        golf: 1,
        hotel: 2,
        vehicle: 3,
        guide: 4,
        etc: 5,
        activity: 6,
        meal: 7
      };
      baseOptions.sort((a, b) => {
        const orderA = catOrder[a.category] ?? 8;
        const orderB = catOrder[b.category] ?? 8;
        return orderA - orderB;
      });

      // Highlight Badges & Text Update (5성급 -> 고급 호텔)
      let badges = (pkg.highlightBadges ? [...pkg.highlightBadges] : ['4박 5일']).map(b => 
        b.replace(/5성급\s*호텔/g, '고급 호텔').replace(/호치민 5성급/g, '호치민 고급 호텔').replace(/달랏 5성급 리조트/g, '달랏 고급 리조트').replace(/5성급/g, '고급')
      );
      if (!badges.includes('1인 1실 숙박')) {
        badges.splice(1, 0, '1인 1실 숙박');
      }

      const defaultTotal = baseOptions.reduce((sum, opt) => opt.isDefaultIncluded ? sum + (opt.priceUSD || 0) : sum, 0);

      const normalizedItinerary = pkg.itinerary
        ? pkg.itinerary.map(dayItem => ({
            ...dayItem,
            title: unifyDinnerText(dayItem.title),
            activities: (dayItem.activities || []).map(act => unifyDinnerText(act)),
          }))
        : pkg.itinerary;

      return {
        ...pkg,
        subtitle: pkg.subtitle ? pkg.subtitle.replace(/5성급\s*호텔/g, '고급 호텔').replace(/5성급/g, '고급') : pkg.subtitle,
        summary: pkg.summary ? pkg.summary.replace(/5성급\s*호텔/g, '고급 호텔').replace(/5성급/g, '고급') : pkg.summary,
        basePriceUSD: defaultTotal > 0 ? defaultTotal : (template?.basePriceUSD || pkg.basePriceUSD),
        highlightBadges: badges,
        itinerary: normalizedItinerary,
        options: baseOptions
      };
    });
  };

  const cleanMasterOptionPool = (pool: MasterOptionPool): MasterOptionPool => {
    const existingGolf = pool.golfCourses || [];
    const existingGolfIds = new Set(existingGolf.map(g => g.id));
    // Ensure new Mui Ne / Nha Trang courses are available for legacy localStorage pools without overwriting user-edited ones
    const missingRegionalGolf = (!existingGolf.some(g => g.location === '무이네' || g.location === '나트랑'))
      ? INITIAL_MASTER_OPTION_POOL.golfCourses.filter(g => (g.location === '무이네' || g.location === '나트랑') && !existingGolfIds.has(g.id))
      : [];
    const mergedGolf = [...existingGolf, ...missingRegionalGolf].map(gc => ({
      ...gc,
      priceUSD: gc.priceUSD !== undefined ? gc.priceUSD : Math.max(80, 155 + (gc.priceDeltaUSD || 0))
    }));

    const vehicleDefaultsMap = new Map(INITIAL_MASTER_OPTION_POOL.vehicles.map(v => [v.id, v]));
    const rawVehicles = (pool.vehicles && pool.vehicles.length > 0) ? pool.vehicles : INITIAL_MASTER_OPTION_POOL.vehicles;
    const mergedVehicles = rawVehicles.map(v => {
      const def = vehicleDefaultsMap.get(v.id);
      const inferredShort =
        v.shortName ||
        (v.name.includes('7인승') ? '7인승' :
         v.name.includes('9인승') ? '9인승' :
         v.name.includes('16인승') ? '16인승' :
         (v.name.includes('26인승') || v.name.includes('28인승') || v.name.includes('18~28')) ? '26인승' :
         v.name.slice(0, 6));
      return {
        ...v,
        shortName: inferredShort,
        icon: v.icon || def?.icon || '🚐',
        pricePerDayUSD: v.pricePerDayUSD !== undefined ? v.pricePerDayUSD : (def?.pricePerDayUSD ?? Math.max(15, 25 + Math.round((v.priceDeltaUSD || 0) / 5)))
      };
    });

    const regionDefaults = INITIAL_MASTER_OPTION_POOL.diyRegions || [];
    const mergedRegions = (pool.diyRegions && pool.diyRegions.length > 0 ? pool.diyRegions : regionDefaults).map((reg) => {
      const def = regionDefaults.find(d => d.id === reg.id || d.name === reg.name);
      return {
        ...reg,
        icon: reg.icon || def?.icon || '🌴',
        image: reg.image || def?.image,
      };
    });

    return {
      ...pool,
      diyRegions: mergedRegions,
      golfCourses: mergedGolf,
      tourOptions: (pool.tourOptions && pool.tourOptions.length > 0) ? pool.tourOptions : INITIAL_MASTER_OPTION_POOL.tourOptions,
      accommodationTiers: (pool.accommodationTiers && pool.accommodationTiers.length > 0) ? pool.accommodationTiers : INITIAL_MASTER_OPTION_POOL.accommodationTiers,
      accommodations: (pool.accommodations || []).map(acc => ({
        ...acc,
        name: acc.name.replace(/5성급\s*호텔/g, '고급 호텔').replace(/5성급/g, '고급').replace(/2인\s*1실/g, '1인 객실 기준').replace(/2인1실/g, '1인 객실 기준'),
        description: acc.description.replace(/5성급\s*호텔/g, '고급 호텔').replace(/5성급/g, '고급').replace(/2인\s*1실/g, '1인 1실').replace(/2인1실/g, '1인 1실'),
        badge: acc.badge ? acc.badge.replace(/5성급\s*호텔/g, '고급 호텔').replace(/5성급\s*1인실/g, '고급 호텔 1인실').replace(/5성급/g, '고급') : acc.badge
      })),
      vehicles: mergedVehicles,
      extraServices: (pool.extraServices && pool.extraServices.length > 0) ? pool.extraServices : INITIAL_MASTER_OPTION_POOL.extraServices,
      dinnerOptions: (pool.dinnerOptions && pool.dinnerOptions.length > 0) ? pool.dinnerOptions : INITIAL_MASTER_OPTION_POOL.dinnerOptions,
      guides: (pool.guides || []).map(gui => {
        if (gui.id === 'gui-1' || gui.name.includes('가이드')) {
          return {
            ...gui,
            name: gui.name.includes('120') ? gui.name : `${gui.name} (1일 기준 $120)`,
            description: gui.description.includes('120') ? gui.description : `${gui.description} (1일 기준 $120)`
          };
        }
        return gui;
      })
    };
  };

  const [popup, setPopup] = useState<PopupNotification>(() => {
    try {
      const saved = localStorage.getItem('mango_popup_db');
      if (saved) {
        return { ...INITIAL_POPUP, ...JSON.parse(saved) };
      }
    } catch {}
    return INITIAL_POPUP;
  });
  const [recommendedDiscountPopup, setRecommendedDiscountPopup] = useState<RecommendedDiscountPopup>(() => {
    try {
      const saved = localStorage.getItem('mango_recommended_discount_popup_db');
      const base = saved ? { ...INITIAL_RECOMMENDED_DISCOUNT_POPUP, ...JSON.parse(saved) } : INITIAL_RECOMMENDED_DISCOUNT_POPUP;
      return {
        ...base,
        benefitSummary: replaceFiveStarWithLuxuryHotel(base.benefitSummary || ''),
      };
    } catch {
      return INITIAL_RECOMMENDED_DISCOUNT_POPUP;
    }
  });
  const [notices, setNotices] = useState<NoticeItem[]>(() => {
    try {
      const saved = localStorage.getItem('mango_notices_db');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return INITIAL_NOTICES;
  });
  const [customPackages, setCustomPackages] = useState<CustomTripPackage[]>(() => {
    try {
      const saved = localStorage.getItem('mango_custom_packages_db');
      const raw = saved ? JSON.parse(saved) : INITIAL_CUSTOM_PACKAGES;
      return cleanCustomPackages(Array.isArray(raw) ? raw : INITIAL_CUSTOM_PACKAGES);
    } catch {
      return cleanCustomPackages(INITIAL_CUSTOM_PACKAGES);
    }
  });
  const [masterOptionPool, setMasterOptionPool] = useState<MasterOptionPool>(() => {
    try {
      const saved = localStorage.getItem('mango_master_options_pool_db');
      const raw = saved ? JSON.parse(saved) : INITIAL_MASTER_OPTION_POOL;
      return cleanMasterOptionPool(raw && typeof raw === 'object' ? raw : INITIAL_MASTER_OPTION_POOL);
    } catch {
      return cleanMasterOptionPool(INITIAL_MASTER_OPTION_POOL);
    }
  });
  const [quotationSettings, setQuotationSettings] = useState<QuotationVisibilitySettings>(() => {
    try {
      const saved = localStorage.getItem('mango_quotation_settings_db');
      if (saved) return { showDetailedCostsToCustomers: false, ...JSON.parse(saved) };
    } catch {}
    return { showDetailedCostsToCustomers: false };
  });
  const [adminShowDetailedCosts, setAdminShowDetailedCosts] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mango_admin_show_detailed_costs_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [showPopup, setShowPopup] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [incomingChatToast, setIncomingChatToast] = useState<ChatMessage | null>(null);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [isSplashExiting, setIsSplashExiting] = useState(false);
  const splashMountTimeRef = useRef<number>(Date.now());
  const [isLocalMode, setIsLocalMode] = useState(false);

  useEffect(() => {
    if (!isDataLoaded) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const minDisplayMs = prefersReducedMotion ? 150 : 1650;
    const exitDurationMs = prefersReducedMotion ? 150 : 720;

    const elapsed = Date.now() - splashMountTimeRef.current;
    const delayBeforeExit = Math.max(0, minDisplayMs - elapsed);

    let unmountTimer: number | undefined;
    const exitTimer = window.setTimeout(() => {
      setIsSplashExiting(true);
      unmountTimer = window.setTimeout(() => {
        setShowSplash(false);
      }, exitDurationMs);
    }, delayBeforeExit);

    return () => {
      window.clearTimeout(exitTimer);
      if (unmountTimer !== undefined) {
        window.clearTimeout(unmountTimer);
      }
    };
  }, [isDataLoaded]);

  const handleIncomingChatMessage = (msg: ChatMessage) => {
    if (!isChatOpen) {
      setUnreadChatCount(prev => prev + 1);
      setIncomingChatToast(msg);
    }
  };

  const handleOpenChatFromToast = () => {
    setIsChatOpen(true);
    setUnreadChatCount(0);
    setIncomingChatToast(null);
  };

  // --- Session Persistence & URL Sync Handling ---
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const syncConfig = params.get('sync_config');
      if (syncConfig) {
        try {
          const decoded = JSON.parse(decodeURIComponent(atob(syncConfig)));
          if (decoded.sbUrl && decoded.sbAnonKey) {
            updateSupabaseCredentials(decoded.sbUrl, decoded.sbAnonKey);
          }
          if (decoded.cloudName && decoded.uploadPreset) {
            setCloudinaryConfig(decoded.cloudName, decoded.uploadPreset);
          }
          console.log("✅ Sync config applied from URL parameter!");
        } catch (e) {
          console.warn("Failed to parse sync_config:", e);
        }
      }
      if (params.get('sync_config') || params.get('fb_config')) {
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    }

    const savedUser = localStorage.getItem('mango_user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        console.error("Failed to parse saved user", e);
      }
    }
  }, []);

  useEffect(() => {
    if (user) {
      const { passwordHash: _omit, ...safeUser } = user;
      localStorage.setItem('mango_user', JSON.stringify(safeUser));
    } else {
      localStorage.removeItem('mango_user');
    }
  }, [user]);

  // Persist products, custom packages, and master option pool locally
  useEffect(() => {
    try {
      localStorage.setItem('mango_products_db', JSON.stringify(products));
    } catch (e) {
      console.warn("Failed to persist products:", e);
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem('mango_custom_packages_db', JSON.stringify(customPackages));
    } catch (e) {
      console.warn("Failed to persist custom packages:", e);
    }
  }, [customPackages]);

  useEffect(() => {
    try {
      localStorage.setItem('mango_master_options_pool_db', JSON.stringify(masterOptionPool));
    } catch (e) {
      console.warn("Failed to persist master options pool:", e);
    }
  }, [masterOptionPool]);

  useEffect(() => {
    try {
      localStorage.setItem('mango_videos_db', JSON.stringify(videos));
    } catch (e) {
      console.warn("Failed to persist videos:", e);
    }
  }, [videos]);

  // Persist hero images locally
  useEffect(() => {
    try {
      localStorage.setItem('mango_hero_images_db', JSON.stringify(heroImages));
    } catch (e) {
      console.warn("Failed to persist hero images:", e);
    }
  }, [heroImages]);

  // Persist menu items locally
  useEffect(() => {
    try {
      localStorage.setItem('mango_menu_items_db', JSON.stringify(menuItems));
    } catch (e) {
      console.warn("Failed to persist menu items:", e);
    }
  }, [menuItems]);

  // Persist page contents locally
  useEffect(() => {
    try {
      localStorage.setItem('mango_page_contents_db', JSON.stringify(pageContents));
    } catch (e) {
      console.warn("Failed to persist page contents:", e);
    }
  }, [pageContents]);

  // --- Supabase Cloud Integration Handlers ---
  const [cloudSyncStatus, setCloudSyncStatus] = useState<{
    state: 'idle' | 'saving' | 'synced' | 'error';
    lastSyncedAt?: string;
    errorMessage?: string;
  }>({ state: 'idle' });

  // Queued Sync Runner (prevents dropping edits made while an earlier sync is still in-flight)
  const isSyncing = useRef<Record<string, boolean>>({});
  const queuedSyncTasks = useRef<Record<string, (() => Promise<any>) | null>>({});
  const activeSyncPromises = useRef<Record<string, Promise<{ success: boolean; skipped?: boolean; errorMessage?: string }> | null>>({});

  const runQueuedSync = useCallback(async (
    key: string,
    task: () => Promise<any>
  ): Promise<{ success: boolean; skipped?: boolean; errorMessage?: string }> => {
    if (isSyncing.current[key]) {
      queuedSyncTasks.current[key] = task;
      if (activeSyncPromises.current[key]) {
        return await activeSyncPromises.current[key]!;
      }
      return { success: true };
    }

    const runner = (async (): Promise<{ success: boolean; skipped?: boolean; errorMessage?: string }> => {
      isSyncing.current[key] = true;
      setCloudSyncStatus(prev => ({ ...prev, state: 'saving', errorMessage: undefined }));
      try {
        let currentTask: (() => Promise<any>) | null = task;
        let anySkipped = false;
        while (currentTask) {
          queuedSyncTasks.current[key] = null;
          const res = await currentTask();
          if (res && typeof res === 'object' && res.skipped) {
            anySkipped = true;
          }
          currentTask = queuedSyncTasks.current[key];
        }
        if (!anySkipped) {
          setCloudSyncStatus({
            state: 'synced',
            lastSyncedAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          });
          return { success: true, skipped: false };
        } else {
          setCloudSyncStatus(prev => (prev.state === 'saving' ? { ...prev, state: 'idle' } : prev));
          return { success: true, skipped: true };
        }
      } catch (e: any) {
        const errorMessage = e?.message || 'Supabase 클라우드 저장 중 오류가 발생했습니다.';
        setCloudSyncStatus({
          state: 'error',
          errorMessage,
        });
        return { success: false, errorMessage };
      } finally {
        isSyncing.current[key] = false;
        activeSyncPromises.current[key] = null;
      }
    })();

    activeSyncPromises.current[key] = runner;
    return await runner;
  }, []);

  const debouncedSyncProducts = useRef(debounce(async (newProducts: Product[]) => {
    await runQueuedSync('products', () => supabaseService.syncCollection('products', newProducts));
  }, 1500)).current;

  const debouncedSyncVideos = useRef(debounce(async (newVideos: VideoItem[]) => {
    await runQueuedSync('videos', () => supabaseService.syncCollection('videos', newVideos));
  }, 1500)).current;

  const debouncedSyncPosts = useRef(debounce(async (newPosts: CommunityPost[]) => {
    await runQueuedSync('posts', () => supabaseService.syncCollection('posts', newPosts));
  }, 1500)).current;

  const debouncedSyncPages = useRef(debounce(async (newContents: Record<string, PageContent>) => {
    await runQueuedSync('pages', async () => {
      const results = await Promise.all(
        Object.entries(newContents).map(([pageId, content]) =>
          supabaseService.savePageContent(pageId, content)
        )
      );
      return { skipped: results.every((r: any) => r?.skipped) };
    });
  }, 1800)).current;

  const debouncedSyncHeroImages = useRef(debounce(async (data: string[]) => {
    await runQueuedSync('settings_heroImages', () => supabaseService.saveSettings('heroImages', data));
  }, 800)).current;

  const debouncedSyncMenuItems = useRef(debounce(async (data: MenuItem[]) => {
    await runQueuedSync('settings_menuItems', () => supabaseService.saveSettings('menuItems', data));
  }, 800)).current;

  const debouncedSyncPopup = useRef(debounce(async (newPopup: PopupNotification) => {
    await runQueuedSync('popup', () => supabaseService.savePopup(newPopup));
  }, 1200)).current;

  const debouncedSyncRecommendedDiscountPopup = useRef(debounce(async (newDiscountPopup: RecommendedDiscountPopup) => {
    await runQueuedSync('recommended_discount_popup', () => supabaseService.saveRecommendedDiscountPopup(newDiscountPopup));
  }, 1200)).current;

  const debouncedSyncNotices = useRef(debounce(async (newNotices: NoticeItem[]) => {
    await runQueuedSync('notices', () => supabaseService.saveNotices(newNotices));
  }, 800)).current;

  const debouncedSyncCustomPackages = useRef(debounce(async (newPkgs: CustomTripPackage[]) => {
    await runQueuedSync('custom_packages', () => supabaseService.syncCollection('custom_packages', newPkgs));
  }, 1500)).current;

  const debouncedSyncMasterOptionPool = useRef(debounce(async (newPool: MasterOptionPool) => {
    await runQueuedSync('master_option_pool', () => supabaseService.saveMasterOptionPool(newPool));
  }, 1000)).current;

  const debouncedSyncQuotationSettings = useRef(debounce(async (newSettings: QuotationVisibilitySettings) => {
    await runQueuedSync('quotation_settings', () => supabaseService.saveQuotationSettings(newSettings));
  }, 800)).current;

  const latestSyncSnapshotRef = useRef({
    heroImages,
    menuItems,
    products,
    videos,
    posts,
    customPackages,
    masterOptionPool,
    pageContents,
    popup,
    recommendedDiscountPopup,
    notices,
    quotationSettings,
  });
  latestSyncSnapshotRef.current = {
    heroImages,
    menuItems,
    products,
    videos,
    posts,
    customPackages,
    masterOptionPool,
    pageContents,
    popup,
    recommendedDiscountPopup,
    notices,
    quotationSettings,
  };

  const flushAllCloudSync = useCallback(async (): Promise<{ success: boolean; message?: string }> => {
    if (!isSupabaseConfigured) {
      return {
        success: false,
        message: 'Supabase가 아직 연결되지 않았습니다. [Supabase DB 설정]에서 URL과 Anon Key를 먼저 저장해주세요.'
      };
    }
    setCloudSyncStatus(prev => ({ ...prev, state: 'saving', errorMessage: undefined }));
    try {
      const snap = latestSyncSnapshotRef.current;
      const cloudCfg = getCloudinaryConfig();
      await supabaseService.seedAllToSupabase({
        products: snap.products,
        videos: snap.videos,
        posts: snap.posts,
        customPackages: snap.customPackages,
        heroImages: snap.heroImages,
        menuItems: snap.menuItems,
        cloudinaryConfig: cloudCfg,
        popup: snap.popup,
        recommendedDiscountPopup: snap.recommendedDiscountPopup,
        notices: snap.notices,
        quotationSettings: snap.quotationSettings,
        masterOptionPool: snap.masterOptionPool,
        pageContents: snap.pageContents,
      });
      setCloudSyncStatus({
        state: 'synced',
        lastSyncedAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      });
      return { success: true };
    } catch (e: any) {
      const msg = e?.message || 'Supabase 클라우드 저장 중 오류가 발생했습니다.';
      setCloudSyncStatus({ state: 'error', errorMessage: msg });
      return { success: false, message: msg };
    }
  }, []);

  // Initial Data Load
  useEffect(() => {
    const initData = async () => {
      try {
        console.log("Attempting to connect to Supabase/Cache...");
        const data = await supabaseService.loadGlobalData();
        
        if (data.isLocal) {
          setIsLocalMode(true);
        } else {
          console.log("Supabase connection successful, cloud data loaded.");
          setIsLocalMode(false);
        }

        // Load users from Supabase if available
        try {
          const cloudUsers = await supabaseService.loadUsers();
          if (cloudUsers && cloudUsers.length > 0) {
            setUsers(cloudUsers);
          }
        } catch {
          // ignore
        }

        // Supabase 클라우드 연결이 활성화된 경우에만 최신 클라우드 데이터로 상태 일괄 동기화 (PC/모바일 완전 일치)
        if (!data.isLocal) {
          if (Array.isArray(data.heroImages) && data.heroImages.length > 0) {
            setHeroImages(data.heroImages);
          }
          if (Array.isArray(data.menuItems) && data.menuItems.length > 0) {
            const normalizedMenu = normalizeMenuItemsOrder(data.menuItems);
            setMenuItems(normalizedMenu);
            const changed = normalizedMenu.some((item, idx) => item?.label !== data.menuItems[idx]?.label);
            if (changed) {
              try {
                localStorage.setItem('mango_menu_items_db', JSON.stringify(normalizedMenu));
              } catch {}
              supabaseService.saveSettings('menuItems', normalizedMenu).catch(() => {});
            }
          }
          if (!getProductsSheetUrl() && Array.isArray(data.products) && data.products.length > 0) {
            const finalProducts = data.products.map((p: Product) => normalizeProductFiveStarText(p));
            productsRef.current = finalProducts;
            latestSyncSnapshotRef.current = { ...latestSyncSnapshotRef.current, products: finalProducts };
            setProducts(finalProducts);
            try {
              localStorage.setItem('mango_products_db', JSON.stringify(finalProducts));
            } catch {}
          }
          if (Array.isArray(data.posts) && data.posts.length > 0) {
            const validCloudPosts = data.posts.filter(
              (p: any): p is CommunityPost => Boolean(p && typeof p === 'object') && !p.isDeleted
            );
            const legacySeedIds = new Set(['post1', 'post2', 'post3', 'post4', 'post5']);
            const isOnlyLegacySeed =
              validCloudPosts.length > 0 &&
              validCloudPosts.every((p: CommunityPost) => legacySeedIds.has(String(p.id)));
            if (isOnlyLegacySeed) {
              setPosts(INITIAL_POSTS);
              supabaseService.syncCollection('posts', INITIAL_POSTS).catch(() => {});
            } else {
              const filteredNewPosts = validCloudPosts.filter((p: CommunityPost) => !legacySeedIds.has(String(p.id)));
              if (filteredNewPosts.length > 0) {
                setPosts(filteredNewPosts);
                if (filteredNewPosts.length !== data.posts.length) {
                  supabaseService.syncCollection('posts', filteredNewPosts).catch(() => {});
                }
              } else {
                setPosts(INITIAL_POSTS);
                supabaseService.syncCollection('posts', INITIAL_POSTS).catch(() => {});
              }
            }
          }
          if (Array.isArray(data.videos) && data.videos.length > 0) {
            const validVideos = data.videos.filter((v: VideoItem) => v?.url && !v.url.startsWith('blob:'));
            if (validVideos.length > 0) {
              setVideos(validVideos);
            }
          }
          if (data.pageContents && Object.keys(data.pageContents).length > 0) {
            setPageContents(data.pageContents);
          }
          if (data.popup) {
            setPopup(data.popup);
            try {
              localStorage.setItem('mango_popup_db', JSON.stringify(data.popup));
            } catch {}
          }
          if ((data as any).recommendedDiscountPopup) {
            const mergedRecPopup = { ...INITIAL_RECOMMENDED_DISCOUNT_POPUP, ...(data as any).recommendedDiscountPopup };
            const loadedRecPopup = {
              ...mergedRecPopup,
              benefitSummary: replaceFiveStarWithLuxuryHotel(mergedRecPopup.benefitSummary || ''),
            };
            setRecommendedDiscountPopup(loadedRecPopup);
            try {
              localStorage.setItem('mango_recommended_discount_popup_db', JSON.stringify(loadedRecPopup));
            } catch {}
          }
          if (Array.isArray((data as any).notices)) {
            setNotices((data as any).notices);
            try {
              localStorage.setItem('mango_notices_db', JSON.stringify((data as any).notices));
            } catch {}
          }
          if (data.customPackages && data.customPackages.length > 0) {
            setCustomPackages(cleanCustomPackages(data.customPackages));
          }
          if ((data as any).masterOptionPool) {
            setMasterOptionPool(cleanMasterOptionPool((data as any).masterOptionPool));
          }
          if ((data as any).quotationSettings) {
            const loadedQuotationSettings = {
              showDetailedCostsToCustomers: false,
              ...(data as any).quotationSettings,
            };
            setQuotationSettings(loadedQuotationSettings);
            try {
              localStorage.setItem('mango_quotation_settings_db', JSON.stringify(loadedQuotationSettings));
            } catch {}
          }
        }
        
        // Check if popup should be shown (e.g., once per session or if active)
        const popupClosed = sessionStorage.getItem('mango_popup_closed');
        const activePopup = !data.isLocal && data.popup ? data.popup : popup;
        if (activePopup.isActive && !popupClosed) {
          setShowPopup(true);
        }
        
        setIsDataLoaded(true);
      } catch (e: any) {
        console.error("Failed to load data from Firestore. Using local fallback data.", e);
        setIsLocalMode(true);
        // 에러 메시지에 'offline'이 포함되어 있으면 사용자에게 알림
        if (e.message?.includes('offline')) {
          console.warn("Network restriction detected. Running in Local Mode.");
        }
        setIsDataLoaded(true);
      }
    };
    initData();
  }, []);

  useEffect(() => {
    const sheetUrl = getProductsSheetUrl();
    if (!sheetUrl) {
      setIsProductsLoading(false);
      return;
    }
    let cancelled = false;
    setIsProductsLoading(true);
    Promise.all([
      fetchProductsFromCsvSheet(sheetUrl),
      supabaseService.loadProductOverrides(),
    ])
      .then(([sheetProducts, dbOverrides]) => {
        if (cancelled) return;
        sheetProductsRef.current = sheetProducts;
        if (dbOverrides.length > 0) {
          dbOverridesRef.current = dbOverrides;
          saveCachedProductOverrides(dbOverrides);
        }
        const effectiveOverrides = dbOverrides.length > 0 ? dbOverrides : dbOverridesRef.current;
        const mergedProducts =
          sheetProducts.length > 0
            ? mergeProductsWithSupabaseOverrides(sheetProducts, effectiveOverrides)
            : effectiveOverrides.map((p) => normalizeProductFiveStarText(p));
        productsRef.current = mergedProducts;
        latestSyncSnapshotRef.current = { ...latestSyncSnapshotRef.current, products: mergedProducts };
        setProducts(mergedProducts);
        try {
          localStorage.setItem('mango_products_db', JSON.stringify(mergedProducts));
        } catch {}
      })
      .catch((err) => {
        console.error('Failed to load products from Google Sheet CSV:', err);
      })
      .finally(() => {
        if (!cancelled) setIsProductsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const hasTriggeredDailyVisitRef = useRef(false);
  useEffect(() => {
    if (!isDataLoaded || hasTriggeredDailyVisitRef.current) return;
    hasTriggeredDailyVisitRef.current = true;
    if (user?.role === 'admin') {
      void supabaseService.excludeAdminFromVisitorStats();
      return;
    }
    const initialTarget = selectedCategory || (currentPage === 'home' ? '메인' : currentPage);
    void supabaseService
      .recordDailyVisit()
      .then(() => initVisitorAnalyticsSession())
      .then(() => trackVisitorAction('메뉴 이동', initialTarget))
      .catch(() => {});
  }, [isDataLoaded, user?.role]);

  // Update Handlers (Updates State, LocalStorage, and Supabase)
  const handleUpdateHeroImages = async (
    newImages: string[],
    options?: { immediate?: boolean }
  ): Promise<{ success: boolean; localSaved: boolean; cloudSynced: boolean; skipped?: boolean; errorMessage?: string }> => {
    setHeroImages(newImages);
    let localSaved = false;
    let localError = '';
    try {
      localStorage.setItem('mango_hero_images_db', JSON.stringify(newImages));
      localSaved = true;
    } catch (e: any) {
      console.warn("Failed to write hero images to localStorage:", e);
      localError = e?.name === 'QuotaExceededError'
        ? '브라우저 저장 공간(5MB)이 부족하여 로컬 저장에 실패했습니다. 이미지 용량을 줄이거나 이미지 서버(Cloudinary)를 확인해주세요.'
        : (e?.message || '로컬 저장에 실패했습니다.');
    }

    if (options?.immediate === false) {
      debouncedSyncHeroImages(newImages);
      return {
        success: localSaved,
        localSaved,
        cloudSynced: false,
        skipped: !isSupabaseConfigured,
        errorMessage: localError || undefined,
      };
    }

    const syncRes = await runQueuedSync('settings_heroImages', () =>
      supabaseService.saveSettings('heroImages', newImages)
    );
    const cloudSynced = Boolean(syncRes.success && !syncRes.skipped);
    const overallSuccess = isSupabaseConfigured ? syncRes.success : localSaved;
    return {
      success: overallSuccess,
      localSaved,
      cloudSynced,
      skipped: syncRes.skipped,
      errorMessage: syncRes.errorMessage || localError || undefined,
    };
  };

  const handleUpdateMenuItems = async (newItems: MenuItem[]) => {
    setMenuItems(newItems);
    try {
      localStorage.setItem('mango_menu_items_db', JSON.stringify(newItems));
    } catch (e) {
      console.warn("Failed to write menu items to localStorage:", e);
    }
    debouncedSyncMenuItems(newItems);
  };

  const handleUpdateProducts = async (newProducts: Product[]) => {
    productsRef.current = newProducts;
    latestSyncSnapshotRef.current = { ...latestSyncSnapshotRef.current, products: newProducts };
    dbOverridesRef.current = newProducts;
    saveCachedProductOverrides(newProducts);
    setProducts(newProducts);
    try {
      localStorage.setItem('mango_products_db', JSON.stringify(newProducts));
    } catch (e) {
      console.warn("Failed to write products to localStorage:", e);
    }
    debouncedSyncProducts(newProducts);
  };

  const handleSaveSingleProduct = async (savedProduct: Product): Promise<void> => {
    const cleanId = String(savedProduct.id || '').trim();
    if (!cleanId) {
      throw new Error('상품 ID가 비어 있어 저장할 수 없습니다.');
    }
    const normalized = normalizeProductFiveStarText({
      ...savedProduct,
      id: cleanId,
    });

    if (isSupabaseConfigured) {
      const syncRes = await runQueuedSync(`product_${cleanId}`, () =>
        supabaseService.saveProduct(normalized)
      );
      if (!syncRes.success) {
        throw new Error(syncRes.errorMessage || 'Supabase DB 저장에 실패했습니다.');
      }
    }

    const prevOverrides = dbOverridesRef.current;
    const overrideExists = prevOverrides.some((p) => String(p.id || '').trim() === cleanId);
    const nextOverrides = overrideExists
      ? prevOverrides.map((p) => (String(p.id || '').trim() === cleanId ? normalized : p))
      : [normalized, ...prevOverrides];
    dbOverridesRef.current = nextOverrides;
    saveCachedProductOverrides(nextOverrides);

    const currentProducts = productsRef.current;
    const exists = currentProducts.some((p) => String(p.id || '').trim() === cleanId);
    const nextProducts = exists
      ? currentProducts.map((p) => (String(p.id || '').trim() === cleanId ? normalized : p))
      : [normalized, ...currentProducts];

    productsRef.current = nextProducts;
    latestSyncSnapshotRef.current = {
      ...latestSyncSnapshotRef.current,
      products: nextProducts,
    };
    setProducts(nextProducts);
    try {
      localStorage.setItem('mango_products_db', JSON.stringify(nextProducts));
    } catch (e) {
      console.warn('Failed to write products to localStorage:', e);
    }
  };

  const handleUpdateVideos = async (newVideos: VideoItem[]) => {
    setVideos(newVideos);
    try {
      // Prevent QuotaExceededError or memory exhaustion by filtering out huge data URIs from localStorage
      const safeVideos = newVideos.map(v => ({
        ...v,
        url: v.url.startsWith('data:video') ? '' : v.url
      }));
      localStorage.setItem('mango_videos_db', JSON.stringify(safeVideos));
    } catch (e) {
      console.warn("Failed to write videos to localStorage:", e);
    }
    debouncedSyncVideos(newVideos);
  };

  const handleUpdatePosts = async (newPosts: CommunityPost[]) => {
    setPosts(newPosts);
    debouncedSyncPosts(newPosts);
  };

  const handleUpdatePageContents = async (newContents: Record<string, PageContent>) => {
    setPageContents(newContents);
    try {
      localStorage.setItem('mango_page_contents_db', JSON.stringify(newContents));
    } catch (e) {
      console.warn("Failed to write page contents to localStorage:", e);
    }
    debouncedSyncPages(newContents);
  };

  const handleUpdatePopup = async (
    newPopup: PopupNotification,
    options?: { immediate?: boolean }
  ): Promise<{ success: boolean; localSaved: boolean; cloudSynced: boolean; skipped?: boolean; errorMessage?: string }> => {
    setPopup(newPopup);
    latestSyncSnapshotRef.current = { ...latestSyncSnapshotRef.current, popup: newPopup };

    let localSaved = false;
    let localError = '';
    try {
      localStorage.setItem('mango_popup_db', JSON.stringify(newPopup));
      localSaved = true;
    } catch (e: any) {
      console.warn("Failed to write popup to localStorage:", e);
      localError = e?.name === 'QuotaExceededError'
        ? '브라우저 저장 공간(5MB)이 부족하여 로컬 저장에 실패했습니다.'
        : (e?.message || '로컬 저장에 실패했습니다.');
    }

    if (options?.immediate === false) {
      debouncedSyncPopup(newPopup);
      return {
        success: localSaved,
        localSaved,
        cloudSynced: false,
        skipped: !isSupabaseConfigured,
        errorMessage: localError || undefined,
      };
    }

    const syncRes = await runQueuedSync('popup', () =>
      supabaseService.savePopup(newPopup)
    );
    const cloudSynced = Boolean(syncRes.success && !syncRes.skipped);
    const overallSuccess = isSupabaseConfigured ? syncRes.success : localSaved;
    return {
      success: overallSuccess,
      localSaved,
      cloudSynced,
      skipped: syncRes.skipped,
      errorMessage: syncRes.errorMessage || localError || undefined,
    };
  };

  const handleUpdateRecommendedDiscountPopup = async (newDiscountPopup: RecommendedDiscountPopup) => {
    setRecommendedDiscountPopup(newDiscountPopup);
    try {
      localStorage.setItem('mango_recommended_discount_popup_db', JSON.stringify(newDiscountPopup));
    } catch (e) {
      console.warn("Failed to write recommended discount popup to localStorage:", e);
    }
    debouncedSyncRecommendedDiscountPopup(newDiscountPopup);
  };

  const handleUpdateNotices = async (newNotices: NoticeItem[]) => {
    setNotices(newNotices);
    try {
      localStorage.setItem('mango_notices_db', JSON.stringify(newNotices));
    } catch (e) {
      console.warn("Failed to write notices to localStorage:", e);
    }
    debouncedSyncNotices(newNotices);
  };

  const handleUpdateCustomPackages = async (newPkgs: CustomTripPackage[]) => {
    setCustomPackages(newPkgs);
    try {
      localStorage.setItem('mango_custom_packages_db', JSON.stringify(newPkgs));
    } catch (e) {
      console.warn("Failed to write custom packages to localStorage:", e);
    }
    debouncedSyncCustomPackages(newPkgs);
  };

  const handleUpdateMasterOptionPool = (newPool: MasterOptionPool) => {
    setMasterOptionPool(newPool);
    try {
      localStorage.setItem('mango_master_options_pool_db', JSON.stringify(newPool));
    } catch (e) {
      console.warn("Failed to write master options pool to localStorage:", e);
    }
    debouncedSyncMasterOptionPool(newPool);
  };

  const handleUpdateQuotationSettings = (newSettings: QuotationVisibilitySettings) => {
    setQuotationSettings(newSettings);
    try {
      localStorage.setItem('mango_quotation_settings_db', JSON.stringify(newSettings));
    } catch (e) {
      console.warn("Failed to write quotation settings to localStorage:", e);
    }
    debouncedSyncQuotationSettings(newSettings);
  };

  const handleToggleAdminDetailedCosts = (show: boolean) => {
    setAdminShowDetailedCosts(show);
    try {
      localStorage.setItem('mango_admin_show_detailed_costs_v1', String(show));
    } catch (e) {
      console.warn("Failed to write admin detailed costs toggle:", e);
    }
  };

  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('mango_users_db');
    return saved ? JSON.parse(saved) : [
      { id: 'admin', username: 'admin', role: 'admin', nickname: '관리자' },
      { id: 'u1', username: 'user1', role: 'user', nickname: '골프왕' },
      { id: 'u2', username: 'user2', role: 'user', nickname: '여행좋아' }
    ];
  });

  useEffect(() => {
    localStorage.setItem('mango_users_db', JSON.stringify(users));
  }, [users]);

  const [selectedProduct, setSelectedProduct] = useState<Product | undefined>(undefined);
  const [quotationPersonCount, setQuotationPersonCount] = useState<number>(1);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [viewingHomePostId, setViewingHomePostId] = useState<string | null>(null);
  const [likedHomePostIds, setLikedHomePostIds] = useState<Record<string, boolean>>({});
  const [plannerPrefillPost, setPlannerPrefillPost] = useState<{ title: string; region?: string; theme?: string } | null>(null);
  const [showTravelStyleTestModal, setShowTravelStyleTestModal] = useState<boolean>(false);
  const [plannerPrefillTravelStyle, setPlannerPrefillTravelStyle] = useState<TravelStyleDiyTransfer | null>(null);

  const openProductDetail = useCallback((product: Product) => {
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/tour/')) {
      preTourPathRef.current =
        `${window.location.pathname}${window.location.search}${window.location.hash}` || '/';
    }
    setPendingTourId(null);
    setDetailProduct(product);
    try {
      if (typeof window !== 'undefined') {
        const targetPath = `/tour/${encodeURIComponent(String(product.id))}`;
        if (window.location.pathname !== targetPath) {
          window.history.pushState({ tourId: product.id }, '', targetPath);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const closeProductDetail = useCallback(() => {
    setDetailProduct(null);
    setPendingTourId(null);
    try {
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/tour/')) {
        const restoreUrl = preTourPathRef.current && !preTourPathRef.current.startsWith('/tour/')
          ? preTourPathRef.current
          : '/';
        window.history.pushState({ page: currentPage, category: selectedCategory }, '', restoreUrl);
      }
    } catch {
      // ignore
    }
  }, [currentPage, selectedCategory]);

  useEffect(() => {
    if (!pendingTourId || products.length === 0) return;
    const matched = products.find((p) => String(p.id) === String(pendingTourId));
    if (matched) {
      setDetailProduct(matched);
      setPendingTourId(null);
    }
  }, [pendingTourId, products]);

  const refreshUsers = useCallback(async (): Promise<User[] | null> => {
    try {
      const latestUsers = await supabaseService.loadUsers();
      if (latestUsers && latestUsers.length > 0) {
        setUsers(latestUsers);
        return latestUsers;
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  // 실시간 회원 목록 변경 구독 (한국/해외 가입 즉시 관리자 대시보드 반영)
  useEffect(() => {
    if (isLocalMode) return;
    const unsubscribe = supabaseService.subscribeToUsers((freshUsers) => {
      if (freshUsers && freshUsers.length > 0) {
        setUsers(freshUsers);
      }
    });
    return () => {
      unsubscribe();
    };
  }, [isLocalMode]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAuthSubmitting) return;

    const cleanUsername = username.trim();
    const cleanNickname = nickname.trim();

    if (!cleanUsername || !password.trim()) {
      await appAlert('아이디와 비밀번호를 입력해주세요.');
      return;
    }

    if (authMode === 'signup') {
      if (!cleanNickname) {
        await appAlert('닉네임을 입력해주세요.');
        return;
      }

      // 클라이언트 단 1차 중복/예약어 검사
      if (cleanUsername.toLowerCase() === 'admin') {
        await appAlert('사용할 수 없는 아이디입니다. 다른 아이디를 입력해주세요.');
        return;
      }
      if (users.some(u => (u.username || '').trim().toLowerCase() === cleanUsername.toLowerCase())) {
        await appAlert('이미 사용 중인 아이디입니다. 다른 아이디를 입력해주세요.');
        return;
      }

      const newUser: User = {
        id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        username: cleanUsername,
        role: 'user',
        nickname: cleanNickname
      };

      setIsAuthSubmitting(true);
      try {
        const result = await supabaseService.registerUser(newUser, password);
        if (!result.success || !result.user) {
          await appAlert(result.message || '회원가입 저장 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
          if (result.code === 'DUPLICATE_USERNAME') {
            refreshUsers();
          }
          return;
        }

        const savedUser = result.user;
        setUsers(prev => {
          const filtered = prev.filter(u => u.username !== savedUser.username);
          return [savedUser, ...filtered];
        });
        setUser(savedUser);
        setShowAuthModal(false);
        resetAuthFields();
        await appAlert('회원가입이 완료되었습니다!');
      } finally {
        setIsAuthSubmitting(false);
      }
    } else {
      setIsAuthSubmitting(true);
      try {
        const result = await supabaseService.authenticateUser(cleanUsername, password, users);
        if (!result.success || !result.user) {
          await appAlert(result.message || '아이디 또는 비밀번호가 일치하지 않습니다.');
          return;
        }

        const authenticatedUser = result.user;
        setUsers(prev => {
          const exists = prev.some(u => u.id === authenticatedUser.id || u.username === authenticatedUser.username);
          return exists
            ? prev.map(u => (u.username === authenticatedUser.username ? { ...u, ...authenticatedUser } : u))
            : [authenticatedUser, ...prev];
        });
        setUser(authenticatedUser);
        if (authenticatedUser.role === 'admin') {
          void supabaseService.excludeAdminFromVisitorStats({ force: true, isAdmin: true });
        }
        setShowAuthModal(false);
        resetAuthFields();
      } finally {
        setIsAuthSubmitting(false);
      }
    }
  };

  const resetAuthFields = () => { setUsername(''); setPassword(''); setNickname(''); };

  const navigateTo = (page: PageType, category: string | null = null, pushHistory: boolean = true) => {
    if (page === currentPage && category === selectedCategory) {
      return;
    }

    if (pushHistory) {
      setNavHistory(prev => {
        const last = prev[prev.length - 1];
        if (last && last.page === page && last.category === category) {
          return prev;
        }
        return [...prev, { page, category }];
      });

      try {
        if (typeof window !== 'undefined') {
          if (page === 'privacy') {
            window.history.pushState({ page: 'privacy' }, '', '/privacy');
          } else if (page === 'terms') {
            window.history.pushState({ page: 'terms' }, '', '/terms');
          } else if (page === 'home' && (window.location.pathname.startsWith('/privacy') || window.location.pathname.startsWith('/terms'))) {
            window.history.pushState({ page: 'home' }, '', '/');
          }
        }
      } catch {
        // ignore
      }
    }

    setCurrentPage(page);
    setSelectedCategory(category);
    setIsChatOpen(false);
    setSelectedProduct(undefined);
    setShowAuthModal(false);
    if (page !== 'admin') {
      void trackVisitorAction('메뉴 이동', category || (page === 'home' ? '메인' : page));
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  useEffect(() => {
    const handlePopState = () => {
      const tourId = extractTourIdFromLocation();
      if (tourId) {
        const matched = productsRef.current.find((p) => String(p.id) === String(tourId));
        if (matched) {
          setDetailProduct(matched);
          setPendingTourId(null);
        } else {
          setPendingTourId(tourId);
        }
        return;
      }

      setDetailProduct(null);
      setPendingTourId(null);

      if (checkIsPrivacyRoute()) {
        setCurrentPage('privacy');
      } else if (checkIsTermsRoute()) {
        setCurrentPage('terms');
      } else {
        setCurrentPage('home');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleBackOneStep = () => {
    // 1. App-level modal & drawer overlays
    if (showAuthModal) {
      setShowAuthModal(false);
      return;
    }
    if (isChatOpen) {
      setIsChatOpen(false);
      return;
    }
    if (showPopup) {
      setShowPopup(false);
      return;
    }
    if (detailProduct) {
      closeProductDetail();
      return;
    }
    if (selectedProduct) {
      setSelectedProduct(undefined);
      return;
    }

    // 2. Dispatch custom event to active subview (e.g. package detail, post detail, modals)
    let isHandledBySubview = false;
    const backEvent = new CustomEvent('mango_subview_back', {
      detail: {
        handled: () => {
          isHandledBySubview = true;
        }
      },
      cancelable: true
    });
    window.dispatchEvent(backEvent);
    if (isHandledBySubview) {
      return;
    }

    // 3. Step back in navigation history stack
    if (navHistory.length > 1) {
      const nextHistory = [...navHistory];
      nextHistory.pop(); // remove current entry
      const prevEntry = nextHistory[nextHistory.length - 1];
      setNavHistory(nextHistory);
      setCurrentPage(prevEntry.page);
      setSelectedCategory(prevEntry.category);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }

    // 4. Fallback: if not on home, return to home
    if (currentPage !== 'home') {
      setCurrentPage('home');
      setSelectedCategory(null);
      setNavHistory([{ page: 'home', category: null }]);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }

    // 5. Already at home root: defer to browser history
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    }
  };

  const handleLogout = () => { 
    setUser(null); 
    localStorage.removeItem('mango_user');
    clearAdminSessionToken();
    navigateTo('home', null); 
  };
  const handleProductClick = (id: string, personCount?: number) => {
    const product = products.find(p => p.id === id);
    if (product) {
      setQuotationPersonCount(personCount && personCount >= 1 ? personCount : 1);
      setSelectedProduct(product);
      void trackVisitorAction('견적/문의', `A4 견적서 열람 - ${product.title}`);
    }
  };
  const handleMenuClick = (label: string) => {
    navigateTo('category', label);
  };

  const viewingHomePost = viewingHomePostId
    ? posts.find((p) => p.id === viewingHomePostId) || null
    : null;

  const handleSelectHomePost = (post: CommunityPost) => {
    const updated = posts.map((p) =>
      p.id === post.id ? { ...p, views: (p.views ?? 0) + 1 } : p
    );
    handleUpdatePosts(updated);
    setViewingHomePostId(post.id);
    void trackVisitorAction('메뉴 이동', `커뮤니티 후기 - ${post.title}`);
  };

  const handleToggleHomePostLike = (post: CommunityPost) => {
    const currentlyLiked = Boolean(likedHomePostIds[post.id]);
    const nextLikes = Math.max(0, (post.likes ?? 0) + (currentlyLiked ? -1 : 1));
    setLikedHomePostIds((prev) => ({ ...prev, [post.id]: !currentlyLiked }));
    const updated = posts.map((p) =>
      p.id === post.id ? { ...p, likes: nextLikes } : p
    );
    handleUpdatePosts(updated);
  };

  const handleAddHomePostComment = (post: CommunityPost, comment: PostComment) => {
    const updated = posts.map((p) =>
      p.id === post.id ? { ...p, comments: [...(p.comments || []), comment] } : p
    );
    handleUpdatePosts(updated);
  };

  const handleInquireFromPost = (post: CommunityPost) => {
    setPlannerPrefillTravelStyle(null);
    setPlannerPrefillPost({
      title: post.title,
      region: post.region,
      theme: post.theme,
    });
    setViewingHomePostId(null);
    navigateTo('category', '여행 만들기');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTransferTravelStyleToDiy = (payload: TravelStyleDiyTransfer) => {
    setPlannerPrefillPost(null);
    setPlannerPrefillTravelStyle(payload);
    setShowTravelStyleTestModal(false);
    navigateTo('category', '여행 만들기');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getFilteredProducts = () => {
    if (!selectedCategory) return [];
    if (selectedCategory === '추천 상품') return products;
    if (selectedCategory === '골프') return products.filter(p => p.type === 'golf');
    if (selectedCategory === '호텔&빌라') return products.filter(p => p.type === 'hotel');
    if (selectedCategory === '관광') return products.filter(p => p.type === 'tour');
    return products;
  };

  const isAdmin = user?.role === 'admin';
  const effectiveShowDetailedCosts = isAdmin ? adminShowDetailedCosts : quotationSettings.showDetailedCostsToCustomers;

  const siteHeaderRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !isDataLoaded) return;
    const headerEl = siteHeaderRef.current;
    if (!headerEl) return;

    const updateHeaderHeight = () => {
      const h = headerEl.getBoundingClientRect().height;
      if (h > 0) {
        document.documentElement.style.setProperty('--site-header-height', `${Math.ceil(h)}px`);
      }
    };

    updateHeaderHeight();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateHeaderHeight);
      observer.observe(headerEl);
    }
    window.addEventListener('resize', updateHeaderHeight);
    window.addEventListener('orientationchange', updateHeaderHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateHeaderHeight);
      window.removeEventListener('orientationchange', updateHeaderHeight);
    };
  }, [isDataLoaded, currentPage, user]);

  // 개인정보처리방침 전용 뷰 (https://mangotour.co.kr 접속 또는 /privacy 라우트 시 메인 화면 대신 표시)
  if (currentPage === 'privacy') {
    return <Privacy onGoHome={() => navigateTo('home', null)} />;
  }

  // 서비스 이용약관 전용 뷰 (/terms 라우트 시 표시)
  if (currentPage === 'terms') {
    return <Terms onGoHome={() => navigateTo('home', null)} />;
  }

  return (
    <>
      {showSplash && <SplashScreen isExiting={isSplashExiting} />}
      {isDataLoaded && (
      <div
        className={`min-h-[100dvh] bg-[#F2F2F7] text-[#3A3A3C] flex flex-col font-sans pb-safe md:pb-[env(safe-area-inset-bottom,0px)] select-text w-full max-w-full transition-opacity duration-700 ease-out print:min-h-0 print:pb-0 print:bg-white print:block ${
          showSplash && !isSplashExiting ? 'opacity-0' : 'opacity-100'
        }`}
      >
      <header
        ref={siteHeaderRef}
        className="fixed top-0 inset-x-0 z-[90] bg-[#ffffff] border-b border-black/[0.06] no-print"
        style={{ backgroundColor: '#ffffff', paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-4 py-2 sm:py-2.5 flex justify-between items-center gap-1.5 sm:gap-2">
          {/* Left: Logo & Live Ho Chi Minh Weather */}
          <div className="flex items-center gap-1 min-[400px]:gap-1.5 sm:gap-2.5 min-w-0">
            <button type="button" onClick={() => navigateTo('home', null)} className="flex items-center gap-1.5 sm:gap-2.5 active:scale-95 transition-transform duration-200 shrink-0 cursor-pointer">
               <img
                 src="https://res.cloudinary.com/ducor31pp/image/upload/v1796570945/ay0azk7mkmnnmbvjakc4.jpg"
                 alt="MANGO TOUR 로고"
                 referrerPolicy="no-referrer"
                 className="w-9 h-9 rounded-xl object-cover shrink-0 shadow-xs"
               />
               <h1 className="text-[14px] min-[400px]:text-[15px] sm:text-lg font-semibold text-gray-900 tracking-wide uppercase whitespace-nowrap">MANGO TOUR</h1>
            </button>
            <VietnamWeatherBadge />
          </div>
          
          {/* Right Navigation & Status */}
          <nav className="flex items-center gap-1 sm:gap-2 shrink-0">
            {isAdmin && (
              <button 
                type="button"
                onClick={() => navigateTo(currentPage === 'home' ? 'admin' : 'home', null)}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-full font-semibold text-[10px] sm:text-xs transition-all duration-200 active:scale-95 flex items-center gap-1 shrink-0 cursor-pointer ${
                  currentPage === 'admin' ? 'bg-[#0A7E54] text-white' : 'bg-[#F2F2F7] text-[#0A7E54] hover:bg-[#ECFDF5]'
                }`}
              >
                <span className="whitespace-nowrap">{currentPage === 'home' ? '관리자' : '메인'}</span>
              </button>
            )}

            {isAdmin && (
              <div className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                isLocalMode 
                  ? 'bg-orange-50 text-orange-600' 
                  : 'bg-[#ECFDF5] text-[#0A7E54]'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isLocalMode ? 'bg-orange-500 animate-pulse' : 'bg-[#0A7E54]'}`}></span>
                {isLocalMode ? 'LOCAL' : 'SYNC'}
              </div>
            )}

            {user ? (
              <div className="flex items-center gap-1 sm:gap-2 bg-[#F2F2F7]/90 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full">
                <span className="text-[10px] sm:text-xs text-gray-900 font-semibold whitespace-nowrap max-w-[44px] min-[400px]:max-w-[68px] sm:max-w-[140px] truncate">
                  {user.nickname}
                </span>
                <span className="text-[#8E8E93] text-[9px] sm:text-[10px]">|</span>
                <button 
                  type="button"
                  onClick={handleLogout} 
                  className="text-[10px] sm:text-xs text-[#8E8E93] hover:text-red-500 transition-colors font-medium whitespace-nowrap active:scale-95 cursor-pointer"
                >
                  로그아웃
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1 sm:gap-1.5">
                <button 
                  type="button"
                  onClick={() => { setShowAuthModal(true); setAuthMode('login'); }} 
                  className="px-2 sm:px-3.5 py-1 sm:py-1.5 bg-[#0A7E54] text-white rounded-full text-[10.5px] sm:text-xs font-semibold hover:bg-[#086945] transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer"
                >
                  로그인
                </button>
                <button 
                  type="button"
                  onClick={() => { setShowAuthModal(true); setAuthMode('signup'); }} 
                  className="px-2 sm:px-3.5 py-1 sm:py-1.5 bg-[#F2F2F7] text-[#3A3A3C] rounded-full text-[10.5px] sm:text-xs font-semibold hover:bg-gray-200 transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer"
                >
                  회원가입
                </button>
              </div>
            )}
          </nav>
        </div>
      </header>
      <div aria-hidden="true" className="w-full shrink-0 no-print" style={{ height: 'var(--site-header-height)' }} />

      <main className={`flex-1 flex flex-col w-full max-w-full min-w-0 ${selectedProduct ? 'print:hidden' : ''}`}>
        {currentPage === 'admin' && isAdmin ? (
          <AdminDashboard 
            users={users}
            onUpdateUsers={setUsers}
            onRefreshUsers={refreshUsers}
            heroImages={heroImages} setHeroImages={handleUpdateHeroImages}
            menuItems={menuItems} setMenuItems={handleUpdateMenuItems} 
            products={products} setProducts={handleUpdateProducts}
            onSaveProduct={handleSaveSingleProduct}
            customPackages={customPackages} setCustomPackages={handleUpdateCustomPackages}
            masterOptionPool={masterOptionPool} setMasterOptionPool={handleUpdateMasterOptionPool}
            pageContents={pageContents} setPageContents={handleUpdatePageContents}
            videos={videos} setVideos={handleUpdateVideos}
            posts={posts} setPosts={handleUpdatePosts}
            popup={popup} setPopup={handleUpdatePopup}
            recommendedDiscountPopup={recommendedDiscountPopup}
            setRecommendedDiscountPopup={handleUpdateRecommendedDiscountPopup}
            notices={notices}
            setNotices={handleUpdateNotices}
            quotationSettings={quotationSettings}
            setQuotationSettings={handleUpdateQuotationSettings}
            adminShowDetailedCosts={adminShowDetailedCosts}
            setAdminShowDetailedCosts={handleToggleAdminDetailedCosts}
            cloudSyncStatus={cloudSyncStatus}
            onFlushCloudSync={flushAllCloudSync}
            onRequestAdminReauth={() => {
              setShowAuthModal(true);
              setAuthMode('login');
            }}
            setCurrentPage={setCurrentPage}
          />
        ) : (
          <>
            {currentPage === 'home' && (
              <div className="flex-1 flex flex-col justify-start gap-2.5 md:gap-4 pt-0 pb-2.5 md:py-4">
                <HeroSlider 
                  images={heroImages} 
                  onActionClick={() => handleMenuClick('여행 만들기')} 
                />
                <NoticeBar
                  notices={notices}
                  onOpenTravelStyleTest={() => setShowTravelStyleTestModal(true)}
                />
                <IconMenu items={menuItems} onItemClick={handleMenuClick} />
                <HomeFeaturedProducts
                  products={products}
                  onProductSelect={openProductDetail}
                  onViewAllClick={() => handleMenuClick('추천 상품')}
                />
                <HomeFeaturedReviews
                  posts={posts}
                  onSelectPost={handleSelectHomePost}
                  onViewAllClick={() => handleMenuClick('커뮤니티')}
                />
              </div>
            )}

            {currentPage === 'category' && selectedCategory ? (
              <>
                <nav
                  aria-label="서브 메뉴 상단 내비게이션"
                  className="sticky z-30 w-full bg-[#ffffff] border-b border-black/[0.06] no-print"
                  style={{ top: 'var(--site-header-height, 45px)', backgroundColor: '#ffffff' }}
                >
                  <div className="max-w-7xl mx-auto px-2 sm:px-4 h-11 sm:h-12 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="flex items-center justify-start min-w-0">
                      <BackButton
                        onClick={handleBackOneStep}
                        variant="light"
                        label="뒤로가기"
                        className="border border-black/[0.08] shadow-none"
                      />
                    </div>
                    <h2 className="text-sm sm:text-[15px] font-extrabold text-gray-900 tracking-tight truncate text-center max-w-full">
                      {selectedCategory}
                    </h2>
                    <div aria-hidden="true" />
                  </div>
                </nav>

                {selectedCategory === '동영상' ? (
                  <VideoGallery videos={videos} user={user} onUpdateVideos={handleUpdateVideos} onReqLogin={() => { setShowAuthModal(true); setAuthMode('login'); }} onBack={handleBackOneStep} />
                ) : selectedCategory === '커뮤니티' ? (
                  <CommunityBoard
                    posts={posts}
                    user={user}
                    onUpdatePosts={handleUpdatePosts}
                    onReqLogin={() => { setShowAuthModal(true); setAuthMode('login'); }}
                    onBack={handleBackOneStep}
                    onInquireFromPost={handleInquireFromPost}
                    heroImage={(pageContents['community'] || INITIAL_PAGE_CONTENTS['community'])?.heroImage}
                    heroTitle={(pageContents['community'] || INITIAL_PAGE_CONTENTS['community'])?.heroTitle}
                    heroSubtitle={(pageContents['community'] || INITIAL_PAGE_CONTENTS['community'])?.heroSubtitle}
                    onUpdateHeroImage={(url) => {
                      const base = pageContents['community'] || INITIAL_PAGE_CONTENTS['community'];
                      handleUpdatePageContents({
                        ...pageContents,
                        community: { ...base, heroImage: url }
                      });
                    }}
                  />
                ) : selectedCategory === '비지니스' ? (
                  <BusinessPage content={pageContents['business']} products={products} onSelectProduct={openProductDetail} onBack={handleBackOneStep} />
                ) : selectedCategory === '여행 만들기' ? (
                  <TripPlanner
                    packages={customPackages}
                    masterOptionPool={masterOptionPool}
                    products={products}
                    onBack={handleBackOneStep}
                    isAdmin={isAdmin}
                    isLoggedIn={Boolean(user)}
                    showDetailedCosts={effectiveShowDetailedCosts}
                    onToggleAdminDetailedCosts={isAdmin ? handleToggleAdminDetailedCosts : undefined}
                    prefilledPost={plannerPrefillPost}
                    onClearPrefill={() => setPlannerPrefillPost(null)}
                    prefilledTravelStyle={plannerPrefillTravelStyle}
                    onClearTravelStylePrefill={() => setPlannerPrefillTravelStyle(null)}
                  />
                ) : selectedCategory === '호텔&빌라' ? (
                  <HotelVillaPage
                    content={pageContents['hotel']}
                    products={products}
                    onSelectProduct={openProductDetail}
                    onBack={handleBackOneStep}
                  />
                ) : selectedCategory === '골프' ? (
                  <GolfPage
                    content={pageContents['golf']}
                    products={products}
                    onSelectProduct={openProductDetail}
                    onBack={handleBackOneStep}
                  />
                ) : selectedCategory === '먹거리' ? (
                  <FoodPage content={pageContents['food']} onBack={handleBackOneStep} />
                ) : selectedCategory === '베트남 문화' ? (
                  <CulturePage content={pageContents['culture']} onBack={handleBackOneStep} />
                ) : selectedCategory === 'FOR MEN' ? (
                  <ForMenPage content={pageContents['men']} onBack={handleBackOneStep} />
                ) : selectedCategory === '관광' ? (
                  <TourPage content={pageContents['tour']} products={products} onSelectProduct={openProductDetail} onBack={handleBackOneStep} />
                ) : selectedCategory === '이벤트' ? (
                  <EventPage content={pageContents['event']} onBack={handleBackOneStep} />
                ) : (
                  <CategoryPage
                    category={selectedCategory}
                    products={getFilteredProducts()}
                    isLoading={isProductsLoading}
                    onProductClick={handleProductClick}
                    onProductPreview={openProductDetail}
                    onBack={handleBackOneStep}
                    isLoggedIn={!!user}
                    onReqLogin={() => { setShowAuthModal(true); setAuthMode('login'); }}
                    recommendedDiscountPopup={recommendedDiscountPopup}
                  />
                )}
              </>
            ) : null}
          </>
        )}
      </main>

      <div className={`mt-auto w-full max-w-7xl mx-auto px-0 md:px-4 no-print ${currentPage === 'home' ? 'pt-0' : 'pt-2 md:pt-3'}`}>
        <footer className="bg-gray-800 text-gray-400 py-5 sm:py-6 px-3 sm:px-6 text-center text-xs rounded-none shadow-none md:shadow-md">
          {/* 1. 브랜드 영역 */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-2.5">
            <img
              src="https://res.cloudinary.com/ducor31pp/image/upload/v1796570945/ay0azk7mkmnnmbvjakc4.jpg"
              alt="MANGO TOUR 로고"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover shrink-0 shadow-xs"
            />
            <span className="text-sm sm:text-base font-semibold text-white tracking-wide uppercase whitespace-nowrap">
              {COMPANY_INFO.brandName}
            </span>
            <span className="hidden sm:inline text-gray-600" aria-hidden="true">|</span>
            <span className="text-[11px] sm:text-xs font-medium text-emerald-300/95 break-keep">
              {COMPANY_INFO.subtitle}
            </span>
          </div>

          {/* 2. 신뢰 및 운영 안내 */}
          <div className="space-y-1 text-[11px] sm:text-xs text-gray-300 leading-relaxed break-keep">
            <p>
              베트남 호치민 현지 직영 운영 · 1:1 전담 매니저 실시간 케어 · {COMPANY_INFO.paymentNotice}
            </p>
            {(COMPANY_INFO.officeAddress.trim() || COMPANY_INFO.licenseNumber.trim()) && (
              <p className="text-[11px] text-gray-400 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
                {COMPANY_INFO.officeAddress.trim() && (
                  <span>현지 오피스: {COMPANY_INFO.officeAddress.trim()}</span>
                )}
                {COMPANY_INFO.officeAddress.trim() && COMPANY_INFO.licenseNumber.trim() && (
                  <span className="text-gray-600" aria-hidden="true">|</span>
                )}
                {COMPANY_INFO.licenseNumber.trim() && (
                  <span>여행업 등록번호: {COMPANY_INFO.licenseNumber.trim()}</span>
                )}
              </p>
            )}
          </div>

          {/* 3. 고객센터 및 상담 안내 */}
          <div className="mt-2.5 pt-2.5 border-t border-gray-700/70 space-y-2">
            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-gray-300 leading-relaxed">
              <span>
                직통 전화: <span className="font-semibold text-gray-200 tabular-nums">{COMPANY_INFO.phone}</span>
              </span>
              <span className="text-gray-600" aria-hidden="true">|</span>
              <a
                href="https://open.kakao.com/o/sSFSVlZi"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-gold-400 transition"
              >
                카카오톡 채널: <span className="font-semibold tracking-wide text-gray-200">{COMPANY_INFO.kakaoId}</span>
              </a>
              <span className="text-gray-600" aria-hidden="true">|</span>
              <span>
                운영시간: <span className="text-gray-300">{COMPANY_INFO.operatingHours}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 text-[11px] text-gray-400 px-2">
              <button 
                type="button"
                onClick={() => navigateTo('privacy')} 
                className="text-gray-300 hover:text-gold-400 font-bold underline transition cursor-pointer whitespace-nowrap"
              >
                개인정보처리방침
              </button>
              <span className="text-gray-600">|</span>
              <button 
                type="button"
                onClick={() => navigateTo('terms')} 
                className="text-gray-300 hover:text-gold-400 font-bold underline transition cursor-pointer whitespace-nowrap"
              >
                이용약관
              </button>
              <span className="text-gray-600">|</span>
              <span className="whitespace-nowrap">대표자: 김일선</span>
            </div>
            <p className="text-[10px] text-gray-500">© {COMPANY_INFO.brandName}. All rights reserved.</p>
          </div>
        </footer>
      </div>

      {/* Real-time Chat Notification Toast */}
      {incomingChatToast && !isChatOpen && (
        <ChatNotificationToast 
          message={incomingChatToast}
          unreadCount={unreadChatCount}
          onOpenChat={handleOpenChatFromToast}
          onDismiss={() => setIncomingChatToast(null)}
        />
      )}

      <ChatRoom 
        user={user} 
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        onReqLogin={() => { setShowAuthModal(true); setAuthMode('login'); }}
        onNewIncomingMessage={handleIncomingChatMessage}
        onResetUnread={() => setUnreadChatCount(0)}
      />

      {/* Floating Kakao 1:1 Consultation Trigger (PC only, aligned inside max-w-7xl container right edge) */}
      {!isChatOpen && (
        <div
          className="hidden md:block fixed inset-x-0 bottom-6 z-[9990] pointer-events-none no-print"
          style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="max-w-7xl mx-auto px-4 flex justify-end items-center">
            <a
              href="https://open.kakao.com/o/sSFSVlZi"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="카카오톡 1:1 상담 새 창으로 열기"
              className="pointer-events-auto relative flex items-center gap-1.5 sm:gap-2 px-3.5 py-2.5 md:px-5 md:py-3.5 bg-[#FEE500] hover:bg-[#F5DC00] text-[#191919] rounded-full shadow-lg border border-black/[0.08] font-extrabold text-xs sm:text-sm transition-all duration-200 active:scale-95 hover:scale-[1.03] cursor-pointer whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 3C6.48 3 2 6.58 2 11c0 2.84 1.88 5.33 4.71 6.73l-.96 3.55c-.08.3.26.54.52.37l4.2-2.77c.5.08 1.01.12 1.53.12 5.52 0 10-3.58 10-8s-4.48-8-10-8Z" />
              </svg>
              <span>카카오톡 1:1 상담</span>
            </a>
          </div>
        </div>
      )}

      <BottomNav 
        currentPage={currentPage} 
        selectedCategory={selectedCategory}
        onNavigate={(page, cat) => navigateTo(page as any, cat || null)}
        onBack={handleBackOneStep}
      />

      {/* Popup Notification */}
      <WelcomePopupModal
        isOpen={showPopup}
        popup={popup}
        onClose={() => {
          setShowPopup(false);
          sessionStorage.setItem('mango_popup_closed', 'true');
        }}
        onQuoteAction={() => {
          const hasExternalLink = /^https?:\/\//i.test((popup.link || '').trim());
          setShowPopup(false);
          sessionStorage.setItem('mango_popup_closed', 'true');
          if (!hasExternalLink) {
            handleMenuClick('여행 만들기');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      />

      {detailProduct && (
        <ProductDetailModal
          product={detailProduct}
          onClose={closeProductDetail}
          onOpenQuotation={(id, count) => void handleProductClick(id, count)}
        />
      )}

      {viewingHomePost && (
        <HomePostDetailModal
          post={viewingHomePost}
          user={user}
          isLiked={Boolean(likedHomePostIds[viewingHomePost.id])}
          onToggleLike={handleToggleHomePostLike}
          onAddComment={handleAddHomePostComment}
          onInquireSimilarTrip={handleInquireFromPost}
          onReqLogin={() => {
            setShowAuthModal(true);
            setAuthMode('login');
          }}
          onClose={() => setViewingHomePostId(null)}
        />
      )}

      <TravelStyleTestModal
        isOpen={showTravelStyleTestModal}
        onClose={() => setShowTravelStyleTestModal(false)}
        onTransferToDiyPlanner={handleTransferTravelStyleToDiy}
      />

      {selectedProduct && (
        <QuotationModal
          product={selectedProduct}
          initialPersonCount={quotationPersonCount}
          onClose={() => { setSelectedProduct(undefined); }}
          isAdmin={isAdmin}
          isLoggedIn={Boolean(user)}
          showDetailedCosts={effectiveShowDetailedCosts}
          onToggleAdminDetailedCosts={isAdmin ? handleToggleAdminDetailedCosts : undefined}
        />
      )}

      {showAuthModal && (
        <div className="no-print fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[10000] p-0 pt-safe md:px-4 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-t-3xl md:rounded-[20px] px-5 pt-2 pb-[max(1.75rem,env(safe-area-inset-bottom,0px))] md:p-8 w-full md:max-w-md max-h-[90dvh] flex flex-col justify-center shadow-2xl relative animate-ios-sheet-up overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
            <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mb-4 md:hidden shrink-0" />
            <button type="button" onClick={() => { setShowAuthModal(false); resetAuthFields(); }} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#F2F2F7] text-[#8E8E93] hover:text-gray-900 font-bold text-sm flex items-center justify-center cursor-pointer transition active:scale-90">✕</button>
            <h2 className="text-2xl font-extrabold tracking-tight text-center mb-6 text-gray-900">{authMode === 'login' ? '로그인' : '회원가입'}</h2>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#8E8E93] ml-1">아이디</label>
                <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full bg-[#F2F2F7] p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#0A7E54]/40 focus:bg-white transition text-gray-900" placeholder="아이디를 입력하세요" required />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#8E8E93] ml-1">비밀번호</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-[#F2F2F7] p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#0A7E54]/40 focus:bg-white transition text-gray-900" placeholder="비밀번호를 입력하세요" required />
              </div>
              {authMode === 'signup' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#8E8E93] ml-1">닉네임</label>
                  <input type="text" value={nickname} onChange={(e) => setNickname(e.target.value)} className="w-full bg-[#F2F2F7] p-3.5 rounded-2xl outline-none focus:ring-2 focus:ring-[#0A7E54]/40 focus:bg-white transition text-gray-900" placeholder="사용하실 닉네임을 입력하세요" required />
                </div>
              )}
              <button
                type="submit"
                disabled={isAuthSubmitting}
                className={`w-full font-bold py-3.5 rounded-2xl shadow-sm transition-all duration-200 mt-2 ${
                  isAuthSubmitting
                    ? 'bg-gray-400 text-white cursor-wait'
                    : 'bg-[#0A7E54] text-white active:scale-95 hover:bg-[#086945] cursor-pointer'
                }`}
              >
                {isAuthSubmitting ? '처리 중...' : (authMode === 'login' ? '로그인' : '가입 완료하기')}
              </button>
              {authMode === 'signup' && (
                <p className="text-[11px] text-[#8E8E93] text-center pt-1">
                  가입 시 망고투어{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setShowAuthModal(false);
                      navigateTo('terms');
                    }}
                    className="text-[#0A7E54] underline font-semibold cursor-pointer"
                  >
                    이용약관
                  </button>
                  {' 및 '}
                  <button
                    type="button"
                    onClick={() => {
                      setShowAuthModal(false);
                      navigateTo('privacy');
                    }}
                    className="text-[#0A7E54] underline font-semibold cursor-pointer"
                  >
                    개인정보처리방침
                  </button>
                  에 동의하게 됩니다.
                </p>
              )}
            </form>
            <div className="mt-6 text-center border-t border-black/[0.06] pt-5">
              {authMode === 'login' ? (
                <p className="text-sm text-[#8E8E93]">
                  아직 회원이 아니신가요?{' '}
                  <button type="button" onClick={() => setAuthMode('signup')} className="text-[#0A7E54] font-bold hover:underline cursor-pointer">회원가입 하기</button>
                </p>
              ) : (
                <p className="text-sm text-[#8E8E93]">
                  이미 계정이 있으신가요?{' '}
                  <button type="button" onClick={() => setAuthMode('login')} className="text-[#0A7E54] font-bold hover:underline cursor-pointer">로그인 하기</button>
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
      )}
      <CustomDialogHost />
    </>
  );
};

export default App;
