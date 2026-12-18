
export interface User {
  id: string;
  username: string;
  role: 'admin' | 'user';
  nickname?: string;
  passwordHash?: string;
  createdAt?: string;
}

export interface MenuItem {
  label: string;
  icon: string;
  colorKey?: string;
}

export interface ProductCostBreakdownItem {
  id?: string;
  category: string;
  detail: string;
  quantity?: string;
  amountUSD: number; // 금액 (단가)
  pricingType?: 'person' | 'vehicle' | 'guide'; // 'person': 1인당 | 'vehicle': 차량(4인당 1대) | 'guide': 가이드(16인당 1명)
  perDay?: boolean; // true면 1일 기준 금액 × 여행일수, false면 여행 전 일정 단가
  days?: number; // 직접 지정 일수 (미입력 시 여행 기간 일수 자동 적용)
}

export type ProductHighlightIconKey =
  | 'calendar'
  | 'golf'
  | 'shield'
  | 'car'
  | 'hotel'
  | 'guide'
  | 'utensils'
  | 'sparkles';

export interface ProductHighlightItem {
  iconKey?: ProductHighlightIconKey;
  label: string;
}

export interface ProductItineraryDay {
  day: number;
  title?: string;
  activities: string[];
  images?: string[];
  description?: string;
}

export interface ProductCorePoints {
  keyPoint?: string;
  golfCourse?: string;
  hotelStay?: string;
  vehicleCare?: string;
}

export interface ProductBookingNotices {
  reservationNotice?: string;
  cancellationPolicy?: string;
  roundingNotice?: string;
}

export type ProductTypeFilterTag = 'golf' | 'group' | 'family' | 'tour' | 'hotel';

export interface Product {
  id: string;
  title: string;
  description: string;
  image: string;
  price: number; // in USD or KRW
  location: string;
  duration: string;
  type: 'golf' | 'tour' | 'hotel';
  categories?: ProductTypeFilterTag[]; // 자동 분석 다중 태그 (골프, 동호회·기업단체, 대가족·프라이빗, 관광, 호텔&빌라)
  itinerary?: ProductItineraryDay[];
  detailImages?: string[];
  detailContent?: string;
  inclusions?: string; // 포함 사항
  exclusions?: string; // 불포함 사항
  hashtags?: string[]; // 상단 해시태그 (#호치민명문골프 등)
  highlightSummary?: ProductHighlightItem[]; // 상단 핵심 요약 아이콘 바 (5~6개)
  golfCourses?: string[]; // 골프장별 소개 리스트 (golf_courses 컬럼)
  corePoints?: ProductCorePoints; // 핵심 포인트 4종 상세 (핵심포인트/골프장/호텔/차량)
  bookingNotices?: ProductBookingNotices; // 예약 시 유의사항 / 특별약관·취소규정 / 라운딩 주의사항
  costItems?: ProductCostBreakdownItem[]; // 여행 경비 내역 (Estimated Cost) 항목 및 금액
}

export interface VideoItem {
  id: string;
  title: string;
  url: string; // URL or Embed source
  category?: '골프' | '여행' | '먹거리' | '기타';
  thumbnail?: string; // Optional custom or extracted poster thumbnail
}

export interface Comment {
  id: string;
  author: string;
  content: string;
  date: string;
  isAdmin?: boolean;
}

export type PhotoSectionLayoutType = 'two-col' | 'bento-3' | 'three-card';

export interface PhotoSectionSlot {
  id: string;
  url?: string;
  numberLabel?: string;
  subtitle?: string;
  description?: string;
}

export interface PostContentBlock {
  id: string;
  type: 'text' | 'image' | 'photoSection';
  text?: string;
  url?: string;
  layout?: PhotoSectionLayoutType;
  categoryLabel?: string;
  sectionTitle?: string;
  description?: string;
  slots?: PhotoSectionSlot[];
}

export interface LegacyPostBlock {
  id?: string;
  type?: string;
  text?: string;
  content?: string;
  url?: string;
  src?: string;
}

export interface CommunityPost {
  id: string;
  title: string;
  content: string;
  contentBlocks?: PostContentBlock[]; // 네이버 블로그형 글·사진 순서 블록
  blocks?: LegacyPostBlock[];         // 구형/대체 블록 구조 호환
  author: string;
  date: string;
  region?: string;
  theme?: string;
  image?: string;          // 대표 썸네일 이미지 (기존 호환)
  imageUrl?: string;       // 대표 썸네일 이미지 (단일 문자열 호환)
  images?: string[];       // 본문 내 삽입된 전체 사진 목록
  comments: Comment[];
  views: number;
  likes?: number;
  isPrivate?: boolean;
  password?: string;       // 구형 비밀번호 호환
  passwordHash?: string;   // SHA-256 솔트 해시된 4자리 수정/삭제 비밀번호
  adminReply?: string;
  isDeleted?: boolean;     // 작성자 본인 삭제 시 소프트 삭제 플래그
}

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  timestamp: number;
}

