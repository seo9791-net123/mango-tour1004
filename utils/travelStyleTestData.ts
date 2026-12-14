import { TravelStyleDiyTransfer, TravelStyleTheme } from '../types';

// ============================================================================
// [테마 및 세부 성향별 고정 이미지 매핑 설정 - THEME_IMAGES]
// - 무작위 이미지 API를 절대 사용하지 않고, 아래 지정된 고화질 이미지만 순서대로 재생됩니다.
// - 추후 실제 베트남 현지 사진 파일 경로(/images/golf1.jpg 등)로 교체하려면
//   아래 이미지 경로 문자열만 변경해 주세요.
// ============================================================================
export const THEME_IMAGES = {
  // [골프 투어] - 푸른 페어웨이, 그린, 티오프, 골프 리조트 전용 (해변/일반 시내 사진 제외)
  golf_city: [
    '/images/products/hcm-golf-day.jpg',           // 골프_페어웨이_1
    '/images/products/hcm-golf-night.jpg',          // 골프_야간그린_2
    '/images/products/hcm-golf-resort.jpg',         // 골프_리조트_클럽하우스_3
    '/images/products/nhatrang-golf-mountain.jpg',  // 골프_티오프_4
  ],
  golf_challenger: [
    '/images/products/hcm-golf-day.jpg',           // 골프_전략페어웨이_1
    '/images/products/hcm-golf-resort.jpg',         // 골프_명문골프장_리조트_2
    '/images/products/nhatrang-golf-mountain.jpg',  // 골프_챔피언십_티오프_3
    '/images/products/hcm-golf-night.jpg',          // 골프_그린_나이트_4
  ],
  golf_dalat: [
    '/images/products/dalat-golf-pine.jpg',         // 골프_달랏_소나무페어웨이_1
    '/images/products/nhatrang-golf-mountain.jpg',  // 골프_고원산악_티오프_2
    '/images/products/hcm-golf-resort.jpg',         // 골프_골프장_리조트_3
    '/images/products/hcm-golf-day.jpg',            // 골프_푸른그린_4
  ],
  golf_ocean: [
    '/images/products/vungtau-golf-links.jpg',      // 골프_오션링크스_그린_1
    '/images/products/vungtau-golf-club.jpg',       // 골프_퍼팅그린_깃발_2
    '/images/products/muine-golf-ocean.jpg',        // 골프_해안페어웨이_3
    '/images/products/nhatrang-golf-island.jpg',    // 골프_아일랜드_골프리조트_4
  ],

  // [자유여행 - 핫플/야경] - 화려한 도심 야경, 루프탑, 현지 카페/거리 풍경
  free_hotplace: [
    '/images/products/saigon-rooftop-night.jpg',    // 자유_핫플_루프탑야경_1
    '/images/products/saigon-cafe-street.jpg',      // 자유_핫플_현지카페거리_2
    '/images/products/hcm-tour-city.jpg',           // 자유_핫플_도심야경_3
    '/images/products/saigon-river-cruise.jpg',     // 자유_핫플_강변야경크루즈_4
  ],

  // [자유여행 - 풀빌라/힐링] - 프라이빗 수영장 풀빌라, 럭셔리 스파, 휴양 리조트
  free_poolvilla: [
    '/images/products/vietnam-pool-villa.jpg',      // 자유_풀빌라_프라이빗수영장_1
    '/images/products/vietnam-wellness-spa.jpg',    // 자유_힐링_럭셔리스파_2
    '/images/products/ocean-beach-resort.jpg',      // 자유_힐링_휴양리조트_3
    '/images/products/nhatrang-tour-bay.jpg',       // 자유_힐링_에메랄드바다휴양_4
  ],

  // [자유여행 - 사막/이색 액티비티]
  free_explorer: [
    '/images/products/muine-tour-dunes.jpg',        // 자유_사막지프_모험_1
    '/images/products/nhatrang-tour-bay.jpg',       // 자유_아일랜드_요트_2
    '/images/products/dalat-tour-waterfall.jpg',    // 자유_정글폭포_어드벤처_3
    '/images/products/vungtau-tour-beach.jpg',      // 자유_해안선셋_풍경_4
  ],

  // [자유여행 - 달랏 고원 산책]
  free_dalat: [
    '/images/products/dalat-pine-lake.jpg',         // 자유_달랏풍경_호수산책_1
    '/images/products/dalat-tour-garden.jpg',       // 자유_달랏풍경_꽃정원_2
    '/images/products/dalat-french-villa.jpg',      // 자유_달랏풍경_프렌치빌라테라스_3
    '/images/products/dalat-tour-waterfall.jpg',    // 자유_달랏풍경_숲속폭포_4
  ],

  // [효도관광 - 고원 도시 달랏] - 푸른 산과 호수, 꽃 정원, 쾌적한 고원 풍경
  parents_dalat: [
    '/images/products/dalat-pine-lake.jpg',         // 효도_달랏풍경_1
    '/images/products/dalat-tour-garden.jpg',       // 효도_달랏꽃정원_2
    '/images/products/dalat-french-villa.jpg',      // 효도_달랏프렌치빌라_3
    '/images/products/dalat-tour-waterfall.jpg',    // 효도_달랏고원자연_4
  ],

  // [효도관광 - 바다/리조트] - 탁 트인 해변 리조트, 여유로운 휴양지 풍경
  parents_ocean_resort: [
    '/images/products/ocean-beach-resort.jpg',      // 효도_바다리조트_1
    '/images/products/nhatrang-tour-bay.jpg',       // 효도_해변휴양지_2
    '/images/products/vietnam-pool-villa.jpg',      // 효도_프라이빗리조트_3
    '/images/products/vungtau-tour-beach.jpg',      // 효도_해변산책로_4
  ],

  // [효도관광 - 붕따우 해안/리조트]
  parents_vungtau_resort: [
    '/images/products/vungtau-tour-beach.jpg',      // 효도_붕따우해변_1
    '/images/products/ocean-beach-resort.jpg',      // 효도_오션리조트_2
    '/images/products/nhatrang-tour-bay.jpg',       // 효도_해상휴양풍경_3
    '/images/products/vietnam-wellness-spa.jpg',    // 효도_힐링스파휴식_4
  ],

  // [효도관광 - 호치민 도심/크루즈]
  parents_hcm_city: [
    '/images/products/hcm-tour-city.jpg',           // 효도_호치민도심_1
    '/images/products/saigon-river-cruise.jpg',     // 효도_강변크루즈_2
    '/images/products/saigon-cafe-street.jpg',      // 효도_도심감성거리_3
    '/images/products/saigon-rooftop-night.jpg',    // 효도_도심야경휴식_4
  ],
} as const;

export const ALL_THEME_IMAGE_URLS: string[] = Array.from(
  new Set(Object.values(THEME_IMAGES).flat())
);

export interface QuizOption {
  id: string;
  label: string;
  sub: string;
  emoji: string;
  /** Score tags mapped to result profile keys */
  weights: Record<string, number>;
}

export interface QuizQuestion {
  id: string;
  stepNumber: number;
  title: string;
  prompt: string;
  options: QuizOption[];
}

