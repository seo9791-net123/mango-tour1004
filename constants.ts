
import { Product, VideoItem, CommunityPost, PageContent, MenuItem, PopupNotification, RecommendedDiscountPopup, CustomTripPackage, MasterOptionPool, NoticeItem } from './types';

export const COMPANY_INFO = {
  brandName: "MANGO TOUR",
  englishName: "MANGO TOUR TRAVEL AGENCY",
  subtitle: "베트남 호치민 현지 직영 프리미엄 골프 · 자유여행 전문",
  phone: "+84 37 720 4451",
  kakaoId: "MANGO TOUR",
  operatingHours: "연중무휴 09:00 ~ 22:00 (한국시간 기준)",
  paymentNotice: "원화(KRW) 국내 계좌이체 예약 지원",
  officeAddress: "", // 추후 호치민 현지 오피스 주소 입력 시 자동 노출
  licenseNumber: "", // 추후 베트남 국제여행업 라이선스 번호 입력 시 자동 노출
};

export const LOCATIONS = ['호치민', '붕따우', '무이네', '나트랑', '달랏'];
export const THEMES = ['골프', '관광', '먹거리', '비지니스'];
export const ACCOMMODATIONS = ['3성급', '4성급', '호텔 숙박(고급 호텔)', '풀빌라'];

export const DURATIONS = ['3박 5일', '4박 6일', '5박 7일', '기타(직접상담)'];
export const VEHICLE_OPTIONS = ['선택안함', '7인승', '16인승', '26인승', '기타'];

export const TERMS_OF_SERVICE = `
[제1조 예약 및 결제 안내]
1. 예약 확정 시 상품가액의 30%를 예약금으로 입금하셔야 합니다.
2. 잔금은 여행 출발 7일 전까지 전액 완납을 원칙으로 합니다.
3. 모든 결제는 MANGO TOUR 지정 계좌를 통해 이루어져야 유효합니다.

[제2조 취소 및 환불 규정]
1. 여행 출발 15일 전 취소: 예약금 100% 환불
2. 여행 출발 14일 ~ 8일 전 취소: 총 상품가의 20% 위약금 발생
3. 여행 출발 7일 ~ 3일 전 취소: 총 상품가의 50% 위약금 발생
4. 여행 출발 2일 전 ~ 당일 취소: 환불 불가 (총 상품가의 100% 위약금)
※ 단, 골프장 및 호텔 자체 규정에 따라 별도의 위약금이 추가될 수 있습니다.

[제3조 불포함 사항 안내]
1. 국제선 및 국내선 항공권 (별도 문의 시 대행 가능)
2. 가이드 및 기사 매너팁 (1일 1인당 $10 권장)
3. 골프 캐디팁 (18홀당 $15~20 현지 지불)
4. 개인 일정 중 발생하는 개인 비용 및 유료 어트랙션

[제4조 책임의 한계]
1. 당사는 천재지변, 항공 지연, 현지 사정에 따른 일정 변경에 대해 책임지지 않으나, 최선의 조치를 다해 지원합니다.
2. 여행 중 개인의 부주의로 인한 사고나 분실물에 대해서는 당사의 책임이 제한됩니다.
`;

export const INITIAL_PRODUCTS: Product[] = [];

export const INITIAL_VIDEOS: VideoItem[] = [
  { 
    id: 'v1', 
    title: '베트남 호치민 골프 탄손넛CC 소개영상', 
    url: 'https://res.cloudinary.com/ducor31pp/video/upload/v1793346063/videos/xkuicmmjpql8zm55msrw.mp4',
    category: '골프',
    thumbnail: 'https://res.cloudinary.com/ducor31pp/video/upload/v1793346063/videos/xkuicmmjpql8zm55msrw.jpg'
  },
];