export interface PageSlide {
  image: string;
  description: string;
}

export interface PageSection {
  title: string;
  content: string;
  detailImages?: string[]; // Multiple images for the detail popup
  detailContent?: string; // Rich text/detailed content for the popup
}

// Updated Interface for Dynamic Page Content with manageable sections
export interface PageContent {
  id: string;         // e.g., 'business', 'golf', 'food'
  title: string;      // Internal name
  heroImage: string;
  heroTitle: string;
  heroSubtitle: string;
  introTitle: string;
  introText: string;
  introImage: string; 
  galleryImages: string[];
  sections: PageSection[]; // Manageable text blocks for the admin
  slides?: PageSlide[];    // Optional gallery slides
}

export interface AppSettings {
  geminiApiKey?: string;
  isAIPublic: boolean;
}

export interface QuotationVisibilitySettings {
  showDetailedCostsToCustomers: boolean;
}

export interface PopupNotification {
  id: string;
  title: string;
  content: string;
  image?: string;
  isActive: boolean;
  link?: string;
  imageFit?: 'contain' | 'cover';
  imageHeight?: 'auto' | 'compact' | 'medium' | 'large' | '16:9';
}

export interface NoticeItem {
  id: string;
  title: string;
  content: string;
  isImportant?: boolean;
  isActive?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface RecommendedDiscountPopup {
  isActive: boolean;
  badgeText: string;
  productTitle: string;
  discountRate: string;
  originalPrice: string;
  discountPrice: string;
  benefitSummary: string;
  deadline: string;
  link: string;
}

// AI Trip Planner Types
export interface TripPlanRequest {
  destination: string;
  theme: string;
  accommodation: string;
  duration: string;
  pax: number;
  guide: '예' | '아니오';
  vehicle: string;
  remarks?: string;
}

export interface TripPlanResult {
  itinerary: Array<{ day: number; activities: string[] }>;
  costBreakdown: Array<{ item: string; cost: string }>;
  totalCost: string;
  summary: string;
  remarks?: string;
  options?: {
    guide: string;
    vehicle: string;
  };
}

export interface OptionChoiceItem {
  id: string;
  name: string;
  category: 'golf' | 'hotel' | 'vehicle' | 'meal' | 'activity' | 'guide' | 'flight' | 'etc';
  location?: string; // '호치민', '붕따우', '달랏', '전체'
  priceDeltaUSD: number; // Delta against base option (can be 0, positive or negative)
  description?: string;
  badge?: string; // e.g. "인기 1위", "최고급", "풀빌라 독채"
}

export interface MasterOptionPool {
  diyRegions?: Array<{
    id: string;
    name: string;
    subtitle: string;
    icon: string;
    image?: string;
    baseFeeUSD: number;
  }>;
  golfCourses: Array<{
    id: string;
    name: string;
    location: string;
    holes: number;
    priceUSD?: number; // 1회 라운딩 기본 단가 ($ USD)
    priceDeltaUSD: number;
    description: string;
    badge?: string;
  }>;
  tourOptions?: Array<{
    id: string;
    name: string;
    location: string; // '전체' (자유여행) 또는 지역명 ('호치민' | '붕따우' | '무이네' | '나트랑' | '달랏')
    priceUSD: number; // 1인 기준 단가 ($ USD)
    description: string;
    badge?: string;
    isFreeTravel?: boolean;
  }>;
  accommodationTiers?: Array<{
    id: 'hotel_5star' | 'pool_villa' | 'hotel_4star' | 'resort' | string;
    name: string;
    pricePerNightUSD: number; // 1박 1인 단가 ($ USD)
    description: string;
    icon: string;
    badge?: string;
  }>;
  accommodations: Array<{
    id: string;
    name: string;
    location: string;
    type: 'hotel_5star' | 'hotel_4star' | 'pool_villa' | 'resort';
    priceDeltaUSD: number;
    description: string;
    badge?: string;
  }>;
  vehicles: Array<{
    id: string;
    shortName?: string; // 예: '7인승', '9인승', '16인승', '26인승'
    name: string;
    pricePerDayUSD?: number; // 1일 1인 기준 환산 단가 ($ USD)
    priceDeltaUSD: number;
    description: string;
    icon?: string;
    badge?: string;
  }>;
  extraServices?: Array<{
    id: string; // 'guide' | 'fasttrack' | 'massage' 등
    name: string;
    priceUSD: number; // 단가 ($ USD)
    pricingUnit: 'per_day' | 'per_person';
    description: string;
    icon: string;
    badge?: string;
    defaultSelected?: boolean;
  }>;
  dinnerOptions?: Array<{
    id: string;
    location: string; // '호치민' | '붕따우' | '무이네' | '나트랑' | '달랏'
    name: string;
    priceUSD: number; // 1인당 가격 ($ USD)
    description: string;
    badge?: string;
  }>;
  guides: Array<{
    id: string;
    name: string;
    priceDeltaUSD: number;
    description: string;
    badge?: string;
  }>;
  meals: Array<{
    id: string;
    name: string;
    priceDeltaUSD: number;
    description: string;
    badge?: string;
  }>;
}

export interface PackageOptionItem {
  id: string;
  category: 'golf' | 'hotel' | 'vehicle' | 'meal' | 'activity' | 'guide' | 'flight' | 'etc';
  name: string;
  description?: string;
  priceUSD: number; // Price per person in USD
  isDefaultIncluded: boolean;
  isRequired?: boolean;
  allowCustomSelection?: boolean; // Can customer directly customize/change the item content?
  choices?: OptionChoiceItem[]; // Specific selectable choices for this item
  selectedChoiceId?: string; // Currently chosen choice ID
  selectedChoiceName?: string; // Or custom text
  dayScheduleCourses?: string[]; // E.g., for golf, array of course names chosen for each day: ['떤선녓 CC', '롱탄 CC', '트윈도브스 CC']
}

export interface CustomTripPackage {
  id: string;
  title: string;
  subtitle: string;
  location: string; // '호치민', '붕따우', '달랏', '호치민+붕따우', '호치민+달랏', '달랏+붕따우'
  duration: string; // '4박 5일'
  golfCourses: string[];
  image: string;
  detailImages?: string[];
  basePriceUSD: number;
  summary: string;
  highlightBadges: string[];
  itinerary: Array<{
    day: number;
    title: string;
    activities: string[];
  }>;
  options: PackageOptionItem[];
}

export interface SelectedProduct {
  id: string;
  name: string;
  theme: string;
  price: number;
  weekendPrice?: number;
}

export interface DailyPlan {
  day: number;
  date: string;
  location: string;
  accommodation: string;
  personCount: number;
  activeTheme: string;
  dailyRequests: string;
  selectedProducts: SelectedProduct[];
  transportService: {
    useRentCar: boolean;
    carType: string;
    useGuide: boolean;
  };
}

export interface CustomTripRequest {
  clientName: string;
  defaultPersonCount: number;
  arrivalDate: string;
  arrivalTime: string;
  departureDate: string;
  departureTime: string;
  durationSummary: string;
  extraRemarks: string;
  dailyPlans: DailyPlan[];
}

export interface UnitPrices {
  hotels: { [key: string]: number };
  cars: { [key: string]: number };
  guide: number;
}

export interface GolfCourseSpecItem {
  label: string;
  value: string;
}

export interface GolfCoursePriceRow {
  label: string;
  value: string;
}

export interface GolfCourseItem {
  id: string;
  region: string;
  name: string;
  badge: string;
  specsRaw: string;
  specs: GolfCourseSpecItem[];
  facilities: string[];
  priceGuideRaw: string;
  priceGuideLines: GolfCoursePriceRow[];
  pricePreview: string;
  images: string[];
  overview: string;
  summary: string;
  courseTipsRaw: string;
  courseTipLines: string[];
  relatedTourIds: string[];
}

export interface HotelVillaItem {
  id: string;
  region: string;
  category: string;
  name: string;
  badge: string;
  specsRaw: string;
  specs: GolfCourseSpecItem[];
  facilities: string[];
  priceGuideRaw: string;
  priceGuideLines: GolfCoursePriceRow[];
  pricePreview: string;
  images: string[];
  overview: string;
  summary: string;
  relatedTourIds: string[];
}

export interface TourItem {
  id: string;
  region: string;
  category: string;
  name: string;
  badge: string;
  specsRaw: string;
  specs: GolfCourseSpecItem[];
  highlights: string[];
  priceGuideRaw: string;
  priceGuideLines: GolfCoursePriceRow[];
  pricePreview: string;
  images: string[];
  overview: string;
  summary: string;
  relatedTourIds: string[];
}

export interface BusinessItem {
  id: string;
  region: string;
  category: string;
  name: string;
  badge: string;
  specsRaw: string;
  specs: GolfCourseSpecItem[];
  services: string[];
  priceGuideRaw: string;
  priceGuideLines: GolfCoursePriceRow[];
  pricePreview: string;
  images: string[];
  overview: string;
  summary: string;
  relatedTourIds: string[];
}

export type TravelStyleTheme = 'golf' | 'free' | 'parents';

export interface TravelStyleDiyTransfer {
  theme: TravelStyleTheme;
  characterTitle: string;
  courseTitle: string;
  region: string;
  nights: number;
  activityMode: 'golf' | 'tour';
  golfCourses?: string[];
  tourIds?: string[];
  hotelType?: 'hotel_5star' | 'pool_villa' | 'hotel_4star' | 'resort';
  includeHotel: boolean;
  includeVehicle: boolean;
  vehicleShortName?: '7인승' | '9인승' | '16인승';
}

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}