export interface PreviewSlide {
  image: string;
  caption: string;
  locationLabel: string;
}

export interface TravelStyleResultProfile {
  id: string;
  theme: TravelStyleTheme;
  characterTitle: string;
  subtitle: string;
  courseTitle: string;
  description: string;
  highlights: string[];
  slides: PreviewSlide[];
  diyTransfer: TravelStyleDiyTransfer;
}

export const THEME_OPTIONS: Array<{
  theme: TravelStyleTheme;
  emoji: string;
  title: string;
  desc: string;
  accentTag: string;
}> = [
  {
    theme: 'golf',
    emoji: '🏌️‍♂️',
    title: '골프 투어',
    desc: '티오프 시간, 코스 스타일, 라운딩 후 여운까지 내 스타일로',
    accentTag: '4문항 · 페어웨이 성향',
  },
  {
    theme: 'free',
    emoji: '✈️',
    title: '자유여행',
    desc: '핫플 탐방부터 호캉스, 미식, 야경까지 내 리듬대로',
    accentTag: '4문항 · 여행 템포',
  },
  {
    theme: 'parents',
    emoji: '👨‍👩‍👧‍👦',
    title: '효도관광',
    desc: '부모님 취향 풍경, 이동 동선, 식단까지 세심하게 분석',
    accentTag: '4문항 · 부모님 맞춤',
  },
];