export const INITIAL_POSTS: CommunityPost[] = [
  {
    id: 'post-2026-10',
    title: '호치민 3박 5일 명문 3색 골프(트윈도브스·롱탄·태광정산) 4인 1팀 다녀온 리얼 후기 (차량·식사·코스 총정리)',
    author: '라운딩매니아',
    date: '2026-11-24',
    region: '호치민',
    theme: '골프 여행',
    views: 428,
    likes: 85,
    imageUrl: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b1-1',
        type: 'text',
        text: '건기가 시작되는 시기에 맞춰 친한 지인 3분과 총무 역할을 맡아 호치민 3박 5일 골프 투어를 다녀왔습니다. 사실 처음에는 한국 대형 여행사 패키지로 알아봤는데, 쇼핑센터 의무 방문도 있고 모르는 팀과 조인하거나 대기 시간이 길다는 이야기가 많아서 현지 직영인 망고투어를 통해 4인 단독 맞춤 견적으로 진행하게 되었습니다. 결과부터 말씀드리면 출발 전 공항 입국 수속부터 마지막 날 귀국 샌딩까지 단 한 번의 불편함 없이 대접받는 기분으로 공만 치다 왔습니다. 첫날 떤선녓 공항에 도착하자마자 미리 신청해 둔 VIP 패스트트랙 덕분에 긴 줄을 서지 않고 10분 만에 짐을 찾아 나왔고, 공항 게이트 앞에서 대기하고 계시던 한국어 전담 매니저님과 9인승 리무진 기사님을 만나 바로 시내 1군 호텔로 이동했습니다.'
      },
      {
        id: 'b1-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b1-3',
        type: 'text',
        text: '둘째 날 방문한 트윈도브스 GC는 회원제 명문 구장답게 페어웨이 잔디 밀도가 촘촘하고 그린 관리가 정말 예술이었습니다. 캐디들도 한국어 기본 용어를 다 알아듣고 라이를 정확하게 봐주어서 라운딩 내내 웃음이 끊이지 않았네요. 셋째 날 롱탄 CC는 울창한 야자수와 언덕 지형이 어우러져 매 홀 공략하는 재미가 있었고, 마지막 날 태광정산 CC는 전용 선착장에서 스피드보트를 타고 강을 건너 입장하는 코스라 일행 모두 색다른 경험이라며 사진을 수십 장씩 찍었습니다. 매일 저녁 석식도 한국인 입맛에 딱 맞는 현지 로컬 정찬과 숯불 바베큐, 씨푸드 식당으로 동선에 맞춰 미리 룸 예약을 잡아주셔서 웨이팅 없이 시원한 사이공 맥주 곁들이며 하루의 피로를 기분 좋게 풀 수 있었습니다. 다음 봄 정기 라운딩 때는 2팀(8명)으로 인원을 늘려 다시 찾아올 계획입니다.'
      },
      {
        id: 'b1-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '건기가 시작되는 시기에 맞춰 친한 지인 3분과 총무 역할을 맡아 호치민 3박 5일 골프 투어를 다녀왔습니다. 사실 처음에는 한국 대형 여행사 패키지로 알아봤는데, 쇼핑센터 의무 방문도 있고 모르는 팀과 조인하거나 대기 시간이 길다는 이야기가 많아서 현지 직영인 망고투어를 통해 4인 단독 맞춤 견적으로 진행하게 되었습니다. 결과부터 말씀드리면 출발 전 공항 입국 수속부터 마지막 날 귀국 샌딩까지 단 한 번의 불편함 없이 대접받는 기분으로 공만 치다 왔습니다. 첫날 떤선녓 공항에 도착하자마자 미리 신청해 둔 VIP 패스트트랙 덕분에 긴 줄을 서지 않고 10분 만에 짐을 찾아 나왔고, 공항 게이트 앞에서 대기하고 계시던 한국어 전담 매니저님과 9인승 리무진 기사님을 만나 바로 시내 1군 호텔로 이동했습니다.\n\n둘째 날 방문한 트윈도브스 GC는 회원제 명문 구장답게 페어웨이 잔디 밀도가 촘촘하고 그린 관리가 정말 예술이었습니다. 캐디들도 한국어 기본 용어를 다 알아듣고 라이를 정확하게 봐주어서 라운딩 내내 웃음이 끊이지 않았네요. 셋째 날 롱탄 CC는 울창한 야자수와 언덕 지형이 어우러져 매 홀 공략하는 재미가 있었고, 마지막 날 태광정산 CC는 전용 선착장에서 스피드보트를 타고 강을 건너 입장하는 코스라 일행 모두 색다른 경험이라며 사진을 수십 장씩 찍었습니다. 매일 저녁 석식도 한국인 입맛에 딱 맞는 현지 로컬 정찬과 숯불 바베큐, 씨푸드 식당으로 동선에 맞춰 미리 룸 예약을 잡아주셔서 웨이팅 없이 시원한 사이공 맥주 곁들이며 하루의 피로를 기분 좋게 풀 수 있었습니다. 다음 봄 정기 라운딩 때는 2팀(8명)으로 인원을 늘려 다시 찾아올 계획입니다.',
    comments: [
      { id: 'c1-1', author: '총무님화이팅', content: '4인 단독 리무진 배정이라니 정말 편하셨겠네요! 상세한 후기 감사합니다.', date: '2026-11-24', isAdmin: false },
      { id: 'c1-2', author: '망고투어 매니저', content: '만족스럽게 다녀오셔서 저희도 기쁩니다. 다음 8인 라운딩 때도 완벽하게 모시겠습니다!', date: '2026-11-25', isAdmin: true }
    ]
  },
  {
    id: 'post-2026-09',
    title: '바닷바람 가르며 샷 날리는 더 블러프스 호짬 & 파라다이스 CC 2박 3일 원정 라운딩 & 해변 씨푸드 후기',
    author: '싱글도전기',
    date: '2026-11-15',
    region: '붕따우',
    theme: '골프 여행',
    views: 395,
    likes: 72,
    imageUrl: 'https://images.unsplash.com/photo-1592919505780-303950717480?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1592919505780-303950717480?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1592919505780-303950717480?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b2-1',
        type: 'text',
        text: '호치민 근교 구장은 웬만큼 다 돌아봐서 이번에는 세계 100대 코스로 꼽히는 해안 링크스 구장을 경험해 보고자 호치민에서 차로 약 2시간 거리에 있는 호짬과 붕따우 코스로 2박 3일 일정을 잡았습니다. 호치민 시내에서 출발할 때부터 넓고 쾌적한 리무진 차량으로 이동하니 이동 시간 내내 일행들과 담소를 나누며 편하게 갈 수 있었습니다. 첫 라운딩을 치른 더 블러프스 호짬 스트립은 그렉 노먼이 설계한 코스답게 거대한 모래 언덕과 남중국해 바다가 한눈에 내려다보이는 압도적인 풍광을 자랑합니다. 다만 해안가 특성상 바닷바람이 꽤 강하게 불어오기 때문에 평소 한국에서 치던 거리보다 한두 클럽 정도 길게 잡고 탄도를 낮춰 공략하는 것이 스코어를 지키는 핵심 팁이었습니다.'
      },
      {
        id: 'b2-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1592919505780-303950717480?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b2-3',
        type: 'text',
        text: '다음 날 붕따우 시내 쪽으로 이동해 라운딩한 파라다이스 골프 리조트는 블러프스만큼 웅장하진 않지만 소나무 숲과 바가가 어우러져 아기자기한 매력이 있고 가성비와 코스 컨디션 모두 기대 이상이었습니다. 18홀 라운딩을 마친 뒤에는 전신 마사지 90분 코스로 뭉친 어깨를 풀고, 저녁 석식으로 붕따우 해변가 노천 씨푸드 전문점에 들러 살아있는 크레이피쉬 찜과 마늘 버터 가리비 구이, 해산물 볶음밥을 푸짐하게 즐겼습니다. 파도 소리를 들으며 마시는 시원한 로컬 맥주 한잔의 여운이 한국에 돌아온 지금까지도 생생하네요. 현지 사정을 잘 아는 매니저님이 바람이 덜 부는 오전 황금 티오프 시간대로 배정해 주신 덕분에 최고의 원정 라운딩이 되었습니다.'
      },
      {
        id: 'b2-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '호치민 근교 구장은 웬만큼 다 돌아봐서 이번에는 세계 100대 코스로 꼽히는 해안 링크스 구장을 경험해 보고자 호치민에서 차로 약 2시간 거리에 있는 호짬과 붕따우 코스로 2박 3일 일정을 잡았습니다. 호치민 시내에서 출발할 때부터 넓고 쾌적한 리무진 차량으로 이동하니 이동 시간 내내 일행들과 담소를 나누며 편하게 갈 수 있었습니다. 첫 라운딩을 치른 더 블러프스 호짬 스트립은 그렉 노먼이 설계한 코스답게 거대한 모래 언덕과 남중국해 바다가 한눈에 내려다보이는 압도적인 풍광을 자랑합니다. 다만 해안가 특성상 바닷바람이 꽤 강하게 불어오기 때문에 평소 한국에서 치던 거리보다 한두 클럽 정도 길게 잡고 탄도를 낮춰 공략하는 것이 스코어를 지키는 핵심 팁이었습니다.\n\n다음 날 붕따우 시내 쪽으로 이동해 라운딩한 파라다이스 골프 리조트는 블러프스만큼 웅장하진 않지만 소나무 숲과 바다가 어우러져 아기자기한 매력이 있고 가성비와 코스 컨디션 모두 기대 이상이었습니다. 18홀 라운딩을 마친 뒤에는 전신 마사지 90분 코스로 뭉친 어깨를 풀고, 저녁 석식으로 붕따우 해변가 노천 씨푸드 전문점에 들러 살아있는 크레이피쉬 찜과 마늘 버터 가리비 구이, 해산물 볶음밥을 푸짐하게 즐겼습니다. 파도 소리를 들으며 마시는 시원한 로컬 맥주 한잔의 여운이 한국에 돌아온 지금까지도 생생하네요. 현지 사정을 잘 아는 매니저님이 바람이 덜 부는 오전 황금 티오프 시간대로 배정해 주신 덕분에 최고의 원정 라운딩이 되었습니다.',
    comments: [
      { id: 'c2-1', author: '바다골퍼', content: '더 블러프스 사진 보니 다시 가고 싶네요. 바람 불 때 스코어는 잊어야죠!', date: '2026-11-16', isAdmin: false }
    ]
  },
  {
    id: 'post-2026-08',
    title: '해발 1,500m 선선한 가을 날씨 속 황제 라운딩! 달랏 3색 골프(달랏 팰리스·삼투엔람·달랏1200) 3박 4일 상세 기록',
    author: '쿨샷버디',
    date: '2026-11-02',
    region: '달랏',
    theme: '골프 여행',
    views: 489,
    likes: 94,
    imageUrl: 'https://images.unsplash.com/photo-1622397333309-3056849bc70b?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1622397333309-3056849bc70b?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1622397333309-3056849bc70b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b3-1',
        type: 'text',
        text: '동남아 골프 여행을 가고 싶지만 무더운 날씨와 습도 때문에 망설이던 중, 연중 18~22도의 선선한 봄·가을 날씨를 유지한다는 베트남 고원 도시 달랏을 선택했습니다. 호치민을 경유해 달랏 리엔크엉 공항에 내리자마자 맑고 상쾌한 공기가 확 느껴져서 일행 모두 첫인상부터 대만족이었습니다. 아침 티오프 시간에는 가벼운 긴팔 바람막이를 걸쳐야 할 정도로 쾌적해서 18홀 내내 땀 한 방울 흘리지 않고 마치 한국의 10월 명문 구장에서 공을 치는 듯한 기분을 만끽했습니다. 첫날 방문한 달랏 팰리스 CC는 100년이 넘는 역사를 가진 구장답게 아름드리 소나무 숲과 호수가 병풍처럼 펼쳐져 있었고, 그린 스피드가 상당히 빠른 편이라 퍼팅 라인을 신중하게 읽는 재미가 쏠쏠했습니다.'
      },
      {
        id: 'b3-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1622397333309-3056849bc70b?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b3-3',
        type: 'text',
        text: '이어서 라운딩한 삼투엔람 GC는 계곡 사이를 넘나드는 도전적인 홀들이 많아 드라이버 샷의 쾌감이 엄청났고, 달랏 1200 CC 역시 대자연 속에 파묻힌 듯한 고요함과 완벽한 페어웨이 관리 상태를 보여주었습니다. 라운딩을 마친 뒤에는 달랏 시내의 유럽풍 감성 카페에서 진한 베트남 연유 커피를 마시며 여유를 즐겼고, 저녁 석식으로는 쌀쌀한 밤공기와 잘 어울리는 현지식 샤브샤브(러우)와 숯불 요리, 그리고 달랏 야시장 길거리 투어까지 알차게 소화했습니다. 전용 차량과 전담 매니저님이 이동 동선을 낭비 없이 짜주신 덕분에 체력 부담 없이 54홀을 완벽하게 즐기고 돌아왔습니다.'
      },
      {
        id: 'b3-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '동남아 골프 여행을 가고 싶지만 무더운 날씨와 습도 때문에 망설이던 중, 연중 18~22도의 선선한 봄·가을 날씨를 유지한다는 베트남 고원 도시 달랏을 선택했습니다. 호치민을 경유해 달랏 리엔크엉 공항에 내리자마자 맑고 상쾌한 공기가 확 느껴져서 일행 모두 첫인상부터 대만족이었습니다. 아침 티오프 시간에는 가벼운 긴팔 바람막이를 걸쳐야 할 정도로 쾌적해서 18홀 내내 땀 한 방울 흘리지 않고 마치 한국의 10월 명문 구장에서 공을 치는 듯한 기분을 만끽했습니다. 첫날 방문한 달랏 팰리스 CC는 100년이 넘는 역사를 가진 구장답게 아름드리 소나무 숲과 호수가 병풍처럼 펼쳐져 있었고, 그린 스피드가 상당히 빠른 편이라 퍼팅 라인을 신중하게 읽는 재미가 쏠쏠했습니다.\n\n이어서 라운딩한 삼투엔람 GC는 계곡 사이를 넘나드는 도전적인 홀들이 많아 드라이버 샷의 쾌감이 엄청났고, 달랏 1200 CC 역시 대자연 속에 파묻힌 듯한 고요함과 완벽한 페어웨이 관리 상태를 보여주었습니다. 라운딩을 마친 뒤에는 달랏 시내의 유럽풍 감성 카페에서 진한 베트남 연유 커피를 마시며 여유를 즐겼고, 저녁 석식으로는 쌀쌀한 밤공기와 잘 어울리는 현지식 샤브샤브(러우)와 숯불 요리, 그리고 달랏 야시장 길거리 투어까지 알차게 소화했습니다. 전용 차량과 전담 매니저님이 이동 동선을 낭비 없이 짜주신 덕분에 체력 부담 없이 54홀을 완벽하게 즐기고 돌아왔습니다.',
    comments: [
      { id: 'c3-1', author: '달랏러버', content: '달랏은 진짜 여름철 피서용 골프로 최고입니다. 샤브샤브도 맛있죠!', date: '2026-11-03', isAdmin: false }
    ]
  },
  {
    id: 'post-2026-07',
    title: '중요 거래처 바이어 접대 8인(2팀) 호치민 VIP 골프투어 성공 후기 (16인승 리무진 업그레이드 및 의전 후기)',
    author: '김이사님',
    date: '2026-10-21',
    region: '호치민',
    theme: '골프 여행',
    views: 356,
    likes: 61,
    imageUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b4-1',
        type: 'text',
        text: '회사 차원에서 중요한 거래처 임원분들을 모시고 호치민으로 2팀(총 8명) 비즈니스 골프 투어를 다녀왔습니다. 접대 성격이 강한 자리라 티오프 시간이나 차량 컨디션, 식사 자리에서 작은 실수라도 생기면 안 되는 상황이었기에 출발 전부터 망고투어 담당자분과 세밀하게 일정을 조율했습니다. 8인 이상 예약 혜택으로 기존 차량에서 16인승 대형 VIP 리무진으로 무상 업그레이드를 해주셨는데, 8명의 대형 골프백과 캐리어를 모두 싣고도 실내 좌석이 항공기 비즈니스석처럼 넓고 쾌적해서 모시고 간 대표님들께서 탑승 순간부터 매우 흡족해하셨습니다.'
      },
      {
        id: 'b4-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b4-3',
        type: 'text',
        text: '골프장 역시 호치민을 대표하는 정산 CC와 트윈도브스 GC의 오전 프라임 타임으로 연속 배정받아 대기 없이 매끄럽게 2팀 동시 라운딩을 진행했습니다. 특히 둘째 날 라운딩 후 한 분이 컨디션 조절을 위해 원래 예정된 현지 식당 대신 조용한 프라이빗 룸 한식당을 원하셨는데, 호치민 현지에 상주하는 한국인 매니저님이 30분 만에 1군 고급 한정식 룸을 섭외해 주셔서 위기를 완벽한 감동으로 바꿀 수 있었습니다. 저녁 석식 자리에서도 세심하게 메뉴 주문을 도와주시고 귀가 동선까지 챙겨주신 덕분에 이번 비즈니스 미팅이 아주 성공적으로 마무리되었습니다.'
      },
      {
        id: 'b4-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '회사 차원에서 중요한 거래처 임원분들을 모시고 호치민으로 2팀(총 8명) 비즈니스 골프 투어를 다녀왔습니다. 접대 성격이 강한 자리라 티오프 시간이나 차량 컨디션, 식사 자리에서 작은 실수라도 생기면 안 되는 상황이었기에 출발 전부터 망고투어 담당자분과 세밀하게 일정을 조율했습니다. 8인 이상 예약 혜택으로 기존 차량에서 16인승 대형 VIP 리무진으로 무상 업그레이드를 해주셨는데, 8명의 대형 골프백과 캐리어를 모두 싣고도 실내 좌석이 항공기 비즈니스석처럼 넓고 쾌적해서 모시고 간 대표님들께서 탑승 순간부터 매우 흡족해하셨습니다.\n\n골프장 역시 호치민을 대표하는 정산 CC와 트윈도브스 GC의 오전 프라임 타임으로 연속 배정받아 대기 없이 매끄럽게 2팀 동시 라운딩을 진행했습니다. 특히 둘째 날 라운딩 후 한 분이 컨디션 조절을 위해 원래 예정된 현지 식당 대신 조용한 프라이빗 룸 한식당을 원하셨는데, 호치민 현지에 상주하는 한국인 매니저님이 30분 만에 1군 고급 한정식 룸을 섭외해 주셔서 위기를 완벽한 감동으로 바꿀 수 있었습니다. 저녁 석식 자리에서도 세심하게 메뉴 주문을 도와주시고 귀가 동선까지 챙겨주신 덕분에 이번 비즈니스 미팅이 아주 성공적으로 마무리되었습니다.',
    comments: [
      { id: 'c4-1', author: '비즈니스맨', content: '법인 접대용으로 정말 든든한 여행사네요. 16인승 리무진 혜택 유용해 보입니다.', date: '2026-10-22', isAdmin: false }
    ]
  },
  {
    id: 'post-2026-06',
    title: '호치민에서 고속도로 타고 2시간 반! 3대 가족 6명 무이네 사막 지프투어 & 프라이빗 풀빌라 힐링 여행기',
    author: '바다사랑맘',
    date: '2026-10-12',
    region: '무이네',
    theme: '관광',
    views: 310,
    likes: 58,
    imageUrl: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b5-1',
        type: 'text',
        text: '예전에는 무이네에 가려면 호치민에서 국도로 5시간 가까이 차를 타야 해서 부모님과 아이를 데리고 갈 엄두가 나지 않았는데, 최근 고속도로가 개통되면서 2시간 반이면 쾌적하게 도착할 수 있다는 이야기를 듣고 3대 가족 6명이 함께 무이네 여행을 떠났습니다. 일반 패키지여행은 정해진 시간에 단체 버스로 움직여야 해서 어르신과 아이가 힘들어할 것 같아 망고투어에서 우리 가족 전용 리무진과 오션뷰 풀빌라 일정으로 맞춤 설계를 받았습니다. 호치민 공항에 도착하자마자 시원한 전용 차량에 탑승해 중간 휴게소에서 간식도 사 먹으며 편하게 이동하니 부모님께서도 전혀 피곤해하지 않으셨습니다.'
      },
      {
        id: 'b5-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b5-3',
        type: 'text',
        text: '무이네 여행의 하이라이트였던 새벽 화이트 샌듄 지프투어는 프라이빗 지프차 2대로 여유롭게 이동해 붉은 모래 언덕 위로 떠오르는 장엄한 일출을 감상하며 가족사진을 원 없이 남겼습니다. 한낮 더운 시간에는 리조트 내 프라이빗 수영장과 전용 해변에서 여유롭게 물놀이를 즐겼고, 저녁 석식으로는 무이네 명물인 보케 거리 해변 레스토랑에서 갓 잡은 랍스터와 대하 구이, 모닝글로리 볶음을 배부르게 먹었습니다. 쇼핑 강요 없이 우리 가족 컨디션에 맞춰 유동적으로 움직일 수 있었던 최고의 힐링 여행이었습니다.'
      },
      {
        id: 'b5-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '예전에는 무이네에 가려면 호치민에서 국도로 5시간 가까이 차를 타야 해서 부모님과 아이를 데리고 갈 엄두가 나지 않았는데, 최근 고속도로가 개통되면서 2시간 반이면 쾌적하게 도착할 수 있다는 이야기를 듣고 3대 가족 6명이 함께 무이네 여행을 떠났습니다. 일반 패키지여행은 정해진 시간에 단체 버스로 움직여야 해서 어르신과 아이가 힘들어할 것 같아 망고투어에서 우리 가족 전용 리무진과 오션뷰 풀빌라 일정으로 맞춤 설계를 받았습니다. 호치민 공항에 도착하자마자 시원한 전용 차량에 탑승해 중간 휴게소에서 간식도 사 먹으며 편하게 이동하니 부모님께서도 전혀 피곤해하지 않으셨습니다.\n\n무이네 여행의 하이라이트였던 새벽 화이트 샌듄 지프투어는 프라이빗 지프차 2대로 여유롭게 이동해 붉은 모래 언덕 위로 떠오르는 장엄한 일출을 감상하며 가족사진을 원 없이 남겼습니다. 한낮 더운 시간에는 리조트 내 프라이빗 수영장과 전용 해변에서 여유롭게 물놀이를 즐겼고, 저녁 석식으로는 무이네 명물인 보케 거리 해변 레스토랑에서 갓 잡은 랍스터와 대하 구이, 모닝글로리 볶음을 배부르게 먹었습니다. 쇼핑 강요 없이 우리 가족 컨디션에 맞춰 유동적으로 움직일 수 있었던 최고의 힐링 여행이었습니다.',
    comments: [
      { id: 'c5-1', author: '가족여행자', content: '고속도로 개통으로 무이네가 정말 가까워졌네요. 부모님 모시고 가기 딱이네요!', date: '2026-10-13', isAdmin: false }
    ]
  },
  {
    id: 'post-2026-05',
    title: '부부 동반 나트랑 3박 5일 KN골프링크스 & 빈펄CC 라운딩 + 5성급 오션뷰 리조트 휴양 완벽 밸런스 후기',
    author: '굿샷남편',
    date: '2026-09-30',
    region: '나트랑',
    theme: '골프 여행',
    views: 384,
    likes: 67,
    imageUrl: 'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1520250497591-112f2f40a324?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b6-1',
        type: 'text',
        text: '남자들끼리 가는 빡빡한 골프 투어가 아니라 아내와 함께하는 부부 동반 여행이라 라운딩과 휴양의 균형을 맞추는 것이 가장 중요했습니다. 그래서 선택한 곳이 깜란 공항과 가까우면서 에메랄드빛 바다와 명문 구장을 동시에 품은 나트랑이었습니다. 첫날 라운딩한 KN골프링크스는 그렉 노먼이 설계한 해안 코스로 페어웨이가 넓고 탁 트여 있어 아내도 부담 없이 드라이버 샷을 날리며 인생샷을 여러 장 건졌습니다. 둘째 날 배를 타고 들어간 빈펄 CC 역시 섬 전체가 리조트 단지라 보안과 관리 수준이 최상급이었고, 홀마다 바다를 배경으로 펼쳐지는 풍경 덕분에 18홀이 금세 지나갔습니다.'
      },
      {
        id: 'b6-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b6-3',
        type: 'text',
        text: '오전 7시대에 티오프해서 점심 무렵 라운딩을 마친 뒤에는 오후 내내 5성급 리조트 인피니티 풀에서 수영을 하거나 시내 고급 스파에서 아로마 마사지를 받으며 여유를 누렸습니다. 저녁 석식 역시 나트랑 해변 야경이 보이는 루프탑 레스토랑과 현지인들이 줄 서는 반쎄오·해산물 맛집을 번갈아 방문해 미식 여행의 즐거움까지 챙겼습니다. 국내 원화 계좌이체로 예약금 결제도 간편했고, 현지에서 추가 비용 요구 없이 약속된 그대로 진행되어 아내에게 점수 제대로 땄습니다.'
      },
      {
        id: 'b6-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1520250497591-112f2f40a324?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '남자들끼리 가는 빡빡한 골프 투어가 아니라 아내와 함께하는 부부 동반 여행이라 라운딩과 휴양의 균형을 맞추는 것이 가장 중요했습니다. 그래서 선택한 곳이 깜란 공항과 가까우면서 에메랄드빛 바다와 명문 구장을 동시에 품은 나트랑이었습니다. 첫날 라운딩한 KN골프링크스는 그렉 노먼이 설계한 해안 코스로 페어웨이가 넓고 탁 트여 있어 아내도 부담 없이 드라이버 샷을 날리며 인생샷을 여러 장 건졌습니다. 둘째 날 배를 타고 들어간 빈펄 CC 역시 섬 전체가 리조트 단지라 보안과 관리 수준이 최상급이었고, 홀마다 바다를 배경으로 펼쳐지는 풍경 덕분에 18홀이 금세 지나갔습니다.\n\n오전 7시대에 티오프해서 점심 무렵 라운딩을 마친 뒤에는 오후 내내 5성급 리조트 인피니티 풀에서 수영을 하거나 시내 고급 스파에서 아로마 마사지를 받으며 여유를 누렸습니다. 저녁 석식 역시 나트랑 해변 야경이 보이는 루프탑 레스토랑과 현지인들이 줄 서는 반쎄오·해산물 맛집을 번갈아 방문해 미식 여행의 즐거움까지 챙겼습니다. 국내 원화 계좌이체로 예약금 결제도 간편했고, 현지에서 추가 비용 요구 없이 약속된 그대로 진행되어 아내에게 점수 제대로 땄습니다.',
    comments: [
      { id: 'c6-1', author: '와이프최고', content: '부부 동반으로 나트랑 골프 휴양 완벽하네요. 참고하겠습니다!', date: '2026-10-01', isAdmin: false }
    ]
  },
  {
    id: 'post-2026-04',
    title: '직장인 연차 아끼는 금요일 밤 출발! 떤선녓 야간 18홀 포함 호치민 2박 4일 54홀 알찬 골프 후기',
    author: '주말골퍼K',
    date: '2026-09-19',
    region: '호치민',
    theme: '골프 여행',
    views: 295,
    likes: 49,
    imageUrl: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b7-1',
        type: 'text',
        text: '직장인 골퍼들에게는 연차 하루가 금값이라 금요일 퇴근 후 저녁 비행기를 타고 호치민으로 넘어가는 2박 4일 일정을 선택했습니다. 밤 비행기로 도착해 첫날은 시내 1군 부티크 호텔에서 푹 쉬고, 토요일 오전에는 공항에서 차로 15분밖에 걸리지 않는 떤선녓 CC에서 라운딩을 시작했습니다. 도심 한가운데 이런 대규모 36홀 코스가 있다는 게 믿기지 않을 정도로 클럽하우스 시설이 웅장하고 잔디 관리 상태가 훌륭했습니다. 특히 라이트 시설이 대낮처럼 밝아서 야간 티오프 시간대에도 공의 궤적이 선명하게 보여 집중력이 흐트러지지 않았습니다.'
      },
      {
        id: 'b7-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b7-3',
        type: 'text',
        text: '일요일에는 동나이성 쪽으로 이동해 송베 CC에서 18홀을 추가 라운딩했는데, 울창한 열대 수목과 벙커 배치가 정교해서 전략적인 플레이를 요구하는 매력적인 구장이었습니다. 3일 동안 총 54홀을 꽉 채워 치고도 이동 거리가 짧아 체력 소모가 덜했고, 매일 저녁 석식으로는 호치민 시내 중심가의 분위기 좋은 야외 테라스 레스토랑에서 현지 숯불 갈비와 쌀국수, 시원한 맥주를 곁들이며 즐거운 시간을 보냈습니다. 일요일 밤 비행기로 귀국해 월요일 아침 출근까지 무리 없이 소화한 최고의 주말 골프 투어였습니다.'
      },
      {
        id: 'b7-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '직장인 골퍼들에게는 연차 하루가 금값이라 금요일 퇴근 후 저녁 비행기를 타고 호치민으로 넘어가는 2박 4일 일정을 선택했습니다. 밤 비행기로 도착해 첫날은 시내 1군 부티크 호텔에서 푹 쉬고, 토요일 오전에는 공항에서 차로 15분밖에 걸리지 않는 떤선녓 CC에서 라운딩을 시작했습니다. 도심 한가운데 이런 대규모 36홀 코스가 있다는 게 믿기지 않을 정도로 클럽하우스 시설이 웅장하고 잔디 관리 상태가 훌륭했습니다. 특히 라이트 시설이 대낮처럼 밝아서 야간 티오프 시간대에도 공의 궤적이 선명하게 보여 집중력이 흐트러지지 않았습니다.\n\n일요일에는 동나이성 쪽으로 이동해 송베 CC에서 18홀을 추가 라운딩했는데, 울창한 열대 수목과 벙커 배치가 정교해서 전략적인 플레이를 요구하는 매력적인 구장이었습니다. 3일 동안 총 54홀을 꽉 채워 치고도 이동 거리가 짧아 체력 소모가 덜했고, 매일 저녁 석식으로는 호치민 시내 중심가의 분위기 좋은 야외 테라스 레스토랑에서 현지 숯불 갈비와 쌀국수, 시원한 맥주를 곁들이며 즐거운 시간을 보냈습니다. 일요일 밤 비행기로 귀국해 월요일 아침 출근까지 무리 없이 소화한 최고의 주말 골프 투어였습니다.',
    comments: [
      { id: 'c7-1', author: '연차절약러', content: '직장인에게 2박 4일 54홀 일정 정말 매력적이네요!', date: '2026-09-20', isAdmin: false }
    ]
  },
  {
    id: 'post-2026-03',
    title: '어머니 칠순 기념 호치민·붕따우 3박 4일 노쇼핑 효도여행 (단독 리무진·오션뷰 호텔·사이공 디너 크루즈)',
    author: '효도성공',
    date: '2026-09-07',
    region: '붕따우',
    theme: '관광',
    views: 412,
    likes: 81,
    imageUrl: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b8-1',
        type: 'text',
        text: '어머니 칠순을 맞아 형제들과 함께 부모님을 모시고 베트남 남부 효도여행을 다녀왔습니다. 어르신들을 모시고 가는 여행이라 일반 패키지처럼 새벽부터 깨워 쇼핑센터를 돌게 하는 일정은 무조건 피하고 싶었고, 우리 가족끼리만 편하게 움직일 수 있는 맞춤 투어를 찾다 망고투어에 의뢰하게 되었습니다. 호치민 공항 입국부터 전 일정 최신형 9인승 리무진을 배정받아 부모님께서 타고 내리실 때 무릎에 무리가 가지 않아 정말 좋아하셨고, 한국어 가이드분이 걸음걸이 하나까지 세심하게 챙겨주셔서 마음이 놓였습니다.'
      },
      {
        id: 'b8-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b8-3',
        type: 'text',
        text: '호치민 시내의 통일궁과 노트르담 성당, 중앙 우체국 등 핵심 명소를 여유롭게 둘러본 뒤 붕따우로 이동해 백사장이 내려다보이는 오션뷰 호텔에서 1박을 머물렀습니다. 붕따우 케이블카를 타고 올라가 내려다본 해안 절경에 아버지께서 연신 감탄하셨고, 마지막 날 밤 호치민으로 돌아와 진행한 사이공 강 디너 크루즈 저녁 석식은 화려한 도시 야경과 선상 라이브 음악, 정갈한 코스 요리가 어우러져 어머니 칠순 잔치로 더할 나위 없는 감동을 선사했습니다. 부모님 컨디션에 맞춰 중간중간 카페 휴식과 발 마사지를 넣어주신 센스가 정말 돋보였습니다.'
      },
      {
        id: 'b8-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '어머니 칠순을 맞아 형제들과 함께 부모님을 모시고 베트남 남부 효도여행을 다녀왔습니다. 어르신들을 모시고 가는 여행이라 일반 패키지처럼 새벽부터 깨워 쇼핑센터를 돌게 하는 일정은 무조건 피하고 싶었고, 우리 가족끼리만 편하게 움직일 수 있는 맞춤 투어를 찾다 망고투어에 의뢰하게 되었습니다. 호치민 공항 입국부터 전 일정 최신형 9인승 리무진을 배정받아 부모님께서 타고 내리실 때 무릎에 무리가 가지 않아 정말 좋아하셨고, 한국어 가이드분이 걸음걸이 하나까지 세심하게 챙겨주셔서 마음이 놓였습니다.\n\n호치민 시내의 통일궁과 노트르담 성당, 중앙 우체국 등 핵심 명소를 여유롭게 둘러본 뒤 붕따우로 이동해 백사장이 내려다보이는 오션뷰 호텔에서 1박을 머물렀습니다. 붕따우 케이블카를 타고 올라가 내려다본 해안 절경에 아버지께서 연신 감탄하셨고, 마지막 날 밤 호치민으로 돌아와 진행한 사이공 강 디너 크루즈 저녁 석식은 화려한 도시 야경과 선상 라이브 음악, 정갈한 코스 요리가 어우러져 어머니 칠순 잔치로 더할 나위 없는 감동을 선사했습니다. 부모님 컨디션에 맞춰 중간중간 카페 휴식과 발 마사지를 넣어주신 센스가 정말 돋보였습니다.',
    comments: [
      { id: 'c8-1', author: '효녀딸', content: '칠순 효도여행 코스로 완벽하네요! 디너 크루즈 부모님들이 참 좋아하셨겠습니다.', date: '2026-09-08', isAdmin: false }
    ]
  },
  {
    id: 'post-2026-02',
    title: '에어컨 필요 없는 베트남의 작은 유럽! 달랏 3박 4일 감성 카페·랑비앙산·야시장 힐링 자유여행 후기',
    author: '달랏홀릭',
    date: '2026-08-24',
    region: '달랏',
    theme: '자유 여행',
    views: 330,
    likes: 64,
    imageUrl: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b9-1',
        type: 'text',
        text: '동남아 특유의 눅눅한 더위가 싫어서 휴양지 대신 고원 도시 달랏으로 3박 4일 자유여행을 다녀왔습니다. 달랏은 프랑스 식민지 시절 휴양지로 개발된 곳이라 도시 곳곳에 알록달록한 유럽풍 빌라와 꽃 정원이 가득해 걷기만 해도 힐링이 되는 매력이 있었습니다. 다만 주요 관광지와 외곽의 유명한 숲속 카페들이 시내에서 조금씩 떨어져 있어 매번 그랩을 부르기 번거로웠을 텐데, 전용 차량과 기사님이 하루 종일 대기해 주신 덕분에 날씨나 이동 걱정 없이 편하게 다닐 수 있었습니다.'
      },
      {
        id: 'b9-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b9-3',
        type: 'text',
        text: '지프차를 타고 올라간 랑비앙산 정상에서는 달랏 시내와 호수가 한눈에 펼쳐져 가슴이 뻥 뚫리는 기분이었고, 다딴라 폭포의 알파인 코스터는 스릴이 넘쳐서 두 번이나 탔습니다. 해가 지고 기온이 선선해지면 달랏 야시장에 나가 베트남식 피자인 반짱느엉과 따뜻한 두유를 맛보았고, 저녁 석식으로는 달랏 명물인 고산지대 신선한 채소 쌈과 숯불 닭구이, 현지 로컬 레스토랑의 정갈한 베트남 가정식을 즐겼습니다. 복잡한 도심을 벗어나 조용하고 낭만적인 휴식을 원하시는 분들께 달랏 맞춤 여행을 진심으로 권해드립니다.'
      },
      {
        id: 'b9-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '동남아 특유의 눅눅한 더위가 싫어서 휴양지 대신 고원 도시 달랏으로 3박 4일 자유여행을 다녀왔습니다. 달랏은 프랑스 식민지 시절 휴양지로 개발된 곳이라 도시 곳곳에 알록달록한 유럽풍 빌라와 꽃 정원이 가득해 걷기만 해도 힐링이 되는 매력이 있었습니다. 다만 주요 관광지와 외곽의 유명한 숲속 카페들이 시내에서 조금씩 떨어져 있어 매번 그랩을 부르기 번거로웠을 텐데, 전용 차량과 기사님이 하루 종일 대기해 주신 덕분에 날씨나 이동 걱정 없이 편하게 다닐 수 있었습니다.\n\n지프차를 타고 올라간 랑비앙산 정상에서는 달랏 시내와 호수가 한눈에 펼쳐져 가슴이 뻥 뚫리는 기분이었고, 다딴라 폭포의 알파인 코스터는 스릴이 넘쳐서 두 번이나 탔습니다. 해가 지고 기온이 선선해지면 달랏 야시장에 나가 베트남식 피자인 반짱느엉과 따뜻한 두유를 맛보았고, 저녁 석식으로는 달랏 명물인 고산지대 신선한 채소 쌈과 숯불 닭구이, 현지 로컬 레스토랑의 정갈한 베트남 가정식을 즐겼습니다. 복잡한 도심을 벗어나 조용하고 낭만적인 휴식을 원하시는 분들께 달랏 맞춤 여행을 진심으로 권해드립니다.',
    comments: [
      { id: 'c9-1', author: '카페투어러', content: '달랏 감성 카페 사진 보니 당장 떠나고 싶네요!', date: '2026-08-25', isAdmin: false }
    ]
  },
  {
    id: 'post-2026-01',
    title: '12명(3팀) 골프 동호회 정기 해외 라운딩! 홈페이지 1분 DIY 견적서 PDF 덕분에 총무 업무 완벽 해결',
    author: '총무10년차',
    date: '2026-08-11',
    region: '호치민',
    theme: '골프 여행',
    views: 512,
    likes: 110,
    imageUrl: 'https://images.unsplash.com/photo-1592919505780-303950717480?auto=format&fit=crop&w=1200&q=80',
    image: 'https://images.unsplash.com/photo-1592919505780-303950717480?auto=format&fit=crop&w=1200&q=80',
    images: [
      'https://images.unsplash.com/photo-1592919505780-303950717480?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80'
    ],
    contentBlocks: [
      {
        id: 'b10-1',
        type: 'text',
        text: '10년 넘게 골프 동호회 총무를 맡고 있는데, 해외 원정 라운딩을 준비할 때마다 12명 회원들의 항공, 숙소(1인 1실 요청 등), 골프장 선호도를 취합하고 여행사마다 전화해 견적을 비교하는 일이 가장 큰 스트레스였습니다. 그러다 망고투어 홈페이지의 \'내 맘대로 여행 만들기(DIY 맞춤 견적)\' 기능을 발견했는데, 제가 직접 원하는 골프장 3곳과 5성급 호텔, 16인승 리무진, 공항 패스트트랙 옵션을 클릭하니 1인당 예상 견적과 일차별 일정표가 A4 문서 형태의 PDF로 즉시 생성되어 동호회 단톡방에 그대로 공유할 수 있었습니다.'
      },
      {
        id: 'b10-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1592919505780-303950717480?auto=format&fit=crop&w=1200&q=80'
      },
      {
        id: 'b10-3',
        type: 'text',
        text: '현지에 도착해서도 12명의 거대한 골프백을 모두 수용하는 16인승 대형 리무진이 공항 게이트에서 대기하고 있었고, 3개 구장 티오프도 밀림 없이 일사천리로 진행되었습니다. 매일 저녁 석식 자리에서도 12명이 다 같이 모여 앉을 수 있는 대형 프라이빗 룸과 로컬 바베큐 자리를 완벽하게 세팅해 주셔서 총무로서 회원들께 정말 어깨가 으쓱해지는 칭찬을 받았습니다. 동호회 단체 해외 원정 준비하시는 총무님들께 망고투어 DIY 견적 시스템을 정말 강력하게 추천해 드립니다.'
      },
      {
        id: 'b10-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?auto=format&fit=crop&w=1200&q=80'
      }
    ],
    content: '10년 넘게 골프 동호회 총무를 맡고 있는데, 해외 원정 라운딩을 준비할 때마다 12명 회원들의 항공, 숙소(1인 1실 요청 등), 골프장 선호도를 취합하고 여행사마다 전화해 견적을 비교하는 일이 가장 큰 스트레스였습니다. 그러다 망고투어 홈페이지의 \'내 맘대로 여행 만들기(DIY 맞춤 견적)\' 기능을 발견했는데, 제가 직접 원하는 골프장 3곳과 5성급 호텔, 16인승 리무진, 공항 패스트트랙 옵션을 클릭하니 1인당 예상 견적과 일차별 일정표가 A4 문서 형태의 PDF로 즉시 생성되어 동호회 단톡방에 그대로 공유할 수 있었습니다.\n\n현지에 도착해서도 12명의 거대한 골프백을 모두 수용하는 16인승 대형 리무진이 공항 게이트에서 대기하고 있었고, 3개 구장 티오프도 밀림 없이 일사천리로 진행되었습니다. 매일 저녁 석식 자리에서도 12명이 다 같이 모여 앉을 수 있는 대형 프라이빗 룸과 로컬 바베큐 자리를 완벽하게 세팅해 주셔서 총무님들께 정말 어깨가 으쓱해지는 칭찬을 받았습니다. 동호회 단체 해외 원정 준비하시는 총무님들께 망고투어 DIY 견적 시스템을 정말 강력하게 추천해 드립니다.',
    comments: [
      { id: 'c10-1', author: '초보총무', content: '저도 동호회 총무인데 이 글 보니 당장 DIY 견적서 뽑아봐야겠네요! 감사합니다.', date: '2026-08-12', isAdmin: false }
    ]
  }
];