export const QUIZ_QUESTIONS_BY_THEME: Record<TravelStyleTheme, QuizQuestion[]> = {
  golf: [
    {
      id: 'golf-q1',
      stepNumber: 1,
      title: '선호 티오프 시간',
      prompt: '가장 기분 좋게 첫 티샷을 날리고 싶은 시간대는?',
      options: [
        {
          id: 'early-dawn',
          emoji: '🌅',
          label: '새벽 첫 티오프',
          sub: '시원한 새벽 공기를 마시며 18홀 후 오후를 넉넉히 활용',
          weights: { golf_challenger: 3, golf_dalat: 1 },
        },
        {
          id: 'morning-gold',
          emoji: '☀️',
          label: '여유로운 오전 티오프',
          sub: '호텔 조식을 든든히 챙겨 먹고 8~9시경 기분 좋게 출발',
          weights: { golf_city: 3, golf_ocean: 1 },
        },
        {
          id: 'cool-highland',
          emoji: '🌲',
          label: '햇살 좋은 늦은 오전',
          sub: '선선한 날씨 속에서 산책하듯 느긋하게 즐기는 라운딩',
          weights: { golf_dalat: 3, golf_city: 1 },
        },
        {
          id: 'night-round',
          emoji: '🌙',
          label: '선선한 야간 라운딩',
          sub: '낮에는 푹 쉬고 노을과 조명 아래 즐기는 이색 나이트 골프',
          weights: { golf_city: 2, golf_challenger: 2 },
        },
      ],
    },
    {
      id: 'golf-q2',
      stepNumber: 2,
      title: '코스 취향',
      prompt: '라운딩할 때 가장 끌리는 골프장 코스의 매력은?',
      options: [
        {
          id: 'wide-fairway',
          emoji: '🏌️',
          label: '넓은 페어웨이 장타형',
          sub: '시원하게 뚫린 홀에서 부담 없이 드라이버를 휘두르는 쾌감',
          weights: { golf_city: 2, golf_dalat: 2 },
        },
        {
          id: 'strategic-championship',
          emoji: '🎯',
          label: '전략적 명문 코스',
          sub: '워터해저드와 벙커를 공략하며 스코어를 다듬는 대회형 코스',
          weights: { golf_challenger: 3, golf_city: 1 },
        },
        {
          id: 'ocean-links',
          emoji: '🌊',
          label: '탁 트인 오션뷰 링크스',
          sub: '남중국해 바닷바람과 해안 언덕을 따라 걷는 드라마틱한 절경',
          weights: { golf_ocean: 4 },
        },
        {
          id: 'pine-heritage',
          emoji: '⛰️',
          label: '고원 소나무 숲 헤리티지',
          sub: '울창한 숲과 호수가 감싸는 고요하고 클래식한 힐링 코스',
          weights: { golf_dalat: 4 },
        },
      ],
    },
    {
      id: 'golf-q3',
      stepNumber: 3,
      title: '라운딩 후 저녁',
      prompt: '18홀 라운딩을 마친 뒤, 가장 기대되는 저녁 시간은?',
      options: [
        {
          id: 'pool-villa-bbq',
          emoji: '🍖',
          label: '풀빌라 프라이빗 바비큐',
          sub: '우리 팀만의 단독 수영장 곁에서 여유롭게 즐기는 저녁 만찬',
          weights: { golf_challenger: 3, golf_dalat: 1 },
        },
        {
          id: 'city-night-food',
          emoji: '🌃',
          label: '시내 야경 & 로컬 맛집 탐방',
          sub: '화려한 도심 야경, 루프탑과 현지 미식을 즐기는 활기찬 밤',
          weights: { golf_city: 4 },
        },
        {
          id: 'seafood-sunset',
          emoji: '🦞',
          label: '바닷가 랍스터 & 씨푸드',
          sub: '시원한 바다 노을을 바라보며 즐기는 신선한 해산물 만찬',
          weights: { golf_ocean: 3, golf_city: 1 },
        },
        {
          id: 'spa-recovery',
          emoji: '💆',
          label: '마사지 후 조용한 휴식',
          sub: '뭉친 근육을 90분 스파로 풀고 편안하게 내일을 준비',
          weights: { golf_dalat: 2, golf_ocean: 2 },
        },
      ],
    },
    {
      id: 'golf-q4',
      stepNumber: 4,
      title: '동반자 구성',
      prompt: '이번 골프 여행을 함께 상상해 본다면 누구와 떠나고 싶나요?',
      options: [
        {
          id: 'squad-four',
          emoji: '⛳',
          label: '골퍼 4인방 원정대',
          sub: '마음 맞는 동반자들과 스코어 내기하며 웃고 즐기는 골프 원정',
          weights: { golf_challenger: 3, golf_ocean: 1 },
        },
        {
          id: 'couple-trip',
          emoji: '💑',
          label: '부부 · 커플 동반',
          sub: '라운딩과 미식, 여유로운 휴식을 균형 있게 즐기는 낭만 여행',
          weights: { golf_city: 2, golf_dalat: 2 },
        },
        {
          id: 'resort-relax',
          emoji: '🏖️',
          label: '소중한 지인과의 힐링 라운드',
          sub: '바쁜 일상을 벗어나 경치 좋은 곳에서 수다와 스윙을 함께',
          weights: { golf_ocean: 2, golf_dalat: 2 },
        },
        {
          id: 'city-quick',
          emoji: '✈️',
          label: '연차 내고 떠나는 짧은 알짜팀',
          sub: '이동 시간을 아껴 도심과 가까운 곳에서 콤팩트하게 즐기는 일정',
          weights: { golf_city: 3 },
        },
      ],
    },
  ],

  free: [
    {
      id: 'free-q1',
      stepNumber: 1,
      title: '여행 에너지',
      prompt: '베트남에 도착한 첫날, 내 심장을 뛰게 하는 여행 장면은?',
      options: [
        {
          id: 'hotplace-photo',
          emoji: '📸',
          label: '핫플 · 인생샷 정복',
          sub: '감성 카페, 랜드마크, 이국적인 거리 곳곳을 부지런히 누비기',
          weights: { free_trendy: 4 },
        },
        {
          id: 'poolvilla-stay',
          emoji: '🏝️',
          label: '풀빌라 · 호캉스 힐링',
          sub: '알람 없이 일어나 수영장과 바다를 보며 온전한 쉼 누리기',
          weights: { free_resort: 4 },
        },
        {
          id: 'desert-adventure',
          emoji: '🏜️',
          label: '이국적인 사막 · 자연 액티비티',
          sub: '지프를 타고 모래 언덕을 달리며 일상 밖 짜릿한 풍경 만나기',
          weights: { free_explorer: 4 },
        },
        {
          id: 'highland-coffee',
          emoji: '🌿',
          label: '시원한 숲과 꽃 정원 산책',
          sub: '산책하기 좋은 선선한 공기를 마시며 감성 스팟 천천히 걷기',
          weights: { free_dalat: 4 },
        },
      ],
    },
    {
      id: 'free-q2',
      stepNumber: 2,
      title: '식사 스타일',
      prompt: '여행에서 가장 포기할 수 없는 한 끼의 행복은?',
      options: [
        {
          id: 'street-food',
          emoji: '🍜',
          label: '로컬 길거리 미식 탐방',
          sub: '현지인 사이에서 즐기는 진짜 쌀국수, 분짜, 반쎄오 한 그릇',
          weights: { free_trendy: 3, free_explorer: 1 },
        },
        {
          id: 'rooftop-dining',
          emoji: '🥂',
          label: '루프탑 · 파인다이닝',
          sub: '도시의 야경이 한눈에 내려다보이는 분위기 있는 레스토랑',
          weights: { free_trendy: 3, free_resort: 1 },
        },
        {
          id: 'beach-seafood',
          emoji: '🦀',
          label: '바닷가 활해산물 BBQ',
          sub: '파도 소리를 배경으로 구워 먹는 랍스터와 타이거새우',
          weights: { free_explorer: 3, free_resort: 1 },
        },
        {
          id: 'garden-brunch',
          emoji: '☕',
          label: '고원 카페 & 로컬 가정식',
          sub: '향긋한 드립 커피와 정갈하고 따뜻한 현지 가정식 테이블',
          weights: { free_dalat: 4 },
        },
      ],
    },
    {
      id: 'free-q3',
      stepNumber: 3,
      title: '이동 방식',
      prompt: '여행지에서의 이동, 어떤 방식이 가장 편안하게 느껴지나요?',
      options: [
        {
          id: 'walk-grab',
          emoji: '🚶',
          label: '자유로운 도보 & 그랩',
          sub: '발길 닿는 골목 카페에 불쑥 들어가고 싶을 땐 자유 이동이 최고',
          weights: { free_trendy: 3, free_dalat: 1 },
        },
        {
          id: 'private-car',
          emoji: '🚘',
          label: '쾌적한 단독 차량 이동',
          sub: '더위와 대기 시간 없이 시원하게 원하는 스팟을 편하게 연결',
          weights: { free_resort: 3, free_explorer: 1 },
        },
        {
          id: 'yacht-jeep',
          emoji: '⛵',
          label: '요트 · 지프 등 이색 체험 이동',
          sub: '바다 위 요트나 사막 지프처럼 이동 자체가 여행의 하이라이트',
          weights: { free_explorer: 3, free_resort: 1 },
        },
        {
          id: 'relaxed-walk',
          emoji: '🚲',
          label: '호수 주변 느긋한 산책',
          sub: '가벼운 겉옷 걸치고 쾌적한 거리와 시장을 천천히 둘러보기',
          weights: { free_dalat: 3 },
        },
      ],
    },
    {
      id: 'free-q4',
      stepNumber: 4,
      title: '밤의 여운',
      prompt: '해가 진 후 여행지의 밤, 어떤 마무리가 가장 마음에 드나요?',
      options: [
        {
          id: 'saigon-bar',
          emoji: '🍸',
          label: '사이공강 야경 · 루프탑 바',
          sub: '반짝이는 강물과 도심 불빛을 보며 즐기는 여유로운 한 잔',
          weights: { free_trendy: 4 },
        },
        {
          id: 'daily-massage',
          emoji: '💆',
          label: '매일 1일 1마사지 & 스파',
          sub: '하루 동안 쌓인 피로를 향기로운 아로마 스파로 완벽히 풀기',
          weights: { free_resort: 4 },
        },
        {
          id: 'night-market',
          emoji: '🏮',
          label: '야시장 구경 & 로컬 야식',
          sub: '활기 넘치는 야시장 먹거리와 아기자기한 기념품 둘러보기',
          weights: { free_dalat: 3, free_explorer: 1 },
        },
        {
          id: 'ocean-starlight',
          emoji: '🌌',
          label: '해변 리조트 밤 산책',
          sub: '고요한 바닷가 밤바람을 맞으며 별빛 아래 사색의 시간',
          weights: { free_resort: 2, free_explorer: 2 },
        },
      ],
    },
  ],

  parents: [
    {
      id: 'parents-q1',
      stepNumber: 1,
      title: '부모님 선호 풍경',
      prompt: '부모님께서 "정말 잘 왔다"며 환하게 웃으실 풍경은?',
      options: [
        {
          id: 'ocean-resort',
          emoji: '🌊',
          label: '탁 트인 바다 · 오션 리조트',
          sub: '발코니 문을 열면 에메랄드빛 바다가 펼쳐지는 편안한 휴양',
          weights: { parents_nhatrang: 5 },
        },
        {
          id: 'cool-dalat',
          emoji: '🌲',
          label: '선선한 고원 도시 달랏',
          sub: '더위 걱정 없이 사계절 봄 같은 공기와 소나무 숲 정원',
          weights: { parents_dalat: 5 },
        },
        {
          id: 'city-river',
          emoji: '🚢',
          label: '비행 짧고 볼거리 풍성한 호치민',
          sub: '편의시설이 잘 갖춰진 도심과 메콩강 크루즈의 조화',
          weights: { parents_hcm: 5 },
        },
        {
          id: 'beach-cablecar',
          emoji: '🚠',
          label: '해안 케이블카 · 여유로운 붕따우',
          sub: '바다를 내려다보는 전망과 한적한 해안 산책로',
          weights: { parents_vungtau: 5 },
        },
      ],
    },
    {
      id: 'parents-q2',
      stepNumber: 2,
      title: '일정 템포',
      prompt: '부모님 체력을 생각했을 때 가장 이상적인 하루 일정은?',
      options: [
        {
          id: 'slow-one-two',
          emoji: '🍃',
          label: '하루 1~2곳 여유롭게',
          sub: '아침엔 산책, 오후엔 숙소에서 낮잠과 티타임을 즐기는 쉼표 일정',
          weights: { parents_dalat: 2, parents_nhatrang: 2 },
        },
        {
          id: 'core-landmarks',
          emoji: '🗺️',
          label: '핵심 명소 알차게',
          sub: '전용 차량으로 이동 피로는 줄이면서 대표 랜드마크는 꼼꼼히 보기',
          weights: { parents_hcm: 3, parents_vungtau: 1 },
        },
        {
          id: 'scenic-ride',
          emoji: '🚤',
          label: '케이블카·크루즈 등 타는 관광 위주',
          sub: '오래 걷지 않고도 웅장한 풍경을 감상할 수 있는 편안한 코스',
          weights: { parents_vungtau: 3, parents_nhatrang: 1 },
        },
        {
          id: 'botanical-walk',
          emoji: '🌺',
          label: '선선한 공원에서 꽃·호수 산책',
          sub: '무더위 없이 기분 좋은 바람을 쐬며 가볍게 걷는 자연 감상',
          weights: { parents_dalat: 3 },
        },
      ],
    },
    {
      id: 'parents-q3',
      stepNumber: 3,
      title: '식단 구성',
      prompt: '여행 중 부모님 식사를 챙길 때 가장 신경 쓰고 싶은 점은?',
      options: [
        {
          id: 'korean-local-balance',
          emoji: '🍚',
          label: '현지식 + 한식 조화',
          sub: '향신료 부담 없는 로컬 요리와 속 편안한 한식을 번갈아 구성',
          weights: { parents_hcm: 2, parents_dalat: 2 },
        },
        {
          id: 'seafood-special',
          emoji: '🦞',
          label: '고급 해산물 · 특식 위주',
          sub: '기력 보충에 좋은 랍스터와 신선한 씨푸드 만찬으로 대접하기',
          weights: { parents_vungtau: 3, parents_nhatrang: 2 },
        },
        {
          id: 'warm-hotpot',
          emoji: '🍲',
          label: '따뜻한 샤브(러우) · 산채 요리',
          sub: '신선한 채소가 듬뿍 들어간 따뜻하고 담백한 국물 요리',
          weights: { parents_dalat: 3 },
        },
        {
          id: 'hotel-fine',
          emoji: '🍽️',
          label: '쾌적한 리조트 조식 & 깔끔한 다이닝',
          sub: '위생적이고 좌석이 편한 레스토랑에서 여유로운 식사 시간',
          weights: { parents_nhatrang: 2, parents_hcm: 1 },
        },
      ],
    },
    {
      id: 'parents-q4',
      stepNumber: 4,
      title: '최우선 고려사항',
      prompt: '이번 가족·효도 여행에서 절대 양보할 수 없는 한 가지는?',
      options: [
        {
          id: 'minimize-walking',
          emoji: '🚐',
          label: '걷기 최소화 단독 전용 차량',
          sub: '숙소 문 앞에서 관광지 입구까지 쾌적하고 안전한 이동 동선',
          weights: { parents_hcm: 2, parents_vungtau: 2 },
        },
        {
          id: 'private-villa-rest',
          emoji: '🏡',
          label: '단독 풀빌라 · 리조트 휴식',
          sub: '온 가족이 한 공간에서 편안하게 대화하며 쉬는 프라이빗 스테이',
          weights: { parents_nhatrang: 3, parents_dalat: 1 },
        },
        {
          id: 'cool-climate',
          emoji: '🌬️',
          label: '덥지 않고 쾌적한 날씨',
          sub: '부모님이 땀 흘리며 지치지 않도록 시원한 고원 기후 선택',
          weights: { parents_dalat: 3 },
        },
        {
          id: 'daily-spa',
          emoji: '💆',
          label: '매일 챙겨드리는 피로 회복 마사지',
          sub: '일정 후 부모님 어깨와 다리를 풀어드리는 힐링 케어',
          weights: { parents_hcm: 1, parents_nhatrang: 1, parents_vungtau: 1 },
        },
      ],
    },
  ],
};

export const RESULT_PROFILES: Record<string, TravelStyleResultProfile> = {
  // === GOLF ===
  golf_city: {
    id: 'golf_city',
    theme: 'golf',
    characterTitle: '도심 속 럭셔리 시티 골퍼',
    subtitle: '효율적인 동선과 세련된 미식, 두 마리 토끼를 모두 잡는 스타일',
    courseTitle: '호치민 떤선녓 CC & 롱탄 CC (3박 4일)',
    description:
      '이동에 쓰는 시간을 줄이고 라운딩 퀄리티와 저녁의 즐거움을 극대화하는 타입입니다. 시내 접근성이 뛰어난 명문 코스에서 쾌적하게 라운딩한 뒤, 저녁에는 감각적인 도심 맛집과 야경으로 하루를 완성하는 일정이 잘 어울립니다.',
    highlights: [
      '공항·시내 20분 거리의 최상급 페어웨이 코스',
      '여유로운 오전 티오프 & 나이트 라운딩 선택지',
      '라운딩 후 시내 루프탑 · 미식 투어와의 완벽한 조화',
    ],
    slides: [
      {
        image: THEME_IMAGES.golf_city[0],
        locationLabel: '호치민 · 떤선녓 CC',
        caption: '도심 가까이 펼쳐진 푸른 페어웨이, 여유로운 오전 첫 티샷의 설렘',
      },
      {
        image: THEME_IMAGES.golf_city[1],
        locationLabel: '호치민 · 챔피언십 그린',
        caption: '열기가 식어가는 저녁 조명 아래 집중력을 높이는 야간 라운딩의 여운',
      },
      {
        image: THEME_IMAGES.golf_city[2],
        locationLabel: '호치민 · 골프 리조트 클럽하우스',
        caption: '그린을 내려다보는 품격 있는 클럽하우스 테라스에서의 여유',
      },
      {
        image: THEME_IMAGES.golf_city[3],
        locationLabel: '베트남 · 명문 페어웨이',
        caption: '시원하게 트인 티박스와 벙커 조경이 어우러진 완벽한 18홀 코스',
      },
    ],
    diyTransfer: {
      theme: 'golf',
      characterTitle: '도심 속 럭셔리 시티 골퍼',
      courseTitle: '호치민 떤선녓 CC & 롱탄 CC (3박 4일)',
      region: '호치민',
      nights: 3,
      activityMode: 'golf',
      golfCourses: ['떤선녓 CC (18홀)', '롱탄 CC (18홀)', '트윈도브스 CC (18홀)'],
      hotelType: 'hotel_5star',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '9인승',
    },
  },
  golf_challenger: {
    id: 'golf_challenger',
    theme: 'golf',
    characterTitle: '새벽 공기를 가르는 전략가 골퍼',
    subtitle: '도전적인 명문 코스와 프라이빗한 팀 휴식을 즐기는 승부사',
    courseTitle: '호치민 트윈도브스 CC & 정산 CC & 송베 CC (3박 4일)',
    description:
      '단순한 라운딩을 넘어 코스 공략의 재미와 승부욕을 즐기는 정통 골퍼 타입입니다. 토너먼트 규격의 챌린징한 코스에서 집중력을 발휘하고, 라운딩 후에는 독채 풀빌라에서 동반자들과 스코어를 복기하며 어울리는 시간이 최고입니다.',
    highlights: [
      'KLPGA 대회 개최 코스 및 아일랜드 명문 코스 조합',
      '새벽 첫 티오프로 시원하고 빠른 라운딩 템포',
      '독채 풀빌라 바비큐로 이어지는 원정대 맞춤형 여정',
    ],
    slides: [
      {
        image: THEME_IMAGES.golf_challenger[0],
        locationLabel: '호치민 · 트윈도브스 CC',
        caption: '이른 아침 햇살이 스며드는 페어웨이 위, 정교한 샷으로 여는 하루',
      },
      {
        image: THEME_IMAGES.golf_challenger[1],
        locationLabel: '호치민 · 골프 리조트 그린',
        caption: '라운딩 후 퍼팅 그린 곁에서 동반자들과 나누는 즐거운 복기의 시간',
      },
      {
        image: THEME_IMAGES.golf_challenger[2],
        locationLabel: '호치민 · 챔피언십 코스',
        caption: '산과 호수, 전략적 벙커가 조화를 이루는 도전적인 티오프 순간',
      },
      {
        image: THEME_IMAGES.golf_challenger[3],
        locationLabel: '호치민 · 18홀 나이트 그린',
        caption: '마지막 홀까지 흔들림 없는 샷을 이끄는 최상급 그린 컨디션',
      },
    ],
    diyTransfer: {
      theme: 'golf',
      characterTitle: '새벽 공기를 가르는 전략가 골퍼',
      courseTitle: '호치민 트윈도브스 CC & 정산 CC & 송베 CC (3박 4일)',
      region: '호치민',
      nights: 3,
      activityMode: 'golf',
      golfCourses: ['트윈도브스 CC (18홀)', '태광 정산 CC (18홀)', '송베 CC (18홀)'],
      hotelType: 'pool_villa',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '9인승',
    },
  },
  golf_dalat: {
    id: 'golf_dalat',
    theme: 'golf',
    characterTitle: '구름 위 소나무 숲의 힐링 골퍼',
    subtitle: '시원한 바람과 고요한 풍경 속에서 여유로운 스윙을 즐기는 타입',
    courseTitle: '달랏 팔레스 CC & SAM 투옌람 CC (4박 5일)',
    description:
      '땀 흐르는 무더위 대신 해발 1,500m 고원의 청량한 봄바람을 선호하는 감성 골퍼입니다. 100년 역사를 간직한 소나무 숲속 코스와 호수 절경을 거닐며 스코어보다 풍경과 힐링에 온전히 집중하는 품격 있는 라운딩이 어울립니다.',
    highlights: [
      '연중 선선한 평균 18~24도 쾌적한 고원 기후',
      '소나무 숲과 호수가 어우러진 헤리티지 코스',
      '고풍스러운 리조트에서의 깊은 휴식과 산채 미식',
    ],
    slides: [
      {
        image: THEME_IMAGES.golf_dalat[0],
        locationLabel: '달랏 · 팔레스 헤리티지 CC',
        caption: '안개 낀 아침 소나무 숲 사이로 길게 뻗은 에메랄드빛 페어웨이',
      },
      {
        image: THEME_IMAGES.golf_dalat[1],
        locationLabel: '달랏 · 마운틴 뷰 티오프',
        caption: '청정한 고원 바람을 맞으며 능선 너머 그린을 향해 날리는 첫 샷',
      },
      {
        image: THEME_IMAGES.golf_dalat[2],
        locationLabel: '달랏 · 골프 리조트 테라스',
        caption: '라운딩 후 따뜻한 커피 한 잔과 함께 그린을 바라보는 평온한 휴식',
      },
      {
        image: THEME_IMAGES.golf_dalat[3],
        locationLabel: '달랏 · 레이크사이드 그린',
        caption: '잔잔한 호수와 푸른 잔디가 마음을 채워주는 18홀 힐링 코스',
      },
    ],
    diyTransfer: {
      theme: 'golf',
      characterTitle: '구름 위 소나무 숲의 힐링 골퍼',
      courseTitle: '달랏 팔레스 CC & SAM 투옌람 CC (4박 5일)',
      region: '달랏',
      nights: 4,
      activityMode: 'golf',
      golfCourses: ['달랏 팔레스 헤리티지 CC (18홀)', 'SAM 투옌람 CC (18홀)', '더 달랏 1200 CC (18홀)'],
      hotelType: 'resort',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '9인승',
    },
  },
  golf_ocean: {
    id: 'golf_ocean',
    theme: 'golf',
    characterTitle: '바다와 해풍을 읽는 오션뷰 마니아',
    subtitle: '파도 소리와 남중국해 절경을 마주한 링크스 라운딩 애호가',
    courseTitle: '붕따우 더 블러프 호짬 CC & 파라다이스 CC (3박 4일)',
    description:
      '평범한 내륙 코스보다 바다를 낀 드라마틱한 링크스 코스에 가슴이 뛰는 타입입니다. 남중국해 해안 언덕을 따라 펼쳐진 세계 100대 코스에서 샷을 날리고, 저녁에는 오션 리조트와 싱싱한 해산물로 휴양까지 한 번에 채울 수 있습니다.',
    highlights: [
      '그렉 노먼 설계 세계 100대 오션뷰 링크스 경험',
      '바다를 낀 리조트 스테이와 해변 휴양 동시 충족',
      '라운딩 후 바닷가 활랍스터 · 씨푸드 디너',
    ],
    slides: [
      {
        image: THEME_IMAGES.golf_ocean[0],
        locationLabel: '호짬 · 더 블러프 링크스',
        caption: '푸른 바다 절벽을 따라 이어지는 세계적 링크스 코스의 환상적인 그린',
      },
      {
        image: THEME_IMAGES.golf_ocean[1],
        locationLabel: '붕따우 · 씨사이드 퍼팅 그린',
        caption: '수평선 위 붉은 깃발을 향해 집중하는 짜릿한 버디 퍼팅 순간',
      },
      {
        image: THEME_IMAGES.golf_ocean[2],
        locationLabel: '남부 해안 · 오션 페어웨이',
        caption: '모래 언덕과 바닷바람 사이로 시원하게 뻗어 나가는 해안 페어웨이',
      },
      {
        image: THEME_IMAGES.golf_ocean[3],
        locationLabel: '나트랑 · 아일랜드 골프 리조트',
        caption: '바다로 둘러싸인 클럽하우스와 에메랄드 그린이 선사하는 최고의 라운딩',
      },
    ],
    diyTransfer: {
      theme: 'golf',
      characterTitle: '바다와 해풍을 읽는 오션뷰 마니아',
      courseTitle: '붕따우 더 블러프 호짬 CC & 파라다이스 CC (3박 4일)',
      region: '붕따우',
      nights: 3,
      activityMode: 'golf',
      golfCourses: ['더 블러프 호짬 스트립 CC (18홀)', '붕따우 파라다이스 CC (18홀)', '쩌우득 CC (18홀)'],
      hotelType: 'resort',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '9인승',
    },
  },

  // === FREE TRAVEL ===
  free_trendy: {
    id: 'free_trendy',
    theme: 'free',
    characterTitle: '감성 충전 트렌디 트래블러',
    subtitle: '도시의 낮과 밤, 미식과 힙한 스팟을 모두 담아내는 감각파',
    courseTitle: '호치민 핫플 & 스파 투어 (3박 4일)',
    description:
      '이국적인 건축물과 감성 카페, 로컬 길거리 맛집부터 반짝이는 루프탑 야경까지 도시의 에너지를 온몸으로 느끼는 타입입니다. 낮에는 1군 감성 거리를 누비고, 저녁에는 아로마 스파와 사이공강 야경으로 균형 잡힌 휴식을 더하는 코스가 제격입니다.',
    highlights: [
      '중앙우체국 · 카페 아파트 · 감성 로컬 골목 탐방',
      '줄 서서 먹는 현지 미식과 루프탑 야경 다이닝',
      '하루의 피로를 녹이는 매일 90분 웰니스 스파',
    ],
    slides: [
      {
        image: THEME_IMAGES.free_hotplace[0],
        locationLabel: '사이공 · 루프탑 야경',
        caption: '해가 저문 뒤 화려하게 빛나는 사이공강과 도심 루프탑 테라스의 낭만',
      },
      {
        image: THEME_IMAGES.free_hotplace[1],
        locationLabel: '호치민 · 감성 카페 거리',
        caption: '빈티지 건축물과 나무 그늘 아래 즐기는 현지 커피 한 잔과 거리의 활기',
      },
      {
        image: THEME_IMAGES.free_hotplace[2],
        locationLabel: '호치민 · 1군 스카이라인',
        caption: '골든아워 노을이 물드는 도심 산책로에서 만나는 감각적인 시티 무드',
      },
      {
        image: THEME_IMAGES.free_hotplace[3],
        locationLabel: '사이공강 · 나이트 크루즈',
        caption: '강물 위로 번지는 화려한 불빛과 함께 깊어가는 호치민의 밤',
      },
    ],
    diyTransfer: {
      theme: 'free',
      characterTitle: '감성 충전 트렌디 트래블러',
      courseTitle: '호치민 핫플 & 스파 투어 (3박 4일)',
      region: '호치민',
      nights: 3,
      activityMode: 'tour',
      tourIds: ['tour-hcm-1', 'tour-hcm-2'],
      hotelType: 'hotel_5star',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '7인승',
    },
  },
  free_resort: {
    id: 'free_resort',
    theme: 'free',
    characterTitle: '파도 소리와 쉼을 아는 슬로우 리조터',
    subtitle: '빡빡한 관광보다 풀빌라·스파에서의 완벽한 휴식을 사랑하는 힐러',
    courseTitle: '나트랑 오션 풀빌라 & 아일랜드 스파 투어 (4박 5일)',
    description:
      '여행의 진짜 목적은 지친 몸과 마음에 쉼표를 찍는 것이라 믿는 타입입니다. 프라이빗 수영장이 딸린 풀빌라에서 여유롭게 눈을 뜨고, 바다가 보이는 럭셔리 스파와 휴양 리조트에서 온전히 나를 채우는 힐링 여정이 가장 큰 만족을 줍니다.',
    highlights: [
      '에메랄드빛 바다를 품은 프라이빗 풀빌라 휴양',
      '몸과 마음을 이완하는 럭셔리 아로마 웰니스 스파',
      '알람 없는 느긋한 아침과 해변 인피니티 풀',
    ],
    slides: [
      {
        image: THEME_IMAGES.free_poolvilla[0],
        locationLabel: '나트랑 · 프라이빗 풀빌라',
        caption: '수평선과 맞닿은 단독 인피니티 풀에서 누리는 완벽한 프라이빗 휴식',
      },
      {
        image: THEME_IMAGES.free_poolvilla[1],
        locationLabel: '리조트 · 오션뷰 럭셔리 스파',
        caption: '바다 바람과 아로마 향기 속에서 일상의 피로를 녹이는 깊은 힐링 타임',
      },
      {
        image: THEME_IMAGES.free_poolvilla[2],
        locationLabel: '나트랑 · 비치프론트 리조트',
        caption: '야자수 그늘과 잔잔한 파도가 어우러진 여유로운 휴양 리조트의 아침',
      },
      {
        image: THEME_IMAGES.free_poolvilla[3],
        locationLabel: '나트랑 · 에메랄드 아일랜드',
        caption: '투명한 바다 위 프라이빗 요트에서 즐기는 온전한 휴식의 절정',
      },
    ],
    diyTransfer: {
      theme: 'free',
      characterTitle: '파도 소리와 쉼을 아는 슬로우 리조터',
      courseTitle: '나트랑 오션 풀빌라 & 아일랜드 스파 투어 (4박 5일)',
      region: '나트랑',
      nights: 4,
      activityMode: 'tour',
      tourIds: ['tour-nt-1'],
      hotelType: 'pool_villa',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '7인승',
    },
  },
  free_explorer: {
    id: 'free_explorer',
    theme: 'free',
    characterTitle: '사막과 바다를 넘나드는 이색 모험가',
    subtitle: '남들과 다른 풍경과 짜릿한 액티비티에서 여행의 희열을 느끼는 타입',
    courseTitle: '무이네 선라이즈 사막 지프 & 씨푸드 투어 (3박 4일)',
    description:
      '어디서나 볼 수 있는 도심 풍경보다 붉고 하얀 사막 모래언덕, 어촌의 일출, 바닷가 활해산물 거리에 매력을 느끼는 탐험가 스타일입니다. 오픈 지프를 타고 사막 바람을 가르며 남기는 사진 한 장이 평생의 추억이 됩니다.',
    highlights: [
      '화이트 & 레드 샌듄 선라이즈 전용 지프 투어',
      '요정의 샘 맨발 산책과 피싱 빌리지 감성 뷰',
      '보케 거리 해변 바로 앞에서 즐기는 활해산물 BBQ',
    ],
    slides: [
      {
        image: THEME_IMAGES.free_explorer[0],
        locationLabel: '무이네 · 레드 & 화이트 샌듄',
        caption: '동남아에서 만나는 이국적인 모래 언덕, 지프를 타고 달리는 일출의 능선',
      },
      {
        image: THEME_IMAGES.free_explorer[1],
        locationLabel: '남부 해안 · 아일랜드 요트',
        caption: '투명한 바다 위를 가르며 만나는 산호초와 남국의 자유로운 숨결',
      },
      {
        image: THEME_IMAGES.free_explorer[2],
        locationLabel: '고원 계곡 · 정글 폭포',
        caption: '시원한 숲길과 웅장한 폭포 소리가 전하는 색다른 자연의 감동',
      },
      {
        image: THEME_IMAGES.free_explorer[3],
        locationLabel: '해안 도시 · 보케 선셋',
        caption: '파도 소리 곁에서 갓 구운 해산물로 채우는 자유로운 저녁',
      },
    ],
    diyTransfer: {
      theme: 'free',
      characterTitle: '사막과 바다를 넘나드는 이색 모험가',
      courseTitle: '무이네 선라이즈 사막 지프 & 씨푸드 투어 (3박 4일)',
      region: '무이네',
      nights: 3,
      activityMode: 'tour',
      tourIds: ['tour-mn-1', 'tour-mn-2'],
      hotelType: 'resort',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '7인승',
    },
  },
  free_dalat: {
    id: 'free_dalat',
    theme: 'free',
    characterTitle: '고원의 커피 향을 사랑하는 감성 산책자',
    subtitle: '선선한 날씨와 아기자기한 유럽풍 정원을 천천히 음미하는 타입',
    courseTitle: '달랏 고원 감성 카페 & 알파인 투어 (3박 4일)',
    description:
      '동남아의 더위를 피해 사계절 봄날 같은 고원에서 여유를 찾고 싶은 감성파입니다. 아라비카 커피 농장과 숲속 알파인 코스터, 저녁에는 활기찬 달랏 야시장과 따뜻한 현지 전골을 즐기는 일정이 마음속 로망과 정확히 일치합니다.',
    highlights: [
      '다딴라 폭포 숲속 알파인 코스터 & 랑비앙 전망',
      '호수 뷰 감성 카페 호핑 & 아라비카 커피 농장',
      '선선한 밤공기와 함께하는 달랏 야시장 산책',
    ],
    slides: [
      {
        image: THEME_IMAGES.free_dalat[0],
        locationLabel: '달랏 · 투옌람 호수와 소나무 숲',
        caption: '아침 안개가 맴도는 호숫가 산책길, 선선한 봄바람이 부는 고원의 시작',
      },
      {
        image: THEME_IMAGES.free_dalat[1],
        locationLabel: '달랏 · 수국 꽃 정원',
        caption: '선선한 바람에 실려 오는 꽃향기와 유럽풍 별장이 어우러진 산책로',
      },
      {
        image: THEME_IMAGES.free_dalat[2],
        locationLabel: '달랏 · 프렌치 빌라 테라스',
        caption: '소나무 숲에 둘러싸인 고풍스러운 정원에서 마시는 따뜻한 드립 커피',
      },
      {
        image: THEME_IMAGES.free_dalat[3],
        locationLabel: '달랏 · 다딴라 계곡 폭포',
        caption: '시원한 물줄기와 청정한 숲속에서 만나는 상쾌한 재충전의 순간',
      },
    ],
    diyTransfer: {
      theme: 'free',
      characterTitle: '고원의 커피 향을 사랑하는 감성 산책자',
      courseTitle: '달랏 고원 감성 카페 & 알파인 투어 (3박 4일)',
      region: '달랏',
      nights: 3,
      activityMode: 'tour',
      tourIds: ['tour-dl-1', 'tour-dl-2'],
      hotelType: 'hotel_4star',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '7인승',
    },
  },

  // === PARENTS (효도관광) ===
  parents_dalat: {
    id: 'parents_dalat',
    theme: 'parents',
    characterTitle: '세심한 배려의 명품 효도 플래너',
    subtitle: '부모님이 더위에 지치지 않도록 선선한 기후와 넉넉한 쉼을 고른 효자',
    courseTitle: '달랏 고원 힐링 & 프렌치 빌라 여유 투어 (4박 5일)',
    description:
      '부모님 여행에서 가장 무서운 무더위와 빡빡한 도보 강행군을 완벽하게 피하는 스마트한 선택입니다. 연중 봄날씨 같은 달랏에서 하루 1~2곳만 천천히 둘러보고, 따뜻한 산채 전골과 고풍스러운 빌라 휴식으로 모시는 정성 가득한 코스입니다.',
    highlights: [
      '더위 스트레스 제로! 평균 20도 내외 쾌적한 고원 환경',
      '걷기 부담 적은 차량 이동 + 호수·정원 위주 평지 코스',
      '따뜻한 샤브(러우)와 한식이 조화된 부모님 맞춤 식단',
    ],
    slides: [
      {
        image: THEME_IMAGES.parents_dalat[0],
        locationLabel: '달랏 · 푸른 산과 고원 호수',
        caption: '안개 낀 아침 소나무 산과 잔잔한 호수를 거니는 쾌적한 고원의 아침',
      },
      {
        image: THEME_IMAGES.parents_dalat[1],
        locationLabel: '달랏 · 호반 꽃 정원',
        caption: '땀 흘릴 걱정 없는 선선한 봄 날씨, 부모님 발걸음도 가벼워지는 꽃길',
      },
      {
        image: THEME_IMAGES.parents_dalat[2],
        locationLabel: '달랏 · 프렌치 헤리티지 빌라',
        caption: '온 가족이 꽃 정원 테라스에 모여 차를 나누며 웃음 짓는 아늑한 오후',
      },
      {
        image: THEME_IMAGES.parents_dalat[3],
        locationLabel: '달랏 · 청정 숲과 폭포',
        caption: '무리 없는 동선으로 천천히 마주하는 시원하고 상쾌한 자연의 선물',
      },
    ],
    diyTransfer: {
      theme: 'parents',
      characterTitle: '세심한 배려의 명품 효도 플래너',
      courseTitle: '달랏 고원 힐링 & 프렌치 빌라 여유 투어 (4박 5일)',
      region: '달랏',
      nights: 4,
      activityMode: 'tour',
      tourIds: ['tour-dl-2'],
      hotelType: 'pool_villa',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '9인승',
    },
  },
  parents_nhatrang: {
    id: 'parents_nhatrang',
    theme: 'parents',
    characterTitle: '부모님 미소 저격 오션 웰니스 리더',
    subtitle: '탁 트인 바다 전망과 편안한 리조트 휴양으로 품격을 더하는 타입',
    courseTitle: '나트랑 오션 리조트 & 바다 전망 여유 투어 (4박 5일)',
    description:
      '어르신들이 가장 좋아하시는 시원한 바다 풍경과 쾌적한 대형 리조트 시설을 최우선으로 고려했습니다. 해변 리조트에서의 넉넉한 휴식과 유람선 투어로 이동 부담 없이 감동을 드리고, 매일 부드러운 마사지로 피로를 풀어드리는 최고의 효도 일정입니다.',
    highlights: [
      '해변 바로 앞 넓은 부지와 수평선이 트인 오션 리조트',
      '온 가족이 함께 쉬기 좋은 여유로운 쉼표 일정',
      '신선한 랍스터 특식과 부모님 맞춤형 마사지 케어',
    ],
    slides: [
      {
        image: THEME_IMAGES.parents_ocean_resort[0],
        locationLabel: '나트랑 · 오션 비치 리조트',
        caption: '백사장과 야자수가 펼쳐진 탁 트인 해변 리조트에서의 편안한 휴식',
      },
      {
        image: THEME_IMAGES.parents_ocean_resort[1],
        locationLabel: '나트랑 · 에메랄드 바다 유람',
        caption: '잔잔한 남국의 바다를 바라보며 부모님 체력까지 배려한 여유로운 여행',
      },
      {
        image: THEME_IMAGES.parents_ocean_resort[2],
        locationLabel: '나트랑 · 가족 프라이빗 휴양',
        caption: '온 가족이 함께 모여 바다 노을을 감상하며 웃음 짓는 따뜻한 저녁',
      },
      {
        image: THEME_IMAGES.parents_ocean_resort[3],
        locationLabel: '남부 해안 · 오션 산책로',
        caption: '야자수 아래 잔잔한 해변 길을 걸으며 마음을 채우는 여유로운 휴양',
      },
    ],
    diyTransfer: {
      theme: 'parents',
      characterTitle: '부모님 미소 저격 오션 웰니스 리더',
      courseTitle: '나트랑 오션 리조트 & 바다 전망 여유 투어 (4박 5일)',
      region: '나트랑',
      nights: 4,
      activityMode: 'tour',
      tourIds: ['tour-nt-2'],
      hotelType: 'resort',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '9인승',
    },
  },
  parents_hcm: {
    id: 'parents_hcm',
    theme: 'parents',
    characterTitle: '편안한 동선 중심 스마트 패밀리 플래너',
    subtitle: '짧은 비행과 편리한 도심 인프라로 부담을 줄인 실속 효도 설계자',
    courseTitle: '호치민 메콩강 크루즈 & 도심 휴양 투어 (3박 4일)',
    description:
      '장거리 국내선 환승 없이 한 번의 비행으로 도착해 부모님 피로도를 최소화하는 실용적인 효도 스타일입니다. 낮에는 유유자적 배를 타는 메콩강과 시내 핵심 명소를 단독 차량으로 편하게 둘러보고, 식사는 한식과 현지식을 균형 있게 챙겨드립니다.',
    highlights: [
      '국내선 추가 이동 없는 직항 1회 편리한 접근성',
      '메콩강 유람선 · 사이공강 디너 크루즈 등 앉아서 즐기는 관람',
      '위생적인 도심 특급 호텔과 익숙한 한식 · 로컬식 밸런스',
    ],
    slides: [
      {
        image: THEME_IMAGES.parents_hcm_city[0],
        locationLabel: '호치민 · 강변 랜드마크',
        caption: '전용 차량으로 쾌적하게 이어지는 도심 핵심 명소와 여유로운 오후',
      },
      {
        image: THEME_IMAGES.parents_hcm_city[1],
        locationLabel: '사이공강 · 디너 크루즈',
        caption: '선선한 강바람을 맞으며 선상에서 편안히 즐기는 저녁 식사와 풍경',
      },
      {
        image: THEME_IMAGES.parents_hcm_city[2],
        locationLabel: '호치민 · 클래식 시티 거리',
        caption: '고풍스러운 도심 거리에서 여유롭게 즐기는 따뜻한 현지 티타임',
      },
      {
        image: THEME_IMAGES.parents_hcm_city[3],
        locationLabel: '호치민 · 이브닝 스카이라인',
        caption: '반짝이는 도시의 밤을 바라보며 부모님과 마주 앉아 나누는 따뜻한 담소',
      },
    ],
    diyTransfer: {
      theme: 'parents',
      characterTitle: '편안한 동선 중심 스마트 패밀리 플래너',
      courseTitle: '호치민 메콩강 크루즈 & 도심 휴양 투어 (3박 4일)',
      region: '호치민',
      nights: 3,
      activityMode: 'tour',
      tourIds: ['tour-hcm-1', 'tour-hcm-2'],
      hotelType: 'hotel_5star',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '9인승',
    },
  },
  parents_vungtau: {
    id: 'parents_vungtau',
    theme: 'parents',
    characterTitle: '바다 풍경과 미식으로 모시는 웰빙 효자',
    subtitle: '해안 케이블카 전망과 신선한 활랍스터 만찬을 완벽히 준비하는 타입',
    courseTitle: '붕따우 해안 케이블카 & 랍스터 미식 효도 투어 (3박 4일)',
    description:
      '호치민에서 전용 차량으로 2시간 남짓이면 닿는 휴양 도시 붕따우에서 바다와 미식을 동시에 대접하는 코스입니다. 호마이 파크 케이블카로 걷는 수고를 덜고, 저녁에는 앞바다에서 갓 잡아 올린 랍스터와 해산물 만찬으로 부모님 만족도를 최대로 끌어올립니다.',
    highlights: [
      '호마이 파크 해상 케이블카로 편안한 정상 전망 감상',
      '바닷가 직송 활랍스터 · 씨푸드 보양 특식 코스',
      '한적한 해변 리조트에서의 고요한 휴식',
    ],
    slides: [
      {
        image: THEME_IMAGES.parents_vungtau_resort[0],
        locationLabel: '붕따우 · 해변 산책로',
        caption: '한적한 남부 해안 도시의 맑은 하늘, 바라만 보아도 편안해지는 바다',
      },
      {
        image: THEME_IMAGES.parents_vungtau_resort[1],
        locationLabel: '붕따우 · 오션 비치 리조트',
        caption: '넓고 쾌적한 해변 리조트에서 파도 소리를 들으며 누리는 온전한 휴식',
      },
      {
        image: THEME_IMAGES.parents_vungtau_resort[2],
        locationLabel: '남부 해안 · 바다 휴양지',
        caption: '정성스런 해산물 만찬 후 사랑하는 가족과 함께하는 여유로운 휴양',
      },
      {
        image: THEME_IMAGES.parents_vungtau_resort[3],
        locationLabel: '리조트 · 웰니스 스파 케어',
        caption: '부드러운 아로마 마사지로 부모님 여독을 말끔히 풀어드리는 마무리',
      },
    ],
    diyTransfer: {
      theme: 'parents',
      characterTitle: '바다 풍경과 미식으로 모시는 웰빙 효자',
      courseTitle: '붕따우 해안 케이블카 & 랍스터 미식 효도 투어 (3박 4일)',
      region: '붕따우',
      nights: 3,
      activityMode: 'tour',
      tourIds: ['tour-vt-1'],
      hotelType: 'resort',
      includeHotel: true,
      includeVehicle: true,
      vehicleShortName: '9인승',
    },
  },
};