export const HERO_IMAGES = [
  'https://images.unsplash.com/photo-1628753232870-6da09a967c9c?q=80&w=1920&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1540541338287-41700207dee6?q=80&w=1920&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?q=80&w=1920&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?q=80&w=1920&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1557750255-c76072a7bb56?q=80&w=1920&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=1920&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?q=80&w=1920&auto=format&fit=crop',
];

export const SUB_MENU_ITEMS = [
  { label: '추천 상품', icon: 'https://cdn-icons-png.flaticon.com/512/1042/1042339.png' },
  { label: '여행 만들기', icon: 'https://cdn-icons-png.flaticon.com/512/854/854878.png' },
  { label: '동영상', icon: 'https://cdn-icons-png.flaticon.com/512/1384/1384060.png' },
  { label: '커뮤니티', icon: 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png' },
  { label: '골프', icon: 'https://cdn-icons-png.flaticon.com/512/2076/2076977.png' },
  { label: '호텔&빌라', icon: 'https://cdn-icons-png.flaticon.com/512/2933/2933921.png' },
  { label: '관광', icon: 'https://cdn-icons-png.flaticon.com/512/826/826070.png' },
  { label: '비지니스', icon: 'https://cdn-icons-png.flaticon.com/512/3281/3281289.png' },
  { label: '이벤트', icon: 'https://cdn-icons-png.flaticon.com/512/4213/4213958.png' },
  { label: '베트남 문화', icon: 'https://cdn-icons-png.flaticon.com/512/2276/2276931.png' },
  { label: '먹거리', icon: 'https://cdn-icons-png.flaticon.com/512/3075/3075977.png' },
  { label: 'FOR MEN', icon: 'https://cdn-icons-png.flaticon.com/512/3534/3534033.png' },
];

export const normalizeMenuItemsOrder = (items: MenuItem[]): MenuItem[] => {
  if (!Array.isArray(items) || items.length === 0) return items;
  const recIdx = items.findIndex((item) => item?.label?.trim() === '추천 상품');
  const tripIdx = items.findIndex((item) => item?.label?.trim() === '여행 만들기');
  if (recIdx === -1 || tripIdx === -1 || tripIdx === recIdx + 1) {
    return items;
  }
  const next = [...items];
  const [tripItem] = next.splice(tripIdx, 1);
  const targetIdx = tripIdx < recIdx ? recIdx : recIdx + 1;
  next.splice(targetIdx, 0, tripItem);
  return next;
};

export const INITIAL_PAGE_CONTENTS: Record<string, PageContent> = {
  business: {
    id: 'business',
    title: '비지니스',
    heroImage: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=2070&auto=format&fit=crop',
    heroTitle: 'VIP CASINO & BIZ',
    heroSubtitle: 'Luxury Business Protocol Service',
    introTitle: '베트남 비지니스의 정점, 하이엔드 의전 서비스',
    introText: 'MANGO TOUR는 단순한 여행을 넘어 고객님의 비지니스 성공을 위한 최상의 파트너입니다. 호치민, 붕따우의 주요 카지노 VIP 의전부터 현지 기업 미팅 지원, 전용 리무진 서비스까지 완벽한 비지니스 환경을 제공합니다.',
    introImage: 'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?w=800&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=800&q=80',
      'https://images.unsplash.com/photo-1544979188-f24594c7b203?w=800&q=80',
      'https://images.unsplash.com/photo-1511384611221-da3028cb7044?w=800&q=80',
      'https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=800&q=80',
      'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800&q=80',
      'https://images.unsplash.com/photo-1560439514-4e9645039924?w=800&q=80'
    ],
    sections: [
      { title: '카지노 VIP 의전', content: '호치민 그랜드 호짬 등 주요 카지노에서 VIP 테이블 및 롤링 시스템 안내, 정산 대행 등 모든 과정을 투명하고 전문적으로 지원합니다.' },
      { title: '기업 미팅 & 통역 지원', content: '베트남 현지 기업 방문 시 전문 비지니스 통역사 배정 및 미팅 장소 예약 등 실무적인 도움을 드립니다.' },
      { title: '프라이빗 리무진 서비스', content: '전 일정 최신형 리무진 차량과 전문 드라이버를 배치하여 품격 있는 이동을 책임집니다.' }
    ]
  },
  golf: {
    id: 'golf',
    title: '골프',
    heroImage: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=2070&auto=format&fit=crop',
    heroTitle: 'PREMIUM GOLF',
    heroSubtitle: 'Best Courses in Southern Vietnam',
    introTitle: '사계절 푸른 필드, 베트남 남부 명문 골프장',
    introText: '아시아 100대 코스로 선정된 명문 구장부터 도심 속 야간 라운딩까지. 떤선녓, 롱탄, 정산, 트윈도브스 등 최상의 컨디션을 유지하는 골프장 예약을 MANGO TOUR가 책임집니다.',
    introImage: 'https://images.unsplash.com/photo-1623567340632-49dfc9723223?w=800&q=80',
    galleryImages: [
       'https://images.unsplash.com/photo-1592919505780-30395071b483?w=800&q=80',
       'https://images.unsplash.com/photo-1593111774240-d529f12cf4bb?w=800&q=80',
       'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=800&q=80',
       'https://images.unsplash.com/photo-1628753232870-6da09a967c9c?w=800&q=80',
       'https://images.unsplash.com/photo-1522204523234-8729aa6e3d5f?w=800&q=80',
       'https://images.unsplash.com/photo-1592919505780-30395071b483?w=800&q=80'
    ],
    sections: [
      { title: '떤선녓 골프 클럽', content: '호치민 공항 인근에 위치하여 뛰어난 접근성을 자랑하며, 야간 라운딩 시설이 완벽하게 갖추어져 있습니다.' },
      { title: '롱탄 골프 리조트', content: '베트남에서 가장 아름다운 코스로 손꼽히며, 정통 멤버십 골프장 특유의 철저한 관리가 특징입니다.' },
      { title: '트윈도브스 골프 클럽', content: '호치민 인근 빈증에 위치한 명문 구장으로, 세련된 조경과 도전적인 코스 디자인이 돋보입니다.' }
    ]
  },
  hotel: {
    id: 'hotel',
    title: '호텔&빌라',
    heroImage: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=2070&auto=format&fit=crop',
    heroTitle: 'STAY IN LUXURY',
    heroSubtitle: 'Premium Hotels & Private Pool Villas',
    introTitle: '당신만을 위한 프라이빗한 휴식처',
    introText: '호치민 1군의 고급 호텔부터 붕따우, 무이네의 럭셔리 독채 풀빌라까지. MANGO TOUR는 엄선된 숙소만을 고집합니다. 가족, 친구, 비지니스 파트너와 함께 완벽한 프라이버시를 누리세요.',
    introImage: 'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?w=800&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&q=80',
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800&q=80',
      'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?w=800&q=80',
      'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800&q=80',
      'https://images.unsplash.com/photo-1540518614846-7eded433c457?w=800&q=80',
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80'
    ],
    sections: [
      { title: '특급 호텔 셀렉션', content: '파크 하얏트, 쉐라톤 등 호치민 시내 중심가에 위치한 고급 호텔들을 특별한 조건으로 예약해 드립니다.' },
      { title: '럭셔리 독채 풀빌라', content: '붕따우와 무이네 해변에 위치한 대규모 풀빌라는 단체 여행이나 가족 여행에 최적화된 프라이빗한 환경을 제공합니다.' },
      { title: '숙소 케어 서비스', content: '체크인/체크아웃 지원은 물론, 숙소 내에서의 식사 주문이나 각종 편의 사항을 실시간으로 케어해 드립니다.' }
    ]
  },
  food: {
    id: 'food',
    title: '먹거리',
    heroImage: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?q=80&w=2070&auto=format&fit=crop',
    heroTitle: 'TASTE OF VIETNAM',
    heroSubtitle: 'Authentic Cuisines & Hidden Gems',
    introTitle: '호치민 미식 여행의 시작',
    introText: '전통 쌀국수부터 미쉐린 선정 레스토랑, 사이공 강의 낭만적인 디너 크루즈까지. 현지인이 사랑하는 숨은 맛집과 품격 있는 정찬을 모두 경험해 보세요.',
    introImage: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=800&q=80',
      'https://images.unsplash.com/photo-1552611052-33e04de081de?w=800&q=80',
      'https://images.unsplash.com/photo-1567620905732-2d1ec7bb7445?w=800&q=80',
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&q=80',
      'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=800&q=80',
      'https://images.unsplash.com/photo-1515544078713-333d8c835061?w=800&q=80'
    ],
    sections: [
      { title: '베트남 정통 퀴진', content: '깊은 국물 맛의 현지 쌀국수(Pho)와 고소한 반미, 숯불향 가득한 분짜 등 정통 베트남 요리의 정수를 안내합니다.' },
      { title: '프리미엄 해산물 요리', content: '붕따우 산지에서 직송된 신선한 랍스터, 게, 조개 요리 등 화려한 해산물 만찬을 정찰제로 즐기실 수 있습니다.' },
      { title: '미쉐린 스타 가이드', content: '호치민 미쉐린 가이드에 선정된 최고급 레스토랑 예약을 대행하며, 특별한 미식 코스를 제안합니다.' }
    ]
  },
  culture: {
    id: 'culture',
    title: '베트남 문화',
    heroImage: 'https://images.unsplash.com/photo-1557750255-c76072a7bb56?q=80&w=2070&auto=format&fit=crop',
    heroTitle: 'CULTURE & WELLNESS',
    heroSubtitle: 'Tradition, Spa and Art',
    introTitle: '지친 일상의 회복, 베트남 웰니스 문화',
    introText: '전통 건축 양식의 사찰 투어부터 최고급 천연 오일을 사용하는 스파 마사지, 화려한 아오자이 체험까지. 베트남의 깊은 문화적 향기와 힐링을 선사합니다.',
    introImage: 'https://images.unsplash.com/photo-1528127269322-539801943592?w=800&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=800&q=80',
      'https://images.unsplash.com/photo-1600334129128-685c5582fd35?w=800&q=80',
      'https://images.unsplash.com/photo-1553174241-0b28d763cafa?w=800&q=80',
      'https://images.unsplash.com/photo-1506466010722-395aa2bef877?w=800&q=80',
      'https://images.unsplash.com/photo-1518349619113-03114f06ac3a?w=800&q=80',
      'https://images.unsplash.com/photo-1557750255-c76072a7bb56?w=800&q=80'
    ],
    sections: [
      { title: '명품 스파 & 마사지', content: '전문 자격증을 보유한 테라피스트들이 상주하는 최고급 스파만을 선별하여 전신 피로 회복을 돕습니다.' },
      { title: '아오자이 전통 체험', content: '베트남 전통 의상인 아오자이를 맞춤 제작하거나 대여하여 역사적인 배경에서 인생 사진을 남기실 수 있습니다.' },
      { title: '역사 사찰 및 랜드마크', content: '통일궁, 노트르담 성당 등 호치민의 역사가 깃든 장소들을 전문 가이드의 설명과 함께 탐방합니다.' }
    ]
  },
  men: {
    id: 'men',
    title: 'FOR MEN',
    heroImage: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?q=80&w=2070&auto=format&fit=crop',
    heroTitle: 'GENTLEMANS CLUB',
    heroSubtitle: 'Nightlife, Chill Bars and Karaoke',
    introTitle: '남성들을 위한 품격 있는 밤의 문화',
    introText: '세련된 루프탑 바에서의 칵테일 한 잔, 프라이빗한 고급 가라오케, 활기찬 칠바까지. 호치민의 밤을 가장 안전하고 즐겁게 즐길 수 있는 방법을 제안합니다.',
    introImage: 'https://images.unsplash.com/photo-1598387993441-a364f854c3e1?w=800&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1572116469696-958721b7d6ca?w=800&q=80',
      'https://images.unsplash.com/photo-1566417713940-fe7c737a9ef2?w=800&q=80',
      'https://images.unsplash.com/photo-1536935338788-843bb6319105?w=800&q=80',
      'https://images.unsplash.com/photo-1505236858219-8359eb29e329?w=800&q=80',
      'https://images.unsplash.com/photo-1516280440614-6697288d5d38?w=800&q=80',
      'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=800&q=80'
    ],
    sections: [
      { title: '루프탑 칠바(Chill Bar)', content: '호치민 시내의 화려한 스카이라인을 조망하며 세련된 음악과 함께 즐길 수 있는 루프탑 바 서비스를 제공합니다.' },
      { title: '프리미엄 가라오케', content: '검증된 시설과 투명한 가격 정책을 가진 현지 최고급 가라오케 예약을 대행하며 안전한 귀가까지 케어합니다.' },
      { title: 'VIP 밤문화 투어', content: '현지 문화를 잘 아는 매니저가 동행하여 낭비 없는 효율적이고 즐거운 밤의 일정을 가이드해 드립니다.' }
    ]
  },
  tour: {
    id: 'tour',
    title: '관광',
    heroImage: 'https://images.unsplash.com/photo-1506466010722-395aa2bef877?q=80&w=2070&auto=format&fit=crop',
    heroTitle: 'ESSENTIAL VIETNAM',
    heroSubtitle: 'Explore Southern Landscapes',
    introTitle: '도시에서 사막까지, 다채로운 베트남 남부',
    introText: '프랑스풍 건축물의 호치민, 드넓은 사구의 무이네, 아름다운 항구도시 붕따우, 꽃의 도시 달랏. 베트남 남부의 정수를 MANGO TOUR와 함께 발견해 보세요.',
    introImage: 'https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=800&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1623122046188-4b775494d49e?w=800&q=80',
      'https://images.unsplash.com/photo-1605639636683-9b434cb28204?w=800&q=80',
      'https://images.unsplash.com/photo-1625407985904-44b46244df44?w=800&q=80',
      'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=800&q=80',
      'https://images.unsplash.com/photo-1528127269322-539801943592?w=800&q=80',
      'https://images.unsplash.com/photo-1518349619113-03114f06ac3a?w=800&q=80'
    ],
    sections: [
      { title: '호치민 시티 투어', content: '전쟁박물관, 통일궁 등 역사의 흔적을 따라가며 현대 베트남의 역동성을 함께 느낄 수 있는 대표 코스입니다.' },
      { title: '무이네 사막 지프 투어', content: '광활한 모래 언덕에서 일출과 일몰을 감상하며 지프를 타고 달리는 이색적인 모험을 즐기실 수 있습니다.' },
      { title: '붕따우 해변 휴양', content: '호치민에서 가장 가까운 바다, 붕따우 예수상 전망대와 아름다운 해안도로 드라이브를 제공합니다.' }
    ]
  },
  event: {
    id: 'event',
    title: '이벤트',
    heroImage: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?q=80&w=2070&auto=format&fit=crop',
    heroTitle: 'MANGO TOUR SPECIAL',
    heroSubtitle: 'Limited Offers & Tournaments',
    introTitle: 'MANGO TOUR 회원만을 위한 특별한 혜택',
    introText: '매월 개최되는 아마추어 골프 대회, 계절별 특가 프로모션, 신규 호텔 오픈 기념 패키지 등 MANGO TOUR에서만 만날 수 있는 특별한 이벤트를 확인하세요.',
    introImage: 'https://images.unsplash.com/photo-1595842858599-4c274b3d3278?w=800&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1623567340632-49dfc9723223?w=800&q=80',
      'https://images.unsplash.com/photo-1628753232870-6da09a967c9c?w=800&q=80',
      'https://images.unsplash.com/photo-1522204523234-8729aa6e3d5f?w=800&q=80',
      'https://images.unsplash.com/photo-1531050171669-7df9b2089a61?w=800&q=80',
      'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=800&q=80',
      'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800&q=80'
    ],
    sections: [
      { 
        title: '월간 골프 챌린지', 
        content: '매달 다른 명문 골프장에서 개최되는 아마추어 골프 대회로 푸짐한 경품과 네트워킹 시간을 제공합니다.',
        detailContent: '매월 셋째 주 토요일, 베트남 남부 최고의 명문 골프장에서 아마추어 골프 대회가 열립니다.\n\n[참가 안내]\n- 대상: MANGO TOUR 회원 누구나\n- 장소: 매월 공지 (떤선녓, 롱탄, 트윈도브스 등)\n- 혜택: 우승자 트로피 및 골프 용품, 참가자 전원 기념품 증정\n\n많은 참여 부탁드립니다.',
        detailImages: [
          'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?w=800',
          'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=800',
          'https://images.unsplash.com/photo-1592919505780-30395071b483?w=800'
        ]
      },
      { 
        title: '얼리버드 프로모션', 
        content: '3개월 전 예약 시 고급 호텔 업그레이드 또는 카트비 무료 등 특별한 가격 혜택을 드립니다.',
        detailContent: '미리 준비하는 여행자를 위한 특별한 혜택!\n\n3개월 전 사전 예약 시 다음과 같은 혜택 중 하나를 선택하실 수 있습니다.\n\n1. 일반 호텔 -> 고급 호텔 무료 업그레이드\n2. 전 일정 그린피 10% 추가 할인\n3. 공항 VIP 의전 서비스 무료 제공\n\n지금 바로 상담 신청하세요.',
        detailImages: [
          'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800',
          'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800'
        ]
      },
      { 
        title: '신규 지역 오픈 이벤트', 
        content: '달랏, 다낭 등 신규 서비스 지역 오픈 시 MANGO TOUR 회원 전용 특별 할인가를 적용해 드립니다.',
        detailContent: 'MANGO TOUR가 달랏과 다낭으로 서비스를 확장했습니다!\n\n오픈 기념으로 해당 지역 상품 예약 시 20% 할인 혜택을 드립니다.\n\n- 기간: 오픈일로부터 1개월간\n- 대상: 선착순 50팀\n- 혜택: 상품가 20% 할인 + 현지 맛집 바우처 증정',
        detailImages: [
          'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=800',
          'https://images.unsplash.com/photo-1528127269322-539801943592?w=800'
        ]
      }
    ]
  },
  community: {
    id: 'community',
    title: '커뮤니티',
    heroImage: 'https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=1600&q=80',
    heroTitle: '커뮤니티 & 여행 후기',
    heroSubtitle: 'MEMBER STORIES & REVIEWS',
    introTitle: '생생한 여행 이야기',
    introText: '회원님들의 실제 여행 사진과 꿀팁을 확인하고 자유롭게 소통해보세요.',
    introImage: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=800&q=80',
    galleryImages: [],
    sections: []
  }
};