const DEFAULT_PROFILE_BY_THEME: Record<TravelStyleTheme, string> = {
  golf: 'golf_city',
  free: 'free_trendy',
  parents: 'parents_dalat',
};

export const evaluateTravelStyleResult = (
  theme: TravelStyleTheme,
  selectedOptionIds: Record<string, string>
): TravelStyleResultProfile => {
  const questions = QUIZ_QUESTIONS_BY_THEME[theme];
  const scoreMap: Record<string, number> = {};

  for (const q of questions) {
    const chosenId = selectedOptionIds[q.id];
    const opt = q.options.find((o) => o.id === chosenId);
    if (!opt) continue;
    for (const [profileKey, pts] of Object.entries(opt.weights)) {
      scoreMap[profileKey] = (scoreMap[profileKey] || 0) + pts;
    }
  }

  let bestKey = DEFAULT_PROFILE_BY_THEME[theme];
  let bestScore = -1;

  for (const [key, score] of Object.entries(scoreMap)) {
    if (RESULT_PROFILES[key] && RESULT_PROFILES[key].theme === theme && score > bestScore) {
      bestScore = score;
      bestKey = key;
    }
  }

  return RESULT_PROFILES[bestKey] || RESULT_PROFILES[DEFAULT_PROFILE_BY_THEME[theme]];
};