export interface VerifiedImagePreset {
  label: string;
  category: '골프' | '호치민' | '붕따우' | '무이네' | '달랏' | '호텔·리조트' | '관광·미식';
  url: string;
}

export const VERIFIED_IMAGE_PRESETS: VerifiedImagePreset[] = [
  { label: '호치민 주간 골프 코스', category: '골프', url: '/images/products/hcm-golf-day.jpg' },
  { label: '호치민 야간 골프 라운딩', category: '골프', url: '/images/products/hcm-golf-night.jpg' },
  { label: '호치민 명문 골프 리조트', category: '골프', url: '/images/products/hcm-golf-resort.jpg' },
  { label: '붕따우 해안 링크스 코스', category: '골프', url: '/images/products/vungtau-golf-links.jpg' },
  { label: '붕따우 골프 클럽하우스', category: '골프', url: '/images/products/vungtau-golf-club.jpg' },
  { label: '무이네 오션뷰 골프장', category: '골프', url: '/images/products/muine-golf-ocean.jpg' },
  { label: '달랏 소나무숲 고원 골프', category: '골프', url: '/images/products/dalat-golf-pine.jpg' },
  { label: '나트랑 아일랜드 골프', category: '골프', url: '/images/products/nhatrang-golf-island.jpg' },
  { label: '페어웨이 그린 전경', category: '골프', url: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?w=1200&q=80' },
  { label: '골프 클럽 필드 뷰', category: '골프', url: 'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=1200&q=80' },
  { label: '호치민 시내 스카이라인', category: '호치민', url: '/images/products/hcm-tour-city.jpg' },
  { label: '호치민 도심 야경 투어', category: '호치민', url: 'https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=1200&q=80' },
  { label: '붕따우 해변 휴양지', category: '붕따우', url: '/images/products/vungtau-tour-beach.jpg' },
  { label: '무이네 사막 지프 투어', category: '무이네', url: '/images/products/muine-tour-dunes.jpg' },
  { label: '무이네 화이트 샌듄 사막', category: '무이네', url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&q=80' },
  { label: '달랏 플라워 가든 투어', category: '달랏', url: '/images/products/dalat-tour-garden.jpg' },
  { label: '달랏 폭포 자연 트래킹', category: '달랏', url: '/images/products/dalat-tour-waterfall.jpg' },
  { label: '달랏 호수 고원 풍경', category: '달랏', url: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?w=1200&q=80' },
  { label: '럭셔리 리조트 수영장', category: '호텔·리조트', url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80' },
  { label: '프라이빗 독채 풀빌라', category: '호텔·리조트', url: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=1200&q=80' },
  { label: '오션뷰 리조트 테라스', category: '호텔·리조트', url: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=1200&q=80' },
  { label: '베트남 투어 & 힐링 풍경', category: '관광·미식', url: 'https://images.unsplash.com/photo-1528127269322-539801943592?w=1200&q=80' },
  { label: '해산물 & 현지 미식 만찬', category: '관광·미식', url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1200&q=80' },
  { label: '스파 & 웰니스 케어', category: '관광·미식', url: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=1200&q=80' },
];

export const INITIAL_POPUP: PopupNotification = {
  id: 'p1',
  title: '우리 일행끼리만 프라이빗하게! 베트남 남부 단독·단체 맞춤 투어',
  content:
    '호치민 · 붕따우 · 달랏 · 나짱 명문 골프 & 프라이빗 휴양, 인원과 예산에 딱 맞춰 설계해 드립니다.\n\n' +
    '✓ 8인 이상 단체·동호회·기업 워크숍 별도 특별 할인가 적용\n' +
    '✓ 조인 없는 우리 팀 전용 최고급 리무진 & 한국어 VIP 의전\n' +
    '✓ 총무님·담당자님을 위한 24시간 내 공식 일정표 및 견적서 발송',
  isActive: false,
  image: 'https://images.unsplash.com/photo-1628753232870-6da09a967c9c?q=80&w=800',
  imageFit: 'contain',
  imageHeight: '16:9'
};

export const INITIAL_RECOMMENDED_DISCOUNT_POPUP: RecommendedDiscountPopup = {
  isActive: true,
  badgeText: '선착순 특가',
  productTitle: '달랏 3박 5일 54홀 VIP 골프 투어',
  discountRate: '30% OFF',
  originalPrice: '1,500,000원',
  discountPrice: '1,050,000원',
  benefitSummary: '전 일정 리무진 + 그린피/캐디피 포함\n고급 호텔 2인 1실 및 조식 제공',
  deadline: '2026년 11월 30일 예약분까지',
  link: 'https://open.kakao.com/o/sSFSVlZi'
};

export const INITIAL_NOTICES: NoticeItem[] = [
  {
    id: 'notice-1',
    title: '2026 베트남 남부 골프 투어 성수기 사전 예약 안내',
    content: '호치민·붕따우·달랏 명문 골프장 성수기 티타임 조기 마감 안내입니다.\n\n• 최소 출발 3~4주 전 사전 예약 시 희망 티타임 우선 배정\n• 4인 이상 단독 VIP 리무진 및 한국어 전문 가이드 맞춤 배정 가능\n• 실시간 채팅 또는 오픈카카오(MANGO TOUR)로 문의주시면 빠르게 견적을 안내해 드립니다.',
    isImportant: true,
    isActive: true,
    createdAt: '2026-11-15'
  },
  {
    id: 'notice-2',
    title: '나만의 여행 만들기(DIY) 숙박·차량 포함/미포함 자유 선택 기능 오픈',
    content: '고객님 일정에 맞춰 숙박과 전용 차량도 자유롭게 포함 또는 미포함(제외)으로 선택하여 실시간 견적을 산출하실 수 있습니다.\n\n원하는 골프장, 일정, 옵션을 직접 조합해 스마트한 베트남 여행을 계획해 보세요!',
    isImportant: false,
    isActive: true,
    createdAt: '2026-11-17'
  }
];

export const INITIAL_CUSTOM_PACKAGES: CustomTripPackage[] = [
  {
    id: 'pkg-1',
    title: '호치민 3색 명문 54홀 & 미식 럭셔리 투어',
    subtitle: '떤선녓 CC + 롱탄 CC + 트윈도브스 CC 3회 라운딩 & 고급 호텔',
    location: '호치민',
    duration: '4박 5일',
    golfCourses: ['떤선녓 CC (18홀)', '롱탄 CC (18홀)', '트윈도브스 CC (18홀)'],
    image: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=800',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?q=80&w=800',
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800'
    ],
    basePriceUSD: 1135,
    summary: '호치민 최고 인기 3대 명문 코스에서 매일 여유로운 라운딩을 즐기고, 1군 고급 호텔과 호치민 명품 미식을 결합한 정통 프리미엄 골프 투어입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '3회 54홀 라운딩', '호치민 고급 호텔', '전용 리무진 밴'],
    itinerary: [
      { day: 1, title: '호치민 도착 & 체크인', activities: ['호치민 떤선녓 국제공항 VIP 단독 픽업 미팅', '호치민 1군 고급 호텔 체크인 및 휴식', '저녁 석식', '호치민 랜드마크 81 야경 감상 및 자유 시간'] },
      { day: 2, title: '떤선녓 CC 18홀 & 시내 관광', activities: ['호텔 조식 뷔페 후 골프장 이동 (약 20분 소요)', '떤선녓 CC 18홀 라운딩', '클럽하우스 또는 시내 유명 한식당 중식', '노트르담 대성당, 중앙우체국, 통일궁 시티투어', '저녁 석식', '피로를 풀어주는 VIP 전신 힐링 마사지 (90분)'] },
      { day: 3, title: '롱탄 CC 18홀 & 저녁 석식', activities: ['호텔 조식 후 롱탄 CC로 이동 (약 45분)', '베트남 최고 뷰를 자랑하는 롱탄 CC 18홀 라운딩', '클럽하우스 여유로운 중식', '사이공 스카이덱 전망대 관람 및 쇼핑', '저녁 석식', '자유 일정 또는 추천 라이브 바 투어'] },
      { day: 4, title: '트윈도브스 CC 18홀 & 나이트 라이프', activities: ['호텔 조식 후 빈증 트윈도브스 CC 이동 (약 50분)', 'KLPGA 개최 명문 트윈도브스 CC 18홀 라운딩', '골프 라운딩 후 개운한 샤워 및 중식', '호치민 벤탄 시장 및 고급 마켓 쇼핑 투어', '저녁 석식', '사이공 강 디너 크루즈 및 야경 투어'] },
      { day: 5, title: '체크아웃 & 귀국', activities: ['호텔 조식 및 여유로운 오전 휴식 후 체크아웃', '호치민 인기 카페거리 카페 쓰어다 티타임', '마지막 쇼핑 및 마사지 (옵션)', '공항 이동 및 떤선녓 국제공항 샌딩 (귀국)'] }
    ],
    options: [
      { id: 'opt-1-1', category: 'golf', name: '3대 명문 코스 그린피 (54홀)', description: '떤선녓 18H + 롱탄 18H + 트윈도브스 18H 그린피 일체', priceUSD: 450, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-1-3', category: 'hotel', name: '호치민 1군 고급 호텔 (4박/1인 객실 기준)', description: '호텔 조식 뷔페 포함 (1인 1실 단독 객실 사용, 카라벨 / 르메르디앙 급)', priceUSD: 360, isDefaultIncluded: true },
      { id: 'opt-1-4', category: 'vehicle', name: '전 일정 단독 VIP 전용 리무진 밴 (5일간 / 1일 $100 기준)', description: '공항 픽업/샌딩 + 골프장 + 시내 투어 기사/유류비 포함 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-1-5', category: 'guide', name: '한국어 전문 가이드 전 일정 동행 (5일간 / 1일 기준 $120)', description: '골프 체크인/아웃 지원 및 시내 일정 올케어 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: true },
      { id: 'opt-1-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 입국 시 VIP 전용 패스트트랙 라인으로 대기 없이 초고속 입국 심사 및 수하물 수취 케어', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-1-7', category: 'activity', name: 'VIP 전신 힐링 마사지 (90분)', description: '골프 라운딩 후 피로를 풀어주는 프리미엄 마사지 & 스파 케어 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-1-6', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false },
      { id: 'opt-1-8', category: 'hotel', name: '호텔 프리미엄 스위트룸 (Suite) 업그레이드', description: '기본 1인실에서 최상급 럭셔리 이그제큐티브 스위트 객실로 룸 업그레이드', priceUSD: 180, isDefaultIncluded: false },
      { id: 'opt-1-9', category: 'golf', name: '4일차 9홀 추가 라운딩 (총 27홀)', description: '트윈도브스 CC 9홀 추가 그린피', priceUSD: 90, isDefaultIncluded: false }
    ]
  },
  {
    id: 'pkg-2',
    title: '호치민 VIP 마스터스 4색 72홀 익스트림 골프',
    subtitle: '매일 18홀 라운딩 (떤선녓 + 롱탄 + 정산 + 송베 CC) & 풀빌라/스위트',
    location: '호치민',
    duration: '4박 5일',
    golfCourses: ['떤선녓 CC (18홀)', '롱탄 CC (18홀)', '태광 정산 CC (18홀)', '송베 CC (18홀)'],
    image: 'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?q=80&w=800',
      'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=800',
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?q=80&w=800'
    ],
    basePriceUSD: 1175,
    summary: '오직 골프만을 위한 궁극의 마스터스 투어! 4박 5일간 매일 다른 4개 명문 골프장에서 총 72홀을 정복하는 VIP 골퍼 맞춤 상품입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '4회 72홀 완주', 'VIP 전용 보트/스피드보트', '매일 마사지 케어'],
    itinerary: [
      { day: 1, title: '호치민 도착 & 떤선녓 CC 야간 18홀', activities: ['오전 떤선녓 국제공항 도착 후 전용 의전 픽업', '호치민 떤선녓 CC 이동 후 첫 18홀 라운딩', '호텔 체크인 및 휴식', '저녁 석식'] },
      { day: 2, title: '보트 타고 떠나는 태광 정산 CC 18홀', activities: ['호텔 조식 후 전용 선착장 이동', '스피드보트 타고 동나이강을 건너 정산 CC 도착 (이색 체험)', '정산 CC 18홀 라운딩 (한국식 잔디 & 최상급 관리)', '클럽하우스 중식 및 스피드보트로 호치민 복귀', '전신 스포츠 마사지 90분 & 저녁 석식'] },
      { day: 3, title: '롱탄 CC 18홀 챔피언십 코스', activities: ['호텔 조식 후 롱탄 CC 출발', '롱탄 CC 레이크 & 힐 18홀 라운딩', '라운딩 후 호치민 시내 복귀', '저녁 석식', '호치민 2군 타오디엔 펍 투어'] },
      { day: 4, title: '송베 CC 18홀 & 저녁 석식', activities: ['호텔 조식 후 송베 CC 이동', '송베 CC 로터스/사막 코스 18홀 라운딩', '클럽하우스 중식 후 시내 복귀 및 쇼핑', '저녁 석식'] },
      { day: 5, title: '체크아웃 & 귀국', activities: ['호텔 조식 및 레이트 체크아웃', '호치민 시내 기념품 쇼핑 및 공항 샌딩'] }
    ],
    options: [
      { id: 'opt-2-1', category: 'golf', name: '4개 골프장 그린피 (총 72홀)', description: '떤선녓 + 정산 + 롱탄 + 송베 매일 18홀 그린피', priceUSD: 590, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-2-3', category: 'vehicle', name: '정산 CC 왕복 전용 스피드보트', description: '동나이강 럭셔리 스피드보트 왕복 승선권', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-2-4', category: 'hotel', name: '호치민 고급 호텔 숙박 (4박/1인 객실 기준)', description: '전 일정 1인 1실 단독 객실 & 조식 뷔페 및 수영장/사우나 이용', priceUSD: 360, isDefaultIncluded: true },
      { id: 'opt-2-5', category: 'vehicle', name: '전 일정 단독 VIP 전용 리무진 밴 (5일간 / 1일 $100 기준)', description: '기사 포함 단독 전용 차량 및 유류비/통행료 일체 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-2-8', category: 'guide', name: '한국인 골프 전문 투어 매니저 동행 (5일간 / 1일 기준 $120)', description: '전 일정 티타임 조율 및 VIP 의전 전담 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: false },
      { id: 'opt-2-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 입국 시 VIP 전용 패스트트랙 라인으로 대기 없이 초고속 입국 심사 케어', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-2-6', category: 'activity', name: 'VIP 전신 힐링 마사지 (90분)', description: '라운딩 피로회복 전문 오일 & 핫스톤 마사지 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-2-meal', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false },
      { id: 'opt-2-7', category: 'hotel', name: '단독 럭셔리 프라이빗 풀빌라 업그레이드 (1인 1실 배정)', description: '호텔 대신 4베드룸 단독 풀빌라 전체 대여 (각자 단독 객실 1인 1실 사용)', priceUSD: 220, isDefaultIncluded: false }
    ]
  },
  {
    id: 'pkg-3',
    title: '붕따우 더 그랜드 호짬 카지노 & 세계 100대 블러프 골프',
    subtitle: '더 블러프 CC 36홀 + 붕따우 파라다이스 CC 18홀 & 고급 카지노 리조트',
    location: '붕따우',
    duration: '4박 5일',
    golfCourses: ['더 블러프 호짬 스트립 CC (36홀)', '붕따우 파라다이스 CC (18홀)'],
    image: 'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?q=80&w=800',
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?q=80&w=800',
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800'
    ],
    basePriceUSD: 1115,
    summary: '그렉 노먼이 설계한 세계 100대 링크스 코스 "더 블러프 CC"에서 바다를 조망하며 즐기는 럭셔리 골프와 고급 카지노 복합 리조트의 환상적인 휴양 패키지입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '세계 100대 코스', '고급 카지노 리조트', '오션뷰 풀사이드 BBQ'],
    itinerary: [
      { day: 1, title: '호치민 도착 & 호짬 리조트 이동', activities: ['호치민 공항 전용 픽업 미팅 후 붕따우 호짬으로 이동 (약 2시간)', '고급 더 그랜드 호짬 카지노 리조트 체크인', '인피니티 풀 수영 및 전용 비치 산책', '저녁 석식 & 카지노 나이트'] },
      { day: 2, title: '더 블러프 CC 1차 18홀 라운딩', activities: ['리조트 조식 후 골프장 이동 (리조트 바로 옆 3분 거리)', '세계 100대 명문 더 블러프 CC 18홀 라운딩 (오션뷰 링크스 코스)', '인피니티 레스토랑 중식', '리조트 스파 & 사우나 휴식', '저녁 석식'] },
      { day: 3, title: '더 블러프 CC 2차 18홀 라운딩', activities: ['리조트 조식 뷔페', '더 블러프 CC 2차 18홀 라운딩 (역방향 또는 다른 티박스 공략)', '클럽하우스 중식 및 해변 카바나 휴식', '붕따우 시내 예수상 & 등대 관광', '저녁 석식'] },
      { day: 4, title: '붕따우 파라다이스 CC 18홀 & 호치민 복귀', activities: ['체크아웃 후 붕따우 파라다이스 CC 이동', '해변 소나무 숲길을 따라 펼쳐진 파라다이스 CC 18홀 라운딩', '중식 후 호치민 시내로 이동 (호치민 1군 호텔 1박)', '호치민 1군 명품 쇼핑 및 루프탑 바'] },
      { day: 5, title: '호치민 시내 관광 & 공항 샌딩', activities: ['호텔 조식 후 체크아웃', '호치민 시내 주요 명소 관광 & 기념품 쇼핑', '공항 샌딩 후 귀국'] }
    ],
    options: [
      { id: 'opt-3-1', category: 'golf', name: '더 블러프 CC 2회 (36홀) + 파라다이스 1회 (18홀) 그린피', description: '총 54홀 그린피 전액 포함', priceUSD: 520, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-3-3', category: 'hotel', name: '고급 더 그랜드 호짬 리조트 3박 + 호치민 1박 (1인 객실 기준)', description: '전 일정 1인 1실 단독 객실 & 조식 뷔페 및 리조트 부대시설 이용', priceUSD: 420, isDefaultIncluded: true },
      { id: 'opt-3-4', category: 'vehicle', name: '전 일정 단독 VIP 전용 리무진 밴 (5일간 / 1일 $100 기준)', description: '호치민-붕따우 왕복 및 전 일정 기사/유류비/통행료 포함 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-3-guide', category: 'guide', name: '한국어 전문 가이드 전 일정 동행 (5일간 / 1일 기준 $120)', description: '붕따우 및 호치민 전 일정 골프/투어 케어 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: false },
      { id: 'opt-3-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 도착 시 VIP 패스트트랙 초고속 입국 심사 지원', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-3-spa', category: 'activity', name: 'VIP 전신 힐링 마사지 (90분)', description: '골프 라운딩 후 피로를 풀어주는 프리미엄 마사지 & 스파 케어 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-3-5', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false },
      { id: 'opt-3-6', category: 'activity', name: '카지노 웰컴 칩 바우처 ($50 상당)', description: '더 그랜드 호짬 카지노 게임 이용 바우처', priceUSD: 50, isDefaultIncluded: false },
      { id: 'opt-3-7', category: 'hotel', name: '오션뷰 스위트룸 업그레이드 (단독 룸)', description: '남중국해가 파노라마로 펼쳐지는 1인 단독 스위트 객실', priceUSD: 150, isDefaultIncluded: false }
    ]
  },
  {
    id: 'pkg-4',
    title: '호치민+붕따우 콤보 4박 5일 오션 & 시티 3색 골프',
    subtitle: '더 블러프 CC + 롱탄 CC + 떤선녓 CC (붕따우 2박 + 호치민 2박)',
    location: '호치민+붕따우',
    duration: '4박 5일',
    golfCourses: ['더 블러프 호짬 CC (18홀)', '롱탄 CC (18홀)', '떤선녓 CC (18홀)'],
    image: 'https://images.unsplash.com/photo-1593111774240-d529f12cf4bb?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1593111774240-d529f12cf4bb?q=80&w=800',
      'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=800',
      'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?q=80&w=800'
    ],
    basePriceUSD: 1195,
    summary: '호치민의 화려한 도심 골프와 붕따우의 시원한 오션뷰 링크스 코스를 한 번에 누리는 완벽한 2-in-1 콤비네이션 상품입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '시티+오션 3색 골프', '붕따우 2박+호치민 2박', '최고 인기 베스트셀러'],
    itinerary: [
      { day: 1, title: '호치민 도착 & 붕따우 해변 이동', activities: ['호치민 공항 픽업 후 붕따우 해변 리조트로 이동', '붕따우 풀빌라 또는 고급 호텔 체크인', '해변 노을 감상 및 저녁 석식', '붕따우 비치 프론트 나이트 산책'] },
      { day: 2, title: '더 블러프 호짬 CC 18홀 라운딩', activities: ['리조트 조식 후 더 블러프 CC로 이동', '더 블러프 CC 18홀 라운딩', '클럽하우스 중식 및 리조트 복귀', '전신 마사지 90분 & 저녁 석식'] },
      { day: 3, title: '롱탄 CC 18홀 & 호치민 도심 입성', activities: ['붕따우 체크아웃 후 롱탄 CC로 이동', '롱탄 CC 18홀 라운딩', '호치민 1군 고급 호텔 체크인', '호치민 야시장 & 나이트 시티투어'] },
      { day: 4, title: '떤선녓 CC 18홀 & 명품 쇼핑', activities: ['호텔 조식 후 떤선녓 CC 18홀 라운딩', '클럽하우스 중식 후 시내 쇼핑 투어', '저녁 석식'] },
      { day: 5, title: '체크아웃 & 귀국', activities: ['호텔 조식 및 체크아웃', '호치민 명소 관광 및 공항 샌딩'] }
    ],
    options: [
      { id: 'opt-4-1', category: 'golf', name: '3대 명문 코스 그린피 54홀 (더블러프+롱탄+떤선녓)', description: '각 골프장 주중/주말 정규 18홀 그린피', priceUSD: 490, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-4-3', category: 'hotel', name: '붕따우 리조트 2박 + 호치민 고급 호텔 2박 (1인 객실 기준)', description: '전 일정 1인 1실 단독 사용 및 조식 뷔페 포함', priceUSD: 380, isDefaultIncluded: true },
      { id: 'opt-4-4', category: 'vehicle', name: '전 일정 단독 VIP 전용 리무진 밴 (5일간 / 1일 $100 기준)', description: '공항-붕따우-골프장-호치민-공항 풀코스 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-4-5', category: 'guide', name: '한국어 전문 가이드 전 일정 동행 (5일간 / 1일 기준 $120)', description: '전 일정 이동 및 체크인/골프 백 드랍 케어 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: true },
      { id: 'opt-4-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 도착 시 VIP 패스트트랙 초고속 입국 심사', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-4-7', category: 'activity', name: 'VIP 전신 힐링 마사지 (90분)', description: '붕따우 + 호치민 프리미엄 힐링 마사지 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-4-6', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false }
    ]
  },
  {
    id: 'pkg-5',
    title: '달랏 영원한 봄의 도시 18~24°C 힐링 3색 골프',
    subtitle: '달랏 팔레스 CC + SAM 투옌람 CC + 달랏 1200 CC & 고급 헤리티지 리조트',
    location: '달랏',
    duration: '4박 5일',
    golfCourses: ['달랏 팔레스 헤리티지 CC (18홀)', 'SAM 투옌람 CC (18홀)', '더 달랏 1200 CC (18홀)'],
    image: 'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?q=80&w=800',
      'https://images.unsplash.com/photo-1528127269322-539801943592?q=80&w=800',
      'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=800'
    ],
    basePriceUSD: 1145,
    summary: '해발 1,500m 고원에 위치하여 연중 18~24°C의 쾌적하고 서늘한 날씨! 땀 흘리지 않고 시원한 바람을 맞으며 즐기는 베트남 유일의 알프스풍 힐링 골프입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '연중 18~24°C 봄날씨', '고원 3색 54홀', '달랏 고급 리조트'],
    itinerary: [
      { day: 1, title: '달랏 리엔크엉 공항 도착 & 체크인', activities: ['달랏 공항 도착 후 전용 차량 미팅', '프랑스풍 고급 아나만다라 리조트 체크인', '달랏 시내 쑤언흐엉 호수 산책 및 티타임', '저녁 석식', '달랏 낭만 야시장 투어'] },
      { day: 2, title: '1922년 역사와 전통의 달랏 팔레스 CC 18홀', activities: ['호텔 조식 후 달랏 팔레스 CC로 이동', '황제의 골프장 달랏 팔레스 CC 18홀 라운딩 (소나무 숲 코스)', '클럽하우스 중식', '다딴라 폭포 및 루지 체험 관광', '저녁 석식', '달랏 고원 힐링 허브 스파 (90분)'] },
      { day: 3, title: '호수 뷰 SAM 투옌람 CC 18홀 & 케이블카', activities: ['리조트 조식 후 SAM 투옌람 CC 이동', '투옌람 호수를 둘러싼 명품 SAM 투옌람 CC 18홀 라운딩', '클럽하우스 중식', '죽림선원 케이블카 관람 및 린푸옥 사원 투어', '저녁 석식'] },
      { day: 4, title: '더 달랏 1200 CC 18홀 & 와이너리 투어', activities: ['리조트 조식 후 더 달랏 1200 CC 이동', '해발 1200m에 위치한 챔피언십 더 달랏 1200 CC 18홀 라운딩', '클럽하우스 중식', '달랏 와인 양조장 방문 및 와인 시음회', '저녁 석식'] },
      { day: 5, title: '체크아웃 & 귀국', activities: ['리조트 조식 및 체크아웃', '랑비앙 마운틴 전망대 관광', '기념품(달랏 커피, 건과일, 와인) 쇼핑 후 공항 샌딩'] }
    ],
    options: [
      { id: 'opt-5-1', category: 'golf', name: '달랏 3대 명문 코스 그린피 54홀', description: '달랏 팔레스 + SAM 투옌람 + 더 달랏 1200', priceUSD: 460, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-5-3', category: 'hotel', name: '달랏 고급 리조트 4박 (1인 객실 기준)', description: '아나만다라 빌라 / 달랏 팔레스 헤리티지 급 (1인 1실 단독 객실)', priceUSD: 360, isDefaultIncluded: true },
      { id: 'opt-5-4', category: 'vehicle', name: '전 일정 달랏 전용 VIP 리무진 밴 (5일간 / 1일 $100 기준)', description: '공항 픽업/샌딩 + 골프장 + 관광 전용 기사 포함 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-5-5', category: 'guide', name: '한국어 전문 가이드 전 일정 동행 (5일간 / 1일 기준 $120)', description: '골프 체크인 및 달랏 맞춤 관광 안내 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: true },
      { id: 'opt-5-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 도착 시 VIP 패스트트랙 초고속 입국 심사', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-5-8', category: 'activity', name: '달랏 고원 힐링 허브 스파 마사지 (90분)', description: '고원 천연 허브를 이용한 릴랙싱 스파 케어 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-5-6', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false },
      { id: 'opt-5-7', category: 'activity', name: '달랏 와이너리 투어 & 와인 시음', description: '달랏 정통 와인 양조장 투어 및 프리미엄 시음', priceUSD: 40, isDefaultIncluded: false }
    ]
  },
  {
    id: 'pkg-6',
    title: '달랏 VIP 헤리티지 팰리스 & 호수뷰 4회 라운딩 휴양',
    subtitle: '달랏 팔레스 CC 2회 + SAM 투옌람 CC 2회 (총 72홀) & 프렌치 독채 빌라',
    location: '달랏',
    duration: '4박 5일',
    golfCourses: ['달랏 팔레스 헤리티지 CC (36홀)', 'SAM 투옌람 CC (36홀)'],
    image: 'https://images.unsplash.com/photo-1610484826967-09c5720778c7?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1610484826967-09c5720778c7?q=80&w=800',
      'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?q=80&w=800',
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?q=80&w=800'
    ],
    basePriceUSD: 1135,
    summary: '달랏의 양대 최고 명문 코스에서 집중적으로 4회(72홀) 라운딩하며, 프랑스 식민지 시절의 고풍스러운 독채 프렌치 빌라에서 럭셔리한 휴식을 즐기는 황제 골프 코스입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '명문 코스 72홀 집중', '프렌치 헤리티지 빌라', '전 일정 프라이빗 케어'],
    itinerary: [
      { day: 1, title: '달랏 도착 & 프렌치 빌라 입실', activities: ['달랏 리엔크엉 공항 VIP 단독 픽업', '헤리티지 프렌치 럭셔리 빌라 체크인', '쑤언흐엉 호수 뷰 카페 애프터눈 티', '저녁 석식'] },
      { day: 2, title: '달랏 팔레스 CC 1차 18홀 라운딩', activities: ['빌라 조식 후 달랏 팔레스 CC 이동', '달랏 팔레스 CC 1차 18홀 라운딩', '클럽하우스 중식 및 빌라 휴식', '온천 스파 & 전신 마사지 90분', '저녁 석식'] },
      { day: 3, title: 'SAM 투옌람 CC 1차 18홀 라운딩', activities: ['빌라 조식 후 SAM 투옌람 CC 이동', 'SAM 투옌람 CC 18홀 라운딩 (호수 전경 코스)', '클럽하우스 중식', '투옌람 호수 전용 보트 유람 및 힐링 산책', '저녁 석식'] },
      { day: 4, title: '달랏 팔레스 CC 2차 18홀 라운딩 & 저녁 석식', activities: ['빌라 조식 후 달랏 팔레스 CC 2차 라운딩', '18홀 라운딩 후 클럽하우스 중식', '달랏 야시장 및 프렌치 베이커리 투어', '저녁 석식'] },
      { day: 5, title: '체크아웃 & 귀국', activities: ['빌라 조식 후 여유로운 체크아웃', '커피 농장 방문 (루왁/위즐 커피 시음)', '공항 샌딩 및 출국'] }
    ],
    options: [
      { id: 'opt-6-1', category: 'golf', name: '달랏 팔레스 2회 + 투옌람 2회 그린피 (총 72홀)', description: '정규 18홀 그린피 4회분 전액', priceUSD: 560, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-6-3', category: 'hotel', name: '고급 독채 프렌치 빌라 숙박 (4박/1인 객실 기준)', description: '전 일정 1인 1실 단독 객실 배정 및 조식 포함, 전용 버틀러 서비스', priceUSD: 400, isDefaultIncluded: true },
      { id: 'opt-6-4', category: 'vehicle', name: '달랏 전용 VIP 리무진 밴 (5일간 / 1일 $100 기준)', description: '전 일정 기사 및 유류비 일체 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-6-guide', category: 'guide', name: '한국어 전문 가이드 전 일정 동행 (5일간 / 1일 기준 $120)', description: '달랏 명문 골프 및 전 일정 맞춤 안내 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: false },
      { id: 'opt-6-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 도착 시 VIP 패스트트랙 초고속 입국 심사', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-6-6', category: 'activity', name: '달랏 천연 온천 & 허브 마사지 (90분)', description: '고급 온천욕 및 전신 아로마 스파 마사지 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-6-5', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false },
      { id: 'opt-6-7', category: 'activity', name: '투옌람 호수 전용 프라이빗 보트 투어', description: '단독 보트 탑승 및 호수 힐링 투어', priceUSD: 40, isDefaultIncluded: false }
    ]
  },
  {
    id: 'pkg-7',
    title: '호치민+달랏 연계 4박 5일 메트로폴리스 & 고원 힐링 3색 골프',
    subtitle: '호치민 롱탄 CC + 달랏 팔레스 CC + SAM 투옌람 CC (국내선 항공 연계)',
    location: '호치민+달랏',
    duration: '4박 5일',
    golfCourses: ['호치민 롱탄 CC (18홀)', '달랏 팔레스 CC (18홀)', 'SAM 투옌람 CC (18홀)'],
    image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1563245372-f21724e3856d?q=80&w=800',
      'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?q=80&w=800',
      'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=800'
    ],
    basePriceUSD: 1285,
    summary: '열정적인 대도시 호치민의 명문 골프장과 시원한 고원 휴양지 달랏의 힐링 골프장을 국내선 항공으로 편리하게 연결한 최고의 복합 패키지입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '호치민 2박 + 달랏 2박', '국내선 항공권 포함', '도심+고원 완벽 조화'],
    itinerary: [
      { day: 1, title: '호치민 도착 & 시티 체크인', activities: ['호치민 떤선녓 공항 픽업', '호치민 1군 고급 호텔 체크인', '저녁 석식', '호치민 시티 야경 감상 및 자유 시간'] },
      { day: 2, title: '호치민 롱탄 CC 18홀 라운딩 & 달랏 항공 이동', activities: ['호텔 조식 후 롱탄 CC 이동', '롱탄 CC 18홀 라운딩 후 샤워 및 중식', '떤선녓 국내선 공항 이동 후 달랏행 항공 탑승 (약 50분 소요)', '달랏 공항 픽업 후 고급 리조트 체크인', '저녁 석식'] },
      { day: 3, title: '달랏 팔레스 CC 18홀 & 시내 투어', activities: ['리조트 조식 후 달랏 팔레스 CC 이동', '달랏 팔레스 CC 18홀 라운딩 (상쾌한 18도 기온)', '클럽하우스 중식', '달랏 사랑의 계곡 및 크레이지 하우스 관광', '저녁 석식 및 전신 마사지 90분'] },
      { day: 4, title: 'SAM 투옌람 CC 18홀 & 힐링 휴식', activities: ['리조트 조식 후 SAM 투옌람 CC 이동', 'SAM 투옌람 CC 18홀 라운딩', '클럽하우스 중식 및 리조트 복귀', '달랏 커피 농장 투어', '저녁 석식'] },
      { day: 5, title: '달랏 체크아웃 & 귀국', activities: ['리조트 조식 후 체크아웃', '달랏 공항 이동 및 호치민 경유 / 인천행 귀국'] }
    ],
    options: [
      { id: 'opt-7-1', category: 'golf', name: '호치민 롱탄 18H + 달랏 팔레스 18H + 투옌람 18H 그린피', description: '3개 명문 골프장 총 54홀 그린피', priceUSD: 470, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-7-3', category: 'etc', name: '호치민-달랏 편도 국내선 항공권 (수하물 20kg+골프백)', description: '베트남항공 국내선 항공권 및 골프백 위탁 수하물', priceUSD: 110, isDefaultIncluded: true },
      { id: 'opt-7-4', category: 'hotel', name: '호치민 고급 호텔 2박 + 달랏 고급 리조트 2박 (1인 객실 기준)', description: '전 일정 1인 1실 단독 객실 & 조식 뷔페 포함', priceUSD: 380, isDefaultIncluded: true },
      { id: 'opt-7-5', category: 'vehicle', name: '호치민 & 달랏 각 지역 단독 전용 리무진 (5일간 / 1일 $100 기준)', description: '공항 픽업/샌딩 + 골프장 + 시내 전용 차량 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-7-6', category: 'guide', name: '지역별 전담 한국어 가이드 (5일간 / 1일 기준 $120)', description: '호치민 및 달랏 현지 가이드 풀케어 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: true },
      { id: 'opt-7-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 도착 시 VIP 패스트트랙 초고속 입국 심사', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-7-spa', category: 'activity', name: 'VIP 전신 힐링 마사지 (90분)', description: '골프 라운딩 피로 회복 프리미엄 스파 케어 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-7-7', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false }
    ]
  },
  {
    id: 'pkg-8',
    title: '호치민 실속 올인클루시브 4박 5일 가성비 3색 골프',
    subtitle: '송베 CC + 동나이 CC + 떤선녓 CC (4성급 중심가 호텔 & 실속 풀패키지)',
    location: '호치민',
    duration: '4박 5일',
    golfCourses: ['송베 CC (18홀)', '동나이 CC (18홀)', '떤선녓 CC (18홀)'],
    image: 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?q=80&w=800',
      'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=800',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?q=80&w=800'
    ],
    basePriceUSD: 775,
    summary: '부담 없는 합리적인 가격에 호치민 인기 골프장 3곳을 알차게 라운딩할 수 있는 실속파 골퍼를 위한 넘버원 가성비 올인클루시브 상품입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '실속 가성비 No.1', '3회 54홀 올포함', '호치민 시내 4성급'],
    itinerary: [
      { day: 1, title: '호치민 도착 & 시내 체크인', activities: ['호치민 공항 픽업 후 4성급 중심가 호텔 체크인', '저녁 석식', '호치민 여행자 거리(부이비엔) 자유 탐방'] },
      { day: 2, title: '송베 CC 18홀 & 마사지', activities: ['호텔 조식 후 송베 CC 이동 (약 40분)', '송베 CC 18홀 라운딩', '클럽하우스 중식 및 시내 복귀', '발 & 전신 마사지 90분', '저녁 석식'] },
      { day: 3, title: '동나이 CC 18홀 호수 코스', activities: ['호텔 조식 후 동나이 CC 출발', '동나이 CC 18홀 라운딩 (아름다운 호수 전경)', '클럽하우스 중식 후 시내 복귀', '벤탄 시장 및 사이공 센터 쇼핑', '저녁 석식'] },
      { day: 4, title: '떤선녓 CC 18홀 & 저녁 석식', activities: ['호텔 조식 후 떤선녓 CC 이동', '떤선녓 CC 18홀 라운딩', '샤워 후 시내 복귀', '저녁 석식', '사이공 스카이덱 야경 감상'] },
      { day: 5, title: '체크아웃 & 귀국', activities: ['호텔 조식 및 체크아웃', '시내 마트 쇼핑 후 공항 샌딩'] }
    ],
    options: [
      { id: 'opt-8-1', category: 'golf', name: '송베 18H + 동나이 18H + 떤선녓 18H 그린피 (총 54홀)', description: '3개 골프장 주중 정규 그린피 일체', priceUSD: 380, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-8-3', category: 'hotel', name: '호치민 시내 4성급 호텔 숙박 (4박/1인 객실 기준)', description: '호텔 조식 뷔페 포함 (1인 1실 단독 중심가 위치)', priceUSD: 220, isDefaultIncluded: true },
      { id: 'opt-8-4', category: 'vehicle', name: '전 일정 단독 전용 차량 (5일간 / 1대 1일 $100 기준)', description: '공항 픽업/샌딩 및 골프장 이동 전용차량 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-8-8', category: 'guide', name: '한국어 가이드 전 일정 동행 (5일간 / 1일 기준 $120)', description: '전 일정 전담 가이드 케어 추가 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: false },
      { id: 'opt-8-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 도착 시 VIP 패스트트랙 초고속 입국 심사', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-8-6', category: 'activity', name: '전신 마사지 (90분)', description: '라운딩 후 개운한 전신 릴랙싱 마사지 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-8-5', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false },
      { id: 'opt-8-7', category: 'hotel', name: '고급 호텔로 업그레이드 (4박)', description: '일반 호텔 대신 1군 고급 호텔 1인실로 업그레이드', priceUSD: 140, isDefaultIncluded: false }
    ]
  },
  {
    id: 'pkg-9',
    title: '붕따우 독채 프라이빗 풀빌라 & VIP 골프 + 씨푸드 풀파티',
    subtitle: '더 블러프 CC + 파라다이스 CC & 최고급 독채 풀빌라 + 통돼지 바베큐',
    location: '붕따우',
    duration: '4박 5일',
    golfCourses: ['더 블러프 호짬 CC (18홀)', '붕따우 파라다이스 CC (36홀)'],
    image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?q=80&w=800',
      'https://images.unsplash.com/photo-1596838132731-3301c3fd4317?q=80&w=800',
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?q=80&w=800'
    ],
    basePriceUSD: 1245,
    summary: '우리 팀만을 위한 대형 프라이빗 독채 풀빌라에서 수영과 BBQ 풀파티를 즐기고, 더 블러프 CC와 파라다이스 CC에서 여유로운 라운딩을 펼치는 동반자/비즈니스 맞춤 최고급 여행입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '단독 독채 풀빌라', '통돼지 바베큐 풀파티', '프라이빗 골프 휴양'],
    itinerary: [
      { day: 1, title: '호치민 도착 & 붕따우 독채 풀빌라 입실', activities: ['호치민 공항 전용 픽업 미팅 후 붕따우로 이동', '붕따우 최고급 프라이빗 독채 풀빌라 체크인 (대형 개인 수영장, 노래방 완비)', '풀빌라 웰컴 풀사이드 파티', '저녁 석식'] },
      { day: 2, title: '더 블러프 호짬 CC 18홀 라운딩', activities: ['풀빌라 조식 후 더 블러프 CC로 이동', '세계 100대 코스 더 블러프 CC 18홀 라운딩', '클럽하우스 중식 및 풀빌라 복귀', '프라이빗 풀빌라 수영 & 자유 휴식', '저녁 석식'] },
      { day: 3, title: '붕따우 파라다이스 CC 1차 18홀 라운딩', activities: ['풀빌라 조식 후 파라다이스 CC 이동', '파라다이스 CC 18홀 라운딩', '중식 후 붕따우 케이블카 및 호마이 파크 관광', '풀빌라 출장 전신 마사지 120분 케어', '저녁 석식'] },
      { day: 4, title: '붕따우 파라다이스 CC 2차 18홀 & 호치민 이동', activities: ['풀빌라 조식 후 파라다이스 CC 2차 18홀 라운딩', '샤워 후 호치민 시내로 이동', '호치민 고급 호텔 체크인 및 쇼핑', '저녁 석식 & 사이공 스카이 라운지'] },
      { day: 5, title: '체크아웃 & 귀국', activities: ['호텔 조식 및 여유로운 오전 휴식 후 체크아웃', '호치민 시내 관광 및 공항 샌딩 (귀국)'] }
    ],
    options: [
      { id: 'opt-9-1', category: 'golf', name: '더 블러프 18H + 파라다이스 36H 그린피 (총 54홀)', description: '3회 54홀 그린피 전액', priceUSD: 480, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-9-3', category: 'hotel', name: '럭셔리 독채 프라이빗 풀빌라 3박 + 호치민 1박 (1인 객실 기준)', description: '개인 수영장, 침실 4~5개 독채 각자 1인 1실 단독 사용 (조식 포함)', priceUSD: 440, isDefaultIncluded: true },
      { id: 'opt-9-4', category: 'vehicle', name: '전 일정 단독 전용 VIP 리무진 밴 (5일간 / 1일 $100 기준)', description: '호치민-붕따우 왕복 및 전 일정 전용 기사 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-9-7', category: 'guide', name: '한국어 VIP 가이드 전 일정 풀케어 (5일간 / 1일 기준 $120)', description: '골프 체크인 및 풀빌라 일정 지원 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: true },
      { id: 'opt-9-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 도착 시 VIP 패스트트랙 초고속 입국 심사', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-9-6', category: 'activity', name: '풀빌라 출장 VIP 전신 마사지 (120분)', description: '풀빌라에서 편안하게 받는 프라이빗 출장 스파 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-9-5', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false }
    ]
  },
  {
    id: 'pkg-10',
    title: '달랏+붕따우 알프스 & 오션 4박 5일 산과 바다 3색 골프',
    subtitle: '달랏 팔레스 CC + SAM 투옌람 CC + 붕따우 더 블러프 CC (고원과 해변의 만남)',
    location: '달랏+붕따우',
    duration: '4박 5일',
    golfCourses: ['달랏 팔레스 CC (18홀)', 'SAM 투옌람 CC (18홀)', '더 블러프 호짬 CC (18홀)'],
    image: 'https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?q=80&w=800',
    detailImages: [
      'https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?q=80&w=800',
      'https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?q=80&w=800',
      'https://images.unsplash.com/photo-1593111774240-d529f12cf4bb?q=80&w=800'
    ],
    basePriceUSD: 1255,
    summary: '해발 1,500m 시원한 달랏 고원에서 2일간 상쾌한 힐링 골프를 즐기고, 붕따우 해변으로 내려와 세계 100대 더 블러프 CC에서 남중국해 바다를 가르는 이색 하이브리드 투어입니다.',
    highlightBadges: ['4박 5일', '1인 1실 숙박', '달랏 2박 + 붕따우 2박', '산과 바다 3색 골프', '국내 최고 이색 코스'],
    itinerary: [
      { day: 1, title: '달랏 도착 & 고원 힐링 체크인', activities: ['달랏 공항 픽업 미팅 후 고급 리조트 체크인', '달랏 쑤언흐엉 호수 산책 및 힐링 티타임', '저녁 석식', '달랏 야시장 투어'] },
      { day: 2, title: '달랏 팔레스 CC 18홀 & SAM 투옌람 뷰', activities: ['리조트 조식 후 달랏 팔레스 CC 18홀 라운딩', '클럽하우스 중식 및 달랏 주요 명소 관광', '달랏 힐링 허브 스파 (90분)', '저녁 석식'] },
      { day: 3, title: 'SAM 투옌람 CC 18홀 & 붕따우 해변 이동', activities: ['리조트 조식 후 SAM 투옌람 CC 18홀 라운딩', '클럽하우스 중식 후 붕따우 호짬 리조트로 전용 차량 이동', '고급 더 그랜드 호짬 리조트 체크인', '저녁 석식 & 카지노'] },
      { day: 4, title: '더 블러프 호짬 CC 18홀 & 오션 나이트', activities: ['리조트 조식 후 더 블러프 CC 18홀 라운딩 (바다 조망 링크스 코스)', '인피니티 레스토랑 중식 및 해변 수영', '저녁 석식'] },
      { day: 5, title: '체크아웃 & 호치민 공항 샌딩', activities: ['리조트 조식 후 체크아웃', '호치민 시내로 이동 후 쇼핑', '떤선녓 공항 샌딩 및 출국'] }
    ],
    options: [
      { id: 'opt-10-1', category: 'golf', name: '달랏 팔레스 18H + SAM 투옌람 18H + 더 블러프 18H 그린피', description: '고원 2회 + 해변 1회 총 54홀 정규 그린피', priceUSD: 510, isDefaultIncluded: true, isRequired: true },
      { id: 'opt-10-3', category: 'hotel', name: '달랏 고급 리조트 2박 + 붕따우 호짬 리조트 2박 (1인 객실 기준)', description: '전 일정 고급 호텔/리조트 1인 1실 조식 포함 숙박', priceUSD: 420, isDefaultIncluded: true },
      { id: 'opt-10-4', category: 'vehicle', name: '전 일정 단독 전용 VIP 리무진 밴 (달랏-붕따우 이동 포함 / 5일간 1일 $100 기준)', description: '전용 기사, 유류비, 통행료 일체 (7인승 1대 1일 $100 × 5일 = $500, 4인 기준 1인 $125)', priceUSD: 125, isDefaultIncluded: true },
      { id: 'opt-10-5', category: 'guide', name: '한국어 전문 가이드 전 일정 동행 (5일간 / 1일 기준 $120)', description: '골프 및 지역 이동 풀케어 (가이드 1일 $120 × 5일 = $600, 4인 기준 1인 $150)', priceUSD: 150, isDefaultIncluded: true },
      { id: 'opt-10-fasttrack', category: 'etc', name: '공항 VIP 패스트 트랙 (Fast Track / 1인당 $60)', description: '공항 도착 시 VIP 패스트트랙 초고속 입국 심사', priceUSD: 60, isDefaultIncluded: false },
      { id: 'opt-10-7', category: 'activity', name: '달랏 고원 스파 & 붕따우 마사지 (90분)', description: '달랏 + 붕따우 힐링 마사지 (기본 선택 포함)', priceUSD: 50, isDefaultIncluded: true },
      { id: 'opt-10-6', category: 'meal', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', description: '1인 1일 $50 × 4일 = 총 $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', priceUSD: 200, isDefaultIncluded: false }
    ]
  }
];

export const INITIAL_MASTER_OPTION_POOL: MasterOptionPool = {
  diyRegions: [
    { id: 'reg-hcm', name: '호치민', subtitle: '명문 36홀 & 도심 나이트라이프', icon: '🏙️', image: '/images/products/hcm-tour-city.jpg', baseFeeUSD: 0 },
    { id: 'reg-vt', name: '붕따우', subtitle: '오션뷰 링크스 & 해변 휴양', icon: '🌊', image: '/images/products/vungtau-tour-beach.jpg', baseFeeUSD: 0 },
    { id: 'reg-mn', name: '무이네', subtitle: '사막 투어 & 해안 리조트 골프', icon: '🏜️', image: '/images/products/muine-tour-dunes.jpg', baseFeeUSD: 0 },
    { id: 'reg-nt', name: '나트랑', subtitle: '에메랄드 바다 & 섬 리조트', icon: '🏝️', image: '/images/products/nhatrang-tour-bay.jpg', baseFeeUSD: 0 },
    { id: 'reg-dl', name: '달랏', subtitle: '해발 1,500m 고원 힐링 투어', icon: '🌲', image: '/images/products/dalat-tour-garden.jpg', baseFeeUSD: 0 },
  ],

  golfCourses: [
    // Ho Chi Minh
    { id: 'gc-hcm-1', name: '떤선녓 CC (18홀)', location: '호치민', holes: 18, priceUSD: 155, priceDeltaUSD: 0, description: '호치민 시내 20분 거리, 최상급 관리와 야간 라운딩 시설을 갖춘 최고 인기 36홀 명문 코스', badge: '인기 1위' },
    { id: 'gc-hcm-2', name: '롱탄 CC (18홀)', location: '호치민', holes: 18, priceUSD: 155, priceDeltaUSD: 0, description: '아시아 최고 경관을 자랑하는 36홀 챔피언십 힐 & 레이크 코스, 아름다운 조경과 완벽한 잔디', badge: '베스트 뷰' },
    { id: 'gc-hcm-3', name: '트윈도브스 CC (18홀)', location: '호치민', holes: 18, priceUSD: 170, priceDeltaUSD: 15, description: 'KLPGA 정규 투어 개최 멤버십 명문 코스, 까다롭고 도전적인 그린과 최고급 클럽하우스', badge: 'KLPGA 대회 코스' },
    { id: 'gc-hcm-4', name: '송베 CC (18홀)', location: '호치민', holes: 18, priceUSD: 145, priceDeltaUSD: -10, description: '베트남 최초 국제 챔피언십 인증 코스, 자연 야자수와 사막/로터스 코스의 환상적 조화', badge: '전통 명문' },
    { id: 'gc-hcm-5', name: '태광 정산 CC (18홀)', location: '호치민', holes: 18, priceUSD: 170, priceDeltaUSD: 15, description: '전용 스피드보트로 동나이강을 건너 진입하는 이색 럭셔리 아일랜드 골프 코스', badge: '스피드보트 이색체험' },
    { id: 'gc-hcm-6', name: '베트남 G.C (18홀)', location: '호치민', holes: 18, priceUSD: 140, priceDeltaUSD: -15, description: '호치민 시내 중심 30분 거리, 동코스 & 서코스 36홀 정통 챔피언십 회원제 코스', badge: '정통 36홀' },
    { id: 'gc-hcm-7', name: '동나이 CC (18홀)', location: '호치민', holes: 18, priceUSD: 135, priceDeltaUSD: -20, description: '자연 호수를 끼고 도는 27홀의 시원하고 여유로운 가성비 힐링 코스', badge: '가성비 추천' },
    { id: 'gc-hcm-8', name: '로얄 아일랜드 CC (18홀)', location: '호치민', holes: 18, priceUSD: 145, priceDeltaUSD: -10, description: '동나이 강변 쾌적한 18홀 정규 코스, 평탄하고 편안한 페어웨이', badge: '강변 코스' },

    // Vung Tau
    { id: 'gc-vt-1', name: '더 블러프 호짬 스트립 CC (18홀)', location: '붕따우', holes: 18, priceUSD: 205, priceDeltaUSD: 50, description: '그렉 노먼 설계 세계 100대 오션뷰 링크스 코스, 남중국해 파도와 해풍을 마주하는 최고 명문', badge: '세계 100대 명문' },
    { id: 'gc-vt-2', name: '붕따우 파라다이스 CC (18홀)', location: '붕따우', holes: 18, priceUSD: 125, priceDeltaUSD: -30, description: '남중국해 바다와 울창한 해변 소나무 숲이 어우러진 시원한 27홀 씨사이드 코스', badge: '해변 링크스' },
    { id: 'gc-vt-3', name: '쩌우득 CC (18홀)', location: '붕따우', holes: 18, priceUSD: 115, priceDeltaUSD: -40, description: '넓은 페어웨이와 현대적 시설을 갖춘 붕따우 인근 실속 골프 코스', badge: '신규 코스' },

    // Mui Ne
    { id: 'gc-mn-1', name: '씨링크스 골프 & 컨트리 클럽 (18홀)', location: '무이네', holes: 18, priceUSD: 150, priceDeltaUSD: 0, description: '아시아 최고 수준 오션뷰 모래언덕 링크스 코스, 모든 홀에서 무이네 바다가 내려다보이는 절경', badge: '오션뷰 명문' },
    { id: 'gc-mn-2', name: '노바월드 판티엣 PGA 오션 코스 (18홀)', location: '무이네', holes: 18, priceUSD: 165, priceDeltaUSD: 15, description: '그렉 노먼 설계 PGA 공식 인증 국제 토너먼트 규격 챔피언십 코스', badge: 'PGA 인증' },

    // Nha Trang
    { id: 'gc-nt-1', name: '빈펄 골프 나트랑 CC (18홀)', location: '나트랑', holes: 18, priceUSD: 175, priceDeltaUSD: 20, description: '혼쩨섬 프라이빗 아일랜드 내 위치한 에메랄드빛 바다 조망 아일랜드 명문 코스', badge: '아일랜드 명문' },
    { id: 'gc-nt-2', name: 'KN 골프 링크스 깜란 CC (18홀)', location: '나트랑', holes: 18, priceUSD: 170, priceDeltaUSD: 15, description: '그렉 노먼 설계 아시아 베스트 뉴 코스, 백사장 해안선을 따라 펼쳐지는 정통 링크스', badge: '링크스 명작' },
    { id: 'gc-nt-3', name: '다이아몬드 베이 골프 & 빌라 (18홀)', location: '나트랑', holes: 18, priceUSD: 145, priceDeltaUSD: -10, description: '산과 바다가 어우러진 다이나믹한 18홀 리조트 코스, 쾌적한 라운딩 환경', badge: '리조트 골프' },

    // Da Lat
    { id: 'gc-dl-1', name: '달랏 팔레스 헤리티지 CC (18홀)', location: '달랏', holes: 18, priceUSD: 165, priceDeltaUSD: 10, description: '1922년 개장한 베트남 최고(最古) 황제의 골프장, 고풍스러운 소나무 숲과 쑤언흐엉 호수 전망', badge: '1922년 황제 코스' },
    { id: 'gc-dl-2', name: 'SAM 투옌람 CC (18홀)', location: '달랏', holes: 18, priceUSD: 155, priceDeltaUSD: 0, description: '투옌람 호수 계곡과 울창한 고원 소나무 숲에 둘러싸인 천혜의 힐링 챔피언십 코스', badge: '호수 전경 힐링' },
    { id: 'gc-dl-3', name: '더 달랏 1200 CC (18홀)', location: '달랏', holes: 18, priceUSD: 165, priceDeltaUSD: 10, description: '해발 1,200m에 위치하여 한여름에도 시원한 바람이 부는 아시안투어 대회 개최 코스', badge: '해발 1200m 고원' },
  ],

  tourOptions: [
    { id: 'tour-free', name: '자유 여행 (내 맘대로 자유 일정)', location: '전체', priceUSD: 0, description: '패키지 투어 없이 전용 차량·숙박·옵션만 조합해 내 맘대로 자유롭게 여행합니다.', badge: '자유 일정', isFreeTravel: true },
    { id: 'tour-hcm-1', name: '호치민 시티 랜드마크 & 메콩델타 VIP 투어', location: '호치민', priceUSD: 85, description: '통일궁·노트르담·중앙우체국 핵심 시내 관광과 메콩강 프라이빗 크루즈 체험', badge: '호치민 인기' },
    { id: 'tour-hcm-2', name: '구찌터널 역사 탐방 & 사이공 디너 크루즈', location: '호치민', priceUSD: 95, description: '역사적인 구찌터널 오전 투어 후 저녁 사이공강 야경 선상 디너 크루즈', badge: '야경 디너' },
    { id: 'tour-vt-1', name: '붕따우 거대 예수상 & 해안 케이블카 웰빙 투어', location: '붕따우', priceUSD: 80, description: '남중국해 절경을 한눈에 담는 예수상, 호마이 파크 케이블카 및 씨푸드 미식 코스', badge: '붕따우 필수' },
    { id: 'tour-mn-1', name: '무이네 선라이즈 지프 사막 투어 (화이트&레드샌듄)', location: '무이네', priceUSD: 75, description: '전용 지프를 타고 달리는 이국적인 사막 투어 & 요정의 샘, 피싱 빌리지 감상', badge: '지프 투어' },
    { id: 'tour-mn-2', name: '무이네 RD 와인 캐슬 시음 & 해변 힐링 투어', location: '무이네', priceUSD: 65, description: '유럽식 와인 캐슬 투어 및 해안 절벽 카페·씨푸드 레스토랑 코스', badge: '힐링 코스' },
    { id: 'tour-nt-1', name: '나트랑 아일랜드 호핑 VIP 요트 스노클링', location: '나트랑', priceUSD: 95, description: '에메랄드빛 나트랑 바다 스노클링 & 선상 씨푸드 BBQ 파티 프라이빗 요트 투어', badge: '해양 액티비티' },
    { id: 'tour-nt-2', name: '빈원더스 테마파크 & 나트랑 시내 랜드마크 투어', location: '나트랑', priceUSD: 85, description: '혼쩨섬 케이블카 빈원더스 종일 입장 및 포나가르 사원·담시장 핵심 시내 투어', badge: '가족 추천' },
    { id: 'tour-dl-1', name: '달랏 다딴라 알파인코스터 & 랑비앙 지프 투어', location: '달랏', priceUSD: 85, description: '고원 숲속 짜릿한 알파인 코스터, 랑비앙 정상 지프 등반 및 크레이지 하우스 관람', badge: '달랏 시그니처' },
    { id: 'tour-dl-2', name: '달랏 클레이 터널 & 야시장 커피 투어', location: '달랏', priceUSD: 70, description: '포토존 클레이 터널과 아라비카 고원 커피 농장, 달랏 밤도깨비 야시장 탐방', badge: '감성 투어' },
  ],

  accommodationTiers: [
    { id: 'hotel_5star', name: '고급 호텔', pricePerNightUSD: 90, description: '시내 중심, 조식 뷔페, 수영장 완비', icon: '⭐', badge: '1인 1실 기준' },
    { id: 'pool_villa', name: '럭셔리 프라이빗 풀빌라', pricePerNightUSD: 110, description: '단독 수영장, 바베큐 파티 가능', icon: '🏊', badge: '프라이빗 독채' },
    { id: 'hotel_4star', name: '4성급 실속 호텔', pricePerNightUSD: 60, description: '가성비 뛰어난 중심가 호텔', icon: '🏢', badge: '가성비 추천' },
    { id: 'resort', name: '골프&비치 리조트', pricePerNightUSD: 100, description: '해변/골프장 인접 최고급 휴양', icon: '🏖️', badge: '프리미엄 휴양' },
  ],

  accommodations: [
    // Ho Chi Minh
    { id: 'acc-hcm-1', name: '호치민 1군 고급 호텔 (카라벨/르메르디앙 급, 1인 객실 기준)', location: '호치민', type: 'hotel_5star', priceDeltaUSD: 0, description: '호치민 중심가 1군 고급 호텔, 1인 1실 단독 사용, 조식 뷔페 및 수영장/사우나 무료 이용', badge: '고급 호텔 1인실' },
    { id: 'acc-hcm-2', name: '단독 럭셔리 프라이빗 풀빌라 (전용 수영장 4~5베드룸, 1인 1실 배정)', location: '호치민', type: 'pool_villa', priceDeltaUSD: 60, description: '개인 전용 수영장, 바베큐 시설, 거실/주방 전체 단독 대여 (1인 1실 배정)', badge: '독채 풀빌라' },
    { id: 'acc-hcm-3', name: '호텔 프리미엄 스위트룸 (Suite) 단독 업그레이드', location: '호치민', type: 'hotel_5star', priceDeltaUSD: 180, description: '4박 전 일정 최상급 럭셔리 이그제큐티브 스위트 객실로 룸 업그레이드', badge: '스위트룸' },
    { id: 'acc-hcm-4', name: '호치민 1군 4성급 중심가 가성비 호텔 (알라곤/리버티 급, 1인 객실 기준)', location: '호치민', type: 'hotel_4star', priceDeltaUSD: -50, description: '가성비 뛰어난 1군 중심가 4성급 부티크 호텔 1인실, 시내 관광 및 야경 도보 이동', badge: '실속 4성급' },

    // Vung Tau
    { id: 'acc-vt-1', name: '고급 더 그랜드 호짬 카지노 & 리조트 (디럭스 오션뷰, 1인 객실 기준)', location: '붕따우', type: 'resort', priceDeltaUSD: 0, description: '오션뷰 인피니티 풀 및 카지노 복합 고급 리조트 1인실, 전 일정 최고급 조식 뷔페', badge: '고급 카지노' },
    { id: 'acc-vt-2', name: '붕따우 비치 프라이빗 단독 풀빌라 (개인 수영장 독채, 1인 1실)', location: '붕따우', type: 'pool_villa', priceDeltaUSD: 50, description: '해변 인접 전용 수영장 단독 풀빌라 1인 1실 사용 & 야외 풀사이드 바베큐 가능', badge: '오션뷰 풀빌라' },
    { id: 'acc-vt-3', name: '붕따우 4성급 비치 프론트 호텔 (1인 객실 기준)', location: '붕따우', type: 'hotel_4star', priceDeltaUSD: -40, description: '해변 도로 위치 가성비 오션뷰 4성 호텔 1인실, 야시장 및 해변 도보 5분', badge: '실속 4성급' },

    // Mui Ne / Nha Trang
    { id: 'acc-mn-1', name: '무이네 아난타라 / 센타라 미라지 비치 리조트 (1인 객실 기준)', location: '무이네', type: 'resort', priceDeltaUSD: 0, description: '무이네 프라이빗 비치와 인피니티 풀을 품은 특급 오션 리조트 1인 1실', badge: '비치 리조트' },
    { id: 'acc-nt-1', name: '나트랑 빈펄 / 아미아나 프라이빗 풀빌라 & 리조트 (1인 객실 기준)', location: '나트랑', type: 'resort', priceDeltaUSD: 20, description: '에메랄드 해변을 조망하는 나트랑 대표 고급 오션 리조트 1인 1실', badge: '오션 럭셔리' },

    // Da Lat
    { id: 'acc-dl-1', name: '달랏 고급 프랑스풍 헤리티지 리조트 (아나만다라 빌라 급, 1인 객실 기준)', location: '달랏', type: 'resort', priceDeltaUSD: 0, description: '소나무 숲속 고풍스러운 프렌치 콜로니얼 빌라 리조트 1인실, 최고급 힐링 휴양', badge: '고급 헤리티지' },
    { id: 'acc-dl-2', name: '달랏 프라이빗 독채 럭셔리 빌라 (전용 정원 & 벽난로, 1인 1실)', location: '달랏', type: 'pool_villa', priceDeltaUSD: 60, description: '가족/팀 전용 프라이빗 정원과 벽난로가 구비된 프랑스풍 독채 빌라 1인실 배정', badge: '프라이빗 독채' },
    { id: 'acc-dl-3', name: '달랏 4성급 중심가 시티 호텔 (호텔 콜린 급, 1인 객실 기준)', location: '달랏', type: 'hotel_4star', priceDeltaUSD: -40, description: '달랏 야시장 인접 도보 이동 가능한 최신 중심가 4성급 호텔 1인실', badge: '중심가 4성급' },
  ],

  vehicles: [
    { id: 'veh-4', shortName: '7인승', name: '7인승 프리미엄 SUV / 밴', pricePerDayUSD: 18, priceDeltaUSD: -35, description: '소수 인원(2~3인)의 빠르고 안락한 이동 최적화', icon: '🚗', badge: '소수 정예' },
    { id: 'veh-1', shortName: '9인승', name: '9인승 VIP 리무진 밴', pricePerDayUSD: 25, priceDeltaUSD: 0, description: '최고급 가죽 리클라이너 좌석, 전용 기사/유류비 일체', icon: '👑', badge: '인기 1위' },
    { id: 'veh-2', shortName: '16인승', name: '16인승 대용량 전용 밴', pricePerDayUSD: 20, priceDeltaUSD: -25, description: '여유로운 실내와 골프백 대량 적재 가능한 단체 밴', icon: '🚐', badge: '단체 실속' },
    { id: 'veh-3', shortName: '26인승', name: '26인승 대형 리무진 버스', pricePerDayUSD: 35, priceDeltaUSD: 50, description: '대규모 단체 골퍼/관광을 위한 최고급 대형 리무진 버스', icon: '🚌', badge: '대형 단체용' },
  ],

  extraServices: [
    { id: 'guide', name: '가이드', priceUSD: 30, pricingUnit: 'per_day', description: '한국어 전문 가이드 전 일정 동행 올케어 (1일 $30 · 팀 기준)', icon: '👨‍💼', badge: '전 일정 통역', defaultSelected: true },
    { id: 'fasttrack', name: '패스트 트랙', priceUSD: 60, pricingUnit: 'per_person', description: '공항 VIP 전용 입국 심사 초고속 패스 (1인 $60)', icon: '🛫', badge: 'VIP 의전', defaultSelected: false },
    { id: 'massage', name: '마사지', priceUSD: 50, pricingUnit: 'per_person', description: '피로 회복 VIP 전신 힐링 마사지 90분 (1인 $50)', icon: '💆', badge: '힐링 스파', defaultSelected: true },
  ],

  dinnerOptions: [
    // 호치민 (6개)
    { id: 'hcm-1', location: '호치민', name: '현지식 코스요리', priceUSD: 35, description: '깔끔한 로컬 다이닝에서 즐기는 베트남 정통 멀티코스', badge: '인기' },
    { id: 'hcm-2', location: '호치민', name: '한식 정찬', priceUSD: 38, description: '시내 인기 한식당의 숯불 고기구이·찌개·정갈한 한상 차림', badge: '' },
    { id: 'hcm-3', location: '호치민', name: '선상 디너 크루즈', priceUSD: 65, description: '사이공강 야경을 감상하며 즐기는 로맨틱 디너 & 라이브 공연', badge: '야경 추천' },
    { id: 'hcm-4', location: '호치민', name: '해산물 BBQ', priceUSD: 55, description: '신선한 랍스터·타이거새우·가리비 숯불 해산물 만찬', badge: '' },
    { id: 'hcm-5', location: '호치민', name: '베트남 가정식', priceUSD: 28, description: '분짜·반쎄오·모닝글로리 등 정갈한 베트남 홈스타일 만찬', badge: '' },
    { id: 'hcm-6', location: '호치민', name: '스테이크 & 와인', priceUSD: 75, description: '1군 루프탑/프라이빗 다이닝 프라임 스테이크 & 와인 페어링', badge: 'VIP' },

    // 붕따우 (6개)
    { id: 'vt-1', location: '붕따우', name: '오션뷰 랍스터 해산물 만찬', priceUSD: 60, description: '붕따우 앞바다 직송 활어회·랍스터·조개구이 풀코스', badge: '대표 특선' },
    { id: 'vt-2', location: '붕따우', name: '현지식 코스요리', priceUSD: 32, description: '바다 내음 가득한 남부 해안식 정통 베트남 코스', badge: '' },
    { id: 'vt-3', location: '붕따우', name: '한식 정찬 (고기구이 & 찌개)', priceUSD: 35, description: '라운딩 후 든든하게 즐기는 한국인 맞춤 한식 정찬', badge: '' },
    { id: 'vt-4', location: '붕따우', name: '해변 야외 BBQ 그릴', priceUSD: 50, description: '시원한 바닷바람과 함께 즐기는 육해공 숯불 BBQ', badge: '인기' },
    { id: 'vt-5', location: '붕따우', name: '붕따우 반콧 & 베트남 가정식', priceUSD: 25, description: '붕따우 명물 반콧과 정갈한 남부 로컬 가정식 한상', badge: '' },
    { id: 'vt-6', location: '붕따우', name: '스테이크 & 와인', priceUSD: 68, description: '럭셔리 리조트/오션 라운지 최상급 스테이크 디너', badge: 'VIP' },

    // 무이네 (6개)
    { id: 'mn-1', location: '무이네', name: '보케 거리 활해산물 BBQ', priceUSD: 48, description: '해변 바로 앞에서 즐기는 랍스터·가리비·새우 버터구이', badge: '무이네 필수' },
    { id: 'mn-2', location: '무이네', name: '리조트 선셋 디너 코스', priceUSD: 55, description: '붉은 석양과 야자수를 배경으로 즐기는 럭셔리 리조트 코스', badge: '인기' },
    { id: 'mn-3', location: '무이네', name: '현지식 씨푸드 & 해물 전골', priceUSD: 35, description: '매콤달콤 베트남식 해산물 전골(러우)과 로컬 특선 요리', badge: '' },
    { id: 'mn-4', location: '무이네', name: '한식 정찬', priceUSD: 38, description: '사막 투어·라운딩 후 원기 회복 한식 숯불구이 정찬', badge: '' },
    { id: 'mn-5', location: '무이네', name: '베트남 남부 가정식', priceUSD: 26, description: '무이네 특산 느억맘 소스를 곁들인 정통 로컬 가정식', badge: '' },
    { id: 'mn-6', location: '무이네', name: '비치프론트 스테이크 & 와인', priceUSD: 68, description: '파도 소리와 함께하는 프라이빗 해변 스테이크 코스', badge: 'VIP' },

    // 나트랑 (6개)
    { id: 'nt-1', location: '나트랑', name: '활랍스터 & 씨푸드 특선', priceUSD: 62, description: '신선한 랍스터와 다채로운 해산물을 즐기는 프리미엄 만찬', badge: '시그니처' },
    { id: 'nt-2', location: '나트랑', name: '해변 루프탑 스테이크 & 와인', priceUSD: 70, description: '나트랑 비치 파노라마 뷰와 함께하는 파인 다이닝', badge: 'VIP' },
    { id: 'nt-3', location: '나트랑', name: '현지식 코스요리 (넴느엉)', priceUSD: 32, description: '나트랑 명물 넴느엉과 정갈한 중부 베트남 코스요리', badge: '' },
    { id: 'nt-4', location: '나트랑', name: '한식 프리미엄 정찬', priceUSD: 38, description: '시내 인기 한식당의 푸짐한 고기구이 & 한식 반상', badge: '' },
    { id: 'nt-5', location: '나트랑', name: '해산물 숯불 BBQ & 핫팟', priceUSD: 48, description: '신선한 오징어·새우·생선 구이 및 해물 샤브 전골', badge: '인기' },
    { id: 'nt-6', location: '나트랑', name: '베트남 정통 가정식', priceUSD: 26, description: '부담 없이 즐기는 깔끔하고 건강한 베트남 로컬 한상', badge: '' },

    // 달랏 (6개)
    { id: 'dl-1', location: '달랏', name: '고원 숯불 BBQ & 야키니쿠', priceUSD: 52, description: '선선한 고원 날씨에 어울리는 프리미엄 숯불 고기 구이', badge: '달랏 추천' },
    { id: 'dl-2', location: '달랏', name: '달랏 러우(전골) & 산채 코스', priceUSD: 36, description: '청정 고산 채소·버섯을 듬뿍 넣은 따뜻한 베트남 샤브 전골', badge: '인기' },
    { id: 'dl-3', location: '달랏', name: '프렌치 빌라 스테이크 & 와인', priceUSD: 68, description: '고풍스러운 프랑스풍 저택 레스토랑 스테이크 & 달랏 와인', badge: '로맨틱' },
    { id: 'dl-4', location: '달랏', name: '현지식 고원 코스요리', priceUSD: 32, description: '달랏 청정 농산물로 만든 깔끔한 로컬 다이닝 코스', badge: '' },
    { id: 'dl-5', location: '달랏', name: '한식 정찬 (불고기 & 찌개)', priceUSD: 38, description: '쌀쌀한 달랏 저녁에 딱 맞는 따끈한 한식 정찬', badge: '' },
    { id: 'dl-6', location: '달랏', name: '베트남 고원 가정식', priceUSD: 28, description: '달랏 로컬 감성과 정갈한 가정식을 결합한 저녁 한상', badge: '' },
  ],

  guides: [
    { id: 'gui-1', name: '베테랑 한국어 가이드 전 일정 동행 (5일간 / 1일 기준 $120)', priceDeltaUSD: 0, description: '골프장 체크인/티타임 조율, 시내 관광 및 맛집/야경 전담 밀착 케어 (가이드 1일 $120 × 여행 일수 · 인원수 무관 팀 기준)', badge: '1일 $120' },
    { id: 'gui-2', name: 'VIP 비즈니스 의전 전문 가이드 (동시통역 가능 / 1일 기준 $150)', priceDeltaUSD: 30, description: '전문 비즈니스 통역 및 VIP 단독 의전, 만찬 미팅 케어 (가이드 1일 $150 × 여행 일수 · 인원수 무관 팀 기준)', badge: 'VIP 통역' },
    { id: 'gui-3', name: '가이드 미포함 (전용 차량 기사만 배정)', priceDeltaUSD: -150, description: '가이드 없이 기사만 배정되어 일행끼리 자유롭게 골프와 일정을 즐기는 코스', badge: '가이드 제외' },
  ],

  meals: [
    { id: 'meal-1', name: '전 일정 저녁 석식 포함 (석식 4회 / 1일 $50)', priceDeltaUSD: 0, description: '1인 1일 $50 × 4일 = $200 / 전 일정 저녁 석식 (현지 사정과 일정에 따라 메뉴·식당 유동적 운영)', badge: '저녁 석식' },
    { id: 'meal-2', name: '로컬 미식 저녁 석식 코스 (석식 4회 / 1일 $25)', priceDeltaUSD: -100, description: '1인 1일 $25 × 4일 = $100 / 전 일정 현지식 위주 저녁 석식 (현지 사정에 따라 메뉴 유동적 운영)', badge: '저녁 석식' },
    { id: 'meal-3', name: '자유 식사 (미포함 / 골프장 클럽하우스 및 시내 개별 결제)', priceDeltaUSD: -200, description: '식사비 미포함 ($0)으로 원하는 식당을 직접 방문하여 자유롭게 결제', badge: '자유 식사' },
  ]
};
