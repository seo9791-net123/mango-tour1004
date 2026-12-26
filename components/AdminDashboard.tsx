
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { User, Product, ProductCostBreakdownItem, PageContent, MenuItem, VideoItem, CommunityPost, PopupNotification, RecommendedDiscountPopup, NoticeItem, PageSection, PageSlide, CustomTripPackage, PackageOptionItem, MasterOptionPool, QuotationVisibilitySettings } from '../types';
import { 
  INITIAL_PRODUCTS, 
  INITIAL_VIDEOS, 
  INITIAL_POSTS, 
  HERO_IMAGES, 
  SUB_MENU_ITEMS, 
  INITIAL_PAGE_CONTENTS,
  INITIAL_POPUP,
  INITIAL_RECOMMENDED_DISCOUNT_POPUP,
  INITIAL_NOTICES,
  INITIAL_CUSTOM_PACKAGES,
  INITIAL_MASTER_OPTION_POOL,
  VERIFIED_IMAGE_PRESETS 
} from '../constants';
import { driveService } from '../services/googleDriveService';
import { fetchGoogleSheetData } from '../services/googleSheetService';
import { uploadFile, setCloudinaryConfig, uploadEditorImageToSupabaseStorage } from '../services/uploadService';
import { supabaseService, VisitorStats, getKstDateString } from '../services/supabaseService';
import { isSupabaseConfigured, updateSupabaseCredentials, getAdminSessionToken, ADMIN_TOKEN_UPDATED_EVENT } from '../services/supabaseClient';
import { compressImage, getFreshImageUrl, withImageVersion, isImageIconUrl } from '../utils/imageUtils';
import BackButton from './BackButton';
import { appAlert, appConfirm, appPrompt } from '../services/dialogService';
import { getTravelDays, getServiceDays, getItemPricingType, calculateCostItemTotal } from '../utils/costBreakdownUtils';
import RecommendedDiscountModal, { RecommendedDiscountCard } from './RecommendedDiscountModal';
import { WelcomePopupCard } from './WelcomePopupModal';
import AdminProductEditorModal from './AdminProductEditorModal';
import AdminVisitorLogsPage from './AdminVisitorLogsPage';
import AdminAnalyticsTab from './AdminAnalyticsTab';
import RichTextEditor from './RichTextEditor';
import { stripHtmlToPlainText } from '../utils/richTextUtils';

interface Props {
  users: User[];
  onUpdateUsers?: (users: User[]) => void;
  onRefreshUsers?: () => Promise<User[] | null>;
  heroImages: string[];
  setHeroImages: (
    images: string[],
    options?: { immediate?: boolean }
  ) => Promise<{ success: boolean; localSaved?: boolean; cloudSynced?: boolean; skipped?: boolean; errorMessage?: string } | void> | void;
  menuItems: MenuItem[];
  setMenuItems: (items: MenuItem[]) => void;
  products: Product[];
  setProducts: (products: Product[]) => void;
  onSaveProduct?: (product: Product) => Promise<void>;
  customPackages?: CustomTripPackage[];
  setCustomPackages?: (packages: CustomTripPackage[]) => void;
  masterOptionPool?: MasterOptionPool;
  setMasterOptionPool?: (pool: MasterOptionPool) => void;
  pageContents: Record<string, PageContent>;
  setPageContents: (contents: Record<string, PageContent>) => void;
  videos: VideoItem[];
  setVideos: (videos: VideoItem[]) => void;
  posts: CommunityPost[];
  setPosts: (posts: CommunityPost[]) => void;
  popup: PopupNotification;
  setPopup: (
    popup: PopupNotification,
    options?: { immediate?: boolean }
  ) => Promise<{ success: boolean; localSaved?: boolean; cloudSynced?: boolean; skipped?: boolean; errorMessage?: string } | void> | void;
  recommendedDiscountPopup?: RecommendedDiscountPopup;
  setRecommendedDiscountPopup?: (popup: RecommendedDiscountPopup) => void;
  notices?: NoticeItem[];
  setNotices?: (notices: NoticeItem[]) => void;
  quotationSettings?: QuotationVisibilitySettings;
  setQuotationSettings?: (settings: QuotationVisibilitySettings) => void;
  adminShowDetailedCosts?: boolean;
  setAdminShowDetailedCosts?: (show: boolean) => void;
  cloudSyncStatus?: {
    state: 'idle' | 'saving' | 'synced' | 'error';
    lastSyncedAt?: string;
    errorMessage?: string;
  };
  onFlushCloudSync?: () => Promise<{ success: boolean; message?: string }>;
  onRequestAdminReauth?: () => void;
  setCurrentPage: (page: 'home' | 'admin' | 'category') => void;
}

const AdminDashboard: React.FC<Props> = ({
  users,
  onUpdateUsers,
  onRefreshUsers,
  heroImages,
  setHeroImages,
  menuItems,
  setMenuItems,
  products,
  setProducts,
  onSaveProduct,
  customPackages = INITIAL_CUSTOM_PACKAGES,
  setCustomPackages,
  masterOptionPool = INITIAL_MASTER_OPTION_POOL,
  setMasterOptionPool,
  pageContents,
  setPageContents,
  videos,
  setVideos,
  posts,
  setPosts,
  popup,
  setPopup,
  recommendedDiscountPopup = INITIAL_RECOMMENDED_DISCOUNT_POPUP,
  setRecommendedDiscountPopup,
  notices = INITIAL_NOTICES,
  setNotices,
  quotationSettings = { showDetailedCostsToCustomers: false },
  setQuotationSettings,
  adminShowDetailedCosts = false,
  setAdminShowDetailedCosts,
  cloudSyncStatus,
  onFlushCloudSync,
  onRequestAdminReauth,
  setCurrentPage
}) => {
  const [activeTab, setActiveTab] = useState<'users' | 'hero' | 'products' | 'planner' | 'pages' | 'posts' | 'notices' | 'menu' | 'popup' | 'discountPopup' | 'analytics' | 'visitors'>('users');
  const [lastNonVisitorTab, setLastNonVisitorTab] = useState<'users' | 'hero' | 'products' | 'planner' | 'pages' | 'posts' | 'notices' | 'menu' | 'popup' | 'discountPopup' | 'analytics'>('users');
  const openVisitorLogsPage = () => {
    if (activeTab !== 'visitors') {
      setLastNonVisitorTab(activeTab);
    }
    setActiveTab('visitors');
  };
  const [noticeFormOpen, setNoticeFormOpen] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticeIsImportant, setNoticeIsImportant] = useState(false);
  const [noticeIsActive, setNoticeIsActive] = useState(true);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const markImageBroken = (key: string) => setBrokenImages(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  const clearImageBroken = (key: string) => setBrokenImages(prev => {
    if (!prev[key]) return prev;
    const next = { ...prev };
    delete next[key];
    return next;
  });

  const [imagePickerTarget, setImagePickerTarget] = useState<{
    label: string;
    currentUrl: string;
    onSelect: (url: string) => void;
  } | null>(null);
  const [imagePickerCategory, setImagePickerCategory] = useState<string>('전체');
  const [newHeroUrl, setNewHeroUrl] = useState('');
  const [newSlideUrl, setNewSlideUrl] = useState('');
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [postFilterRegion, setPostFilterRegion] = useState<string>('전체');
  const [postSearchQuery, setPostSearchQuery] = useState('');
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);

  const [plannerSubTab, setPlannerSubTab] = useState<'packages' | 'masterPool'>('masterPool');
  const [poolCategory, setPoolCategory] = useState<'region' | 'golf' | 'tour' | 'hotel' | 'vehicle' | 'extra' | 'dinner' | 'guide' | 'meal'>('region');
  const [dinnerRegionFilter, setDinnerRegionFilter] = useState<string>('전체');
  
  // Master Pool item creation modal states
  const [showAddPoolModal, setShowAddPoolModal] = useState(false);
  const [newPoolItem, setNewPoolItem] = useState<{
    category: 'region' | 'golf' | 'tour' | 'hotel' | 'hotelTier' | 'vehicle' | 'extra' | 'dinner' | 'guide' | 'meal';
    name: string;
    shortName?: string;
    icon?: string;
    image?: string;
    location: string;
    holes?: number;
    type?: 'hotel_5star' | 'hotel_4star' | 'pool_villa' | 'resort';
    priceUSD?: number;
    priceDeltaUSD: number;
    pricingUnit?: 'per_day' | 'per_person';
    isFreeTravel?: boolean;
    description: string;
    badge: string;
  }>({
    category: 'golf',
    name: '',
    shortName: '',
    icon: '✨',
    image: '',
    location: '호치민',
    holes: 18,
    type: 'hotel_5star',
    priceUSD: 150,
    priceDeltaUSD: 0,
    pricingUnit: 'per_person',
    isFreeTravel: false,
    description: '',
    badge: ''
  });

  // Icon Picker Modal State (for Region, HotelTier, Vehicle, Extra)
  const [iconPickerTarget, setIconPickerTarget] = useState<{
    mode: 'pool' | 'newPoolItem';
    category: 'region' | 'hotelTier' | 'vehicle' | 'extra';
    id?: string;
    label: string;
    currentIcon: string;
  } | null>(null);
  const [iconCustomInput, setIconCustomInput] = useState('');
  
  const heroFileInputRef = useRef<HTMLInputElement>(null);
  const heroImagesRef = useRef<string[]>(heroImages);
  heroImagesRef.current = heroImages;
  const heroUrlEditedRef = useRef<boolean>(false);
  const [heroSaveFeedback, setHeroSaveFeedback] = useState<{
    status: 'idle' | 'saving' | 'saved' | 'error';
    message?: string;
  }>({ status: 'idle' });
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productEditorModal, setProductEditorModal] = useState<{
    mode: 'create' | 'edit';
    product: Product;
  } | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [editingPackage, setEditingPackage] = useState<CustomTripPackage | null>(null);
  const [packageToDelete, setPackageToDelete] = useState<CustomTripPackage | null>(null);
  const [showResetPackageModal, setShowResetPackageModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [packageModalTab, setPackageModalTab] = useState<'basic' | 'options' | 'itinerary'>('basic');
  const [selectedPageId, setSelectedPageId] = useState<string>('business');
  const [pageForm, setPageForm] = useState<PageContent>(pageContents['business'] || INITIAL_PAGE_CONTENTS['business']);

  // Popup Image Dynamic Manipulation States
  const [popupZoom, setPopupZoom] = useState<number>(1);
  const [popupPan, setPopupPan] = useState({ x: 0, y: 0 });
  const [isPopupDragging, setIsPopupDragging] = useState(false);
  const popupDragStartRef = useRef({ x: 0, y: 0 });
  const [showPopupFullscreen, setShowPopupFullscreen] = useState(false);
  const [showPopupLivePreview, setShowPopupLivePreview] = useState(false);
  const [showDiscountPopupLivePreview, setShowDiscountPopupLivePreview] = useState(false);
  const [showPopupUrlModal, setShowPopupUrlModal] = useState(false);
  const [popupUrlInput, setPopupUrlInput] = useState('');
  const [popupDraft, setPopupDraft] = useState<PopupNotification>(popup);
  const [isPopupDirty, setIsPopupDirty] = useState(false);
  const [isSavingPopup, setIsSavingPopup] = useState(false);
  const [popupSaveFeedback, setPopupSaveFeedback] = useState<{
    status: 'idle' | 'saving' | 'success' | 'error';
    message: string;
  }>({ status: 'idle', message: '' });

  useEffect(() => {
    if (!isPopupDirty) {
      setPopupDraft(popup);
    }
  }, [popup, isPopupDirty]);

  // Google Drive Config
  const [showDriveConfig, setShowDriveConfig] = useState(false);
  const [apiKey, setApiKey] = useState(localStorage.getItem('google_api_key') || '');
  const [clientId, setClientId] = useState(localStorage.getItem('google_client_id') || '');
  const [isDriveConnected, setIsDriveConnected] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  // Supabase Config
  const [showSupabaseConfig, setShowSupabaseConfig] = useState(false);
  const [sbUrl, setSbUrl] = useState(localStorage.getItem('sb_url') || (import.meta as any).env?.VITE_SUPABASE_URL || '');
  const [sbAnonKey, setSbAnonKey] = useState(localStorage.getItem('sb_anon_key') || (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '');
  const [isSeedingSupabase, setIsSeedingSupabase] = useState(false);

  // User Management State
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newNickname, setNewNickname] = useState('');
  const [newRole, setNewRole] = useState<'user' | 'admin'>('user');
  const [isRefreshingUsers, setIsRefreshingUsers] = useState(false);
  const [isAddingUser, setIsAddingUser] = useState(false);

  // 회원 관리 탭 진입/포커스 시 최신 회원 목록 자동 재조회 + 주기적 동기화
  useEffect(() => {
    if (activeTab !== 'users' || !onRefreshUsers) return;

    onRefreshUsers();

    const handleFocus = () => {
      onRefreshUsers();
    };
    window.addEventListener('focus', handleFocus);
    const intervalId = window.setInterval(() => {
      onRefreshUsers();
    }, 15000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      window.clearInterval(intervalId);
    };
  }, [activeTab, onRefreshUsers]);

  // 일일 / 전체 방문자 수 통계 (실제 방문자 기준, 오늘 날짜부터 집계)
  const [visitorStats, setVisitorStats] = useState<VisitorStats | null>(null);
  const [isLoadingVisitorStats, setIsLoadingVisitorStats] = useState<boolean>(true);

  const loadVisitorStats = useCallback(async () => {
    setIsLoadingVisitorStats(true);
    try {
      await supabaseService.excludeAdminFromVisitorStats();
      const stats = await supabaseService.getVisitorStats();
      setVisitorStats(stats);
    } catch (e) {
      console.warn('Failed to load visitor stats:', e);
    } finally {
      setIsLoadingVisitorStats(false);
    }
  }, []);

  useEffect(() => {
    void loadVisitorStats();
    const handleFocus = () => {
      void loadVisitorStats();
    };
    const handleTokenUpdated = () => {
      void loadVisitorStats();
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener(ADMIN_TOKEN_UPDATED_EVENT, handleTokenUpdated);
    const intervalId = window.setInterval(() => {
      void loadVisitorStats();
    }, 60000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener(ADMIN_TOKEN_UPDATED_EVENT, handleTokenUpdated);
      window.clearInterval(intervalId);
    };
  }, [loadVisitorStats]);

  // Cloudinary Config
  const [showCloudinaryConfig, setShowCloudinaryConfig] = useState(false);
  const [cloudName, setCloudName] = useState(localStorage.getItem('cloudinary_cloud_name') || 'ducor31pp');
  const [uploadPreset, setUploadPreset] = useState(localStorage.getItem('cloudinary_upload_preset') || 'mangotour');
  
  // Upload State
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);



  useEffect(() => {
    if (pageContents[selectedPageId]) {
      setPageForm({ ...pageContents[selectedPageId] });
    } else {
      setPageForm(INITIAL_PAGE_CONTENTS[selectedPageId] || INITIAL_PAGE_CONTENTS['business']);
    }
  }, [selectedPageId, pageContents]);

  // 에러 메시지 추출 헬퍼 함수
  const getErrorMessage = (e: any) => {
    if (typeof e === 'string') return e;
    if (e.result?.error?.message) return e.result.error.message;
    if (e.error?.message) return e.error.message;
    if (e.message) return e.message;
    return JSON.stringify(e);
  };

  // Handle Drive Connection
  const handleConnectDrive = async () => {
    if (!apiKey || !clientId) {
      await appAlert('API Key와 Client ID를 입력해주세요.');
      return;
    }
    
    setIsConnecting(true);
    localStorage.setItem('google_api_key', apiKey);
    localStorage.setItem('google_client_id', clientId);

    try {
      // 1. GAPI Client Init
      await driveService.initGapiClient(apiKey);
      
      // 2. Token Client Init
      await driveService.initTokenClient(clientId, (response) => {
        if (response && response.access_token) {
            setIsDriveConnected(true);
            setIsConnecting(false);
            void appAlert('구글 드라이브 연결 성공! 이제 저장/복원 기능을 사용할 수 있습니다.');
        } else {
            setIsConnecting(false);
        }
      });

      // 3. Request Token (Login Popup)
      driveService.requestAccessToken();
      
      setTimeout(() => {
        setIsConnecting(prev => {
          if (prev) {
            console.log("Connection timeout - resetting state");
            return false;
          }
          return false;
        });
      }, 15000);
      
    } catch (e: any) {
      console.error("Drive Connection Error:", e);
      setIsConnecting(false);
      
      const errorMsg = getErrorMessage(e);
      
      if (errorMsg.includes('popup_closed-by-user')) {
          return;
      }

      if (errorMsg.includes('has not been used in project') || errorMsg.includes('is disabled') || errorMsg.includes('PERMISSION_DENIED')) {
          await appAlert(`[🚨 중요: 구글 드라이브 API 미활성화]\n\n구글 클라우드 콘솔에서 'Google Drive API'가 활성화되지 않았습니다.\n\n해결 방법:\n1. Google Cloud Console 접속\n2. 'Google Drive API' 검색 후 [사용(ENABLE)] 클릭\n3. 1~2분 뒤 다시 시도해주세요.\n\n(상세 에러: ${errorMsg})`);
      } else if (errorMsg.includes('Script load failed') || errorMsg.includes('스크립트 로드 실패')) {
          await appAlert(errorMsg);
      } else {
          await appAlert(`연결 중 오류가 발생했습니다. 팝업 차단이 설정되어 있는지 확인해 주세요.\n\n상세 에러: ${errorMsg}`);
      }
    }
  };

  const handleSaveToDrive = async () => {
    if (!isDriveConnected) {
        await appAlert('먼저 구글 드라이브에 연결해주세요.');
        return;
    }
    setIsSyncing(true);
    const backupData = {
        heroImages,
        menuItems,
        products,
        videos,
        posts,
        pageContents
    };
    try {
        await driveService.saveData(backupData);
        await appAlert('구글 드라이브에 데이터가 성공적으로 저장되었습니다!');
    } catch (e) {
        console.error(e);
        await appAlert('저장 중 오류가 발생했습니다. 콘솔을 확인해주세요.');
    } finally {
        setIsSyncing(false);
    }
  };

  const handleLoadFromDrive = async () => {
    if (!isDriveConnected) {
        await appAlert('먼저 구글 드라이브에 연결해주세요.');
        return;
    }
    if (!(await appConfirm('현재 데이터를 덮어쓰고 구글 드라이브의 데이터를 불러오시겠습니까? 이 작업은 되돌릴 수 없습니다.'))) return;

    setIsSyncing(true);
    try {
        const data = await driveService.loadData();
        if (data) {
            if (data.heroImages) setHeroImages(data.heroImages);
            if (data.menuItems) setMenuItems(data.menuItems);
            if (data.products) setProducts(data.products);
            if (data.videos) setVideos(data.videos);
            if (data.posts) setPosts(data.posts);
            if (data.pageContents) setPageContents(data.pageContents);
            await appAlert('데이터 복원 완료!');
        } else {
            await appAlert('저장된 데이터를 찾을 수 없습니다 (mango_tour_data.json).');
        }
    } catch (e) {
        console.error(e);
        await appAlert('복원 중 오류가 발생했습니다.');
    } finally {
        setIsSyncing(false);
    }
  };

  const readBlobAsDataUrl = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('Failed to read file as Data URL'));
      };
      reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
      reader.readAsDataURL(blob);
    });
  };

  // Improved File Upload Handler - attaches version stamp once on replacement upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, callback: (url: string) => void | Promise<void>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      await appAlert('파일이 너무 큽니다. 50MB 이하의 파일을 권장합니다.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    try {
      const downloadUrl = await uploadFile(file, 'images', (progress) => {
        setUploadProgress(progress);
      });
      await callback(withImageVersion(downloadUrl));
    } catch (e: any) {
      console.error("Upload failed, falling back to Base64:", e);
      try {
        const compressedBlob = await compressImage(file, 960, 960, 0.55);
        const base64 = await readBlobAsDataUrl(compressedBlob);
        if (base64.length > 900000) {
          await appAlert('⚠️ 경고: 이미지 서버 연결 실패로 압축 후 저장하려고 했으나, 여전히 용량이 너무 큽니다.\n\n더 작은 이미지를 사용하거나 Cloudinary 설정을 확인해주세요.');
          return;
        }
        await callback(base64);
        await appAlert('이미지 서버 연결 실패로 압축된 로컬(Base64) 데이터로 저장되었습니다.');
      } catch (compressErr) {
        console.error("Compression fallback failed:", compressErr);
        try {
          const base64 = await readBlobAsDataUrl(file);
          if (base64.length > 900000) {
            await appAlert('⚠️ 이미지 용량이 너무 커서 저장할 수 없습니다. 더 작은 이미지를 선택해주세요.');
            return;
          }
          await callback(base64);
        } catch (readErr) {
          console.error("FileReader fallback failed:", readErr);
          await appAlert('이미지 파일을 읽는 중 오류가 발생했습니다.');
        }
      }
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // --- Helper Wrappers ---
  const commitHeroImages = async (
    nextImages: string[],
    successToast?: string
  ): Promise<boolean> => {
    heroImagesRef.current = nextImages;

    if (isSupabaseConfigured && !getAdminSessionToken()) {
      await setHeroImages(nextImages, { immediate: false });
      setHeroSaveFeedback({
        status: 'error',
        message: '관리자 클라우드 쓰기 인증 토큰이 없어 이 브라우저에만 임시 반영되었습니다. 재로그인 후 저장해 주세요.',
      });
      await appAlert(
        '⚠️ 현재 세션에 관리자 클라우드 쓰기 인증 토큰이 없어 실제 홈페이지 DB에 저장할 수 없습니다.\n\n[확인]을 누른 뒤 관리자 비밀번호로 다시 로그인하신 후 저장해주세요.'
      );
      onRequestAdminReauth?.();
      return false;
    }

    setHeroSaveFeedback({ status: 'saving', message: '슬라이드 변경사항 저장 중...' });
    try {
      const res = await setHeroImages(nextImages, { immediate: true });
      if (res && res.success === false) {
        const errMsg = res.errorMessage || '클라우드 저장에 실패했습니다.';
        setHeroSaveFeedback({ status: 'error', message: errMsg });
        await appAlert(`❌ 메인 슬라이드 이미지 저장 실패:\n\n${errMsg}`);
        return false;
      }
      const savedMsg = res?.cloudSynced
        ? '클라우드(Supabase) 저장 완료'
        : '로컬 브라우저 저장 완료';
      setHeroSaveFeedback({ status: 'saved', message: savedMsg });
      if (successToast) {
        showToast(successToast);
      }
      return true;
    } catch (err: any) {
      const errMsg = err?.message || '메인 슬라이드 저장 중 오류가 발생했습니다.';
      setHeroSaveFeedback({ status: 'error', message: errMsg });
      await appAlert(`❌ 메인 슬라이드 저장 실패:\n\n${errMsg}`);
      return false;
    }
  };

  const handleReplaceHeroImage = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    void handleFileUpload(e, async (url) => {
      const updated = [...heroImagesRef.current];
      updated[index] = url;
      await commitHeroImages(updated, `✅ 슬라이드 #${index + 1} 이미지가 교체 및 저장되었습니다.`);
    });
  };

  const handleProductFieldChange = async (id: string, field: keyof Product, value: any) => {
    const previousProducts = [...products];
    try {
      const updated = products.map(p => p.id === id ? { ...p, [field]: value } : p);
      await setProducts(updated);
    } catch (error) {
      console.error("Failed to update product:", error);
      setProducts(previousProducts);
      await appAlert('상품 정보 저장 중 오류가 발생했습니다. 이전 상태로 복구합니다.');
    }
  };

  const handleReplaceProductImage = async (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const targetProduct = products.find((p) => p.id === id);
    if (!targetProduct) return;

    const previousProducts = [...products];
    setIsUploading(true);
    setUploadProgress(10);
    try {
      const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '') || 'product';
      const uploadRes = await uploadEditorImageToSupabaseStorage(
        file,
        (progress) => setUploadProgress(progress),
        `products/${cleanId}/thumbnail`
      );
      const oldPrimary = (targetProduct.image || '').trim();
      const existingGallery = Array.isArray(targetProduct.detailImages)
        ? targetProduct.detailImages.map((u) => String(u || '').trim()).filter(Boolean)
        : [];
      const nextDetailImages = Array.from(
        new Set([
          uploadRes.url,
          ...existingGallery.filter((u) => u !== uploadRes.url && u !== oldPrimary),
        ])
      );
      const updatedProduct: Product = {
        ...targetProduct,
        image: uploadRes.url,
        detailImages: nextDetailImages.length > 0 ? nextDetailImages : [uploadRes.url],
      };

      if (onSaveProduct) {
        await onSaveProduct(updatedProduct);
      } else {
        const nextProducts = products.map((p) => (p.id === id ? updatedProduct : p));
        await setProducts(nextProducts);
      }
      if (isSupabaseConfigured && onFlushCloudSync) {
        const flushRes = await onFlushCloudSync();
        if (!flushRes.success) {
          throw new Error(flushRes.message || 'Supabase 클라우드 동기화에 실패했습니다.');
        }
      }
      showToast(
        uploadRes.provider === 'supabase_storage'
          ? `✅ '${updatedProduct.title}' 대표 사진이 Supabase Storage & 클라우드에 즉시 저장되었습니다.`
          : `✅ '${updatedProduct.title}' 대표 사진이 저장되었습니다.`
      );
    } catch (error: any) {
      console.error('Failed to replace product image:', error);
      setProducts(previousProducts);
      await appAlert(
        `대표 이미지 업로드 또는 저장 중 오류가 발생했습니다.\n\n${error?.message || '다시 시도해 주세요.'}`
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleSaveProductFromModal = async (savedProduct: Product) => {
    const previousProducts = [...products];
    try {
      const exists = products.some((p) => p.id === savedProduct.id);
      if (onSaveProduct) {
        await onSaveProduct(savedProduct);
      } else {
        const nextProducts = exists
          ? products.map((p) => (p.id === savedProduct.id ? savedProduct : p))
          : [savedProduct, ...products];
        await setProducts(nextProducts);
      }
      if (isSupabaseConfigured && onFlushCloudSync) {
        const flushRes = await onFlushCloudSync();
        if (!flushRes.success) {
          throw new Error(flushRes.message || 'Supabase 클라우드 동기화에 실패했습니다.');
        }
      }
      showToast(
        exists
          ? `✅ '${savedProduct.title}' 상품 정보 및 사진이 Supabase 클라우드에 즉시 동기화되었습니다.`
          : `✅ 새 상품 '${savedProduct.title}'이(가) 등록 및 클라우드 동기화되었습니다.`
      );
    } catch (error: any) {
      console.error('Failed to save product:', error);
      setProducts(previousProducts);
      await appAlert(
        `상품 저장 중 오류가 발생했습니다.\n\n${error?.message || '이전 상태로 복구합니다.'}`
      );
      throw error;
    }
  };

  // ... Itinerary Handlers ...
  const handleItineraryDayAdd = (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    const newItinerary = [...(product.itinerary || [])];
    newItinerary.push({ day: newItinerary.length + 1, activities: ['새로운 활동을 입력하세요'] });
    handleProductFieldChange(productId, 'itinerary', newItinerary);
  };

  const handleItineraryDayRemove = (productId: string, dayIndex: number) => {
    const product = products.find(p => p.id === productId);
    if (!product || !product.itinerary) return;
    const newItinerary = product.itinerary
      .filter((_, idx) => idx !== dayIndex)
      .map((d, i) => ({ ...d, day: i + 1 }));
    handleProductFieldChange(productId, 'itinerary', newItinerary);
  };

  const handleActivityAdd = (productId: string, dayIndex: number) => {
    const product = products.find(p => p.id === productId);
    if (!product || !product.itinerary) return;
    const newItinerary = [...product.itinerary];
    newItinerary[dayIndex] = {
      ...newItinerary[dayIndex],
      activities: [...newItinerary[dayIndex].activities, '활동 추가']
    };
    handleProductFieldChange(productId, 'itinerary', newItinerary);
  };

  const handleActivityRemove = (productId: string, dayIndex: number, activityIndex: number) => {
    const product = products.find(p => p.id === productId);
    if (!product || !product.itinerary) return;
    const newItinerary = [...product.itinerary];
    newItinerary[dayIndex] = {
      ...newItinerary[dayIndex],
      activities: newItinerary[dayIndex].activities.filter((_, idx) => idx !== activityIndex)
    };
    handleProductFieldChange(productId, 'itinerary', newItinerary);
  };

  const handleActivityChange = (productId: string, dayIndex: number, activityIndex: number, value: string) => {
    const product = products.find(p => p.id === productId);
    if (!product || !product.itinerary) return;
    const newItinerary = [...product.itinerary];
    newItinerary[dayIndex] = {
      ...newItinerary[dayIndex],
      activities: newItinerary[dayIndex].activities.map((act, idx) => idx === activityIndex ? value : act)
    };
    handleProductFieldChange(productId, 'itinerary', newItinerary);
  };

  // Product Cost Items Management Handlers
  const handleGenerateDefaultCostItems = (p: Product) => {
    const singlePrice = p.price || 970;
    const serviceDays = getServiceDays(p.duration, p.itinerary);
    const defaultItems: ProductCostBreakdownItem[] = [
      {
        category: '항공권',
        detail: '국제선 왕복 항공권 (개별 발권 또는 망고투어 실시간 발권 대행)',
        quantity: '{personCount}인',
        amountUSD: 500,
        pricingType: 'person',
      },
      {
        category: p.type === 'golf' ? '골프(그린피)' : '투어/관광',
        detail: p.type === 'golf'
          ? `${p.title} - 정규 18홀 라운딩 그린피 일체`
          : `${p.title} - 전 일정 주요 명소 단독 투어 및 입장료`,
        quantity: '{personCount}인',
        amountUSD: Math.round(singlePrice * 0.45),
        pricingType: 'person',
      },
      {
        category: '숙박(호텔)',
        detail: `${p.location} 고급 호텔/리조트 (전 일정 1인 1실 단독 투숙, 조식 뷔페 포함)`,
        quantity: '{personCount}실 (1인실)',
        amountUSD: Math.round(singlePrice * 0.35),
        pricingType: 'person',
      },
      {
        category: '투어/차량',
        detail: '전 일정 단독 VIP 7인승 전용 리무진 밴 (공항 픽업/샌딩 + 골프장 + 시내 전용 기사/유류비 포함)',
        quantity: '{vehicleCount}대 ({days}일 기준)',
        amountUSD: 100, // 7인승 리무진 밴 1일 $100 기준
        pricingType: 'vehicle',
        perDay: true,
        days: serviceDays,
      },
      {
        category: '가이드',
        detail: '한국어 전문 가이드 전 일정 단독 동행 케어 (1일 $120 기준)',
        quantity: '{guideCount}명 ({days}일간)',
        amountUSD: 120, // 16인까지 가이드 1명 1일 기준
        pricingType: 'guide',
        perDay: true,
        days: serviceDays,
      },
    ];
    handleProductFieldChange(p.id, 'costItems', defaultItems);
  };

  const handleCostItemChange = (productId: string, itemIdx: number, field: keyof ProductCostBreakdownItem, val: any) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    const items = [...(product.costItems || [])];
    if (!items[itemIdx]) return;
    items[itemIdx] = { ...items[itemIdx], [field]: val };
    handleProductFieldChange(productId, 'costItems', items);
  };

  const handleCostItemAdd = (productId: string, defaultType: 'person' | 'vehicle' | 'guide' = 'person') => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    const items = [...(product.costItems || [])];
    items.push({
      category: defaultType === 'vehicle' ? '투어/차량' : defaultType === 'guide' ? '가이드' : '기타 항목',
      detail: defaultType === 'vehicle' ? '전 일정 단독 VIP 7인승 전용 리무진 밴' : defaultType === 'guide' ? '한국어 전문 가이드' : '세부 내역을 입력하세요',
      quantity: defaultType === 'vehicle' ? '{vehicleCount}대 ({days}일 기준)' : defaultType === 'guide' ? '{guideCount}명 ({days}일간)' : '{personCount}인',
      amountUSD: defaultType === 'guide' ? 120 : defaultType === 'vehicle' ? 100 : 50,
      pricingType: defaultType,
      perDay: defaultType === 'guide' || defaultType === 'vehicle',
    });
    handleProductFieldChange(productId, 'costItems', items);
  };

  const handleCostItemRemove = (productId: string, itemIdx: number) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    const items = (product.costItems || []).filter((_, idx) => idx !== itemIdx);
    handleProductFieldChange(productId, 'costItems', items);
  };

  const handleDeleteProduct = async (product: Product, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const confirmed = await appConfirm(`[상품 삭제 확인]\n\n'${product.title}' 상품을 삭제하시겠습니까?`);
    if (confirmed) {
      executeDeleteProduct(product);
    }
  };

  const executeDeleteProduct = async (target: Product) => {
    const prodId = target.id;
    const updated = products.filter(item => item.id !== prodId);
    setProducts(updated);
    try {
      localStorage.setItem('mango_products_db', JSON.stringify(updated));
    } catch (e) {
      console.warn("Failed to write products to localStorage:", e);
    }
    if (editingProductId === prodId) {
      setEditingProductId(null);
    }
    setProductToDelete(null);
    showToast(`🗑️ '${target.title}' 상품이 삭제되었습니다.`);
    try {
      await supabaseService.syncCollection('products', updated);
    } catch (e) {
      console.warn("Supabase sync failed for product delete:", e);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!productToDelete) return;
    await executeDeleteProduct(productToDelete);
  };

  // --- Custom Trip Packages (4박 5일 골프 여행 상품) Handlers ---
  const handlePackageFieldChange = (pkgId: string, field: keyof CustomTripPackage, value: any) => {
    if (!setCustomPackages) return;
    const updated = customPackages.map(pkg => pkg.id === pkgId ? { ...pkg, [field]: value } : pkg);
    setCustomPackages(updated);
    if (editingPackage && editingPackage.id === pkgId) {
      setEditingPackage({ ...editingPackage, [field]: value });
    }
  };

  const handlePackageOptionChange = (pkgId: string, optIndex: number, field: keyof PackageOptionItem, value: any) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg) return;
    const newOptions = [...pkg.options];
    newOptions[optIndex] = { ...newOptions[optIndex], [field]: value };
    
    // Auto-calculate basePriceUSD if option price changes
    const newBasePrice = newOptions.reduce((sum, opt) => opt.isDefaultIncluded ? sum + (opt.priceUSD || 0) : sum, 0);
    
    const updated = customPackages.map(p => p.id === pkgId ? { ...p, options: newOptions, basePriceUSD: newBasePrice } : p);
    setCustomPackages(updated);
    if (editingPackage && editingPackage.id === pkgId) {
      setEditingPackage({ ...editingPackage, options: newOptions, basePriceUSD: newBasePrice });
    }
  };

  const handlePackageOptionAdd = (pkgId: string) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg) return;
    const newOption: PackageOptionItem = {
      id: `opt-${Date.now()}`,
      category: 'golf',
      name: '새 맞춤 옵션 항목',
      description: '옵션에 대한 상세 설명을 입력하세요.',
      priceUSD: 100,
      isDefaultIncluded: true,
      isRequired: false
    };
    const newOptions = [...pkg.options, newOption];
    const newBasePrice = newOptions.reduce((sum, opt) => opt.isDefaultIncluded ? sum + (opt.priceUSD || 0) : sum, 0);
    const updated = customPackages.map(p => p.id === pkgId ? { ...p, options: newOptions, basePriceUSD: newBasePrice } : p);
    setCustomPackages(updated);
    if (editingPackage && editingPackage.id === pkgId) {
      setEditingPackage({ ...editingPackage, options: newOptions, basePriceUSD: newBasePrice });
    }
  };

  const handlePackageOptionRemove = (pkgId: string, optIndex: number) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg) return;
    const newOptions = pkg.options.filter((_, i) => i !== optIndex);
    const newBasePrice = newOptions.reduce((sum, opt) => opt.isDefaultIncluded ? sum + (opt.priceUSD || 0) : sum, 0);
    const updated = customPackages.map(p => p.id === pkgId ? { ...p, options: newOptions, basePriceUSD: newBasePrice } : p);
    setCustomPackages(updated);
    if (editingPackage && editingPackage.id === pkgId) {
      setEditingPackage({ ...editingPackage, options: newOptions, basePriceUSD: newBasePrice });
    }
  };

  const handlePackageItineraryDayAdd = (pkgId: string) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg) return;
    const currentItin = pkg.itinerary || [];
    const newDay = currentItin.length + 1;
    const newItinerary = [
      ...currentItin, 
      { 
        day: newDay, 
        title: `Day ${newDay} 라운딩 및 자유일정`, 
        activities: ['조식 후 골프장 이동', `Day ${newDay} 18홀 라운딩`, '석식 및 자유시간'] 
      }
    ];
    handlePackageFieldChange(pkgId, 'itinerary', newItinerary);
  };

  const handlePackageItineraryDayRemove = async (pkgId: string, dayIdx: number) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg || !pkg.itinerary) return;
    if (pkg.itinerary.length <= 1) {
      await appAlert('일정표에는 최소 1개 이상의 일차가 있어야 합니다.');
      return;
    }
    if (!(await appConfirm(`Day ${dayIdx + 1} 일차 일정을 삭제하시겠습니까?`))) return;
    const newItinerary = pkg.itinerary.filter((_, i) => i !== dayIdx).map((d, i) => ({ ...d, day: i + 1 }));
    handlePackageFieldChange(pkgId, 'itinerary', newItinerary);
  };

  const handlePackageItineraryDayMove = (pkgId: string, dayIdx: number, direction: 'up' | 'down') => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg || !pkg.itinerary) return;
    const targetIdx = direction === 'up' ? dayIdx - 1 : dayIdx + 1;
    if (targetIdx < 0 || targetIdx >= pkg.itinerary.length) return;
    
    const newItinerary = [...pkg.itinerary];
    const temp = newItinerary[dayIdx];
    newItinerary[dayIdx] = newItinerary[targetIdx];
    newItinerary[targetIdx] = temp;
    
    const renumbered = newItinerary.map((d, i) => ({ ...d, day: i + 1 }));
    handlePackageFieldChange(pkgId, 'itinerary', renumbered);
  };

  const handlePackageQuickDayAdjust = async (pkgId: string, targetDays: number, durName?: string) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg) return;
    const current = pkg.itinerary || [];
    let updatedItinerary = [...current];

    if (current.length < targetDays) {
      for (let i = current.length + 1; i <= targetDays; i++) {
        updatedItinerary.push({
          day: i,
          title: i === targetDays ? '체크아웃 & 공항 샌딩' : `Day ${i} 라운딩 및 투어`,
          activities: i === targetDays ? ['호텔 체크아웃 및 쇼핑', '공항 전용 샌딩'] : ['조식 후 골프장 이동', `Day ${i} 18홀 라운딩`, '석식 및 자유시간']
        });
      }
    } else if (current.length > targetDays) {
      if (!(await appConfirm(`현재 ${current.length}일차 일정을 ${targetDays}일차 일정으로 줄이시겠습니까? (초과된 ${current.length - targetDays}개 일차는 삭제됩니다)`))) {
        return;
      }
      updatedItinerary = updatedItinerary.slice(0, targetDays);
    }

    const updated = customPackages.map(p => {
      if (p.id === pkgId) {
        return {
          ...p,
          itinerary: updatedItinerary,
          duration: durName || p.duration
        };
      }
      return p;
    });

    setCustomPackages(updated);
    if (editingPackage && editingPackage.id === pkgId) {
      setEditingPackage({
        ...editingPackage,
        itinerary: updatedItinerary,
        duration: durName || editingPackage.duration
      });
    }
  };

  const handlePackageItineraryTitleChange = (pkgId: string, dayIdx: number, title: string) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg || !pkg.itinerary) return;
    const newItinerary = [...pkg.itinerary];
    newItinerary[dayIdx] = { ...newItinerary[dayIdx], title };
    handlePackageFieldChange(pkgId, 'itinerary', newItinerary);
  };

  const handlePackageItineraryActivityChange = (pkgId: string, dayIdx: number, actIdx: number, text: string) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg || !pkg.itinerary) return;
    const newItinerary = [...pkg.itinerary];
    const newActs = [...newItinerary[dayIdx].activities];
    newActs[actIdx] = text;
    newItinerary[dayIdx] = { ...newItinerary[dayIdx], activities: newActs };
    handlePackageFieldChange(pkgId, 'itinerary', newItinerary);
  };

  const handlePackageItineraryActivityAdd = (pkgId: string, dayIdx: number) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg || !pkg.itinerary) return;
    const newItinerary = [...pkg.itinerary];
    newItinerary[dayIdx] = { ...newItinerary[dayIdx], activities: [...newItinerary[dayIdx].activities, '새 세부 일정 활동 입력'] };
    handlePackageFieldChange(pkgId, 'itinerary', newItinerary);
  };

  const handlePackageItineraryActivityRemove = (pkgId: string, dayIdx: number, actIdx: number) => {
    if (!setCustomPackages) return;
    const pkg = customPackages.find(p => p.id === pkgId);
    if (!pkg || !pkg.itinerary) return;
    const newItinerary = [...pkg.itinerary];
    newItinerary[dayIdx] = { ...newItinerary[dayIdx], activities: newItinerary[dayIdx].activities.filter((_, i) => i !== actIdx) };
    handlePackageFieldChange(pkgId, 'itinerary', newItinerary);
  };

  const handleAddNewCustomPackage = () => {
    if (!setCustomPackages) return;
    const newPkg: CustomTripPackage = {
      id: `custom-pkg-${Date.now()}`,
      title: '베트남 신규 맞춤 골프 투어',
      subtitle: '명문 골프 코스와 최고급 호텔에서 즐기는 프라이빗 투어',
      location: '호치민',
      duration: '4박 5일',
      golfCourses: ['떤선녓 CC (18홀)', '롱탄 CC (18홀)', '트윈도브스 CC (18홀)'],
      basePriceUSD: 910,
      image: 'https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?q=80&w=1200',
      summary: '원하는 골프장과 숙소, 옵션을 내 맘대로 조합하는 맞춤형 패키지',
      highlightBadges: ['54홀 라운딩', '전용 리무진 밴', '고급 호텔'],
      itinerary: [
        { day: 1, title: '공항 도착 & 호텔 체크인', activities: ['공항 전용 픽업', '호텔 체크인 및 시내 자유시간'] },
        { day: 2, title: '18홀 라운딩', activities: ['조식 후 골프장 이동', '18홀 라운딩', '석식 및 자유시간'] },
        { day: 3, title: '18홀 라운딩', activities: ['18홀 챔피언십 코스', '클럽하우스 중식', '스파 마사지'] },
        { day: 4, title: '18홀 라운딩', activities: ['18홀 라운딩', '저녁 석식'] },
        { day: 5, title: '체크아웃 & 시내 관광 후 공항 샌딩', activities: ['체크아웃 및 시내 쇼핑', '공항 전용 샌딩'] },
      ],
      options: [
        { id: `opt-${Date.now()}-1`, category: 'golf', name: '3회 그린피 (54홀)', description: '전 일정 54홀 그린피', priceUSD: 450, isDefaultIncluded: true, isRequired: true },
        { id: `opt-${Date.now()}-4`, category: 'hotel', name: '고급 호텔 (4박 1인 객실 기준)', description: '시내 중심 고급 특급 호텔 (1인 1실 단독 객실)', priceUSD: 320, isDefaultIncluded: true, isRequired: false },
        { id: `opt-${Date.now()}-5`, category: 'vehicle', name: '전용 VIP 리무진 밴 (전 일정)', description: '공항/골프장 전용 기사 포함', priceUSD: 140, isDefaultIncluded: true, isRequired: false },
      ]
    };
    const updated = [newPkg, ...customPackages];
    setCustomPackages(updated);
    setEditingPackage(newPkg);
    setPackageModalTab('basic');
    showToast('✨ 새 맞춤 여행 상품이 생성되었습니다.');
  };

  // Master Pool Handlers
  const handleUpdateMasterOptionPoolItem = (
    category: 'region' | 'golf' | 'tour' | 'hotel' | 'hotelTier' | 'vehicle' | 'extra' | 'dinner' | 'guide' | 'meal',
    id: string,
    field: string,
    value: any
  ) => {
    if (!setMasterOptionPool) return;
    const pool = { ...masterOptionPool };
    if (category === 'region') {
      const list = pool.diyRegions || INITIAL_MASTER_OPTION_POOL.diyRegions || [];
      pool.diyRegions = list.map(item => item.id === id ? { ...item, [field]: value } : item);
    } else if (category === 'golf') {
      pool.golfCourses = pool.golfCourses.map(item => item.id === id ? { ...item, [field]: value } : item);
    } else if (category === 'tour') {
      const list = pool.tourOptions || INITIAL_MASTER_OPTION_POOL.tourOptions || [];
      pool.tourOptions = list.map(item => item.id === id ? { ...item, [field]: value } : item);
    } else if (category === 'hotelTier') {
      const list = pool.accommodationTiers || INITIAL_MASTER_OPTION_POOL.accommodationTiers || [];
      pool.accommodationTiers = list.map(item => item.id === id ? { ...item, [field]: value } : item);
    } else if (category === 'hotel') {
      pool.accommodations = pool.accommodations.map(item => item.id === id ? { ...item, [field]: value } : item);
    } else if (category === 'vehicle') {
      pool.vehicles = pool.vehicles.map(item => item.id === id ? { ...item, [field]: value } : item);
    } else if (category === 'extra') {
      const list = pool.extraServices || INITIAL_MASTER_OPTION_POOL.extraServices || [];
      pool.extraServices = list.map(item => item.id === id ? { ...item, [field]: value } : item);
    } else if (category === 'dinner') {
      const list = pool.dinnerOptions || INITIAL_MASTER_OPTION_POOL.dinnerOptions || [];
      if (field === 'location') {
        const targetCount = list.filter(item => item.location === value && item.id !== id).length;
        if (targetCount >= 6) {
          void appAlert(`'${value}' 지역에는 최대 6개의 추천 저녁식사 메뉴만 등록할 수 있습니다.\n기존 메뉴를 수정하거나 삭제 후 이동해 주세요.`);
          return;
        }
      }
      pool.dinnerOptions = list.map(item => item.id === id ? { ...item, [field]: value } : item);
    } else if (category === 'guide') {
      pool.guides = pool.guides.map(item => item.id === id ? { ...item, [field]: value } : item);
    } else if (category === 'meal') {
      pool.meals = pool.meals.map(item => item.id === id ? { ...item, [field]: value } : item);
    }
    setMasterOptionPool(pool);
    try {
      localStorage.setItem('mango_master_options_pool_db', JSON.stringify(pool));
    } catch (e) {
      console.warn("Storage error", e);
    }
    showToast('💾 변경사항이 저장되었습니다.');
  };

  const ICON_PRESETS_BY_CATEGORY: Record<'region' | 'hotelTier' | 'vehicle' | 'extra', string[]> = {
    region: ['🏙️', '🌊', '🏜️', '🏝️', '🌲', '🌴', '⛳', '🏌️', '🏖️', '⛰️', '🌅', '🌄', '🌇', '🌃', '⛱️', '🌺', '🥥', '🍍', '🦩', '🛥️', '✈️', '🏰', '🎡', '🪷', '🏯'],
    hotelTier: ['⭐', '🏨', '🏡', '🏢', '🏖️', '🏰', '🛏️', '🌴', '🏊', '✨', '💎', '👑'],
    vehicle: ['🚐', '🚙', '🚗', '🚌', '🚎', '🚖', '🚘', '🏎️', '✈️', '🛥️', '🚁'],
    extra: ['👨‍💼', '⚡', '💆', '✨', '🎁', '🍽️', '🥂', '⛳', '🛡️', '🎫', '📸', '🧳', '🎧']
  };

  const openIconPicker = (
    mode: 'pool' | 'newPoolItem',
    category: 'region' | 'hotelTier' | 'vehicle' | 'extra',
    id: string | undefined,
    label: string,
    currentIcon: string
  ) => {
    setIconCustomInput(currentIcon || '');
    setIconPickerTarget({ mode, category, id, label, currentIcon });
  };

  const applyPickedIcon = (newIconValue: string) => {
    if (!iconPickerTarget) return;
    const cleaned = newIconValue.trim();
    if (!cleaned) return;
    if (iconPickerTarget.mode === 'newPoolItem') {
      setNewPoolItem(prev => ({
        ...prev,
        icon: cleaned,
        ...(iconPickerTarget.category === 'region' && isImageIconUrl(cleaned) ? { image: cleaned } : {}),
      }));
    } else if (iconPickerTarget.id) {
      if (iconPickerTarget.category === 'region' && isImageIconUrl(cleaned) && setMasterOptionPool) {
        const pool = { ...masterOptionPool };
        const list = pool.diyRegions || INITIAL_MASTER_OPTION_POOL.diyRegions || [];
        pool.diyRegions = list.map(item =>
          item.id === iconPickerTarget.id ? { ...item, icon: cleaned, image: cleaned } : item
        );
        setMasterOptionPool(pool);
        try {
          localStorage.setItem('mango_master_options_pool_db', JSON.stringify(pool));
        } catch {}
        showToast('💾 지역 아이콘 및 카드 이미지가 저장되었습니다.');
      } else {
        handleUpdateMasterOptionPoolItem(iconPickerTarget.category, iconPickerTarget.id, 'icon', cleaned);
      }
    }
    setIconPickerTarget(null);
  };

  const handleDeleteMasterOptionPoolItem = async (
    category: 'region' | 'golf' | 'tour' | 'hotel' | 'hotelTier' | 'vehicle' | 'extra' | 'dinner' | 'guide' | 'meal',
    id: string,
    itemName: string
  ) => {
    if (!(await appConfirm(`[맞춤 풀 항목 삭제]\n\n'${itemName}' 항목을 삭제하시겠습니까?`))) return;
    if (!setMasterOptionPool) return;
    const pool = { ...masterOptionPool };
    if (category === 'region') {
      pool.diyRegions = (pool.diyRegions || INITIAL_MASTER_OPTION_POOL.diyRegions || []).filter(item => item.id !== id);
    } else if (category === 'golf') {
      pool.golfCourses = pool.golfCourses.filter(item => item.id !== id);
    } else if (category === 'tour') {
      pool.tourOptions = (pool.tourOptions || INITIAL_MASTER_OPTION_POOL.tourOptions || []).filter(item => item.id !== id);
    } else if (category === 'hotelTier') {
      pool.accommodationTiers = (pool.accommodationTiers || INITIAL_MASTER_OPTION_POOL.accommodationTiers || []).filter(item => item.id !== id);
    } else if (category === 'hotel') {
      pool.accommodations = pool.accommodations.filter(item => item.id !== id);
    } else if (category === 'vehicle') {
      pool.vehicles = pool.vehicles.filter(item => item.id !== id);
    } else if (category === 'extra') {
      pool.extraServices = (pool.extraServices || INITIAL_MASTER_OPTION_POOL.extraServices || []).filter(item => item.id !== id);
    } else if (category === 'dinner') {
      pool.dinnerOptions = (pool.dinnerOptions || INITIAL_MASTER_OPTION_POOL.dinnerOptions || []).filter(item => item.id !== id);
    } else if (category === 'guide') {
      pool.guides = pool.guides.filter(item => item.id !== id);
    } else if (category === 'meal') {
      pool.meals = pool.meals.filter(item => item.id !== id);
    }
    setMasterOptionPool(pool);
    try {
      localStorage.setItem('mango_master_options_pool_db', JSON.stringify(pool));
    } catch (e) {
      console.warn("Storage error", e);
    }
    showToast(`🗑️ '${itemName}' 항목이 삭제되었습니다.`);
  };

  const handleAddNewPoolItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPoolItem.name.trim()) {
      await appAlert('항목 이름을 입력해주세요.');
      return;
    }
    if (!setMasterOptionPool) return;
    const pool = { ...masterOptionPool };
    const newItemId = `pool-${Date.now()}`;

    if (newPoolItem.category === 'region') {
      const current = pool.diyRegions || INITIAL_MASTER_OPTION_POOL.diyRegions || [];
      const resolvedRegionImage = (newPoolItem.image || '').trim() || (isImageIconUrl(newPoolItem.icon) ? (newPoolItem.icon || '').trim() : '');
      pool.diyRegions = [
        ...current,
        {
          id: `reg-${Date.now()}`,
          name: newPoolItem.name.trim(),
          subtitle: newPoolItem.description || '맞춤 골프 & 투어 지역',
          icon: newPoolItem.icon || '🌴',
          ...(resolvedRegionImage ? { image: resolvedRegionImage } : {}),
          baseFeeUSD: Number(newPoolItem.priceUSD ?? newPoolItem.priceDeltaUSD) || 0,
        }
      ];
    } else if (newPoolItem.category === 'golf') {
      pool.golfCourses = [
        {
          id: newItemId,
          name: newPoolItem.name,
          location: newPoolItem.location || '호치민',
          holes: newPoolItem.holes || 18,
          priceUSD: Number(newPoolItem.priceUSD) || 150,
          priceDeltaUSD: Number(newPoolItem.priceDeltaUSD) || 0,
          description: newPoolItem.description || '',
          badge: newPoolItem.badge || ''
        },
        ...pool.golfCourses
      ];
    } else if (newPoolItem.category === 'tour') {
      const current = pool.tourOptions || INITIAL_MASTER_OPTION_POOL.tourOptions || [];
      pool.tourOptions = [
        {
          id: `tour-${Date.now()}`,
          name: newPoolItem.name,
          location: newPoolItem.location || '전체',
          priceUSD: Number(newPoolItem.priceUSD) || 0,
          description: newPoolItem.description || '',
          badge: newPoolItem.badge || '',
          isFreeTravel: !!newPoolItem.isFreeTravel,
        },
        ...current
      ];
    } else if (newPoolItem.category === 'hotelTier') {
      const current = pool.accommodationTiers || INITIAL_MASTER_OPTION_POOL.accommodationTiers || [];
      pool.accommodationTiers = [
        ...current,
        {
          id: `tier-${Date.now()}`,
          name: newPoolItem.name,
          pricePerNightUSD: Number(newPoolItem.priceUSD) || 90,
          description: newPoolItem.description || '',
          icon: newPoolItem.icon || '🏨',
          badge: newPoolItem.badge || ''
        }
      ];
    } else if (newPoolItem.category === 'hotel') {
      pool.accommodations = [
        {
          id: newItemId,
          name: newPoolItem.name,
          location: newPoolItem.location || '호치민',
          type: newPoolItem.type || 'hotel_5star',
          priceDeltaUSD: Number(newPoolItem.priceDeltaUSD) || 0,
          description: newPoolItem.description || '',
          badge: newPoolItem.badge || ''
        },
        ...pool.accommodations
      ];
    } else if (newPoolItem.category === 'vehicle') {
      pool.vehicles = [
        ...pool.vehicles,
        {
          id: newItemId,
          shortName: newPoolItem.shortName || newPoolItem.name.slice(0, 6),
          name: newPoolItem.name,
          pricePerDayUSD: Number(newPoolItem.priceUSD) || 25,
          priceDeltaUSD: Number(newPoolItem.priceDeltaUSD) || 0,
          description: newPoolItem.description || '',
          icon: newPoolItem.icon || '🚐',
          badge: newPoolItem.badge || ''
        }
      ];
    } else if (newPoolItem.category === 'extra') {
      const current = pool.extraServices || INITIAL_MASTER_OPTION_POOL.extraServices || [];
      pool.extraServices = [
        ...current,
        {
          id: `extra-${Date.now()}`,
          name: newPoolItem.name,
          priceUSD: Number(newPoolItem.priceUSD) || 50,
          pricingUnit: newPoolItem.pricingUnit || 'per_person',
          description: newPoolItem.description || '',
          icon: newPoolItem.icon || '✨',
          badge: newPoolItem.badge || '',
          defaultSelected: false
        }
      ];
    } else if (newPoolItem.category === 'dinner') {
      const current = pool.dinnerOptions || INITIAL_MASTER_OPTION_POOL.dinnerOptions || [];
      const targetLoc = newPoolItem.location || '호치민';
      const locCount = current.filter(item => item.location === targetLoc).length;
      if (locCount >= 6) {
        await appAlert(`'${targetLoc}' 지역에는 최대 6개의 추천 저녁식사 메뉴만 등록할 수 있습니다.\n기존 메뉴를 수정하거나 삭제 후 추가해 주세요.`);
        return;
      }
      pool.dinnerOptions = [
        ...current,
        {
          id: `dinner-${Date.now()}`,
          location: targetLoc,
          name: newPoolItem.name.trim(),
          priceUSD: Number(newPoolItem.priceUSD) || 35,
          description: newPoolItem.description || '',
          badge: newPoolItem.badge || ''
        }
      ];
    } else if (newPoolItem.category === 'guide') {
      pool.guides = [
        {
          id: newItemId,
          name: newPoolItem.name,
          priceDeltaUSD: Number(newPoolItem.priceDeltaUSD) || 0,
          description: newPoolItem.description || '',
          badge: newPoolItem.badge || ''
        },
        ...pool.guides
      ];
    } else if (newPoolItem.category === 'meal') {
      pool.meals = [
        {
          id: newItemId,
          name: newPoolItem.name,
          priceDeltaUSD: Number(newPoolItem.priceDeltaUSD) || 0,
          description: newPoolItem.description || '',
          badge: newPoolItem.badge || ''
        },
        ...pool.meals
      ];
    }
    setMasterOptionPool(pool);
    try {
      localStorage.setItem('mango_master_options_pool_db', JSON.stringify(pool));
    } catch (e) {
      console.warn("Storage error", e);
    }
    setShowAddPoolModal(false);
    setNewPoolItem({
      category: 'golf',
      name: '',
      shortName: '',
      icon: '✨',
      image: '',
      location: '호치민',
      holes: 18,
      type: 'hotel_5star',
      priceUSD: 150,
      priceDeltaUSD: 0,
      pricingUnit: 'per_person',
      isFreeTravel: false,
      description: '',
      badge: ''
    });
    showToast('✨ 새 맞춤 옵션 항목이 풀(Pool)에 추가되었습니다.');
  };

  const handleResetMasterOptionPool = async () => {
    if (!(await appConfirm('DIY 맞춤 옵션 풀(지역 5곳, 골프장, 여행/자유여행, 숙박 4종, 차량 4종, 기타 3종)을 기본 표준 데이터로 복원하시겠습니까?'))) return;
    if (setMasterOptionPool) {
      setMasterOptionPool(INITIAL_MASTER_OPTION_POOL);
      try {
        localStorage.setItem('mango_master_options_pool_db', JSON.stringify(INITIAL_MASTER_OPTION_POOL));
      } catch (e) {
        console.warn("Storage error", e);
      }
    }
    showToast('🔄 맞춤 옵션 풀(Pool)이 기본 표준 데이터로 복원되었습니다.');
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleDeletePackage = async (pkg: CustomTripPackage, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const confirmed = await appConfirm(`[맞춤 여행 상품 삭제 확인]\n\n'${pkg.title}' (${pkg.location} / ${pkg.duration}) 상품을 삭제하시겠습니까?`);
    if (confirmed) {
      executeDeletePackage(pkg);
    }
  };

  const executeDeletePackage = async (target: CustomTripPackage) => {
    if (!setCustomPackages) return;
    const pkgId = target.id;
    const updated = customPackages.filter(p => p.id !== pkgId);
    
    // 1. React State 즉시 반영
    setCustomPackages(updated);
    
    // 2. LocalStorage 즉시 영구 저장
    try {
      localStorage.setItem('mango_custom_packages_db', JSON.stringify(updated));
    } catch (e) {
      console.warn("Failed to write to localStorage:", e);
    }

    // 3. 편집 모달 열려있으면 닫기
    if (editingPackage && editingPackage.id === pkgId) {
      setEditingPackage(null);
    }
    
    // 4. 모달 닫기 및 알림
    setPackageToDelete(null);
    showToast(`🗑️ '${target.title}' 상품이 성공적으로 삭제되었습니다.`);

    // 5. Supabase 실시간 동기화
    try {
      await supabaseService.syncCollection('custom_packages', updated);
    } catch (e) {
      console.warn("Supabase package sync failed:", e);
    }
  };

  const handleRequestDeletePackage = (pkg: CustomTripPackage) => {
    setPackageToDelete(pkg);
  };

  const handleConfirmDeletePackage = async () => {
    if (!packageToDelete) return;
    await executeDeletePackage(packageToDelete);
  };

  const handleConfirmResetPackages = () => {
    if (!setCustomPackages) return;
    setCustomPackages(INITIAL_CUSTOM_PACKAGES);
    try {
      localStorage.setItem('mango_custom_packages_db', JSON.stringify(INITIAL_CUSTOM_PACKAGES));
    } catch (e) {
      console.warn("Failed to write to localStorage:", e);
    }
    setEditingPackage(null);
    setShowResetPackageModal(false);
    showToast('🔄 기본 맞춤 여행 상품 목록으로 복구되었습니다.');
  };

  // --- Page Handlers ---
  const handlePageFieldChange = async (field: keyof PageContent, value: any) => {
    const previousPageForm = { ...pageForm };
    const previousPageContents = { ...pageContents };
    
    try {
      const updated = { ...pageForm, [field]: value };
      setPageForm(updated);
      await setPageContents({ ...pageContents, [selectedPageId]: updated });
    } catch (error) {
      console.error("Failed to update page content:", error);
      // Restore previous state on error
      setPageForm(previousPageForm);
      setPageContents(previousPageContents);
      await appAlert('데이터 저장 중 오류가 발생했습니다. 이전 상태로 복구합니다.');
    }
  };

  const handleSectionChange = (index: number, field: keyof PageSection, value: any) => {
    const newSections = [...pageForm.sections];
    newSections[index] = { ...newSections[index], [field]: value };
    handlePageFieldChange('sections', newSections);
  };

  const handleSectionDetailImageAdd = (sectionIdx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileUpload(e, (url) => {
      const newSections = [...pageForm.sections];
      const detailImages = [...(newSections[sectionIdx].detailImages || [])];
      detailImages.push(url);
      newSections[sectionIdx] = { ...newSections[sectionIdx], detailImages };
      handlePageFieldChange('sections', newSections);
    });
  };

  const handleSectionDetailImageRemove = (sectionIdx: number, imageIdx: number) => {
    const newSections = [...pageForm.sections];
    const detailImages = (newSections[sectionIdx].detailImages || []).filter((_, i) => i !== imageIdx);
    newSections[sectionIdx] = { ...newSections[sectionIdx], detailImages };
    handlePageFieldChange('sections', newSections);
  };

  const handlePageSlideAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileUpload(e, (url) => {
      const newSlides = [...(pageForm.slides || []), { image: url, description: '' }];
      handlePageFieldChange('slides', newSlides);
    });
  };

  const handlePageSlideRemove = (idx: number) => {
    const newSlides = (pageForm.slides || []).filter((_, i) => i !== idx);
    handlePageFieldChange('slides', newSlides);
  };

  const handlePageSlideChange = (idx: number, field: keyof PageSlide, value: string) => {
    const newSlides = [...(pageForm.slides || [])];
    newSlides[idx] = { ...newSlides[idx], [field]: value };
    handlePageFieldChange('slides', newSlides);
  };

  const handleAddSection = () => {
    const newSections = [
      ...pageForm.sections,
      {
        title: '새 섹션 제목',
        content: '새 섹션 요약 내용을 입력하세요.',
        detailContent: '',
        detailImages: [],
      },
    ];
    handlePageFieldChange('sections', newSections);
  };

  const handleRemoveSection = async (index: number) => {
    if (!(await appConfirm('이 섹션을 삭제하시겠습니까?'))) return;
    const newSections = pageForm.sections.filter((_, i) => i !== index);
    handlePageFieldChange('sections', newSections);
  };

  const handleRemoveGalleryImage = async (index: number) => {
    if (!(await appConfirm('이 이미지를 삭제하시겠습니까?'))) return;
    const newGallery = pageForm.galleryImages.filter((_, i) => i !== index);
    handlePageFieldChange('galleryImages', newGallery);
  };

  const handlePopupChange = (field: keyof PopupNotification, value: any) => {
    setPopupDraft(prev => ({ ...prev, [field]: value }));
    setIsPopupDirty(true);
    setPopupSaveFeedback(prev => (prev.status === 'idle' ? prev : { status: 'idle', message: '' }));
  };

  const handleSavePopupSettings = async () => {
    if (isSavingPopup) return;
    setIsSavingPopup(true);
    setPopupSaveFeedback({ status: 'saving', message: '공지사항 팝업 설정을 저장 중입니다...' });

    try {
      const payload: PopupNotification = { ...popupDraft };
      try {
        localStorage.setItem('mango_popup_db', JSON.stringify(payload));
      } catch (e) {
        console.warn('Failed to backup popup to localStorage:', e);
      }

      const result = await setPopup(payload, { immediate: true });
      if (result && result.success === false) {
        const errMsg = result.errorMessage || 'DB 저장에 실패했습니다. 네트워크 및 관리자 인증 상태를 확인해주세요.';
        setPopupSaveFeedback({ status: 'error', message: errMsg });
        await appAlert(`⚠️ 공지사항 팝업 저장에 실패했습니다.\n\n${errMsg}`);
        return;
      }

      setIsPopupDirty(false);
      const successMsg = '공지사항 팝업 설정이 저장되어 실제 사이트에 적용되었습니다.';
      setPopupSaveFeedback({ status: 'success', message: successMsg });
      showToast(`✅ ${successMsg}`);
    } catch (e: any) {
      const errMsg = e?.message || '알 수 없는 오류가 발생했습니다.';
      setPopupSaveFeedback({ status: 'error', message: errMsg });
      await appAlert(`⚠️ 공지사항 팝업 저장 중 오류가 발생했습니다.\n\n${errMsg}`);
    } finally {
      setIsSavingPopup(false);
    }
  };

  const handleDiscountPopupChange = <K extends keyof RecommendedDiscountPopup>(
    field: K,
    value: RecommendedDiscountPopup[K]
  ) => {
    setRecommendedDiscountPopup?.({
      ...recommendedDiscountPopup,
      [field]: value
    });
  };

  const handlePopupZoomIn = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPopupZoom(prev => Math.min(prev + 0.25, 3));
  };

  const handlePopupZoomOut = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPopupZoom(prev => {
      const next = Math.max(prev - 0.25, 1);
      if (next === 1) setPopupPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePopupResetZoom = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPopupZoom(1);
    setPopupPan({ x: 0, y: 0 });
  };

  const handlePopupMouseDown = (e: React.MouseEvent) => {
    if (popupZoom <= 1) return;
    setIsPopupDragging(true);
    popupDragStartRef.current = { x: e.clientX - popupPan.x, y: e.clientY - popupPan.y };
  };

  const handlePopupMouseMove = (e: React.MouseEvent) => {
    if (!isPopupDragging || popupZoom <= 1) return;
    setPopupPan({
      x: e.clientX - popupDragStartRef.current.x,
      y: e.clientY - popupDragStartRef.current.y
    });
  };

  const handlePopupMouseUp = () => setIsPopupDragging(false);

  const handlePopupApplyUrl = async () => {
    if (!popupUrlInput.trim()) {
      await appAlert('이미지 URL을 입력해주세요.');
      return;
    }
    handlePopupChange('image', withImageVersion(popupUrlInput.trim()));
    setShowPopupUrlModal(false);
    setPopupUrlInput('');
    showToast('✨ 팝업 이미지가 적용되었습니다.');
  };


  const handleSaveCloudinaryConfig = async () => {
    localStorage.setItem('cloudinary_cloud_name', cloudName);
    localStorage.setItem('cloudinary_upload_preset', uploadPreset);
    setCloudinaryConfig(cloudName, uploadPreset);
    
    // Supabase 클라우드에도 저장하여 다른 컴퓨터에서 접속 시 자동으로 적용되도록 함
    try {
      await supabaseService.saveCloudinaryConfig(cloudName, uploadPreset);
      await appAlert('✅ Cloudinary 이미지 서버 설정이 저장되었습니다!\n\n클라우드(Supabase)에도 동기화되어 이제 다른 컴퓨터 및 모바일 기기에서도 동일한 이미지 서버가 자동으로 적용됩니다.');
    } catch (e) {
      await appAlert('Cloudinary 설정이 로컬에 저장되었습니다.');
    }
    setShowCloudinaryConfig(false);
  };

  const handleSaveSupabaseConfig = async () => {
    const success = updateSupabaseCredentials(sbUrl, sbAnonKey);
    if (success) {
      await appAlert('✅ Supabase 연결 설정이 저장되었습니다!\n\n페이지가 새로고침되며 Supabase 클라우드 데이터와 연동됩니다.');
      window.location.reload();
    } else {
      await appAlert('⚠️ 설정이 로컬에 저장되었습니다. 올바른 URL(https://...)과 Anon Key를 입력했는지 확인해주세요.');
    }
  };

  const handleCopySupabaseSql = () => {
    const sqlText = `-- =====================================================================
-- 망고투어 (MANGO TOUR) Supabase 보안 강화 스키마 및 RLS 스크립트
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.settings (id TEXT PRIMARY KEY, hero_images JSONB, menu_items JSONB, cloudinary_config JSONB, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.products (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.videos (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.posts (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.pages (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.popup (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.custom_packages (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.chat_messages (id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, sender TEXT, user_id TEXT, user_name TEXT, user_nickname TEXT, is_admin BOOLEAN DEFAULT FALSE, text TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS sender TEXT;
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS user_id TEXT;
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS user_name TEXT;
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS user_nickname TEXT;
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;
ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
DO $$ BEGIN ALTER TABLE public.chat_messages ALTER COLUMN user_id DROP NOT NULL; EXCEPTION WHEN undefined_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE public.chat_messages ALTER COLUMN sender DROP NOT NULL; EXCEPTION WHEN undefined_column THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.inquiries (id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, data JSONB NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, nickname TEXT, role TEXT DEFAULT 'user', password_hash TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW());
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS nickname TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE TABLE IF NOT EXISTS public.app_secrets (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());

INSERT INTO public.users (id, username, nickname, role, password_hash)
VALUES ('admin_primary', 'admin', '관리자', 'admin', NULL)
ON CONFLICT (username) DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_mango_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_headers JSONB;
  v_secret TEXT;
  v_expected TEXT;
BEGIN
  v_headers := COALESCE(NULLIF(current_setting('request.headers', true), ''), '{}')::jsonb;
  v_secret := COALESCE(v_headers->>'x-mango-admin-key', '');
  IF v_secret = '' THEN RETURN FALSE; END IF;
  SELECT value INTO v_expected FROM public.app_secrets WHERE key = 'admin_api_hash' LIMIT 1;
  IF v_expected IS NULL OR v_expected = '' THEN RETURN FALSE; END IF;
  RETURN encode(digest(v_secret, 'sha256'), 'hex') = v_expected;
EXCEPTION WHEN OTHERS THEN
  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_mango_admin_password(p_admin_password TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_api_token TEXT;
  v_api_hash TEXT;
BEGIN
  IF p_admin_password IS NULL OR length(trim(p_admin_password)) = 0 THEN
    RAISE EXCEPTION 'Admin password cannot be empty';
  END IF;
  v_api_token := encode(digest('mango-admin-api:' || trim(p_admin_password), 'sha256'), 'hex');
  v_api_hash := encode(digest(v_api_token, 'sha256'), 'hex');
  INSERT INTO public.app_secrets (key, value, updated_at)
  VALUES ('admin_api_hash', v_api_hash, NOW())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.set_mango_admin_password(TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_username_exists(p_username TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_username IS NULL OR length(trim(p_username)) = 0 THEN RETURN FALSE; END IF;
  RETURN EXISTS (SELECT 1 FROM public.users WHERE lower(trim(username)) = lower(trim(p_username)));
END;
$$;

CREATE OR REPLACE FUNCTION public.register_member(p_id TEXT, p_username TEXT, p_nickname TEXT, p_password_hash TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_username TEXT := trim(COALESCE(p_username, ''));
  v_clean_nickname TEXT := COALESCE(NULLIF(trim(COALESCE(p_nickname, '')), ''), v_clean_username);
  v_row public.users%ROWTYPE;
BEGIN
  IF v_clean_username = '' OR COALESCE(p_password_hash, '') = '' THEN
    RETURN jsonb_build_object('success', false, 'code', 'VALIDATION_ERROR', 'message', '아이디와 비밀번호를 입력해주세요.');
  END IF;
  IF lower(v_clean_username) = 'admin' THEN
    RETURN jsonb_build_object('success', false, 'code', 'RESERVED_USERNAME', 'message', '사용할 수 없는 아이디입니다.');
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE lower(trim(username)) = lower(v_clean_username)) THEN
    RETURN jsonb_build_object('success', false, 'code', 'DUPLICATE_USERNAME', 'message', '이미 사용 중인 아이디입니다.');
  END IF;
  INSERT INTO public.users (id, username, nickname, role, password_hash, created_at, updated_at)
  VALUES (p_id, v_clean_username, v_clean_nickname, 'user', p_password_hash, NOW(), NOW())
  RETURNING * INTO v_row;
  RETURN jsonb_build_object('success', true, 'user', jsonb_build_object('id', v_row.id, 'username', v_row.username, 'nickname', v_row.nickname, 'role', v_row.role, 'created_at', v_row.created_at));
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('success', false, 'code', 'DUPLICATE_USERNAME', 'message', '이미 사용 중인 아이디입니다.');
END;
$$;

CREATE OR REPLACE FUNCTION public.get_member_login_challenge(p_username TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hash TEXT;
  v_parts TEXT[];
BEGIN
  SELECT password_hash INTO v_hash FROM public.users WHERE lower(trim(username)) = lower(trim(COALESCE(p_username, ''))) LIMIT 1;
  IF NOT FOUND OR v_hash IS NULL OR v_hash = '' THEN
    RETURN jsonb_build_object('found', false);
  END IF;
  IF v_hash LIKE 'sha256$%' THEN
    v_parts := string_to_array(v_hash, '$');
    IF array_length(v_parts, 1) = 3 THEN
      RETURN jsonb_build_object('found', true, 'format', 'salted_sha256', 'salt', v_parts[2]);
    END IF;
    RETURN jsonb_build_object('found', true, 'format', 'sha256');
  END IF;
  RETURN jsonb_build_object('found', true, 'format', 'legacy_base64');
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_member_login_hash(p_username TEXT, p_candidate_hash TEXT, p_upgrade_salted_hash TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.users%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.users WHERE lower(trim(username)) = lower(trim(COALESCE(p_username, ''))) LIMIT 1;
  IF NOT FOUND OR v_row.password_hash IS NULL OR v_row.password_hash = '' THEN
    RETURN jsonb_build_object('success', false);
  END IF;
  IF v_row.password_hash = COALESCE(p_candidate_hash, '') THEN
    IF v_row.password_hash NOT LIKE 'sha256$%' AND p_upgrade_salted_hash IS NOT NULL AND p_upgrade_salted_hash LIKE 'sha256$%$%' THEN
      UPDATE public.users SET password_hash = p_upgrade_salted_hash, updated_at = NOW() WHERE id = v_row.id;
    END IF;
    RETURN jsonb_build_object('success', true, 'user', jsonb_build_object('id', v_row.id, 'username', v_row.username, 'nickname', COALESCE(v_row.nickname, v_row.username), 'role', COALESCE(v_row.role, 'user'), 'created_at', v_row.created_at));
  END IF;
  RETURN jsonb_build_object('success', false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_username_exists(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_member(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_member_login_challenge(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_member_login_hash(TEXT, TEXT, TEXT) TO anon, authenticated;

ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.popup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_secrets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public full access to settings" ON public.settings;
DROP POLICY IF EXISTS "Public full access to products" ON public.products;
DROP POLICY IF EXISTS "Public full access to videos" ON public.videos;
DROP POLICY IF EXISTS "Public full access to posts" ON public.posts;
DROP POLICY IF EXISTS "Public full access to pages" ON public.pages;
DROP POLICY IF EXISTS "Public full access to popup" ON public.popup;
DROP POLICY IF EXISTS "Public full access to custom_packages" ON public.custom_packages;
DROP POLICY IF EXISTS "Public full access to chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Public full access to inquiries" ON public.inquiries;
DROP POLICY IF EXISTS "Public full access to users" ON public.users;

REVOKE SELECT ON public.users FROM anon, authenticated;
GRANT SELECT (id, username, nickname, role, created_at, updated_at) ON public.users TO anon, authenticated;

DROP POLICY IF EXISTS "Public read settings" ON public.settings;
DROP POLICY IF EXISTS "Admin write settings" ON public.settings;
CREATE POLICY "Public read settings" ON public.settings FOR SELECT USING (true);
CREATE POLICY "Admin write settings" ON public.settings FOR ALL USING (public.is_mango_admin()) WITH CHECK (public.is_mango_admin());

DROP POLICY IF EXISTS "Public read products" ON public.products;
DROP POLICY IF EXISTS "Admin write products" ON public.products;
CREATE POLICY "Public read products" ON public.products FOR SELECT USING (true);
CREATE POLICY "Admin write products" ON public.products FOR ALL USING (public.is_mango_admin()) WITH CHECK (public.is_mango_admin());

DROP POLICY IF EXISTS "Public read videos" ON public.videos;
DROP POLICY IF EXISTS "Admin write videos" ON public.videos;
CREATE POLICY "Public read videos" ON public.videos FOR SELECT USING (true);
CREATE POLICY "Admin write videos" ON public.videos FOR ALL USING (public.is_mango_admin()) WITH CHECK (public.is_mango_admin());

DROP POLICY IF EXISTS "Public read pages" ON public.pages;
DROP POLICY IF EXISTS "Admin write pages" ON public.pages;
CREATE POLICY "Public read pages" ON public.pages FOR SELECT USING (true);
CREATE POLICY "Admin write pages" ON public.pages FOR ALL USING (public.is_mango_admin()) WITH CHECK (public.is_mango_admin());

DROP POLICY IF EXISTS "Public read popup" ON public.popup;
DROP POLICY IF EXISTS "Admin write popup" ON public.popup;
CREATE POLICY "Public read popup" ON public.popup FOR SELECT USING (true);
CREATE POLICY "Admin write popup" ON public.popup FOR ALL USING (public.is_mango_admin()) WITH CHECK (public.is_mango_admin());

DROP POLICY IF EXISTS "Public read custom_packages" ON public.custom_packages;
DROP POLICY IF EXISTS "Admin write custom_packages" ON public.custom_packages;
CREATE POLICY "Public read custom_packages" ON public.custom_packages FOR SELECT USING (true);
CREATE POLICY "Admin write custom_packages" ON public.custom_packages FOR ALL USING (public.is_mango_admin()) WITH CHECK (public.is_mango_admin());

DROP POLICY IF EXISTS "Public read posts" ON public.posts;
DROP POLICY IF EXISTS "Public insert posts" ON public.posts;
DROP POLICY IF EXISTS "Public update posts" ON public.posts;
DROP POLICY IF EXISTS "Admin delete posts" ON public.posts;
CREATE POLICY "Public read posts" ON public.posts FOR SELECT USING (true);
CREATE POLICY "Public insert posts" ON public.posts FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update posts" ON public.posts FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "Admin delete posts" ON public.posts FOR DELETE USING (public.is_mango_admin());

DROP POLICY IF EXISTS "Public read chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Public insert chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Admin modify chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Admin delete chat_messages" ON public.chat_messages;
CREATE POLICY "Public read chat_messages" ON public.chat_messages FOR SELECT USING (true);
CREATE POLICY "Public insert chat_messages" ON public.chat_messages FOR INSERT WITH CHECK (COALESCE(is_admin, false) = false OR public.is_mango_admin());
CREATE POLICY "Admin modify chat_messages" ON public.chat_messages FOR UPDATE USING (public.is_mango_admin()) WITH CHECK (public.is_mango_admin());
CREATE POLICY "Admin delete chat_messages" ON public.chat_messages FOR DELETE USING (public.is_mango_admin());

DROP POLICY IF EXISTS "Public insert inquiries" ON public.inquiries;
DROP POLICY IF EXISTS "Admin manage inquiries" ON public.inquiries;
DROP POLICY IF EXISTS "Admin update inquiries" ON public.inquiries;
DROP POLICY IF EXISTS "Admin delete inquiries" ON public.inquiries;
CREATE POLICY "Public insert inquiries" ON public.inquiries FOR INSERT WITH CHECK (true);
CREATE POLICY "Admin manage inquiries" ON public.inquiries FOR SELECT USING (public.is_mango_admin());
CREATE POLICY "Admin update inquiries" ON public.inquiries FOR UPDATE USING (public.is_mango_admin()) WITH CHECK (public.is_mango_admin());
CREATE POLICY "Admin delete inquiries" ON public.inquiries FOR DELETE USING (public.is_mango_admin());

DROP POLICY IF EXISTS "Admin read users" ON public.users;
DROP POLICY IF EXISTS "Admin manage users" ON public.users;
DROP POLICY IF EXISTS "Admin insert users" ON public.users;
DROP POLICY IF EXISTS "Admin update users" ON public.users;
DROP POLICY IF EXISTS "Admin delete users" ON public.users;
CREATE POLICY "Admin read users" ON public.users FOR SELECT USING (public.is_mango_admin());
CREATE POLICY "Admin insert users" ON public.users FOR INSERT WITH CHECK (public.is_mango_admin());
CREATE POLICY "Admin update users" ON public.users FOR UPDATE USING (public.is_mango_admin()) WITH CHECK (public.is_mango_admin());
CREATE POLICY "Admin delete users" ON public.users FOR DELETE USING (public.is_mango_admin());

CREATE TABLE IF NOT EXISTS public.site_visitors (visit_date DATE NOT NULL, visitor_id TEXT NOT NULL, first_seen_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (visit_date, visitor_id));
CREATE INDEX IF NOT EXISTS idx_site_visitors_date ON public.site_visitors (visit_date);
INSERT INTO public.site_visitors (visit_date, visitor_id, first_seen_at)
SELECT (data->>'visitDate')::date, trim(data->>'visitorId'), MIN(created_at)
FROM public.inquiries
WHERE data->>'type' = '__visitor_ping__' AND (data->>'visitDate') ~ '^\\d{4}-\\d{2}-\\d{2}$' AND length(trim(COALESCE(data->>'visitorId', ''))) BETWEEN 8 AND 128
GROUP BY (data->>'visitDate')::date, trim(data->>'visitorId')
ON CONFLICT (visit_date, visitor_id) DO NOTHING;
ALTER TABLE public.site_visitors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public insert site_visitors" ON public.site_visitors;
DROP POLICY IF EXISTS "Admin read site_visitors" ON public.site_visitors;
CREATE POLICY "Public insert site_visitors" ON public.site_visitors FOR INSERT WITH CHECK (length(trim(visitor_id)) BETWEEN 8 AND 128);
CREATE POLICY "Admin read site_visitors" ON public.site_visitors FOR SELECT USING (public.is_mango_admin());

CREATE OR REPLACE FUNCTION public.record_site_visit(p_visit_date TEXT, p_visitor_id TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_date DATE; v_kst_today DATE; v_clean_id TEXT := trim(COALESCE(p_visitor_id, ''));
BEGIN
  IF p_visit_date IS NULL OR p_visit_date !~ '^\\d{4}-\\d{2}-\\d{2}$' THEN RETURN jsonb_build_object('success', false, 'reason', 'INVALID_DATE'); END IF;
  IF length(v_clean_id) < 8 OR length(v_clean_id) > 128 THEN RETURN jsonb_build_object('success', false, 'reason', 'INVALID_VISITOR_ID'); END IF;
  v_date := p_visit_date::date;
  v_kst_today := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
  IF v_date < (v_kst_today - 1) OR v_date > (v_kst_today + 1) THEN v_date := v_kst_today; END IF;
  INSERT INTO public.site_visitors (visit_date, visitor_id, first_seen_at) VALUES (v_date, v_clean_id, NOW()) ON CONFLICT (visit_date, visitor_id) DO NOTHING;
  RETURN jsonb_build_object('success', true, 'visitDate', to_char(v_date, 'YYYY-MM-DD'));
END; $$;

CREATE OR REPLACE FUNCTION public.get_visitor_stats(p_today TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_today DATE; v_today_count BIGINT := 0; v_total_count BIGINT := 0; v_start_date DATE;
BEGIN
  v_today := CASE WHEN p_today IS NOT NULL AND p_today ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN p_today::date ELSE (NOW() AT TIME ZONE 'Asia/Seoul')::date END;
  SELECT COUNT(*) INTO v_today_count FROM public.site_visitors WHERE visit_date = v_today;
  SELECT COUNT(*), MIN(visit_date) INTO v_total_count, v_start_date FROM public.site_visitors;
  RETURN jsonb_build_object('todayVisitors', COALESCE(v_today_count, 0), 'totalVisitors', COALESCE(v_total_count, 0), 'startDate', to_char(COALESCE(v_start_date, v_today), 'YYYY-MM-DD'));
END; $$;

GRANT EXECUTE ON FUNCTION public.record_site_visit(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_visitor_stats(TEXT) TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.site_visitor_daily_logs (
  visit_date DATE NOT NULL,
  ip_address TEXT NOT NULL,
  country_code TEXT DEFAULT 'UNKNOWN',
  country_name TEXT DEFAULT '알 수 없음',
  region TEXT DEFAULT '',
  city TEXT DEFAULT '',
  isp TEXT DEFAULT '',
  device_type TEXT DEFAULT 'PC',
  browser_name TEXT DEFAULT '',
  visitor_id TEXT DEFAULT '',
  visit_count INTEGER NOT NULL DEFAULT 1,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (visit_date, ip_address)
);
CREATE INDEX IF NOT EXISTS idx_site_visitor_daily_logs_date_last_seen ON public.site_visitor_daily_logs (visit_date, last_seen_at DESC);
ALTER TABLE public.site_visitor_daily_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin read site_visitor_daily_logs" ON public.site_visitor_daily_logs;
DROP POLICY IF EXISTS "Admin delete site_visitor_daily_logs" ON public.site_visitor_daily_logs;
CREATE POLICY "Admin read site_visitor_daily_logs" ON public.site_visitor_daily_logs FOR SELECT USING (public.is_mango_admin());
CREATE POLICY "Admin delete site_visitor_daily_logs" ON public.site_visitor_daily_logs FOR DELETE USING (public.is_mango_admin());

CREATE OR REPLACE FUNCTION public.record_daily_visitor_log(p_visit_date TEXT, p_ip_address TEXT, p_country_code TEXT DEFAULT 'UNKNOWN', p_country_name TEXT DEFAULT '알 수 없음', p_region TEXT DEFAULT '', p_city TEXT DEFAULT '', p_isp TEXT DEFAULT '', p_device_type TEXT DEFAULT 'PC', p_browser_name TEXT DEFAULT '', p_visitor_id TEXT DEFAULT '')
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_kst_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date;
  v_date DATE := v_kst_today;
  v_ip TEXT := left(trim(COALESCE(p_ip_address, '')), 64);
  v_country_code TEXT := upper(left(trim(COALESCE(p_country_code, 'UNKNOWN')), 16));
  v_country_name TEXT := left(trim(COALESCE(p_country_name, '알 수 없음')), 80);
  v_region TEXT := left(trim(COALESCE(p_region, '')), 100);
  v_city TEXT := left(trim(COALESCE(p_city, '')), 100);
  v_isp TEXT := left(trim(COALESCE(p_isp, '')), 140);
  v_device TEXT := left(trim(COALESCE(p_device_type, 'PC')), 40);
  v_browser TEXT := left(trim(COALESCE(p_browser_name, '')), 60);
  v_visitor_id TEXT := left(trim(COALESCE(p_visitor_id, '')), 128);
BEGIN
  IF length(v_ip) < 3 THEN RETURN jsonb_build_object('success', false, 'reason', 'INVALID_IP'); END IF;
  IF p_visit_date IS NOT NULL AND p_visit_date ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN
    v_date := p_visit_date::date;
    IF v_date < (v_kst_today - 1) OR v_date > (v_kst_today + 1) THEN v_date := v_kst_today; END IF;
  END IF;
  DELETE FROM public.site_visitor_daily_logs WHERE visit_date < v_kst_today;
  INSERT INTO public.site_visitor_daily_logs (visit_date, ip_address, country_code, country_name, region, city, isp, device_type, browser_name, visitor_id, visit_count, first_seen_at, last_seen_at)
  VALUES (v_date, v_ip, CASE WHEN v_country_code = '' THEN 'UNKNOWN' ELSE v_country_code END, CASE WHEN v_country_name = '' THEN '알 수 없음' ELSE v_country_name END, v_region, v_city, v_isp, CASE WHEN v_device = '' THEN 'PC' ELSE v_device END, v_browser, v_visitor_id, 1, NOW(), NOW())
  ON CONFLICT (visit_date, ip_address) DO UPDATE SET
    visit_count = public.site_visitor_daily_logs.visit_count + 1,
    last_seen_at = NOW(),
    country_code = CASE WHEN EXCLUDED.country_code NOT IN ('', 'UNKNOWN') THEN EXCLUDED.country_code ELSE public.site_visitor_daily_logs.country_code END,
    country_name = CASE WHEN EXCLUDED.country_name NOT IN ('', '알 수 없음') THEN EXCLUDED.country_name ELSE public.site_visitor_daily_logs.country_name END,
    region = CASE WHEN EXCLUDED.region <> '' THEN EXCLUDED.region ELSE public.site_visitor_daily_logs.region END,
    city = CASE WHEN EXCLUDED.city <> '' THEN EXCLUDED.city ELSE public.site_visitor_daily_logs.city END,
    isp = CASE WHEN EXCLUDED.isp <> '' THEN EXCLUDED.isp ELSE public.site_visitor_daily_logs.isp END,
    device_type = CASE WHEN EXCLUDED.device_type <> '' THEN EXCLUDED.device_type ELSE public.site_visitor_daily_logs.device_type END,
    browser_name = CASE WHEN EXCLUDED.browser_name <> '' THEN EXCLUDED.browser_name ELSE public.site_visitor_daily_logs.browser_name END,
    visitor_id = CASE WHEN EXCLUDED.visitor_id <> '' THEN EXCLUDED.visitor_id ELSE public.site_visitor_daily_logs.visitor_id END;
  RETURN jsonb_build_object('success', true, 'visitDate', to_char(v_date, 'YYYY-MM-DD'));
END; $$;

CREATE OR REPLACE FUNCTION public.get_daily_visitor_logs(p_today TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_kst_today DATE := (NOW() AT TIME ZONE 'Asia/Seoul')::date; v_today DATE; v_logs JSONB;
BEGIN
  IF NOT public.is_mango_admin() THEN RAISE EXCEPTION 'Admin authentication required' USING ERRCODE = '42501'; END IF;
  v_today := CASE WHEN p_today IS NOT NULL AND p_today ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN p_today::date ELSE v_kst_today END;
  DELETE FROM public.site_visitor_daily_logs WHERE visit_date < v_kst_today;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('visitDate', to_char(l.visit_date, 'YYYY-MM-DD'), 'ip', l.ip_address, 'countryCode', l.country_code, 'countryName', l.country_name, 'region', l.region, 'city', l.city, 'isp', l.isp, 'deviceType', l.device_type, 'browserName', l.browser_name, 'visitorId', l.visitor_id, 'visitCount', l.visit_count, 'firstSeenAt', l.first_seen_at, 'lastSeenAt', l.last_seen_at) ORDER BY l.last_seen_at DESC), '[]'::jsonb)
  INTO v_logs FROM public.site_visitor_daily_logs l WHERE l.visit_date = v_today;
  RETURN jsonb_build_object('visitDate', to_char(v_today, 'YYYY-MM-DD'), 'logs', COALESCE(v_logs, '[]'::jsonb));
END; $$;

GRANT EXECUTE ON FUNCTION public.record_daily_visitor_log(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_visitor_logs(TEXT) TO anon, authenticated;

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.users; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- [필수] 아래 문자열을 Vercel 환경변수 VITE_ADMIN_PASSWORD 와 동일하게 입력해 1회 실행하세요:
-- SELECT public.set_mango_admin_password('여기에_설정한_VITE_ADMIN_PASSWORD');`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(sqlText).then(() => {
        void appAlert('📋 보안 강화 Supabase SQL이 복사되었습니다!\n\nSupabase 대시보드 -> [SQL Editor] -> [New Query]에 붙여넣고 실행한 뒤, 마지막 줄의 set_mango_admin_password(...)도 환경변수 VITE_ADMIN_PASSWORD와 동일하게 1회 실행해 주세요.');
      }).catch(() => {
        void appPrompt('아래 SQL 코드를 복사하여 Supabase SQL Editor에서 실행하세요:', sqlText);
      });
    } else {
      void appPrompt('아래 SQL 코드를 복사하여 Supabase SQL Editor에서 실행하세요:', sqlText);
    }
  };

  const handleSeedAllToSupabase = async () => {
    const currentUrl = (sbUrl || localStorage.getItem('sb_url') || (import.meta as any).env?.VITE_SUPABASE_URL || '').trim();
    const currentKey = (sbAnonKey || localStorage.getItem('sb_anon_key') || (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '').trim();

    if (!currentUrl || !currentKey || !currentUrl.startsWith('https://')) {
      await appAlert('⚠️ Supabase 연결 정보(URL 및 Key)가 아직 입력되지 않았습니다.\n\n위의 [Project URL (API URL)] 칸에 https://로 시작하는 주소와\n[Anon Public Key] 칸에 anon 키를 입력하신 후 다시 클릭해 주세요.');
      return;
    }

    // 자동으로 자격 증명 갱신 및 연결
    updateSupabaseCredentials(currentUrl, currentKey);

    if (!getAdminSessionToken()) {
      await appAlert('⚠️ 현재 탭에 관리자 클라우드 쓰기 인증 토큰이 없습니다.\n\n보안을 위해 로그아웃 후 관리자 비밀번호로 다시 로그인하신 다음 일괄 전송을 눌러주세요.');
      onRequestAdminReauth?.();
      return;
    }

    if (!(await appConfirm('현재 웹사이트의 모든 상품, 지역 사진/옵션 풀, 골프/호텔 페이지 이미지, 메인 슬라이드, 메뉴, 맞춤 여행 패키지 데이터를 Supabase 클라우드로 일괄 전송하시겠습니까?\n\n(Supabase에 데이터가 성공적으로 채워지면 전 세계 모든 고객에게 실시간 반영됩니다)'))) {
      return;
    }
    
    setIsSeedingSupabase(true);
    try {
      await supabaseService.seedAllToSupabase({
        products,
        videos,
        posts,
        customPackages,
        heroImages,
        menuItems,
        cloudinaryConfig: { cloudName, uploadPreset },
        popup,
        recommendedDiscountPopup,
        notices,
        quotationSettings,
        masterOptionPool,
        pageContents
      });
      await appAlert('🎉 축하합니다! 웹사이트의 모든 상품/지역 이미지/투어/페이지/슬라이드 데이터가 Supabase 클라우드로 성공적으로 저장되었습니다.\n\n이제 홈페이지에 접속하는 모든 고객이 이 클라우드 데이터를 실시간으로 보게 됩니다.');
    } catch (e: any) {
      console.error("Supabase seed error:", e);
      await appAlert('❌ 전송 실패: ' + (e?.message || e) + '\n\n테이블이 아직 생성되지 않았다면, 위의 [📋 원클릭 테이블 생성 SQL 복사] 버튼을 누른 후 Supabase 콘솔 SQL Editor에서 Run을 먼저 실행해 주세요.');
    } finally {
      setIsSeedingSupabase(false);
    }
  };

  const handleRefreshUsersClick = async () => {
    if (isRefreshingUsers) return;
    setIsRefreshingUsers(true);
    try {
      let latest: User[] | null = null;
      if (onRefreshUsers) {
        latest = await onRefreshUsers();
      } else {
        latest = await supabaseService.loadUsers();
        if (latest && latest.length > 0 && onUpdateUsers) {
          onUpdateUsers(latest);
        }
      }
      const count = latest ? latest.length : users.length;
      showToast(`🔄 회원 목록을 최신 상태로 불러왔습니다. (총 ${count}명)`);
    } finally {
      setIsRefreshingUsers(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAddingUser) return;
    const cleanUsername = newUsername.trim();
    if (!cleanUsername || !newPassword.trim()) {
      await appAlert('아이디와 비밀번호를 입력해주세요.');
      return;
    }
    if (users.some(u => (u.username || '').trim().toLowerCase() === cleanUsername.toLowerCase())) {
      await appAlert('이미 존재하는 아이디입니다.');
      return;
    }

    const newUser: User = {
      id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      username: cleanUsername,
      role: newRole,
      nickname: newNickname.trim() || cleanUsername
    };

    setIsAddingUser(true);
    try {
      const res = await supabaseService.registerUser(newUser, newPassword);
      if (!res.success || !res.user) {
        await appAlert(res.message || '회원 등록 저장에 실패했습니다. 잠시 후 다시 시도해주세요.');
        if (res.code === 'DUPLICATE_USERNAME') {
          onRefreshUsers?.();
        }
        return;
      }

      const savedUser = res.user;
      const nextUsers = [savedUser, ...users.filter(u => u.username !== savedUser.username)];
      if (onUpdateUsers) onUpdateUsers(nextUsers);
      try {
        localStorage.setItem('mango_users_db', JSON.stringify(nextUsers));
      } catch {}

      showToast(`✅ '${cleanUsername}' 회원이 등록되었습니다.`);
      setShowAddUserModal(false);
      setNewUsername('');
      setNewPassword('');
      setNewNickname('');
      setNewRole('user');
    } finally {
      setIsAddingUser(false);
    }
  };

  const handleToggleUserRole = async (targetUser: User) => {
    if (targetUser.username === 'admin') {
      await appAlert('기본 최고 관리자(admin)의 권한은 변경할 수 없습니다.');
      return;
    }
    const nextRole: 'admin' | 'user' = targetUser.role === 'admin' ? 'user' : 'admin';
    const nextUsers = users.map(u => u.id === targetUser.id ? { ...u, role: nextRole } : u);
    if (onUpdateUsers) onUpdateUsers(nextUsers);
    try {
      localStorage.setItem('mango_users_db', JSON.stringify(nextUsers));
    } catch {}

    try {
      await supabaseService.updateUserRole(targetUser.id, nextRole);
      showToast(`'${targetUser.username}' 회원의 권한이 [${nextRole.toUpperCase()}]로 변경되었습니다.`);
    } catch (err) {
      console.warn("Supabase user role update notice:", err);
    }
  };

  const handleDeleteUser = async (targetUser: User) => {
    if (targetUser.username === 'admin') {
      await appAlert('기본 최고 관리자(admin) 계정은 삭제할 수 없습니다.');
      return;
    }
    if (!(await appConfirm(`'${targetUser.username}' (${targetUser.nickname || '회원'}) 계정을 정말 삭제하시겠습니까?`))) return;

    const nextUsers = users.filter(u => u.id !== targetUser.id);
    if (onUpdateUsers) onUpdateUsers(nextUsers);
    try {
      localStorage.setItem('mango_users_db', JSON.stringify(nextUsers));
    } catch {}

    try {
      await supabaseService.deleteUser(targetUser.id);
      showToast(`🗑️ '${targetUser.username}' 회원이 삭제되었습니다.`);
    } catch (err) {
      console.warn("Supabase user delete notice:", err);
    }
  };

  // 다른 컴퓨터 동기화용 원클릭 링크 복사 (Cloudinary & Supabase)
  const handleCopySyncUrl = () => {
    const configPayload = {
      cloudName,
      uploadPreset,
      sbUrl,
      sbAnonKey
    };

    const encoded = btoa(encodeURIComponent(JSON.stringify(configPayload)));
    const origin = window.location.origin;
    const pathname = window.location.pathname;
    const syncUrl = `${origin}${pathname}?sync_config=${encoded}`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(syncUrl).then(() => {
        void appAlert('🔗 [다른 컴퓨터 원클릭 동기화 링크]가 클립보드에 복사되었습니다!\n\n다른 컴퓨터나 휴대폰의 웹 브라우저에서 이 링크를 한 번만 열면 이미지 서버 및 DB 설정이 즉시 자동으로 동기화됩니다.');
      }).catch(() => {
        void appPrompt('아래 동기화 링크를 복사하여 다른 컴퓨터에서 접속하세요:', syncUrl);
      });
    } else {
      void appPrompt('아래 동기화 링크를 복사하여 다른 컴퓨터에서 접속하세요:', syncUrl);
    }
  };

  const handleExportData = async () => {
    const data = {
      heroImages,
      menuItems,
      products,
      customPackages,
      masterOptionPool,
      videos,
      posts,
      pageContents,
      notices,
      popup,
      recommendedDiscountPopup,
      quotationSettings,
      timestamp: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mango-tour-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    await appAlert('데이터 백업 파일이 다운로드되었습니다. GitHub 저장소의 초기 데이터로 활용할 수 있습니다.');
  };

  const handleConvertVndToUsd = async () => {
    if (!(await appConfirm('모든 상품의 가격을 VND에서 USD로 변환하시겠습니까? (금액을 25,000으로 나눕니다. 이미 달러인 경우 실행하지 마세요!)'))) return;
    const updated = products.map(p => ({
      ...p,
      price: p.price > 10000 ? Math.round(p.price / 25000) : p.price
    }));
    setProducts(updated);
    await appAlert('변환되었습니다. 잠시 후 서버에 자동 저장됩니다.');
  };

  const handleResetToDefaults = async () => {
    if (!(await appConfirm('모든 데이터를 USD 기준의 초기 상태로 리셋하시겠습니까? 현재 저장된 모든 데이터가 삭제됩니다.'))) return;
    
    setHeroImages(HERO_IMAGES);
    setMenuItems(SUB_MENU_ITEMS);
    setProducts(INITIAL_PRODUCTS);
    if (setCustomPackages) setCustomPackages(INITIAL_CUSTOM_PACKAGES);
    setPageContents(INITIAL_PAGE_CONTENTS);
    setVideos(INITIAL_VIDEOS);
    setPosts(INITIAL_POSTS);
    setPopupDraft(INITIAL_POPUP);
    setIsPopupDirty(false);
    setPopup(INITIAL_POPUP);
    
    await appAlert('초기 데이터로 복구되었습니다. 잠시 후 서버와 동기화됩니다.');
  };

  const handleSyncFromGoogleSheet = async () => {
    if (!(await appConfirm('구글 시트에서 데이터를 가져와 상품 목록을 업데이트하시겠습니까? (기존 상품 목록에 추가됩니다)'))) return;
    
    setIsSyncing(true);
    try {
      const sheetData = await fetchGoogleSheetData();
      if (sheetData && sheetData.length > 0) {
        const newProducts: Product[] = sheetData.map((row, index) => {
          const productName = row['상품명'] || row['productName'] || row['name'] || row['col_2'] || '새 상품';
          const priceStr = String(row['기본 단가'] || row['price'] || row['col_3'] || '0').replace(/,/g, '');
          const theme = String(row['테마'] || row['theme'] || row['category'] || row['col_1'] || '').trim();
          
          let type: 'golf' | 'tour' | 'hotel' = 'tour';
          if (theme.includes('골프')) type = 'golf';
          if (theme.includes('호텔') || theme.includes('숙박')) type = 'hotel';

          return {
            id: `gs-${Date.now()}-${index}`,
            title: String(productName),
            description: String(row['설명'] || row['description'] || row['col_5'] || '구글 시트에서 가져온 상품입니다.'),
            image: String(row['이미지'] || row['image'] || row['col_6'] || 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=800'),
            price: parseInt(priceStr) || 0,
            location: String(row['지역'] || row['location'] || row['col_0'] || '지역').trim(),
            duration: String(row['기간'] || row['duration'] || '3박 5일'),
            type: type,
            itinerary: []
          };
        });

        const existingTitles = new Set(products.map(p => p.title));
        const uniqueNewProducts = newProducts.filter(p => !existingTitles.has(p.title));

        if (uniqueNewProducts.length === 0) {
          await appAlert('새로 추가할 상품이 없습니다. (이미 모든 상품이 등록되어 있습니다)');
        } else {
          setProducts([...uniqueNewProducts, ...products]);
          await appAlert(`${uniqueNewProducts.length}개의 새로운 상품이 구글 시트에서 성공적으로 동기화되었습니다!`);
        }
      } else {
        await appAlert('구글 시트에서 데이터를 가져오지 못했습니다. 시트 설정을 확인해주세요.');
      }
    } catch (error) {
      console.error("Sync Error:", error);
      await appAlert('동기화 중 오류가 발생했습니다.');
    } finally {
      setIsSyncing(false);
    }
  };

  const renderQuotationVisibilityCard = () => {
    if (!setQuotationSettings && !setAdminShowDetailedCosts) return null;
    return (
      <div className="mb-4 sm:mb-6 mx-2 sm:mx-0 bg-amber-50/90 border border-amber-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-amber-200/70">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-amber-950 flex items-center gap-1.5">
              <span>🔐</span>
              <span>견적서 금액 표시 설정 (추천 상품 · 여행 만들기 공통)</span>
            </h4>
            <p className="text-[11px] sm:text-xs text-amber-800 mt-0.5">
              일반 고객에게 합산 금액과 골프비용만 표시할지, 관리자 접속 시 세부 항목 금액을 보이게 할지 선택합니다.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {setAdminShowDetailedCosts && (
            <div className="bg-white rounded-xl p-3.5 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-gray-900">관리자 접속 시 화면 표시</div>
                <div className="text-[11px] text-gray-500 mt-0.5">
                  견적서 모달·플래너 상단에서도 실시간 전환 가능합니다.
                </div>
              </div>
              <div className="inline-flex bg-gray-100 p-0.5 rounded-xl border border-gray-200 shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setAdminShowDetailedCosts(false)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                    !adminShowDetailedCosts ? 'bg-[#0A7E54] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  합산·골프만
                </button>
                <button
                  type="button"
                  onClick={() => setAdminShowDetailedCosts(true)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                    adminShowDetailedCosts ? 'bg-[#0A7E54] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  세부금액 전체
                </button>
              </div>
            </div>
          )}

          {setQuotationSettings && (
            <div className="bg-white rounded-xl p-3.5 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-gray-900">일반 고객 화면 표시 기준</div>
                <div className="text-[11px] text-gray-500 mt-0.5">
                  비로그인 및 일반 회원에게 적용되며 클라우드에 저장됩니다.
                </div>
              </div>
              <div className="inline-flex bg-gray-100 p-0.5 rounded-xl border border-gray-200 shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setQuotationSettings({ showDetailedCostsToCustomers: false })}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                    !quotationSettings.showDetailedCostsToCustomers ? 'bg-[#0A7E54] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  합산·골프만 (권장)
                </button>
                <button
                  type="button"
                  onClick={() => setQuotationSettings({ showDetailedCostsToCustomers: true })}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                    quotationSettings.showDetailedCostsToCustomers ? 'bg-[#0A7E54] text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  전체 공개
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-0 sm:px-4 py-2 sm:py-6 animate-fade-in-up w-full overflow-x-hidden">
      {/* Top Bar: Title & Back Button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5 sm:gap-3 mb-3 px-2.5 sm:px-0">
        <div>
          <h1 className="text-lg sm:text-2xl font-black text-deepgreen flex items-center gap-2">
            <span className="text-2xl sm:text-3xl">🛠️</span> MANGO TOUR 관리 센터
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">베트남 골프/투어 통합 관리 및 실시간 클라우드 연동</p>
        </div>
        <div className="self-end sm:self-auto shrink-0">
          <BackButton onClick={() => setCurrentPage('home')} variant="light" label="메인으로 나가기" className="px-3.5 py-2 text-xs sm:text-sm shadow-xs font-bold whitespace-nowrap" />
        </div>
      </div>

      {/* Top Quick Actions Grid (좌우 여백 없이 칸에 딱 맞게 정렬) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 sm:gap-2 w-full mb-3 sm:mb-4 px-2 sm:px-0">
        <button 
          type="button"
          onClick={handleResetToDefaults} 
          className="w-full py-2.5 px-2.5 sm:px-3 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-xs active:scale-98 whitespace-nowrap"
        >
          <span className="shrink-0 text-base">🔄</span>
          <span className="truncate">데이터 초기화</span>
        </button>
        <button 
          type="button"
          onClick={handleExportData} 
          className="w-full py-2.5 px-2.5 sm:px-3 bg-gray-700 hover:bg-gray-800 text-white border border-gray-700 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-xs active:scale-98 whitespace-nowrap"
        >
          <span className="shrink-0 text-base">💾</span>
          <span className="truncate">데이터 백업</span>
        </button>
        <button 
          type="button"
          onClick={() => setShowCloudinaryConfig(!showCloudinaryConfig)} 
          className={`w-full py-2.5 px-2.5 sm:px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-xs border active:scale-98 whitespace-nowrap ${
            showCloudinaryConfig 
              ? 'bg-pink-600 text-white border-pink-600' 
              : 'bg-pink-50 hover:bg-pink-100 text-pink-700 border-pink-200'
          }`}
        >
          <span className="shrink-0 text-base">🖼️</span>
          <span className="truncate">이미지 서버 설정</span>
        </button>
        <button 
          type="button"
          onClick={() => setShowSupabaseConfig(!showSupabaseConfig)} 
          className={`w-full py-2.5 px-2.5 sm:px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-xs border active:scale-98 whitespace-nowrap ${
            showSupabaseConfig 
              ? 'bg-emerald-600 text-white border-emerald-600' 
              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
          }`}
        >
          <span className="shrink-0 text-base">⚡</span>
          <span className="truncate">Supabase DB 설정</span>
        </button>
        <button 
          type="button"
          onClick={() => setShowDriveConfig(!showDriveConfig)} 
          className={`w-full py-2.5 px-2.5 sm:px-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-xs border active:scale-98 col-span-2 sm:col-span-1 md:col-span-1 whitespace-nowrap ${
            showDriveConfig 
              ? 'bg-blue-600 text-white border-blue-600' 
              : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
          }`}
        >
          <span className="shrink-0 text-base">☁️</span>
          <span className="truncate">구글 드라이브 연동</span>
        </button>
      </div>

      {/* Live Cloud Sync & Admin Write-Token Status Banner */}
      {(() => {
        const hasAdminToken = Boolean(getAdminSessionToken());
        const hasEphemeralUploads =
          heroImages.some(u => typeof u === 'string' && u.startsWith('/uploads/')) ||
          products.some(p => typeof p.image === 'string' && p.image.startsWith('/uploads/')) ||
          (masterOptionPool.diyRegions || []).some(r => typeof r.image === 'string' && r.image.startsWith('/uploads/'));
        const isError = cloudSyncStatus?.state === 'error';
        const isSaving = cloudSyncStatus?.state === 'saving' || isSeedingSupabase;
        const missingTokenWithSupabase = isSupabaseConfigured && !hasAdminToken;

        return (
          <div className={`mb-3 sm:mb-4 mx-2 sm:mx-0 rounded-2xl border p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
            isError || missingTokenWithSupabase
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : !isSupabaseConfigured
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
          }`}>
            <div className="space-y-0.5 min-w-0">
              <div className="font-extrabold flex flex-wrap items-center gap-1.5">
                <span>
                  {!isSupabaseConfigured
                    ? '⚠️ 현재 로컬 전용 모드 (이 브라우저에만 저장됨)'
                    : missingTokenWithSupabase
                      ? '🔐 관리자 클라우드 쓰기 인증 필요 (재로그인 필요)'
                      : isError
                        ? '❌ 클라우드(Supabase) 저장 실패'
                        : isSaving
                          ? '⏳ 클라우드(Supabase)에 변경사항 저장 중...'
                          : cloudSyncStatus?.state === 'synced'
                            ? `✅ 클라우드(Supabase) 동기화 완료 (${cloudSyncStatus.lastSyncedAt || ''})`
                            : '🟢 클라우드(Supabase) 실시간 연동 활성화됨'}
                </span>
              </div>
              <p className="text-[11px] opacity-90 leading-relaxed">
                {!isSupabaseConfigured
                  ? 'Supabase DB가 연결되지 않아 수정한 이미지가 배포된 실제 홈페이지(다른 기기/GitHub 배포)에 반영되지 않습니다. 위 [⚡ Supabase DB 설정]에서 연결해 주세요.'
                  : missingTokenWithSupabase
                    ? '새 탭 또는 재접속 상태여서 보안용 관리자 쓰기 토큰이 비어 있습니다. 아래 [🔑 관리자 재인증] 후 저장해야 실제 홈페이지 DB에 반영됩니다.'
                    : isError
                      ? cloudSyncStatus?.errorMessage
                      : '관리자 대시보드에서 바꾼 이미지는 GitHub 소스 파일이 아닌 Supabase 클라우드 DB를 통해 홈페이지에 즉시 반영됩니다.'}
              </p>
              {hasEphemeralUploads && (
                <p className="text-[11px] font-bold text-amber-800">
                  ⚠️ 일부 이미지가 임시 서버 경로(/uploads/...)로 저장되어 있습니다. Cloudinary 또는 추천 사진/외부 URL을 사용하면 모든 배포 환경에서 깨지지 않습니다.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {missingTokenWithSupabase && onRequestAdminReauth && (
                <button
                  type="button"
                  onClick={onRequestAdminReauth}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-xs cursor-pointer whitespace-nowrap"
                >
                  🔑 관리자 재인증
                </button>
              )}
              {isSupabaseConfigured && onFlushCloudSync && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={async () => {
                    if (!getAdminSessionToken()) {
                      await appAlert('⚠️ 관리자 쓰기 인증 토큰이 없습니다. 먼저 관리자 계정으로 다시 로그인해 주세요.');
                      onRequestAdminReauth?.();
                      return;
                    }
                    const res = await onFlushCloudSync();
                    if (res.success) {
                      showToast('☁️ 모든 이미지와 설정이 클라우드(Supabase)에 즉시 반영되었습니다!');
                    } else {
                      await appAlert('❌ 클라우드 반영 실패:\n\n' + (res.message || '알 수 없는 오류'));
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-xs transition cursor-pointer whitespace-nowrap ${
                    isSaving
                      ? 'bg-gray-300 text-gray-600 cursor-wait'
                      : 'bg-deepgreen hover:bg-emerald-800 text-white'
                  }`}
                >
                  {isSaving ? '⏳ 반영 중...' : '☁️ 지금 클라우드 즉시 반영'}
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Global Upload Loading Indicator */}
      {isUploading && (
        <div className="fixed inset-0 bg-black/50 z-[999] flex items-center justify-center backdrop-blur-sm">
           <div className="bg-white p-8 rounded-3xl flex flex-col items-center gap-6 shadow-2xl max-w-sm w-full mx-4">
              <div className="relative w-20 h-20">
                <div className="absolute inset-0 border-4 border-gray-100 rounded-full"></div>
                <div 
                  className="absolute inset-0 border-4 border-gold-500 rounded-full border-t-transparent animate-spin"
                  style={{ animationDuration: '1s' }}
                ></div>
                <div className="absolute inset-0 flex items-center justify-center font-bold text-deepgreen text-sm">
                  {uploadProgress}%
                </div>
              </div>
              <div className="text-center">
                <p className="font-bold text-deepgreen text-lg mb-1">파일을 업로드 중입니다</p>
                <p className="text-gray-500 text-xs">잠시만 기다려 주세요. 대용량 파일은 시간이 걸릴 수 있습니다.</p>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-gold-500 h-full transition-all duration-300" 
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
           </div>
        </div>
      )}

      {/* Cloudinary Config Panel */}
      {showCloudinaryConfig && (
        <div className="bg-pink-50 border-y sm:border border-pink-100 rounded-none sm:rounded-2xl p-3.5 sm:p-6 mb-4 sm:mb-8 animate-fade-in shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-lg font-bold text-pink-800 flex items-center gap-2">
                  🖼️ Cloudinary 이미지/비디오 서버 설정
                  <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold border border-emerald-200">
                    🌐 클라우드 자동 동기화 지원
                  </span>
                </h3>
                <p className="text-xs text-pink-600 mt-1">
                  여기서 저장한 설정은 <strong>Firestore 클라우드 DB</strong>에 저장되어, <strong>다른 컴퓨터나 휴대폰에서 접속하더라도 자동으로 동일한 이미지 서버 설정이 적용</strong>됩니다.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopySyncUrl}
                  className="px-3 py-1.5 bg-white border border-pink-300 text-pink-700 hover:bg-pink-100 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-xs"
                >
                  🔗 다른 PC 동기화 링크 복사
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                    <label className="block text-[10px] font-bold text-pink-600 mb-1">Cloud Name</label>
                    <input type="text" value={cloudName} onChange={e => setCloudName(e.target.value)} className="w-full p-2.5 rounded-lg border border-pink-200 bg-white focus:outline-none focus:ring-2 focus:ring-pink-400 text-sm" placeholder="your_cloud_name" />
                </div>
                <div>
                    <label className="block text-[10px] font-bold text-pink-600 mb-1">Upload Preset (Unsigned)</label>
                    <input type="text" value={uploadPreset} onChange={e => setUploadPreset(e.target.value)} className="w-full p-2.5 rounded-lg border border-pink-200 bg-white focus:outline-none focus:ring-2 focus:ring-pink-400 text-sm" placeholder="your_preset_name" />
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs text-pink-700 font-medium">
                  {cloudName && uploadPreset ? (
                    <span className="text-emerald-700 flex items-center gap-1 font-bold">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                      현재 이미지 서버 연동 활성화 상태 (Cloud: {cloudName})
                    </span>
                  ) : (
                    <span className="text-amber-700">⚠️ 이미지 서버 미설정 시 기본 저장소 또는 Base64로 처리됩니다.</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button 
                      onClick={handleSaveCloudinaryConfig} 
                      className="px-6 py-2 bg-pink-600 text-white rounded-lg font-bold text-sm hover:bg-pink-700 transition shadow-md flex items-center gap-1.5"
                  >
                      <span>💾</span> 설정 저장 및 클라우드 동기화
                  </button>
                </div>
            </div>

            <div className="mt-4 p-4 bg-white/90 rounded-xl text-xs text-pink-800 space-y-2 border border-pink-200">
                <p className="font-bold text-sm flex items-center gap-2">⚠️ Cloudinary 설정 가이드 및 다른 기기 적용</p>
                <div className="space-y-1.5 pl-1 text-[11px] leading-relaxed text-gray-700">
                  <p>1. <b>클라우드 자동 공유:</b> 여기서 [설정 저장] 버튼을 누르면 Firebase에 자동 저장되어 다른 PC에서 새로고침만 해도 동일한 이미지 서버가 바로 동작합니다.</p>
                  <p>2. <b>Cloud Name:</b> Cloudinary 메인 대시보드 상단의 이름을 입력하세요.</p>
                  <p>3. <b>Upload Preset:</b> Settings &gt; Upload &gt; Upload presets에서 생성한 <strong>Unsigned</strong> 프리셋 이름을 입력하세요.</p>
                  <p className="text-rose-700 font-bold bg-rose-50 p-1.5 rounded border border-rose-200">※ Signing Mode는 반드시 'Unsigned'여야 브라우저에서 직접 다이렉트 업로드가 가능합니다.</p>
                </div>
                <div className="pt-2 border-t border-pink-100 mt-2 flex flex-wrap gap-2">
                  <a href="https://cloudinary.com/console/settings/upload" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 bg-pink-600 text-white px-3 py-1.5 rounded-lg font-bold hover:bg-pink-700 transition text-xs">
                    Cloudinary 콘솔 설정 페이지 바로가기 ↗
                  </a>
                </div>
            </div>
        </div>
      )}

      {/* Supabase Config Panel */}
      {showSupabaseConfig && (
        <div className="bg-emerald-50 border-y sm:border border-emerald-200 rounded-none sm:rounded-2xl p-3.5 sm:p-6 mb-4 sm:mb-8 animate-fade-in shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-lg font-bold text-emerald-950 flex items-center gap-2">
                  ⚡ Supabase 클라우드 데이터베이스 설정
                  <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${
                    isSupabaseConfigured 
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                  }`}>
                    {isSupabaseConfigured ? '🟢 정상 연결됨' : '🟡 설정 대기 중 (안전 로컬 모드)'}
                  </span>
                </h3>
                <p className="text-xs text-emerald-700 mt-1">
                  회원 정보, 상품, 게시판 글이 <strong>Supabase 클라우드 DB</strong>에 안전하게 영구 보존됩니다.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopySupabaseSql}
                  className="px-3.5 py-1.5 bg-emerald-600 text-white hover:bg-emerald-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                  title="Supabase SQL Editor에 복사하여 붙여넣을 수 있는 원클릭 테이블 생성 스크립트입니다."
                >
                  📋 원클릭 테이블 생성 SQL 복사
                </button>
                <a
                  href="https://supabase.com/dashboard"
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-xs"
                >
                  ↗ Supabase 콘솔 바로가기
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                    <label className="block text-[10px] font-bold text-emerald-800 mb-1">Project URL (API URL)</label>
                    <input 
                      type="text" 
                      value={sbUrl} 
                      onChange={e => setSbUrl(e.target.value)} 
                      className="w-full p-2.5 rounded-lg border border-emerald-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm font-mono" 
                      placeholder="https://xxxxxxxxxxxx.supabase.co" 
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-bold text-emerald-800 mb-1">Anon Public Key</label>
                    <input 
                      type="password" 
                      value={sbAnonKey} 
                      onChange={e => setSbAnonKey(e.target.value)} 
                      className="w-full p-2.5 rounded-lg border border-emerald-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm font-mono" 
                      placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..." 
                    />
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs text-emerald-800">
                  {sbUrl && sbAnonKey ? (
                    <span className="font-semibold text-emerald-700">✅ Supabase 연결 정보가 입력되어 있습니다. 아래 [전체 데이터 Supabase로 전송]을 눌러 데이터를 채워주세요.</span>
                  ) : (
                    <span className="text-amber-800 font-semibold">⚠️ 위의 Project URL과 Anon Key를 입력하신 후 [전체 데이터 전송]을 눌러주세요.</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button 
                      type="button"
                      onClick={handleSeedAllToSupabase}
                      disabled={isSeedingSupabase}
                      className={`px-4 py-2 rounded-lg font-bold text-xs sm:text-sm shadow-sm transition flex items-center gap-1.5 cursor-pointer ${
                        isSeedingSupabase 
                          ? 'bg-amber-400 text-white cursor-wait animate-pulse' 
                          : 'bg-amber-600 hover:bg-amber-700 text-white shadow-md active:scale-95'
                      }`}
                      title="현재 웹사이트의 모든 데이터를 Supabase 클라우드로 일괄 전송합니다."
                  >
                      <span>{isSeedingSupabase ? '⏳' : '📤'}</span>
                      <span>{isSeedingSupabase ? '데이터 전송 중...' : '전체 데이터 Supabase로 전송 (초기화)'}</span>
                  </button>
                  <button 
                      type="button"
                      onClick={handleSaveSupabaseConfig} 
                      className="px-6 py-2 bg-emerald-700 text-white rounded-lg font-bold text-sm hover:bg-emerald-800 transition shadow-md flex items-center gap-1.5 active:scale-95 cursor-pointer"
                  >
                      <span>💾</span> 설정 저장 및 연결
                  </button>
                </div>
            </div>

            <div className="mt-4 p-4 bg-white/95 rounded-xl text-xs text-emerald-950 border border-emerald-200 space-y-2.5">
                <p className="font-bold text-sm text-emerald-950 flex items-center gap-1.5">
                  💡 초보자를 위한 3분 Supabase 설정 가이드
                </p>
                <ol className="list-decimal pl-4 space-y-1.5 text-[11px] leading-relaxed text-gray-700">
                  <li><strong>테이블 생성:</strong> 상단의 <b>[📋 원클릭 테이블 생성 SQL 복사]</b> 버튼을 누른 후, Supabase 콘솔의 <b>SQL Editor</b> 메뉴에 붙여넣고 <b>Run</b>을 누르면 모든 테이블이 3초 만에 자동 생성됩니다.</li>
                  <li><strong>키 확인:</strong> Supabase 프로젝트 좌측 하단 <b>Project Settings (톱니바퀴) &gt; API</b>로 이동합니다.</li>
                  <li><strong>입력:</strong> <b>Project URL</b>과 <b>Project API keys (anon public)</b> 2개를 위 칸에 복사해 넣고 <b>[설정 저장]</b>을 누르면 끝입니다.</li>
                  <li><strong>초기 데이터 전송:</strong> 연결 후 우측의 <b>[전체 데이터 Supabase로 전송]</b> 버튼을 누르면 상품, 골프 투어, 호텔, 영상 데이터가 클라우드에 즉시 채워집니다.</li>
                </ol>
            </div>
        </div>
      )}

      {/* Google Drive Config Panel */}
      {showDriveConfig && (
        <div className="bg-blue-50 border-y sm:border border-blue-100 rounded-none sm:rounded-2xl p-3.5 sm:p-6 mb-4 sm:mb-8 animate-fade-in">
            <h3 className="text-lg font-bold text-blue-800 mb-4 flex items-center gap-2">☁️ 구글 드라이브 백업 센터</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                    <label className="block text-xs font-bold text-blue-600 mb-1">Google API Key</label>
                    <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)} className="w-full p-2 rounded border focus:outline-none focus:ring-2 focus:ring-blue-300 text-sm" placeholder="AIza..." />
                </div>
                <div>
                    <label className="block text-xs font-bold text-blue-600 mb-1">Google Client ID</label>
                    <input type="text" value={clientId} onChange={e => setClientId(e.target.value)} className="w-full p-2 rounded border focus:outline-none focus:ring-2 focus:ring-blue-300 text-sm" placeholder="...apps.googleusercontent.com" />
                </div>
            </div>
            <div className="flex flex-wrap gap-3">
                <button 
                    onClick={handleConnectDrive} 
                    disabled={isDriveConnected || isConnecting}
                    className={`px-4 py-2 rounded-lg font-bold text-sm shadow-sm transition flex items-center gap-2 ${
                        isDriveConnected 
                        ? 'bg-green-500 text-white cursor-default' 
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    } ${isConnecting ? 'opacity-75 cursor-wait' : ''}`}
                >
                    {isConnecting ? (
                        <>
                           <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                           초기화 및 로그인 중...
                        </>
                    ) : (
                        isDriveConnected ? '✅ 연결됨' : '🔑 로그인 및 권한 요청'
                    )}
                </button>
                
                {isDriveConnected && (
                    <>
                        <button 
                            onClick={handleSaveToDrive} 
                            disabled={isSyncing}
                            className="px-4 py-2 bg-white text-blue-600 border border-blue-200 rounded-lg font-bold text-sm hover:bg-blue-50 transition flex items-center gap-2"
                        >
                            {isSyncing ? '⏳ 저장 중...' : '📤 현재 데이터 저장하기 (Backup)'}
                        </button>
                        <button 
                            onClick={handleLoadFromDrive} 
                            disabled={isSyncing}
                            className="px-4 py-2 bg-white text-orange-600 border border-orange-200 rounded-lg font-bold text-sm hover:bg-orange-50 transition flex items-center gap-2"
                        >
                            {isSyncing ? '⏳ 불러오는 중...' : '📥 데이터 불러오기 (Restore)'}
                        </button>
                    </>
                )}
            </div>
            <p className="text-xs text-blue-400 mt-3">* Google Cloud Console에서 'Google Drive API' 사용 설정 및 올바른 리디렉션 URI 설정이 필요합니다.</p>
        </div>
      )}
      
      {/* 일일 / 전체 방문자 수 요약 카드 (실제 방문자 기준, 오늘 날짜부터 집계) */}
      <div className="mb-3 sm:mb-4 mx-2 sm:mx-0 bg-white border border-gray-200/80 rounded-2xl p-3 sm:p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-gray-800 flex items-center gap-1.5">
              <span>📊</span>
              <span>실시간 방문자 통계</span>
            </h3>
            <span className="text-[11px] text-gray-500 font-medium">
              실제 방문자 기준 (1일 1인/기기 중복·봇 제외)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {visitorStats?.requiresAdminAuth && onRequestAdminReauth && (
              <button
                type="button"
                onClick={onRequestAdminReauth}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-bold transition cursor-pointer"
              >
                🔑 재인증 후 조회
              </button>
            )}
            <button
              type="button"
              onClick={() => (activeTab === 'visitors' ? setActiveTab(lastNonVisitorTab) : openVisitorLogsPage())}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                activeTab === 'visitors'
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-deepgreen border border-emerald-200'
              }`}
            >
              <span>🌍</span>
              <span>{activeTab === 'visitors' ? '관리 탭으로' : '접속 국가 · IP 보기'}</span>
            </button>
            <button
              type="button"
              disabled={isLoadingVisitorStats}
              onClick={() => void loadVisitorStats()}
              className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[11px] font-bold transition flex items-center gap-1 disabled:opacity-60 cursor-pointer"
            >
              <span>{isLoadingVisitorStats ? '⏳' : '🔄'}</span>
              <span>{isLoadingVisitorStats ? '조회 중' : '새로고침'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={openVisitorLogsPage}
            className={`text-left rounded-xl bg-emerald-50/70 hover:bg-emerald-100/70 border p-3 sm:p-3.5 flex flex-col justify-between transition cursor-pointer group ${
              activeTab === 'visitors' ? 'border-deepgreen ring-2 ring-emerald-500/20' : 'border-emerald-200/80'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-emerald-900">
              <span>일일 방문자 수</span>
              <span className="text-[10px] sm:text-[11px] text-emerald-700 font-semibold">
                {visitorStats?.todayDate || getKstDateString()}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-black text-deepgreen tabular-nums">
                  {visitorStats?.requiresAdminAuth
                    ? '-'
                    : isLoadingVisitorStats && !visitorStats
                      ? '...'
                      : (visitorStats?.todayVisitors ?? 0).toLocaleString()}
                </span>
                {!visitorStats?.requiresAdminAuth && (
                  <span className="text-xs sm:text-sm font-bold text-emerald-800">명</span>
                )}
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-deepgreen group-hover:underline whitespace-nowrap">
                국가·IP 보기 →
              </span>
            </div>
          </button>

          <div className="rounded-xl bg-slate-50 border border-slate-200/90 p-3 sm:p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-slate-800">
              <span>전체 방문자 수</span>
              <span className="text-[10px] sm:text-[11px] text-slate-500 font-semibold">
                {visitorStats?.startDate || getKstDateString()}~
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums">
                {visitorStats?.requiresAdminAuth
                  ? '-'
                  : isLoadingVisitorStats && !visitorStats
                    ? '...'
                    : (visitorStats?.totalVisitors ?? 0).toLocaleString()}
              </span>
              {!visitorStats?.requiresAdminAuth && (
                <span className="text-xs sm:text-sm font-bold text-slate-700">명</span>
              )}
            </div>
          </div>
        </div>

        {visitorStats?.errorMessage && (
          <p className="mt-2 text-[11px] text-rose-600 font-medium">
            ⚠️ {visitorStats.errorMessage}
          </p>
        )}
      </div>

      {/* Navigation Tabs (좌우 여백 없이 칸에 딱 맞게 배치된 세련된 탭 바) */}
      <div className="w-full mb-3 sm:mb-5 bg-gray-100/90 p-1.5 rounded-none sm:rounded-2xl border-y sm:border border-gray-200/80 shadow-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-11 gap-1 sm:gap-1.5 w-full">
          {[
            { id: 'users', icon: '👥', label: '회원' },
            { id: 'hero', icon: '🖼️', label: '슬라이드' },
            { id: 'products', icon: '🛍️', label: '일반 상품' },
            { id: 'planner', icon: '⛳', label: '맞춤 여행' },
            { id: 'pages', icon: '📄', label: '페이지' },
            { id: 'posts', icon: '💬', label: '커뮤니티' },
            { id: 'notices', icon: '📢', label: '공지사항' },
            { id: 'popup', icon: '🔔', label: '팝업' },
            { id: 'discountPopup', icon: '🏷️', label: '추천할인 팝업' },
            { id: 'menu', icon: '🔘', label: '메뉴' },
            { id: 'analytics', icon: '📊', label: '방문자·이동경로' },
          ].map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                title={tab.id === 'discountPopup' ? '추천상품 할인 팝업 관리' : tab.label}
                onClick={() => setActiveTab(tab.id as any)}
                className={`w-full py-2 sm:py-2.5 px-1 sm:px-2 rounded-xl font-bold text-[11px] sm:text-xs xl:text-sm flex items-center justify-center gap-1 transition-all text-center whitespace-nowrap ${
                  isActive
                    ? 'bg-deepgreen text-white shadow-md'
                    : 'text-gray-600 hover:text-deepgreen hover:bg-white/80'
                }`}
              >
                <span className="text-sm shrink-0">{tab.icon}</span>
                <span className="truncate whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white shadow-xl border-y sm:border border-gray-100 min-h-[600px] px-0 py-3 sm:p-6 md:p-8 rounded-none sm:rounded-3xl">
        {/* Daily Visitor Country & IP Analytics Page */}
        {activeTab === 'visitors' && (
          <AdminVisitorLogsPage
            onBack={() => setActiveTab(lastNonVisitorTab)}
            onRequestAdminReauth={onRequestAdminReauth}
            onLogsRefreshed={() => void loadVisitorStats()}
            todayVisitorsCount={visitorStats?.todayVisitors ?? 0}
          />
        )}

        {/* Visitor & Customer Journey Analytics Tab */}
        {activeTab === 'analytics' && (
          <AdminAnalyticsTab
            onRefreshStats={() => void loadVisitorStats()}
            onRequestAdminReauth={onRequestAdminReauth}
          />
        )}

        {/* Hero Slide */}
        {activeTab === 'hero' && (
           <div className="animate-fade-in-up px-2.5 sm:px-0 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div>
                <h3 className="text-lg sm:text-2xl font-bold text-gray-800">메인 슬라이드 이미지 (총 {heroImages.length}개)</h3>
                <p className="text-xs text-gray-500 mt-0.5">파일 업로드, 추천 사진 선택, 이미지 URL 직접 입력으로 즉시 교체하고 저장할 수 있습니다.</p>
                {heroSaveFeedback.status !== 'idle' && (
                  <p className={`text-[11px] font-bold mt-1.5 flex items-center gap-1.5 ${
                    heroSaveFeedback.status === 'error'
                      ? 'text-rose-600'
                      : heroSaveFeedback.status === 'saving'
                        ? 'text-amber-600'
                        : 'text-emerald-700'
                  }`}>
                    <span>
                      {heroSaveFeedback.status === 'error'
                        ? '❌'
                        : heroSaveFeedback.status === 'saving'
                          ? '⏳'
                          : '✅'}
                    </span>
                    <span>{heroSaveFeedback.message}</span>
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => heroFileInputRef.current?.click()}
                  className="bg-deepgreen text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow hover:bg-gold-600 transition cursor-pointer"
                >
                  📁 + 파일로 추가
                </button>
                <button
                  type="button"
                  onClick={() => setImagePickerTarget({
                    label: '메인 슬라이드 추가',
                    currentUrl: '',
                    onSelect: (url) => {
                      void commitHeroImages([...heroImagesRef.current, url], '✅ 추천 사진이 슬라이드에 추가 및 저장되었습니다.');
                    }
                  })}
                  className="bg-amber-50 text-amber-800 border border-amber-300 px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-amber-100 transition cursor-pointer"
                >
                  🎨 + 추천 사진 추가
                </button>
                <button
                  type="button"
                  disabled={heroSaveFeedback.status === 'saving'}
                  onClick={() => {
                    void commitHeroImages(heroImagesRef.current, '✅ 메인 슬라이드 이미지가 저장되었습니다.');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold shadow transition cursor-pointer ${
                    heroSaveFeedback.status === 'saving'
                      ? 'bg-gray-300 text-gray-600 cursor-wait'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {heroSaveFeedback.status === 'saving' ? '⏳ 저장 중...' : '💾 변경사항 저장'}
                </button>
                <input
                  type="file"
                  className="hidden"
                  ref={heroFileInputRef}
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, async (url) => {
                    await commitHeroImages([...heroImagesRef.current, url], '✅ 새 슬라이드가 추가 및 저장되었습니다.');
                  })}
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 bg-gray-50 p-3 rounded-2xl border border-gray-200">
              <input
                type="text"
                value={newHeroUrl}
                onChange={(e) => setNewHeroUrl(e.target.value)}
                placeholder="새 슬라이드 이미지 URL 붙여넣기 (https://... 또는 /images/...)"
                className="flex-1 bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs outline-none focus:border-deepgreen"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newHeroUrl.trim()) return;
                  const targetUrl = withImageVersion(newHeroUrl.trim());
                  setNewHeroUrl('');
                  await commitHeroImages([...heroImagesRef.current, targetUrl], '✅ 새 슬라이드가 추가 및 저장되었습니다.');
                }}
                className="px-4 py-2 bg-gold-500 hover:bg-gold-600 text-white rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
              >
                🔗 URL로 슬라이드 추가
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {heroImages.map((img, idx) => {
                const errKey = `hero-${idx}`;
                const isBroken = Boolean(brokenImages[errKey]);
                return (
                  <div key={idx} className={`rounded-2xl overflow-hidden shadow-md border bg-white flex flex-col ${isBroken ? 'border-red-400 ring-2 ring-red-200' : 'border-gray-200'}`}>
                    <div className="relative aspect-video bg-gray-100">
                      <img
                        src={getFreshImageUrl(img)}
                        alt={`Slide ${idx}`}
                        onLoad={() => clearImageBroken(errKey)}
                        onError={() => markImageBroken(errKey)}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 left-2 bg-black/65 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                        #{idx + 1}
                      </div>
                      {isBroken && (
                        <div className="absolute top-2 right-2 bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow">
                          ⚠️ 깨진 이미지
                        </div>
                      )}
                      {img.startsWith('data:') && !isBroken && (
                        <div className="absolute top-2 right-2 bg-red-500/85 text-white text-[9px] px-2 py-0.5 rounded-full font-bold">
                          Base64 ({(img.length / 1024).toFixed(0)}KB)
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 space-y-2">
                      <input
                        type="text"
                        value={img}
                        onChange={(e) => {
                          clearImageBroken(errKey);
                          heroUrlEditedRef.current = true;
                          const updated = [...heroImagesRef.current];
                          updated[idx] = e.target.value;
                          heroImagesRef.current = updated;
                          setHeroImages(updated, { immediate: false });
                        }}
                        onBlur={() => {
                          if (heroUrlEditedRef.current) {
                            heroUrlEditedRef.current = false;
                            void commitHeroImages(heroImagesRef.current);
                          }
                        }}
                        placeholder="이미지 URL"
                        className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-[11px] outline-none focus:bg-white focus:border-deepgreen"
                      />
                      <div className="flex gap-1.5">
                        <label className="flex-1 bg-deepgreen text-white px-2 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer hover:bg-gold-600 text-center transition">
                          📷 파일 교체
                          <input type="file" className="hidden" accept="image/*" onChange={(e) => { clearImageBroken(errKey); handleReplaceHeroImage(idx, e); }} />
                        </label>
                        <button
                          type="button"
                          onClick={() => setImagePickerTarget({
                            label: `메인 슬라이드 #${idx + 1} 교체`,
                            currentUrl: img,
                            onSelect: (url) => {
                              clearImageBroken(errKey);
                              const updated = [...heroImagesRef.current];
                              updated[idx] = url;
                              void commitHeroImages(updated, `✅ 슬라이드 #${idx + 1} 이미지가 교체 및 저장되었습니다.`);
                            }
                          })}
                          className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg font-bold text-[11px] transition cursor-pointer"
                        >
                          🎨 추천
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = heroImagesRef.current.filter((_, i) => i !== idx);
                            void commitHeroImages(updated, '🗑️ 슬라이드가 삭제 및 저장되었습니다.');
                          }}
                          className="px-2.5 py-1.5 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded-lg font-bold text-[11px] transition cursor-pointer"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Product Catalog Management */}
        {activeTab === 'products' && (
          <div className="animate-fade-in-up">
            {renderQuotationVisibilityCard()}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 sm:mb-8 border-b pb-4 px-2.5 sm:px-0">
              <h3 className="text-lg sm:text-2xl font-bold text-gray-800">상품 카탈로그 관리</h3>
              <div className="flex flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto">
                <button 
                  onClick={handleConvertVndToUsd}
                  className="bg-blue-500 text-white px-3 sm:px-5 py-2 rounded-xl font-bold shadow-lg hover:bg-blue-600 transition text-xs sm:text-sm whitespace-nowrap"
                >
                  VND -&gt; USD 변환
                </button>
                <button 
                  onClick={handleSyncFromGoogleSheet}
                  disabled={isSyncing}
                  className={`bg-green-600 text-white px-3 sm:px-5 py-2 rounded-xl font-bold shadow-lg hover:bg-green-700 transition text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap ${isSyncing ? 'opacity-50 cursor-wait' : ''}`}
                >
                  {isSyncing ? '🔄 동기화 중...' : '📊 구글 시트 동기화'}
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    const newProd: Product = {
                      id: Date.now().toString(),
                      title: '',
                      description: '',
                      detailContent: '',
                      inclusions: '',
                      exclusions: '',
                      image: '/images/products/hcm-golf-day.jpg',
                      price: 0,
                      location: '호치민',
                      duration: '3박 5일',
                      type: 'golf',
                      itinerary: [],
                    };
                    setProductEditorModal({ mode: 'create', product: newProd });
                  }} 
                  className="bg-gold-500 hover:bg-gold-600 text-white px-3 sm:px-5 py-2 rounded-xl font-bold shadow-lg text-xs sm:text-sm whitespace-nowrap cursor-pointer transition"
                >
                  + 새 상품 추가
                </button>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-8 px-2 sm:px-0">
               {products.map((p) => {
                 const prodImgKey = `prod-${p.id}`;
                 const isProdImgBroken = Boolean(brokenImages[prodImgKey]);
                 return (
                 <div key={p.id} className={`flex flex-col border rounded-2xl sm:rounded-3xl bg-white shadow-md sm:shadow-xl overflow-hidden transition-all duration-300 ${editingProductId === p.id ? 'ring-4 ring-gold-400' : isProdImgBroken ? 'border-red-400 ring-2 ring-red-200' : 'hover:shadow-2xl'}`}>
                   <div className="h-44 bg-gray-100 relative">
                     <img
                       src={getFreshImageUrl(p.image)}
                       onLoad={() => clearImageBroken(prodImgKey)}
                       onError={() => markImageBroken(prodImgKey)}
                       className="w-full h-full object-cover"
                       alt={p.title}
                     />
                     {isProdImgBroken && (
                       <div className="absolute top-2 right-2 bg-red-600 text-white text-[10px] px-2.5 py-1 rounded-full font-bold shadow">
                         ⚠️ 깨진 이미지
                       </div>
                     )}
                     {p.image.startsWith('data:') && !isProdImgBroken && (
                       <div className="absolute top-2 left-2 bg-red-500/80 text-white text-[10px] px-2 py-1 rounded-full font-bold backdrop-blur-sm">
                         Base64 ({(p.image.length / 1024).toFixed(0)}KB)
                       </div>
                     )}
                   </div>
                   {/* Always-visible Product Image Editor Bar */}
                   <div className="px-3 pt-2.5 pb-2 bg-gray-50 border-b border-gray-100 space-y-1.5">
                     <div className="flex gap-1.5">
                       <label className="flex-1 py-1.5 bg-deepgreen hover:bg-gold-600 text-white rounded-lg text-[11px] font-bold text-center cursor-pointer transition">
                         📷 사진 파일 교체
                         <input type="file" className="hidden" accept="image/*" onChange={(e) => { clearImageBroken(prodImgKey); handleReplaceProductImage(p.id, e); }} />
                       </label>
                       <button
                         type="button"
                         onClick={() => setImagePickerTarget({
                           label: `'${p.title}' 대표 이미지 선택`,
                           currentUrl: p.image,
                           onSelect: (url) => {
                             clearImageBroken(prodImgKey);
                             handleProductFieldChange(p.id, 'image', url);
                           }
                         })}
                         className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-[11px] font-bold transition cursor-pointer"
                       >
                         🎨 추천 사진
                       </button>
                     </div>
                     <input
                       type="text"
                       value={p.image}
                       onChange={(e) => {
                         clearImageBroken(prodImgKey);
                         handleProductFieldChange(p.id, 'image', e.target.value);
                       }}
                       placeholder="대표 이미지 URL (https://... 또는 /images/...)"
                       className="w-full px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-[11px] text-gray-600 outline-none focus:border-deepgreen"
                     />
                   </div>
                   
                   <div className="p-4 space-y-2 flex-1 flex flex-col">
                     <div className="space-y-0.5">
                        <label className="text-[10px] font-bold text-gold-600 uppercase">상품명</label>
                        <input className="w-full font-bold text-gray-800 border-b-2 border-transparent focus:border-gold-500 outline-none transition" value={p.title} onChange={e => handleProductFieldChange(p.id, 'title', e.target.value)} />
                     </div>
                     <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-0.5">
                           <label className="text-[10px] font-bold text-gray-400 uppercase">1인 시작 가격 (USD)</label>
                          <input type="number" className="w-full text-red-600 font-bold border-b outline-none" value={p.price} onChange={e => handleProductFieldChange(p.id, 'price', parseInt(e.target.value) || 0)} />
                        </div>
                        <div className="space-y-0.5">
                          <label className="text-[10px] font-bold text-gray-400 uppercase">지역</label>
                          <input className="w-full text-gray-600 text-sm border-b outline-none" value={p.location} onChange={e => handleProductFieldChange(p.id, 'location', e.target.value)} />
                        </div>
                     </div>

                     <button
                       type="button"
                       onClick={() => setProductEditorModal({ mode: 'edit', product: p })}
                       title="클릭하여 본문·사진 에디터 열기"
                       className="w-full text-left rounded-xl bg-gray-50 hover:bg-[#ECFDF5]/60 border border-gray-100 hover:border-[#0A7E54]/30 px-2.5 py-2 transition cursor-pointer group/desc"
                     >
                       <div className="flex items-center justify-between gap-1 mb-0.5">
                         <span className="text-[10px] font-bold text-[#0A7E54]">상세 본문 · 사진</span>
                         <span className="text-[10px] font-bold text-gray-400 group-hover/desc:text-[#0A7E54]">✏️ 에디터 열기</span>
                       </div>
                       <p className="text-[11px] text-gray-600 line-clamp-2 leading-relaxed">
                         {stripHtmlToPlainText(p.detailContent || p.description) || '상품 설명 및 본문 사진을 입력해 주세요.'}
                       </p>
                     </button>

                     <div className="flex flex-wrap gap-1.5 pt-0.5">
                       {p.inclusions?.trim() && (
                         <span className="text-[10px] font-bold text-[#0A7E54] bg-[#ECFDF5] px-2 py-0.5 rounded-md">
                           포함사항 등록됨
                         </span>
                       )}
                       {p.exclusions?.trim() && (
                         <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md">
                           불포함사항 등록됨
                         </span>
                       )}
                     </div>

                     {/* 상세 경비 내역 편집 모드 (인라인 토글) */}
                     {editingProductId === p.id && (
                       <div className="pt-4 border-t space-y-4 animate-fade-in">
                         <div className="bg-[#ECFDF5]/60 border border-[#0A7E54]/20 rounded-xl p-2.5 flex items-center justify-between gap-2">
                           <span className="text-[11px] font-bold text-[#0A7E54]">
                             설명·포함/불포함·사진 삽입은 리치 에디터에서 편집하세요
                           </span>
                           <button
                             type="button"
                             onClick={() => setProductEditorModal({ mode: 'edit', product: p })}
                             className="px-2.5 py-1 rounded-lg bg-[#0A7E54] text-white text-[11px] font-bold shrink-0 cursor-pointer hover:bg-[#086945]"
                           >
                             에디터 열기
                           </button>
                         </div>

                         {/* 상세 일정(Itinerary) 편집기 */}
                         <div className="space-y-2">
                           <div className="flex justify-between items-center">
                             <label className="text-[10px] font-bold text-deepgreen uppercase tracking-tighter">상세 일정 관리</label>
                             <button onClick={() => handleItineraryDayAdd(p.id)} className="bg-deepgreen text-white text-[9px] px-2 py-0.5 rounded shadow">+ 일차 추가</button>
                           </div>
                           <div className="space-y-3 max-h-60 overflow-y-auto pr-1 scrollbar-hide border-l-2 border-gold-200 pl-2">
                             {p.itinerary?.map((day, dIdx) => (
                               <div key={dIdx} className="bg-gray-50 p-3 rounded-xl border border-gray-100 space-y-2 shadow-sm">
                                 <div className="flex justify-between items-center">
                                   <span className="text-[11px] font-black text-deepgreen italic underline">Day {day.day}</span>
                                   <button onClick={() => handleItineraryDayRemove(p.id, dIdx)} className="text-[9px] text-red-500 font-bold hover:underline">일차 삭제</button>
                                 </div>
                                 <div className="space-y-1">
                                   {day.activities.map((act, aIdx) => (
                                     <div key={aIdx} className="flex gap-1 items-center">
                                       <span className="text-[9px] font-bold w-6 text-center text-gray-400">{aIdx === 0 ? '오전' : aIdx === 1 ? '오후' : aIdx === 2 ? '저녁' : ''}</span>
                                       <input className="flex-1 text-[10px] bg-white border border-gray-100 p-1.5 rounded outline-none shadow-inner" value={act} onChange={e => handleActivityChange(p.id, dIdx, aIdx, e.target.value)} />
                                       <button onClick={() => handleActivityRemove(p.id, dIdx, aIdx)} className="text-gray-300 hover:text-red-500 transition">✕</button>
                                     </div>
                                   ))}
                                   <button onClick={() => handleActivityAdd(p.id, dIdx)} className="text-[9px] text-blue-500 hover:font-bold">+ 활동 추가</button>
                                 </div>
                               </div>
                             ))}
                             {(!p.itinerary || p.itinerary.length === 0) && <p className="text-[10px] text-gray-400 italic text-center py-4">등록된 일정이 없습니다.</p>}
                           </div>
                         </div>

                         {/* 여행 경비 내역 (Estimated Cost) 금액 및 항목 관리 */}
                         <div className="pt-3 border-t border-gray-100 space-y-2.5">
                           <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                             <div>
                               <label className="text-[11px] font-black text-amber-900 uppercase flex items-center gap-1.5">
                                 <span>💰</span> 여행 경비 내역 (Estimated Cost) 금액 설정
                               </label>
                               <p className="text-[10px] text-gray-500 leading-tight">
                                 견적서의 '여행 경비 내역' 표에 표시될 구분별 세부내역과 금액(1인 기준 USD)을 직접 수정합니다.
                               </p>
                             </div>
                             <div className="flex items-center gap-1.5 self-end sm:self-auto">
                               <button
                                 type="button"
                                 onClick={() => handleGenerateDefaultCostItems(p)}
                                 className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                                 title="현재 상품가 기준으로 기본 5개 항목 자동 생성"
                                >
                                 <span>⚡</span> 비율 자동 채우기
                               </button>
                               <button
                                 type="button"
                                 onClick={() => handleCostItemAdd(p.id)}
                                 className="px-2 py-1 bg-deepgreen text-white rounded-lg text-[10px] font-bold shadow-xs hover:bg-gold-600 transition flex items-center gap-1 cursor-pointer"
                                >
                                 <span>+</span> 항목 추가
                               </button>
                             </div>
                           </div>

                           {/* Cost Items Table / Card Editor */}
                           {p.costItems && p.costItems.length > 0 ? (
                             <div className="space-y-2 bg-amber-50/40 p-2.5 rounded-xl border border-amber-200/80">
                               {(() => {
                                 const pTravelDays = getTravelDays(p.duration, p.itinerary);
                                 const pServiceDays = getServiceDays(p.duration, p.itinerary);
                                 const total2p = (p.costItems || []).reduce((acc, it) => acc + calculateCostItemTotal(it, 2, pServiceDays, pTravelDays).amountUSD, 0);
                                 const total4p = (p.costItems || []).reduce((acc, it) => acc + calculateCostItemTotal(it, 4, pServiceDays, pTravelDays).amountUSD, 0);

                                 return (
                                   <>
                                     <div className="flex items-center justify-between text-[10px] text-amber-900 font-bold bg-amber-100/60 px-2 py-1 rounded-lg">
                                       <span>📅 여행 기간: 총 {pTravelDays}일 ({p.duration || '3박 5일'}) · 차량·가이드 {pServiceDays}일 기준</span>
                                       <span className="text-gray-600 font-normal">차량: 7인승 1대(1일 $100) / 가이드: 16인당 1명(1일 $120)</span>
                                     </div>

                                     <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                                       {p.costItems.map((item, cIdx) => {
                                         const pType = getItemPricingType(item.category, item.pricingType);
                                         const isVehicle = pType === 'vehicle';
                                         const isGuide = pType === 'guide';
                                         const isPerDay = item.perDay !== undefined ? item.perDay : isGuide;
                                         const group4Preview = calculateCostItemTotal(item, 4, pServiceDays, pTravelDays).amountUSD;

                                         return (
                                           <div key={cIdx} className="bg-white p-2.5 rounded-xl border border-gray-200 shadow-xs space-y-2">
                                             <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                <div className="flex items-center gap-1 flex-1 min-w-0">
                                                  <span className="text-[10px] font-black text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded shrink-0">
                                                    #{cIdx + 1}
                                                  </span>
                                                  <input
                                                    type="text"
                                                    className="text-xs font-bold text-gray-900 border-b border-gray-300 focus:border-gold-500 outline-none px-1 py-0.5 w-24 sm:w-28 shrink-0"
                                                    value={item.category}
                                                    onChange={(e) => handleCostItemChange(p.id, cIdx, 'category', e.target.value)}
                                                    placeholder="구분"
                                                  />

                                                  {/* Pricing Type Selector */}
                                                  <div className="flex items-center gap-1 shrink-0 ml-1">
                                                    <button
                                                      type="button"
                                                      onClick={() => handleCostItemChange(p.id, cIdx, 'pricingType', 'person')}
                                                      className={`px-1.5 py-0.5 text-[9px] font-bold rounded cursor-pointer transition ${
                                                        pType === 'person'
                                                          ? 'bg-blue-600 text-white shadow-2xs'
                                                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                      }`}
                                                      title="인원수 기준 (1인당 단가 × 인원수)"
                                                    >
                                                      👤 1인당
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        handleCostItemChange(p.id, cIdx, 'pricingType', 'vehicle');
                                                        handleCostItemChange(p.id, cIdx, 'perDay', true);
                                                        if (!item.amountUSD || item.amountUSD === 194) handleCostItemChange(p.id, cIdx, 'amountUSD', 100);
                                                      }}
                                                      className={`px-1.5 py-0.5 text-[9px] font-bold rounded cursor-pointer transition ${
                                                        isVehicle
                                                          ? 'bg-amber-600 text-white shadow-2xs'
                                                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                      }`}
                                                      title="7인승 리무진 밴 기준 7인당 1대 (1일 $100, 여행 기간 기준)"
                                                    >
                                                      🚐 차량(7인/1대)
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        handleCostItemChange(p.id, cIdx, 'pricingType', 'guide');
                                                        if (item.perDay === undefined) handleCostItemChange(p.id, cIdx, 'perDay', true);
                                                      }}
                                                      className={`px-1.5 py-0.5 text-[9px] font-bold rounded cursor-pointer transition ${
                                                        isGuide
                                                          ? 'bg-emerald-600 text-white shadow-2xs'
                                                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                      }`}
                                                      title="한국어 가이드 16인당 1명 (여행 기간 일수 기준)"
                                                    >
                                                      🚩 가이드(16인/1명)
                                                    </button>
                                                  </div>
                                                </div>

                                                <div className="flex items-center gap-1 shrink-0">
                                                  <span className="text-[11px] font-bold text-gray-400">$</span>
                                                  <input
                                                    type="number"
                                                    className="w-16 sm:w-20 text-xs font-black text-red-600 bg-amber-50/50 border border-amber-300 rounded px-1.5 py-0.5 text-right outline-none focus:bg-white"
                                                    value={item.amountUSD}
                                                    onChange={(e) => handleCostItemChange(p.id, cIdx, 'amountUSD', parseFloat(e.target.value) || 0)}
                                                    placeholder="USD"
                                                  />
                                                  <span className="text-[10px] font-bold text-gray-500">USD</span>

                                                  {/* Per Day Toggle for Vehicle or Guide */}
                                                  {(isVehicle || isGuide) && (
                                                    <button
                                                      type="button"
                                                      onClick={() => handleCostItemChange(p.id, cIdx, 'perDay', !isPerDay)}
                                                      className={`px-1.5 py-0.5 text-[9px] font-bold rounded cursor-pointer transition ml-0.5 ${
                                                        isPerDay
                                                          ? 'bg-purple-100 text-purple-800 border border-purple-300'
                                                          : 'bg-slate-100 text-slate-700 border border-slate-300'
                                                      }`}
                                                      title={isPerDay ? '1일 기준 요금 (여행 일수 곱함)' : '전 일정 기준 단가'}
                                                    >
                                                      {isPerDay ? `1일×${pTravelDays}일` : '전일정'}
                                                    </button>
                                                  )}

                                                  <button
                                                    type="button"
                                                    onClick={() => handleCostItemRemove(p.id, cIdx)}
                                                    className="text-gray-400 hover:text-red-600 font-bold text-xs ml-1 w-5 h-5 flex items-center justify-center rounded hover:bg-red-50 cursor-pointer"
                                                    title="항목 삭제"
                                                  >
                                                    ✕
                                                  </button>
                                                </div>
                                              </div>

                                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                                                <div className="sm:col-span-2">
                                                  <input
                                                    type="text"
                                                    className="w-full text-[11px] text-gray-700 bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none focus:bg-white focus:border-gold-500"
                                                    value={item.detail}
                                                    onChange={(e) => handleCostItemChange(p.id, cIdx, 'detail', e.target.value)}
                                                    placeholder="세부 내역 설명"
                                                  />
                                                </div>
                                                <div>
                                                  <input
                                                    type="text"
                                                    className="w-full text-[11px] text-gray-600 bg-gray-50 border border-gray-200 rounded px-2 py-1 outline-none focus:bg-white focus:border-gold-500 text-center"
                                                    value={item.quantity || (isVehicle ? '{vehicleCount}대 (전일정 {days}일)' : isGuide ? '{guideCount}명 (전일정 {days}일)' : '{personCount}인')}
                                                    onChange={(e) => handleCostItemChange(p.id, cIdx, 'quantity', e.target.value)}
                                                    placeholder="수량 템플릿"
                                                  />
                                                </div>
                                              </div>

                                              {/* Calculation helper note */}
                                              <div className="text-[10px] text-gray-500 flex items-center justify-between px-1">
                                                {isVehicle && (
                                                  <span className="text-amber-800">
                                                    💡 7인승 리무진 밴 기준 7인까지 1대 (1일 $100, ${pTravelDays}일: ${isPerDay ? (item.amountUSD || 100) * pTravelDays : (item.amountUSD || 100)} USD), 8~14인은 2대 적용
                                                  </span>
                                                )}
                                                {isGuide && (
                                                  <span className="text-emerald-800">
                                                    💡 16인까지 1명 (${isPerDay ? (item.amountUSD || 0) * pTravelDays : (item.amountUSD || 0)} USD), 17~32인은 2명 적용
                                                  </span>
                                                )}
                                                {!isVehicle && !isGuide && (
                                                  <span className="text-blue-800">
                                                    💡 1인당 ${item.amountUSD || 0} USD (인원수 곱하기 적용)
                                                  </span>
                                                )}
                                                <span className="text-gray-400 font-mono">
                                                  4인 시: ${group4Preview.toLocaleString()} USD
                                                </span>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>

                                      {/* Sum & Simulation Bar */}
                                      <div className="pt-2 border-t border-amber-200 space-y-1.5 text-xs">
                                        <div className="flex flex-wrap items-center justify-between gap-2 bg-white/80 p-2 rounded-lg border border-amber-200/60">
                                          <div className="space-y-0.5">
                                            <div className="flex items-center gap-2">
                                              <span className="font-bold text-gray-700 text-[11px]">👥 2인 기준 견적:</span>
                                              <span className="font-black text-deepgreen text-xs sm:text-sm">${total2p.toLocaleString()} USD</span>
                                              <span className="text-[10px] text-gray-500">(1인 약 ${Math.round(total2p / 2).toLocaleString()})</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                              <span className="font-bold text-gray-700 text-[11px]">👨‍👩‍👧‍👦 4인 기준 견적:</span>
                                              <span className="font-black text-indigo-700 text-xs sm:text-sm">${total4p.toLocaleString()} USD</span>
                                              <span className="text-[10px] text-gray-500 font-medium text-emerald-600">(차량 1대·가이드 1명 공유로 1인 약 ${Math.round(total4p / 4).toLocaleString()}!)</span>
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => handleProductFieldChange(p.id, 'price', Math.round(total2p / 2))}
                                            className="text-[10px] font-bold text-gold-700 bg-white hover:bg-gold-50 border border-gold-300 px-2 py-1 rounded shadow-2xs transition cursor-pointer self-end"
                                            title="2인 기준 1인당 금액을 상품의 기본 가격(price)에 동기화합니다"
                                          >
                                            2인 1인당(${Math.round(total2p / 2)})을 상품가로 적용
                                          </button>
                                        </div>
                                      </div>
                                    </>
                                  );
                                })()}
                              </div>
                           ) : (
                             <div className="bg-gray-50 p-3 rounded-xl border border-dashed border-gray-300 text-center space-y-1.5">
                               <p className="text-[11px] text-gray-600 font-medium">
                                 현재 기본 공식(골프 45%, 숙박 35%, 차량 10%, 가이드 $120)으로 견적서에 자동 계산되고 있습니다.
                               </p>
                               <button
                                 type="button"
                                 onClick={() => handleGenerateDefaultCostItems(p)}
                                 className="px-3 py-1.5 bg-gold-500 hover:bg-gold-600 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer inline-flex items-center gap-1"
                               >
                                 <span>✏️</span> 이 상품의 여행 경비 항목 및 금액 직접 편집하기
                               </button>
                             </div>
                           )}
                         </div>
                       </div>
                     )}

                     <div className="flex flex-wrap gap-1.5 pt-2 mt-auto">
                        <button
                          type="button"
                          onClick={() => setProductEditorModal({ mode: 'edit', product: p })}
                          className="flex-1 py-2 px-3 rounded-xl font-bold text-xs bg-[#0A7E54] hover:bg-[#086945] text-white transition cursor-pointer whitespace-nowrap"
                        >
                          ✏️ 상세·에디터 수정
                        </button>
                        <button 
                          type="button"
                          onClick={() => setEditingProductId(editingProductId === p.id ? null : p.id)} 
                          className={`py-2 px-3 rounded-xl font-bold text-xs transition cursor-pointer whitespace-nowrap ${editingProductId === p.id ? 'bg-gold-500 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                        >
                          {editingProductId === p.id ? '경비 닫기' : '💰 경비/일정'}
                        </button>
                        <button 
                          type="button"
                          onClick={(e) => handleDeleteProduct(p, e)} 
                          className="px-3 py-2 bg-red-50 text-red-500 hover:bg-red-500 hover:text-white rounded-xl text-xs font-bold transition border border-red-200 cursor-pointer active:scale-95 flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <span>🗑️</span> 삭제
                        </button>
                     </div>
                   </div>
                 </div>
                 );
               })}
            </div>
          </div>
        )}

        {/* 맞춤 여행 상품 관리 (Planner Tab) */}
        {activeTab === 'planner' && (
          <div className="animate-fade-in-up space-y-4 sm:space-y-6 px-2 sm:px-0">
            {renderQuotationVisibilityCard()}
            {/* Top Sub-Nav Tabs for Planner */}
            <div className="flex flex-col sm:flex-row bg-gray-100 p-1.5 rounded-2xl border border-gray-200 gap-1.5 sm:gap-1">
              <button
                type="button"
                onClick={() => setPlannerSubTab('masterPool')}
                className={`flex-1 py-2.5 sm:py-3 px-3 text-xs sm:text-sm font-black rounded-xl transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  plannerSubTab === 'masterPool'
                    ? 'bg-deepgreen text-white shadow-md'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <span>🌐</span> DIY 6단계 항목·단가 통합 관리
              </button>
              <button
                type="button"
                onClick={() => setPlannerSubTab('packages')}
                className={`flex-1 py-2.5 sm:py-3 px-3 text-xs sm:text-sm font-black rounded-xl transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  plannerSubTab === 'packages'
                    ? 'bg-deepgreen text-white shadow-md'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <span>📦</span> 기존 패키지 템플릿 ({customPackages.length}개)
              </button>
            </div>

            {/* SUB-VIEW 1: PACKAGES MANAGEMENT */}
            {plannerSubTab === 'packages' && (
              <>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-6">
                  <div>
                    <h3 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                      <span>⛳</span> 4박 5일 맞춤 골프 상품 관리 ({customPackages.length}개)
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                      호치민, 붕따우, 달랏 등 각 지역 패키지의 대표 이미지, 기본 금액, 일정표, 그리고 체크리스트 항목을 관리합니다.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowResetPackageModal(true)}
                      className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer border border-red-200"
                    >
                      <span>🔄</span> 기본 상품 초기화
                    </button>
                    <button
                      type="button"
                      onClick={handleAddNewCustomPackage}
                      className="px-5 py-2.5 bg-deepgreen text-white rounded-xl font-bold text-xs hover:bg-gold-600 transition flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
                    >
                      <span>➕</span> 상품 등록
                    </button>
                  </div>
                </div>

                {/* Packages Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {customPackages.map((pkg) => (
                <div 
                  key={pkg.id} 
                  className={`bg-white rounded-3xl border transition-all overflow-hidden flex flex-col justify-between ${
                    editingPackage?.id === pkg.id 
                      ? 'ring-4 ring-gold-400 border-gold-400 shadow-xl' 
                      : 'border-gray-200 hover:shadow-lg'
                  }`}
                >
                  <div>
                    {/* Image & Badges */}
                    <div 
                      className="relative h-44 bg-gray-100 overflow-hidden cursor-pointer group"
                      onClick={() => {
                        setEditingPackage(pkg);
                        setPackageModalTab('basic');
                      }}
                    >
                      <img
                        src={getFreshImageUrl(pkg.image)}
                        alt={pkg.title}
                        onLoad={() => clearImageBroken(`pkg-${pkg.id}`)}
                        onError={() => markImageBroken(`pkg-${pkg.id}`)}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      {brokenImages[`pkg-${pkg.id}`] && (
                        <div className="absolute top-3 right-3 bg-red-600 text-white text-[10px] px-2.5 py-1 rounded-full font-bold shadow">
                          ⚠️ 깨진 이미지
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                        <span className="px-3 py-1.5 bg-gold-500 text-white font-black text-xs rounded-xl shadow-lg">
                          ✏️ 클릭하여 편집창 열기
                        </span>
                      </div>
                      <div className="absolute top-3 left-3 flex gap-1.5">
                        <span className="px-2.5 py-1 bg-black/70 text-white rounded-lg text-[10px] font-bold">
                          📍 {pkg.location}
                        </span>
                        <span className="px-2.5 py-1 bg-gold-500 text-white rounded-lg text-[10px] font-bold shadow">
                          {pkg.duration}
                        </span>
                      </div>
                      <div className="absolute bottom-3 right-3 px-3 py-1 bg-deepgreen/90 text-white rounded-xl text-xs font-black shadow">
                        기본 ${pkg.basePriceUSD?.toLocaleString()}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="p-4 space-y-2.5">
                      <div className="flex flex-wrap gap-1">
                        {pkg.highlightBadges?.map((badge, bIdx) => (
                          <span key={bIdx} className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded">
                            {badge}
                          </span>
                        ))}
                      </div>
                      <h4 
                        className="font-bold text-base text-gray-900 line-clamp-1 cursor-pointer hover:text-gold-600 transition"
                        onClick={() => {
                          setEditingPackage(pkg);
                          setPackageModalTab('basic');
                        }}
                      >
                        {pkg.title}
                      </h4>
                      <p className="text-xs text-gray-500 line-clamp-2">{pkg.subtitle}</p>
                      
                      <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100 text-[11px] space-y-1">
                        <div className="font-bold text-deepgreen">⛳ 골프 코스:</div>
                        <div className="text-gray-600 line-clamp-1">{pkg.golfCourses?.join(' · ')}</div>
                        <div className="font-bold text-gray-500 mt-1 flex justify-between items-center">
                          <span>✓ 체크 옵션 항목: {pkg.options?.length || 0}개</span>
                          <span>📅 일정: {pkg.itinerary?.length || 0}일차</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-4 pt-0 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPackage(pkg);
                        setPackageModalTab('basic');
                      }}
                      className="flex-1 py-2.5 bg-gradient-to-r from-deepgreen to-gold-600 hover:from-gold-600 hover:to-deepgreen text-white rounded-xl font-bold text-xs transition shadow-md flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                    >
                      <span>⚙️</span> 상세 및 옵션 편집창 열기
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeletePackage(pkg, e)}
                      className="px-3.5 py-2.5 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white border border-red-200 rounded-xl text-xs font-bold transition shadow-xs flex items-center gap-1 active:scale-95 cursor-pointer"
                      title="상품 삭제"
                    >
                      <span>🗑️</span> 삭제
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Dedicated High-Priority Modal Window for Editing Package */}
            {editingPackage && (
              <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-0 md:p-6 overflow-y-auto">
                <div className="bg-white w-full max-w-none md:max-w-5xl rounded-none md:rounded-3xl shadow-2xl border-0 md:border-2 md:border-gold-400 h-full md:h-auto max-h-none md:max-h-[92vh] flex flex-col overflow-hidden animate-scale-in my-0 md:my-auto">
                  
                  {/* Modal Header */}
                  <div className="bg-gradient-to-r from-deepgreen via-gray-900 to-deepgreen text-white px-3 py-3 md:p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-gold-500/40">
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-2xl bg-gold-500 text-white font-black flex items-center justify-center text-lg shadow shrink-0">
                        ⛳
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 bg-gold-400/20 text-gold-300 rounded-md text-[10px] font-black border border-gold-400/40">
                            4박 5일 맞춤 골프 상품 편집기
                          </span>
                          <span className="text-xs text-emerald-300 font-bold">
                            📍 {editingPackage.location} · {editingPackage.duration}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-xl font-black text-white line-clamp-1 mt-0.5">
                          {editingPackage.title}
                        </h3>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={(e) => handleDeletePackage(editingPackage, e)}
                        className="px-3.5 py-2 bg-red-600/80 hover:bg-red-600 text-white text-xs font-bold rounded-xl transition border border-red-400/40 flex items-center gap-1 active:scale-95"
                      >
                        <span>🗑️</span> 상품 삭제
                      </button>
                      <button
                        onClick={() => setEditingPackage(null)}
                        className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl transition border border-white/20"
                      >
                        ✕ 닫기
                      </button>
                      <button
                        onClick={() => {
                          setEditingPackage(null);
                          void appAlert('수정 내용이 안전하게 저장되었습니다.');
                        }}
                        className="px-4 py-2 bg-gold-500 hover:bg-gold-600 text-white text-xs font-black rounded-xl transition shadow-lg flex items-center gap-1 active:scale-95"
                      >
                        <span>✓</span> 편집 완료 & 저장
                      </button>
                    </div>
                  </div>

                  {/* Modal Navigation Tabs */}
                  <div className="bg-gray-50 border-b border-gray-200 px-2.5 md:px-6 py-2 flex flex-wrap gap-1.5 md:gap-2">
                    <button
                      onClick={() => setPackageModalTab('basic')}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                        packageModalTab === 'basic'
                          ? 'bg-deepgreen text-white shadow-md'
                          : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                      }`}
                    >
                      <span>📝</span> 기본 정보 & 이미지
                    </button>
                    <button
                      onClick={() => setPackageModalTab('options')}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                        packageModalTab === 'options'
                          ? 'bg-deepgreen text-white shadow-md'
                          : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                      }`}
                    >
                      <span>✓</span> 고객 선택 옵션 관리 ({editingPackage.options?.length || 0}개)
                    </button>
                    <button
                      onClick={() => setPackageModalTab('itinerary')}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                        packageModalTab === 'itinerary'
                          ? 'bg-deepgreen text-white shadow-md'
                          : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                      }`}
                    >
                      <span>📅</span> 4박 5일 일정표 ({editingPackage.itinerary?.length || 0}일차)
                    </button>
                  </div>

                  {/* Modal Body Container */}
                  <div className="px-2.5 py-3 md:p-6 overflow-y-auto flex-1 space-y-6">

                    {/* TAB 1: BASIC INFO */}
                    {packageModalTab === 'basic' && (
                      <div className="space-y-6 animate-fade-in">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                          <div className="md:col-span-2">
                            <label className="font-bold text-gray-700 block mb-1">상품명 (타이틀) *</label>
                            <input
                              type="text"
                              className="w-full p-3 bg-white border border-gray-300 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-gold-500"
                              value={editingPackage.title}
                              onChange={(e) => handlePackageFieldChange(editingPackage.id, 'title', e.target.value)}
                              placeholder="예: [호치민 4박5일] 명문 3대 코스 54홀 프리미엄 골프"
                            />
                          </div>
                          <div>
                            <label className="font-bold text-gray-700 block mb-1">지역 분류</label>
                            <select
                              className="w-full p-3 bg-white border border-gray-300 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-gold-500"
                              value={editingPackage.location}
                              onChange={(e) => handlePackageFieldChange(editingPackage.id, 'location', e.target.value)}
                            >
                              <option value="호치민">호치민</option>
                              <option value="붕따우">붕따우</option>
                              <option value="달랏">달랏</option>
                              <option value="호치민+달랏">호치민+달랏</option>
                              <option value="호치민+붕따우">호치민+붕따우</option>
                              <option value="달랏+붕따우">달랏+붕따우</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                          <div>
                            <label className="font-bold text-gray-700 block mb-1">서브 타이틀 (한 줄 설명)</label>
                            <input
                              type="text"
                              className="w-full p-2.5 bg-white border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-gold-500 font-bold"
                              value={editingPackage.subtitle}
                              onChange={(e) => handlePackageFieldChange(editingPackage.id, 'subtitle', e.target.value)}
                              placeholder="예: 호치민 시내 중심 5성 호텔과 최고급 명문 골프장 3곳 라운딩"
                            />
                          </div>
                          <div>
                            <label className="font-bold text-gray-700 block mb-1">여행 기간</label>
                            <div className="flex flex-wrap gap-1.5 mb-1.5">
                              {['2박 3일', '3박 4일', '4박 5일', '5박 6일', '6박 7일', '7박 8일'].map((dur) => (
                                <button
                                  key={dur}
                                  type="button"
                                  onClick={() => handlePackageFieldChange(editingPackage.id, 'duration', dur)}
                                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition border ${
                                    editingPackage.duration === dur
                                      ? 'bg-deepgreen text-white border-deepgreen'
                                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border-gray-200'
                                  }`}
                                >
                                  {dur}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              className="w-full p-2.5 bg-white border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-gold-500 font-bold text-xs"
                              value={editingPackage.duration}
                              onChange={(e) => handlePackageFieldChange(editingPackage.id, 'duration', e.target.value)}
                              placeholder="예: 4박 5일 또는 직접 입력"
                            />
                          </div>
                        </div>

                        {/* Image Preview & URL/Upload */}
                        <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                          <label className="font-bold text-gray-800 text-xs block">대표 썸네일 이미지</label>
                          <div className="flex flex-col sm:flex-row gap-4 items-start">
                            <div className="w-full sm:w-44 h-28 bg-gray-200 rounded-xl overflow-hidden border shrink-0 relative">
                              <img
                                src={getFreshImageUrl(editingPackage.image)}
                                alt="Preview"
                                onLoad={() => clearImageBroken(`pkg-${editingPackage.id}`)}
                                onError={() => markImageBroken(`pkg-${editingPackage.id}`)}
                                className="w-full h-full object-cover"
                              />
                              {brokenImages[`pkg-${editingPackage.id}`] && (
                                <span className="absolute top-1.5 right-1.5 bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow">
                                  ⚠️ 깨짐
                                </span>
                              )}
                            </div>
                            <div className="flex-1 space-y-2 w-full">
                              <div className="flex flex-wrap gap-2">
                                <input
                                  type="text"
                                  className="flex-1 min-w-[180px] p-2 bg-white border border-gray-300 rounded-xl text-xs outline-none"
                                  value={editingPackage.image}
                                  onChange={(e) => {
                                    clearImageBroken(`pkg-${editingPackage.id}`);
                                    handlePackageFieldChange(editingPackage.id, 'image', e.target.value);
                                  }}
                                  placeholder="이미지 URL 직접 입력"
                                />
                                <label className="px-3.5 py-2 bg-deepgreen text-white rounded-xl text-xs font-bold cursor-pointer hover:bg-gold-600 whitespace-nowrap shadow-sm">
                                  📁 파일 업로드
                                  <input
                                    type="file"
                                    className="hidden"
                                    accept="image/*"
                                    onChange={(e) => handleFileUpload(e, (url) => {
                                      clearImageBroken(`pkg-${editingPackage.id}`);
                                      handlePackageFieldChange(editingPackage.id, 'image', url);
                                    })}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setImagePickerTarget({
                                    label: `'${editingPackage.title}' 썸네일 선택`,
                                    currentUrl: editingPackage.image,
                                    onSelect: (url) => {
                                      clearImageBroken(`pkg-${editingPackage.id}`);
                                      handlePackageFieldChange(editingPackage.id, 'image', url);
                                    }
                                  })}
                                  className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
                                >
                                  🎨 추천 사진
                                </button>
                              </div>
                              <p className="text-[11px] text-gray-400">
                                추천 사진 1클릭 선택, 이미지 URL 입력 또는 파일 업로드로 바로 교체하실 수 있습니다.
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                          <div>
                            <label className="font-bold text-gray-700 block mb-1">골프 코스 목록 (쉼표 , 로 구분)</label>
                            <input
                              type="text"
                              className="w-full p-2.5 bg-white border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-gold-500"
                              value={editingPackage.golfCourses?.join(', ') || ''}
                              onChange={(e) => handlePackageFieldChange(editingPackage.id, 'golfCourses', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                              placeholder="예: 떤선녓 CC (18홀), 롱탄 CC (18홀), 트윈도브스 CC (18홀)"
                            />
                            <div className="flex flex-wrap gap-1 mt-2">
                              {editingPackage.golfCourses?.map((gc, gcIdx) => (
                                <span key={gcIdx} className="px-2 py-1 bg-deepgreen/10 text-deepgreen text-[10px] font-bold rounded-lg">
                                  ⛳ {gc}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="font-bold text-gray-700 block mb-1">하이라이트 배지 태그 (쉼표 , 로 구분)</label>
                            <input
                              type="text"
                              className="w-full p-2.5 bg-white border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-gold-500"
                              value={editingPackage.highlightBadges?.join(', ') || ''}
                              onChange={(e) => handlePackageFieldChange(editingPackage.id, 'highlightBadges', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                              placeholder="예: 54홀 라운딩, 고급 호텔, 전용 VIP 리무진"
                            />
                            <div className="flex flex-wrap gap-1 mt-2">
                              {editingPackage.highlightBadges?.map((hb, hbIdx) => (
                                <span key={hbIdx} className="px-2 py-1 bg-gold-100 text-gold-800 text-[10px] font-bold rounded-lg">
                                  ★ {hb}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                      </div>
                    )}

                    {/* TAB 2: OPTIONS CHECKLIST MANAGER */}
                    {packageModalTab === 'options' && (
                      <div className="space-y-4 animate-fade-in">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b pb-3">
                          <div>
                            <h5 className="font-black text-base text-deepgreen flex items-center gap-1.5">
                              <span>✓</span> 고객 선택 항목 리스트 (총 {editingPackage.options?.length || 0}개 항목)
                            </h5>
                            <p className="text-xs text-gray-500">
                              고객이 견적 페이지에서 켜고 끌 수 있는 세부 항목입니다. 단가(USD)와 기본 포함 여부를 설정하세요.
                            </p>
                          </div>
                          <button
                            onClick={() => handlePackageOptionAdd(editingPackage.id)}
                            className="px-4 py-2 bg-deepgreen hover:bg-gold-600 text-white rounded-xl text-xs font-black transition shadow-sm"
                          >
                            + 새 옵션 항목 추가
                          </button>
                        </div>

                        <div className="space-y-3">
                          {editingPackage.options?.map((opt, optIdx) => (
                            <div key={opt.id || optIdx} className="bg-gray-50 hover:bg-gold-50/20 p-4 rounded-2xl border border-gray-200 transition space-y-3 text-xs">
                              
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                                
                                <div className="md:col-span-2">
                                  <label className="text-[10px] text-gray-400 block font-bold mb-0.5">카테고리</label>
                                  <select
                                    value={opt.category}
                                    onChange={(e) => handlePackageOptionChange(editingPackage.id, optIdx, 'category', e.target.value)}
                                    className="w-full p-2 bg-white border rounded-xl text-xs font-bold outline-none"
                                  >
                                    <option value="golf">⛳ 골프</option>
                                    <option value="hotel">🏨 숙박</option>
                                    <option value="vehicle">🚐 차량</option>
                                    <option value="meal">🦞 식사</option>
                                    <option value="activity">💆 스파/투어</option>
                                    <option value="guide">👨‍💼 가이드</option>
                                    <option value="flight">✈️ 항공</option>
                                    <option value="etc">✨ 기타</option>
                                  </select>
                                </div>

                                <div className="md:col-span-4">
                                  <label className="text-[10px] text-gray-400 block font-bold mb-0.5">항목명 *</label>
                                  <input
                                    type="text"
                                    value={opt.name}
                                    onChange={(e) => handlePackageOptionChange(editingPackage.id, optIdx, 'name', e.target.value)}
                                    className="w-full p-2 bg-white border rounded-xl font-bold text-xs outline-none focus:ring-1 focus:ring-gold-500"
                                    placeholder="예: 3회 그린피 (54홀)"
                                  />
                                </div>

                                <div className="md:col-span-2">
                                  <label className="text-[10px] text-gray-400 block font-bold mb-0.5">1인 단가 ($ USD) *</label>
                                  <input
                                    type="number"
                                    value={opt.priceUSD}
                                    onChange={(e) => handlePackageOptionChange(editingPackage.id, optIdx, 'priceUSD', parseInt(e.target.value) || 0)}
                                    className="w-full p-2 bg-white border rounded-xl font-black text-xs text-deepgreen outline-none"
                                  />
                                </div>

                                <div className="md:col-span-3 flex items-center gap-4 pt-4 md:pt-0">
                                  <label className="flex items-center gap-1.5 cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border">
                                    <input
                                      type="checkbox"
                                      checked={opt.isDefaultIncluded}
                                      onChange={(e) => handlePackageOptionChange(editingPackage.id, optIdx, 'isDefaultIncluded', e.target.checked)}
                                      className="w-4 h-4 text-deepgreen accent-deepgreen rounded cursor-pointer"
                                    />
                                    <span className="text-[11px] font-bold text-gray-700">기본포함</span>
                                  </label>

                                  <label className="flex items-center gap-1.5 cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border">
                                    <input
                                      type="checkbox"
                                      checked={opt.isRequired}
                                      onChange={(e) => handlePackageOptionChange(editingPackage.id, optIdx, 'isRequired', e.target.checked)}
                                      className="w-4 h-4 text-red-500 accent-red-500 rounded cursor-pointer"
                                    />
                                    <span className="text-[11px] font-bold text-red-600">필수 항목</span>
                                  </label>
                                </div>

                                <div className="md:col-span-1 text-right">
                                  <button
                                    onClick={() => handlePackageOptionRemove(editingPackage.id, optIdx)}
                                    className="px-2.5 py-1.5 bg-red-50 text-red-500 hover:bg-red-100 rounded-lg text-xs font-bold transition"
                                    title="옵션 삭제"
                                  >
                                    삭제
                                  </button>
                                </div>

                              </div>

                              <div>
                                <input
                                  type="text"
                                  placeholder="고객 안내용 세부 설명 (예: 전 일정 18홀 라운딩 3회 그린피 포함)"
                                  value={opt.description || ''}
                                  onChange={(e) => handlePackageOptionChange(editingPackage.id, optIdx, 'description', e.target.value)}
                                  className="w-full p-2 bg-white border border-gray-200 rounded-xl text-xs text-gray-600 outline-none"
                                />
                              </div>

                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* TAB 3: ITINERARY MANAGER */}
                    {packageModalTab === 'itinerary' && (
                      <div className="space-y-4 animate-fade-in">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-3">
                          <div>
                            <h5 className="font-black text-base text-deepgreen flex items-center gap-1.5">
                              <span>📅</span> {editingPackage.duration || `${editingPackage.itinerary?.length || 0}일차`} 맞춤 일정표 관리 (총 {editingPackage.itinerary?.length || 0}일차)
                            </h5>
                            <p className="text-xs text-gray-500">
                              일차를 자유롭게 추가하거나 줄일 수 있으며, 순서 변경 및 일차별 세부 활동을 구성하세요.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePackageItineraryDayAdd(editingPackage.id)}
                            className="px-4 py-2 bg-deepgreen text-white rounded-xl text-xs font-bold hover:bg-gold-600 transition shadow-sm flex items-center gap-1 self-start sm:self-auto"
                          >
                            + 일차(Day) 추가
                          </button>
                        </div>

                        {/* Quick Day Presets */}
                        <div className="bg-emerald-50/80 p-3 rounded-2xl border border-emerald-200 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-deepgreen">⚡ 빠른 일정 칸 수 조정:</span>
                          {[
                            { label: '3일 (2박 3일)', days: 3, dur: '2박 3일' },
                            { label: '4일 (3박 4일)', days: 4, dur: '3박 4일' },
                            { label: '5일 (4박 5일)', days: 5, dur: '4박 5일' },
                            { label: '6일 (5박 6일)', days: 6, dur: '5박 6일' },
                            { label: '7일 (6박 7일)', days: 7, dur: '6박 7일' },
                          ].map(preset => (
                            <button
                              key={preset.days}
                              type="button"
                              onClick={() => handlePackageQuickDayAdjust(editingPackage.id, preset.days, preset.dur)}
                              className="px-2.5 py-1 bg-white hover:bg-deepgreen hover:text-white text-gray-700 rounded-lg text-xs font-bold transition border border-emerald-300 shadow-xs active:scale-95"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        <div className="space-y-4">
                          {editingPackage.itinerary?.map((day, dIdx) => (
                            <div key={dIdx} className="bg-gray-50 p-4 sm:p-5 rounded-2xl border border-gray-200 space-y-3 text-xs">
                              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                <div className="flex items-center gap-2 flex-1 w-full sm:w-auto">
                                  <span className="px-3 py-1.5 bg-deepgreen text-white font-black rounded-xl text-xs shrink-0 shadow-xs">
                                    Day {day.day}
                                  </span>
                                  <input
                                    type="text"
                                    value={day.title}
                                    onChange={(e) => handlePackageItineraryTitleChange(editingPackage.id, dIdx, e.target.value)}
                                    placeholder="일정 제목 (예: 호치민 공항 도착 및 호텔 체크인)"
                                    className="flex-1 p-2 bg-white border border-gray-300 rounded-xl font-bold text-xs outline-none focus:ring-1 focus:ring-gold-500"
                                  />
                                </div>
                                
                                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                                  <button
                                    type="button"
                                    disabled={dIdx === 0}
                                    onClick={() => handlePackageItineraryDayMove(editingPackage.id, dIdx, 'up')}
                                    className="px-2 py-1 bg-white border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 rounded-lg text-xs font-bold transition"
                                    title="위로 이동"
                                  >
                                    ▲
                                  </button>
                                  <button
                                    type="button"
                                    disabled={dIdx === (editingPackage.itinerary?.length || 0) - 1}
                                    onClick={() => handlePackageItineraryDayMove(editingPackage.id, dIdx, 'down')}
                                    className="px-2 py-1 bg-white border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 rounded-lg text-xs font-bold transition"
                                    title="아래로 이동"
                                  >
                                    ▼
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePackageItineraryDayRemove(editingPackage.id, dIdx)}
                                    className="text-red-500 font-bold text-xs hover:bg-red-50 px-2.5 py-1 rounded-lg transition border border-red-200"
                                  >
                                    일차 삭제
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-2 pl-4 border-l-2 border-deepgreen/40">
                                <label className="text-[11px] font-bold text-gray-500 block">세부 활동 목록:</label>
                                {day.activities.map((act, aIdx) => (
                                  <div key={aIdx} className="flex gap-2 items-center">
                                    <span className="text-gray-400 text-xs font-bold">{aIdx + 1}.</span>
                                    <input
                                      type="text"
                                      value={act}
                                      onChange={(e) => handlePackageItineraryActivityChange(editingPackage.id, dIdx, aIdx, e.target.value)}
                                      className="flex-1 p-2 bg-white border border-gray-200 rounded-lg text-xs outline-none focus:border-gold-400"
                                      placeholder="활동 내용 입력"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handlePackageItineraryActivityRemove(editingPackage.id, dIdx, aIdx)}
                                      className="text-gray-400 hover:text-red-500 text-xs px-2 py-1"
                                      title="활동 삭제"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => handlePackageItineraryActivityAdd(editingPackage.id, dIdx)}
                                  className="text-deepgreen hover:underline text-xs font-black mt-1.5 inline-block"
                                >
                                  + 활동 추가
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="pt-2 text-center">
                          <button
                            type="button"
                            onClick={() => handlePackageItineraryDayAdd(editingPackage.id)}
                            className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-deepgreen font-black text-xs rounded-2xl transition border-2 border-dashed border-gray-300 flex items-center justify-center gap-1.5"
                          >
                            <span>➕</span> 새로운 일차(Day {(editingPackage.itinerary?.length || 0) + 1}) 추가하기
                          </button>
                        </div>
                      </div>
                    )}

                  </div>

                  {/* Modal Sticky Footer */}
                  <div className="bg-gray-50 border-t border-gray-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500 font-bold">기본 산출가:</span>
                        <span className="text-lg font-black text-deepgreen">${editingPackage.basePriceUSD?.toLocaleString()}</span>
                        <span className="text-xs text-gray-400 font-bold">(약 {((editingPackage.basePriceUSD || 0) * 1360).toLocaleString()}원)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRequestDeletePackage(editingPackage)}
                        className="px-3.5 py-1.5 bg-red-50 hover:bg-red-600 hover:text-white text-red-600 rounded-xl font-bold text-xs transition border border-red-200 flex items-center gap-1 active:scale-95 cursor-pointer shadow-xs"
                      >
                        🗑️ 상품 삭제
                      </button>
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                      <button
                        onClick={() => setEditingPackage(null)}
                        className="flex-1 sm:flex-none px-5 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold text-xs rounded-xl transition"
                      >
                        닫기
                      </button>
                      <button
                        onClick={() => {
                          setEditingPackage(null);
                          void appAlert('수정 내용이 저장되었습니다.');
                        }}
                        className="flex-1 sm:flex-none px-6 py-2.5 bg-deepgreen hover:bg-gold-600 text-white font-black text-xs rounded-xl shadow-md transition active:scale-95"
                      >
                        ✓ 편집 완료 및 닫기
                      </button>
                    </div>
                  </div>

                </div>
              </div>
            )}
            </>
            )}

            {/* SUB-VIEW 2: MASTER OPTIONS POOL MANAGEMENT */}
            {plannerSubTab === 'masterPool' && (
              <div className="space-y-6 animate-fade-in">
                {/* Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b pb-6">
                  <div>
                    <h3 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                      <span>🌐</span> DIY 6단계 플래너 항목·단가 통합 관리 센터
                    </h3>
                    <p className="text-xs text-gray-500 mt-1 max-w-2xl leading-relaxed">
                      <strong>지역 5곳 · 골프장 · 여행/자유여행 · 숙박 4종 · 차량 4종 · 기타 부가서비스 3종</strong>의 명칭, 설명, 개별 단가($)를 수정·추가·삭제하면 고객 DIY 페이지와 실시간 견적에 즉시 반영됩니다.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleResetMasterOptionPool}
                      className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl font-bold text-xs transition flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer border border-red-200"
                    >
                      <span>🔄</span> 기본 풀로 초기화
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewPoolItem({
                          category: poolCategory,
                          name: '',
                          shortName: '',
                          icon: '✨',
                          location: poolCategory === 'dinner' && dinnerRegionFilter !== '전체' ? dinnerRegionFilter : '호치민',
                          holes: 18,
                          type: 'hotel_5star',
                          priceUSD: poolCategory === 'golf' ? 150 : poolCategory === 'tour' ? 80 : poolCategory === 'dinner' ? 40 : 50,
                          priceDeltaUSD: 0,
                          pricingUnit: 'per_person',
                          isFreeTravel: false,
                          description: '',
                          badge: ''
                        });
                        setShowAddPoolModal(true);
                      }}
                      className="px-5 py-2.5 bg-deepgreen text-white rounded-xl font-bold text-xs hover:bg-gold-600 transition flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
                    >
                      <span>➕</span> 새 옵션 항목 추가
                    </button>
                  </div>
                </div>

                {/* Pool Category Selector */}
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                  {[
                    { id: 'region' as const, label: '📍 지역 5곳', count: (masterOptionPool.diyRegions || INITIAL_MASTER_OPTION_POOL.diyRegions || []).length },
                    { id: 'golf' as const, label: '⛳ 골프장 풀', count: masterOptionPool.golfCourses?.length || 0 },
                    { id: 'tour' as const, label: '🗺️ 여행/자유여행', count: (masterOptionPool.tourOptions || INITIAL_MASTER_OPTION_POOL.tourOptions || []).length },
                    { id: 'hotel' as const, label: '🏨 숙박 4종 풀', count: (masterOptionPool.accommodationTiers || INITIAL_MASTER_OPTION_POOL.accommodationTiers || []).length },
                    { id: 'vehicle' as const, label: '🚐 차량 4종 풀', count: masterOptionPool.vehicles?.length || 0 },
                    { id: 'extra' as const, label: '✨ 기타 서비스 3종', count: (masterOptionPool.extraServices || INITIAL_MASTER_OPTION_POOL.extraServices || []).length },
                    { id: 'dinner' as const, label: '🍽️ 세부식사 풀', count: (masterOptionPool.dinnerOptions || INITIAL_MASTER_OPTION_POOL.dinnerOptions || []).length },
                    { id: 'guide' as const, label: '👨‍💼 세부 가이드 풀', count: masterOptionPool.guides?.length || 0 },
                    { id: 'meal' as const, label: '🦞 패키지 식사 옵션', count: masterOptionPool.meals?.length || 0 },
                  ].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setPoolCategory(cat.id)}
                      className={`px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                        poolCategory === cat.id
                          ? 'bg-deepgreen text-white shadow-md scale-102'
                          : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <span>{cat.label}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                        poolCategory === cat.id ? 'bg-gold-500 text-white' : 'bg-gray-100 text-gray-500'
                      }`}>
                        {cat.count}
                      </span>
                    </button>
                  ))}
                </div>

                {/* CATEGORY 0: DIY REGIONS (5곳) */}
                {poolCategory === 'region' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-200">
                      <div className="text-xs text-emerald-900">
                        <strong className="font-black">📍 1단계 여행 지역 버튼 &amp; 카드 이미지 관리 (총 {(masterOptionPool.diyRegions || INITIAL_MASTER_OPTION_POOL.diyRegions || []).length}곳)</strong>
                        <span className="block text-[11px] text-emerald-700 mt-0.5">
                          각 지역의 16:9 카드 배경 사진, 지역명, 설명, 기본 추가금($)을 수정하면 &apos;여행 만들기&apos; 1단계 화면에 즉시 반영됩니다.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPoolItem({
                            category: 'region',
                            name: '',
                            icon: '🌴',
                            image: '',
                            location: '호치민',
                            priceUSD: 0,
                            priceDeltaUSD: 0,
                            description: '',
                            badge: ''
                          });
                          setShowAddPoolModal(true);
                        }}
                        className="px-3.5 py-1.5 bg-deepgreen text-white text-xs font-bold rounded-xl shadow hover:bg-gold-600 transition shrink-0"
                      >
                        + 지역 추가
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {(masterOptionPool.diyRegions || INITIAL_MASTER_OPTION_POOL.diyRegions || []).map((reg) => {
                        const defaultReg = (INITIAL_MASTER_OPTION_POOL.diyRegions || []).find(
                          d => d.id === reg.id || d.name === reg.name
                        );
                        const previewImage = isImageIconUrl(reg.image)
                          ? getFreshImageUrl(reg.image)
                          : isImageIconUrl(reg.icon)
                            ? getFreshImageUrl(reg.icon)
                            : getFreshImageUrl(defaultReg?.image || '');
                        const regImgKey = `region-${reg.id}`;
                        const isRegBroken = Boolean(brokenImages[regImgKey]);

                        return (
                        <div key={reg.id} className={`bg-white p-4 rounded-2xl border shadow-sm space-y-3 flex flex-col justify-between ${isRegBroken ? 'border-red-400 ring-2 ring-red-100' : 'border-gray-200'}`}>
                          <div className="space-y-2.5">
                            {/* 16:9 Card Cover Photo Preview & Controls */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <label className="text-[10px] font-bold text-gray-500">1단계 카드 배경 사진 (16:9)</label>
                                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded whitespace-nowrap">
                                  기본 추가금 ${reg.baseFeeUSD || 0}
                                </span>
                              </div>
                              <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
                                {previewImage ? (
                                  <img
                                    src={previewImage}
                                    alt={`${reg.name} 배경`}
                                    onLoad={() => clearImageBroken(regImgKey)}
                                    onError={() => markImageBroken(regImgKey)}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                                    이미지 없음
                                  </div>
                                )}
                                <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                                <div className="absolute bottom-1.5 left-2 text-white text-xs font-extrabold drop-shadow">
                                  {reg.name}
                                </div>
                                {isRegBroken && (
                                  <span className="absolute top-1.5 right-1.5 bg-red-600 text-white text-[9px] px-2 py-0.5 rounded-full font-bold">
                                    ⚠️ 깨진 이미지
                                  </span>
                                )}
                              </div>
                              <div className="flex gap-1.5">
                                <label className="flex-1 py-1.5 bg-deepgreen hover:bg-gold-600 text-white rounded-lg text-[11px] font-bold text-center cursor-pointer transition">
                                  📷 배경 사진 교체
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) =>
                                      handleFileUpload(e, (url) => {
                                        clearImageBroken(regImgKey);
                                        handleUpdateMasterOptionPoolItem('region', reg.id, 'image', url);
                                      })
                                    }
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setImagePickerTarget({
                                      label: `'${reg.name}' 지역 카드 배경 이미지 선택`,
                                      currentUrl: reg.image || previewImage || '',
                                      onSelect: (url) => {
                                        clearImageBroken(regImgKey);
                                        handleUpdateMasterOptionPoolItem('region', reg.id, 'image', url);
                                      }
                                    })
                                  }
                                  className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-[11px] font-bold transition cursor-pointer"
                                >
                                  🎨 추천 사진
                                </button>
                              </div>
                              <input
                                type="text"
                                value={reg.image ?? defaultReg?.image ?? ''}
                                onChange={(e) => {
                                  clearImageBroken(regImgKey);
                                  handleUpdateMasterOptionPoolItem('region', reg.id, 'image', e.target.value);
                                }}
                                placeholder="배경 이미지 URL (https://... 또는 /images/...)"
                                className="w-full px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[10px] text-gray-600 outline-none focus:bg-white focus:border-deepgreen"
                              />
                            </div>

                            <div className="grid grid-cols-12 gap-2 items-end pt-1">
                              <div className="col-span-5 sm:col-span-5">
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">보조 아이콘</label>
                                <button
                                  type="button"
                                  onClick={() => openIconPicker('pool', 'region', reg.id, reg.name || '지역', reg.icon || '🌴')}
                                  className="w-full h-9 px-2 bg-gray-50 hover:bg-emerald-50 border border-gray-200 hover:border-emerald-400 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer group"
                                >
                                  {isImageIconUrl(reg.icon) ? (
                                    <img src={getFreshImageUrl(reg.icon)} alt={reg.name} className="w-5 h-5 object-contain rounded shrink-0" />
                                  ) : (
                                    <span className="text-base leading-none">{reg.icon || '🌴'}</span>
                                  )}
                                  <span className="text-[11px] font-bold text-deepgreen group-hover:text-emerald-700 whitespace-nowrap">변경</span>
                                </button>
                              </div>
                              <div className="col-span-7 sm:col-span-7">
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">지역명</label>
                                <input
                                  type="text"
                                  value={reg.name}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('region', reg.id, 'name', e.target.value)}
                                  className="w-full font-bold text-sm text-gray-900 border-b border-gray-200 pb-1 outline-none focus:border-gold-500"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">지역 기본 추가금 ($ USD)</label>
                              <input
                                type="number"
                                value={reg.baseFeeUSD}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('region', reg.id, 'baseFeeUSD', Number(e.target.value) || 0)}
                                className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-black text-deepgreen outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">설명</label>
                              <input
                                type="text"
                                value={reg.subtitle}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('region', reg.id, 'subtitle', e.target.value)}
                                className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs text-gray-600 outline-none"
                              />
                            </div>
                          </div>
                          <div className="pt-2 border-t flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleDeleteMasterOptionPoolItem('region', reg.id, reg.name)}
                              className="px-3 py-1 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-lg text-xs font-bold transition"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* CATEGORY 1: GOLF COURSES */}
                {poolCategory === 'golf' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-200">
                      <div className="text-xs text-emerald-900">
                        <strong className="font-black">⛳ 등록된 라운딩 골프장: 총 {masterOptionPool.golfCourses?.length || 0}개</strong>
                        <span className="block text-[11px] text-emerald-700 mt-0.5">
                          3단계에서 고객이 &apos;골프&apos; 선택 시 열리는 팝업 목록과 1회 라운딩 단가($ USD)에 즉시 반영됩니다.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPoolItem({
                            category: 'golf',
                            name: '',
                            location: '호치민',
                            holes: 18,
                            type: 'hotel_5star',
                            priceUSD: 155,
                            priceDeltaUSD: 0,
                            description: '',
                            badge: ''
                          });
                          setShowAddPoolModal(true);
                        }}
                        className="px-3.5 py-1.5 bg-deepgreen text-white text-xs font-bold rounded-xl shadow hover:bg-gold-600 transition shrink-0"
                      >
                        + 골프장 추가
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {masterOptionPool.golfCourses?.map((gc) => (
                        <div key={gc.id} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition space-y-3 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 bg-deepgreen text-white text-[10px] font-bold rounded-md">
                                📍 {gc.location}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded">
                                  {gc.holes}홀
                                </span>
                                {gc.badge && (
                                  <span className="px-2 py-0.5 bg-gold-100 text-gold-800 text-[10px] font-bold rounded">
                                    {gc.badge}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">골프장 명칭</label>
                              <input
                                type="text"
                                value={gc.name}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('golf', gc.id, 'name', e.target.value)}
                                className="w-full font-bold text-sm text-gray-900 border-b border-gray-200 pb-1 outline-none focus:border-gold-500"
                              />
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">지역</label>
                                <select
                                  value={gc.location}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('golf', gc.id, 'location', e.target.value)}
                                  className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-bold outline-none"
                                >
                                  <option value="호치민">호치민</option>
                                  <option value="붕따우">붕따우</option>
                                  <option value="무이네">무이네</option>
                                  <option value="나트랑">나트랑</option>
                                  <option value="달랏">달랏</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">1회 단가($)</label>
                                <input
                                  type="number"
                                  value={gc.priceUSD ?? Math.max(80, 155 + (gc.priceDeltaUSD || 0))}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('golf', gc.id, 'priceUSD', Number(e.target.value) || 0)}
                                  className="w-full p-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-black text-deepgreen outline-none"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">차액($)</label>
                                <input
                                  type="number"
                                  value={gc.priceDeltaUSD}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('golf', gc.id, 'priceDeltaUSD', Number(e.target.value) || 0)}
                                  className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-bold text-gray-700 outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">강조 뱃지 (선택)</label>
                              <input
                                type="text"
                                value={gc.badge || ''}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('golf', gc.id, 'badge', e.target.value)}
                                placeholder="예: 인기 1위, KLPGA 대회 등"
                                className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs outline-none"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">골프장 설명</label>
                              <textarea
                                value={gc.description}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('golf', gc.id, 'description', e.target.value)}
                                rows={2}
                                className="w-full p-2 bg-gray-50 border rounded-xl text-xs text-gray-600 outline-none resize-none"
                              />
                            </div>
                          </div>

                          <div className="pt-2 border-t flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleDeleteMasterOptionPoolItem('golf', gc.id, gc.name)}
                              className="px-3 py-1 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-lg text-xs font-bold transition"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* CATEGORY 1.5: TOUR & FREE TRAVEL OPTIONS */}
                {poolCategory === 'tour' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200">
                      <div className="text-xs text-amber-950">
                        <strong className="font-black">🗺️ 3단계 &apos;여행 / 자유여행&apos; 팝업 상품 풀 (총 {(masterOptionPool.tourOptions || INITIAL_MASTER_OPTION_POOL.tourOptions || []).length}개)</strong>
                        <span className="block text-[11px] text-amber-800 mt-0.5">
                          고객이 3단계에서 &apos;여행&apos; 선택 시 나타나는 자유 여행 및 지역별 관광 상품 목록입니다.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPoolItem({
                            category: 'tour',
                            name: '',
                            location: '호치민',
                            priceUSD: 80,
                            priceDeltaUSD: 0,
                            isFreeTravel: false,
                            description: '',
                            badge: '추천 투어'
                          });
                          setShowAddPoolModal(true);
                        }}
                        className="px-3.5 py-1.5 bg-deepgreen text-white text-xs font-bold rounded-xl shadow hover:bg-gold-600 transition shrink-0"
                      >
                        + 여행 상품 추가
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {(masterOptionPool.tourOptions || INITIAL_MASTER_OPTION_POOL.tourOptions || []).map((t) => (
                        <div key={t.id} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-3 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 bg-amber-600 text-white text-[10px] font-bold rounded-md">
                                📍 {t.location}
                              </span>
                              <span className={`px-2 py-0.5 text-[10px] font-bold rounded ${t.isFreeTravel ? 'bg-emerald-100 text-emerald-800' : 'bg-gold-100 text-gold-800'}`}>
                                {t.isFreeTravel ? '자유 여행 모드' : (t.badge || '관광 투어')}
                              </span>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">상품 / 투어 명칭</label>
                              <input
                                type="text"
                                value={t.name}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('tour', t.id, 'name', e.target.value)}
                                className="w-full font-bold text-sm text-gray-900 border-b border-gray-200 pb-1 outline-none focus:border-gold-500"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">지역</label>
                                <select
                                  value={t.location}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('tour', t.id, 'location', e.target.value)}
                                  className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-bold outline-none"
                                >
                                  <option value="전체">전체 (자유여행)</option>
                                  <option value="호치민">호치민</option>
                                  <option value="붕따우">붕따우</option>
                                  <option value="무이네">무이네</option>
                                  <option value="나트랑">나트랑</option>
                                  <option value="달랏">달랏</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">1인 단가 ($ USD)</label>
                                <input
                                  type="number"
                                  value={t.priceUSD}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('tour', t.id, 'priceUSD', Number(e.target.value) || 0)}
                                  className="w-full p-1.5 bg-amber-50 border border-amber-200 rounded-lg text-xs font-black text-amber-900 outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">강조 뱃지</label>
                              <input
                                type="text"
                                value={t.badge || ''}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('tour', t.id, 'badge', e.target.value)}
                                className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs outline-none"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">상품 설명</label>
                              <textarea
                                value={t.description}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('tour', t.id, 'description', e.target.value)}
                                rows={2}
                                className="w-full p-2 bg-gray-50 border rounded-xl text-xs text-gray-600 outline-none resize-none"
                              />
                            </div>
                          </div>

                          <div className="pt-2 border-t flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleDeleteMasterOptionPoolItem('tour', t.id, t.name)}
                              className="px-3 py-1 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-lg text-xs font-bold transition"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* CATEGORY 2: ACCOMMODATIONS (4종 메인 카드 + 지역별 상세 풀) */}
                {poolCategory === 'hotel' && (
                  <div className="space-y-6">
                    {/* DIY 4종 숙박 카드 관리 */}
                    <div className="space-y-3">
                      <div className="flex justify-between items-center bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-200">
                        <div className="text-xs text-emerald-950">
                          <strong className="font-black">🏨 4단계 숙박 4종 카드 단가·설명 관리</strong>
                          <span className="block text-[11px] text-emerald-800 mt-0.5">
                            DIY 4단계에 표시되는 고급 호텔, 럭셔리 프라이빗 풀빌라, 4성급 실속 호텔, 골프&비치 리조트의 1박 단가($)와 설명을 수정합니다.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setNewPoolItem({
                              category: 'hotelTier',
                              name: '',
                              icon: '🏨',
                              location: '호치민',
                              priceUSD: 90,
                              priceDeltaUSD: 0,
                              description: '',
                              badge: ''
                            });
                            setShowAddPoolModal(true);
                          }}
                          className="px-3.5 py-1.5 bg-deepgreen text-white text-xs font-bold rounded-xl shadow hover:bg-gold-600 transition shrink-0"
                        >
                          + 숙박 타입 추가
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                        {(masterOptionPool.accommodationTiers || INITIAL_MASTER_OPTION_POOL.accommodationTiers || []).map((tier) => (
                          <div key={tier.id} className="bg-white p-4 rounded-2xl border-2 border-emerald-200/80 shadow-sm space-y-2.5 flex flex-col justify-between">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => openIconPicker('pool', 'hotelTier', tier.id, tier.name || '숙박', tier.icon || '🏨')}
                                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-gray-50 hover:bg-emerald-50 border border-gray-200 hover:border-emerald-400 transition cursor-pointer group"
                                  title="클릭하여 아이콘 변경"
                                >
                                  {isImageIconUrl(tier.icon) ? (
                                    <img src={getFreshImageUrl(tier.icon)} alt={tier.name} className="w-6 h-6 object-contain rounded shrink-0" />
                                  ) : (
                                    <span className="text-xl leading-none">{tier.icon || '🏨'}</span>
                                  )}
                                  <span className="text-[10px] font-bold text-gray-500 group-hover:text-deepgreen whitespace-nowrap">변경</span>
                                </button>
                                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded whitespace-nowrap">
                                  1박 ${tier.pricePerNightUSD}
                                </span>
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">카드 명칭</label>
                                <input
                                  type="text"
                                  value={tier.name}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('hotelTier', tier.id, 'name', e.target.value)}
                                  className="w-full font-bold text-sm text-gray-900 border-b border-gray-200 pb-1 outline-none focus:border-emerald-500"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">1박 1인 단가 ($ USD)</label>
                                <input
                                  type="number"
                                  value={tier.pricePerNightUSD}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('hotelTier', tier.id, 'pricePerNightUSD', Number(e.target.value) || 0)}
                                  className="w-full p-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-black text-deepgreen outline-none"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">카드 설명</label>
                                <textarea
                                  value={tier.description}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('hotelTier', tier.id, 'description', e.target.value)}
                                  rows={2}
                                  className="w-full p-2 bg-gray-50 border rounded-xl text-xs text-gray-600 outline-none resize-none"
                                />
                              </div>
                            </div>
                            <div className="pt-2 border-t flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleDeleteMasterOptionPoolItem('hotelTier', tier.id, tier.name)}
                                className="px-3 py-1 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-lg text-xs font-bold transition"
                              >
                                삭제
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 지역별 세부 숙박 시설 풀 */}
                    <div className="flex justify-between items-center bg-blue-50/70 p-3.5 rounded-2xl border border-blue-200">
                      <div className="text-xs text-blue-900">
                        <strong className="font-black">🏨 지역별 세부 숙박/풀빌라 풀: 총 {masterOptionPool.accommodations?.length || 0}개</strong>
                        <span className="block text-[11px] text-blue-700 mt-0.5">
                          상세 견적서 화면에서 숙소를 특정 호텔·풀빌라로 교체할 때 표시되는 옵션 풀입니다.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPoolItem({
                            category: 'hotel',
                            name: '',
                            location: '호치민',
                            holes: 18,
                            type: 'pool_villa',
                            priceDeltaUSD: 60,
                            description: '',
                            badge: '독채 풀빌라'
                          });
                          setShowAddPoolModal(true);
                        }}
                        className="px-3.5 py-1.5 bg-deepgreen text-white text-xs font-bold rounded-xl shadow hover:bg-gold-600 transition shrink-0"
                      >
                        + 세부 숙박 추가
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {masterOptionPool.accommodations?.map((acc) => (
                        <div key={acc.id} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition space-y-3 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 bg-blue-700 text-white text-[10px] font-bold rounded-md">
                                📍 {acc.location}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                                  acc.type === 'pool_villa' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                                }`}>
                                  {acc.type === 'pool_villa' ? '독채 풀빌라' : acc.type === 'hotel_5star' ? '고급 호텔' : acc.type === 'resort' ? '리조트' : '4성급 호텔'}
                                </span>
                                {acc.badge && (
                                  <span className="px-2 py-0.5 bg-gold-100 text-gold-800 text-[10px] font-bold rounded">
                                    {acc.badge}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">숙박 명칭</label>
                              <input
                                type="text"
                                value={acc.name}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('hotel', acc.id, 'name', e.target.value)}
                                className="w-full font-bold text-sm text-gray-900 border-b border-gray-200 pb-1 outline-none focus:border-gold-500"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">타입</label>
                                <select
                                  value={acc.type}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('hotel', acc.id, 'type', e.target.value as any)}
                                  className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-bold outline-none"
                                >
                                  <option value="hotel_5star">고급 호텔</option>
                                  <option value="pool_villa">독채 풀빌라</option>
                                  <option value="resort">리조트</option>
                                  <option value="hotel_4star">4성급 호텔</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">1인 가격차액 ($ USD)</label>
                                <input
                                  type="number"
                                  value={acc.priceDeltaUSD}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('hotel', acc.id, 'priceDeltaUSD', Number(e.target.value) || 0)}
                                  className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-black text-blue-700 outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">숙박 설명</label>
                              <textarea
                                value={acc.description}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('hotel', acc.id, 'description', e.target.value)}
                                rows={2}
                                className="w-full p-2 bg-gray-50 border rounded-xl text-xs text-gray-600 outline-none resize-none"
                              />
                            </div>
                          </div>

                          <div className="pt-2 border-t flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleDeleteMasterOptionPoolItem('hotel', acc.id, acc.name)}
                              className="px-3 py-1 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-lg text-xs font-bold transition"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* CATEGORY 3: VEHICLE 4종 */}
                {poolCategory === 'vehicle' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-gray-50 p-3.5 rounded-2xl border border-gray-200">
                      <div className="text-xs text-gray-800">
                        <strong className="font-black">🚐 5단계 차량 4종 (7인승 · 9인승 · 16인승 · 26인승) 관리</strong>
                        <span className="block text-[11px] text-gray-500 mt-0.5">
                          차량 카드 표기명(7인승 등), 세부 명칭, 1일 1인 기준 단가($), 설명 수정 시 고객 페이지에 즉시 반영됩니다.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPoolItem({
                            category: 'vehicle',
                            name: '',
                            shortName: '',
                            icon: '🚐',
                            location: '호치민',
                            priceUSD: 25,
                            priceDeltaUSD: 0,
                            description: '',
                            badge: ''
                          });
                          setShowAddPoolModal(true);
                        }}
                        className="px-3.5 py-1.5 bg-deepgreen text-white text-xs font-bold rounded-xl shadow hover:bg-gold-600 transition shrink-0"
                      >
                        + 차량 추가
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {(masterOptionPool.vehicles || []).map((item) => (
                        <div key={item.id} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition space-y-2.5 flex flex-col justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openIconPicker('pool', 'vehicle', item.id, item.shortName || item.name || '차량', item.icon || '🚐')}
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-gray-50 hover:bg-emerald-50 border border-gray-200 hover:border-emerald-400 transition cursor-pointer group"
                                title="클릭하여 아이콘 변경"
                              >
                                {isImageIconUrl(item.icon) ? (
                                  <img src={getFreshImageUrl(item.icon)} alt={item.name} className="w-6 h-6 object-contain rounded shrink-0" />
                                ) : (
                                  <span className="text-xl leading-none">{item.icon || '🚐'}</span>
                                )}
                                <span className="text-[10px] font-bold text-gray-500 group-hover:text-deepgreen whitespace-nowrap">변경</span>
                              </button>
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded whitespace-nowrap">
                                1일 ${item.pricePerDayUSD ?? 25} (팀/일)
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">단축명</label>
                                <input
                                  type="text"
                                  value={item.shortName || ''}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('vehicle', item.id, 'shortName', e.target.value)}
                                  placeholder="예: 7인승"
                                  className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-black text-deepgreen outline-none"
                                />
                              </div>
                              <div className="col-span-2">
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">차량 명칭</label>
                                <input
                                  type="text"
                                  value={item.name}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('vehicle', item.id, 'name', e.target.value)}
                                  className="w-full font-bold text-xs text-gray-900 border-b border-gray-200 pb-1 outline-none"
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">1일 단가($/일·팀)</label>
                                <input
                                  type="number"
                                  value={item.pricePerDayUSD ?? 25}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('vehicle', item.id, 'pricePerDayUSD', Number(e.target.value) || 0)}
                                  className="w-full p-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-black text-deepgreen outline-none"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">세부 차액($)</label>
                                <input
                                  type="number"
                                  value={item.priceDeltaUSD}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('vehicle', item.id, 'priceDeltaUSD', Number(e.target.value) || 0)}
                                  className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-bold text-gray-700 outline-none"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">설명</label>
                              <textarea
                                value={item.description}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('vehicle', item.id, 'description', e.target.value)}
                                rows={2}
                                className="w-full p-2 bg-gray-50 border rounded-xl text-xs text-gray-600 outline-none resize-none"
                              />
                            </div>
                          </div>
                          <div className="pt-2 border-t flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleDeleteMasterOptionPoolItem('vehicle', item.id, item.name)}
                              className="px-3 py-1 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-lg text-xs font-bold transition"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* CATEGORY 4: EXTRA SERVICES (기타 부가서비스 3종: 가이드, 패스트 트랙, 마사지) */}
                {poolCategory === 'extra' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-purple-50/70 p-3.5 rounded-2xl border border-purple-200">
                      <div className="text-xs text-purple-950">
                        <strong className="font-black">✨ 6단계 기타 부가서비스 3종 (가이드 · 패스트 트랙 · 마사지)</strong>
                        <span className="block text-[11px] text-purple-800 mt-0.5">
                          복수 선택이 가능한 6단계 부가 서비스의 명칭, 단가($ USD), 요금 적용 방식(일당/정액), 설명을 관리합니다.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPoolItem({
                            category: 'extra',
                            name: '',
                            icon: '✨',
                            location: '전체',
                            priceUSD: 50,
                            priceDeltaUSD: 0,
                            pricingUnit: 'per_person',
                            description: '',
                            badge: ''
                          });
                          setShowAddPoolModal(true);
                        }}
                        className="px-3.5 py-1.5 bg-deepgreen text-white text-xs font-bold rounded-xl shadow hover:bg-gold-600 transition shrink-0"
                      >
                        + 서비스 추가
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {(masterOptionPool.extraServices || INITIAL_MASTER_OPTION_POOL.extraServices || []).map((svc) => (
                        <div key={svc.id} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-2.5 flex flex-col justify-between">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openIconPicker('pool', 'extra', svc.id, svc.name || '부가서비스', svc.icon || '✨')}
                                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-gray-50 hover:bg-purple-50 border border-gray-200 hover:border-purple-400 transition cursor-pointer group"
                                title="클릭하여 아이콘 변경"
                              >
                                {isImageIconUrl(svc.icon) ? (
                                  <img src={getFreshImageUrl(svc.icon)} alt={svc.name} className="w-6 h-6 object-contain rounded shrink-0" />
                                ) : (
                                  <span className="text-xl leading-none">{svc.icon || '✨'}</span>
                                )}
                                <span className="text-[10px] font-bold text-gray-500 group-hover:text-purple-700 whitespace-nowrap">변경</span>
                              </button>
                              <span className="px-2 py-0.5 bg-purple-100 text-purple-800 text-[10px] font-bold rounded whitespace-nowrap">
                                {svc.pricingUnit === 'per_day' ? `1일 $${svc.priceUSD}` : `1인 $${svc.priceUSD}`}
                              </span>
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">서비스명</label>
                              <input
                                type="text"
                                value={svc.name}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('extra', svc.id, 'name', e.target.value)}
                                className="w-full font-bold text-sm text-gray-900 border-b border-gray-200 pb-1 outline-none"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">단가 ($ USD)</label>
                                <input
                                  type="number"
                                  value={svc.priceUSD}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('extra', svc.id, 'priceUSD', Number(e.target.value) || 0)}
                                  className="w-full p-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-black text-deepgreen outline-none"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-gray-400 block mb-0.5">과금 방식</label>
                                <select
                                  value={svc.pricingUnit}
                                  onChange={(e) => handleUpdateMasterOptionPoolItem('extra', svc.id, 'pricingUnit', e.target.value)}
                                  className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-bold outline-none"
                                >
                                  <option value="per_day">1일당 (× 일정)</option>
                                  <option value="per_person">1인 정액</option>
                                </select>
                              </div>
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">설명</label>
                              <textarea
                                value={svc.description}
                                onChange={(e) => handleUpdateMasterOptionPoolItem('extra', svc.id, 'description', e.target.value)}
                                rows={2}
                                className="w-full p-2 bg-gray-50 border rounded-xl text-xs text-gray-600 outline-none resize-none"
                              />
                            </div>
                          </div>
                          <div className="pt-2 border-t flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleDeleteMasterOptionPoolItem('extra', svc.id, svc.name)}
                              className="px-3 py-1 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-lg text-xs font-bold transition"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* CATEGORY 4.5: STEP 6 DINNER OPTIONS POOL (세부식사 풀) */}
                {poolCategory === 'dinner' && (() => {
                  const dinnerList = masterOptionPool.dinnerOptions || INITIAL_MASTER_OPTION_POOL.dinnerOptions || [];
                  const availableRegions = Array.from(
                    new Set([
                      ...(masterOptionPool.diyRegions || INITIAL_MASTER_OPTION_POOL.diyRegions || []).map(r => r.name),
                      '호치민', '붕따우', '무이네', '나트랑', '달랏'
                    ])
                  );
                  const filteredDinners = dinnerRegionFilter === '전체'
                    ? dinnerList
                    : dinnerList.filter(d => d.location === dinnerRegionFilter);

                  return (
                    <div className="space-y-4">
                      <div className="flex flex-wrap justify-between items-center gap-3 bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-200">
                        <div className="text-xs text-emerald-950">
                          <strong className="font-black">🍽️ 세부식사 풀 (STEP 6 일자별 저녁식사 관리 · 지역별 최대 6개)</strong>
                          <span className="block text-[11px] text-emerald-800 mt-0.5">
                            지역별 추천 저녁식사 메뉴명, 뱃지/태그, 1인당 가격($), 한 줄 설명을 수정·추가·삭제하면 고객 화면의 &apos;STEP 6. 일자별 저녁식사 선택&apos; 팝업에 실시간 반영됩니다.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setNewPoolItem({
                              category: 'dinner',
                              name: '',
                              location: dinnerRegionFilter !== '전체' ? dinnerRegionFilter : '호치민',
                              priceUSD: 40,
                              priceDeltaUSD: 0,
                              description: '',
                              badge: ''
                            });
                            setShowAddPoolModal(true);
                          }}
                          className="px-3.5 py-2 bg-deepgreen text-white text-xs font-bold rounded-xl shadow hover:bg-gold-600 transition shrink-0 cursor-pointer"
                        >
                          + 새 저녁식사 메뉴 추가
                        </button>
                      </div>

                      {/* Region Filter Bar */}
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDinnerRegionFilter('전체')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                            dinnerRegionFilter === '전체'
                              ? 'bg-deepgreen text-white shadow-xs'
                              : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          전체 ({dinnerList.length})
                        </button>
                        {availableRegions.map(regName => {
                          const regCount = dinnerList.filter(d => d.location === regName).length;
                          const isActive = dinnerRegionFilter === regName;
                          return (
                            <button
                              key={regName}
                              type="button"
                              onClick={() => setDinnerRegionFilter(regName)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
                                isActive
                                  ? 'bg-deepgreen text-white shadow-xs'
                                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-emerald-50/50'
                              }`}
                            >
                              <span>{regName}</span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                                isActive ? 'bg-gold-500 text-white' : regCount >= 6 ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'
                              }`}>
                                {regCount}/6
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Dinner Menu Cards */}
                      {filteredDinners.length === 0 ? (
                        <div className="p-8 bg-white rounded-2xl border border-dashed border-gray-300 text-center text-xs text-gray-500">
                          선택된 지역에 등록된 저녁식사 메뉴가 없습니다. &apos;+ 새 저녁식사 메뉴 추가&apos; 버튼으로 메뉴를 등록해 주세요.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {filteredDinners.map((dinner) => (
                            <div key={dinner.id} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition space-y-2.5 flex flex-col justify-between">
                              <div className="space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="px-2.5 py-0.5 bg-deepgreen text-white text-[10px] font-bold rounded-md">
                                    📍 {dinner.location}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {dinner.badge && (
                                      <span className="px-2 py-0.5 bg-gold-100 text-gold-800 text-[10px] font-bold rounded">
                                        {dinner.badge}
                                      </span>
                                    )}
                                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-black rounded tabular-nums">
                                      1인 ${dinner.priceUSD}
                                    </span>
                                  </div>
                                </div>

                                <div>
                                  <label className="text-[10px] font-bold text-gray-400 block mb-0.5">식사 메뉴명</label>
                                  <input
                                    type="text"
                                    value={dinner.name}
                                    onChange={(e) => handleUpdateMasterOptionPoolItem('dinner', dinner.id, 'name', e.target.value)}
                                    placeholder="예: 현지식 코스요리, 선상 디너 크루즈"
                                    className="w-full font-bold text-sm text-gray-900 border-b border-gray-200 pb-1 outline-none focus:border-emerald-500"
                                  />
                                </div>

                                <div className="grid grid-cols-3 gap-2 text-xs">
                                  <div>
                                    <label className="text-[10px] font-bold text-gray-400 block mb-0.5">지역 선택</label>
                                    <select
                                      value={dinner.location}
                                      onChange={(e) => handleUpdateMasterOptionPoolItem('dinner', dinner.id, 'location', e.target.value)}
                                      className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-bold outline-none"
                                    >
                                      {availableRegions.map(r => (
                                        <option key={r} value={r}>{r}</option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-gray-400 block mb-0.5">1인 가격($)</label>
                                    <input
                                      type="number"
                                      min={0}
                                      value={dinner.priceUSD}
                                      onChange={(e) => handleUpdateMasterOptionPoolItem('dinner', dinner.id, 'priceUSD', Math.max(0, Number(e.target.value) || 0))}
                                      className="w-full p-1.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-black text-deepgreen outline-none"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-gray-400 block mb-0.5">뱃지/태그</label>
                                    <input
                                      type="text"
                                      value={dinner.badge || ''}
                                      onChange={(e) => handleUpdateMasterOptionPoolItem('dinner', dinner.id, 'badge', e.target.value)}
                                      placeholder="인기, VIP"
                                      className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs outline-none"
                                    />
                                  </div>
                                </div>

                                <div>
                                  <label className="text-[10px] font-bold text-gray-400 block mb-0.5">메뉴 한 줄 설명</label>
                                  <textarea
                                    value={dinner.description}
                                    onChange={(e) => handleUpdateMasterOptionPoolItem('dinner', dinner.id, 'description', e.target.value)}
                                    rows={2}
                                    placeholder="메뉴 특징 및 구성 설명 입력"
                                    className="w-full p-2 bg-gray-50 border rounded-xl text-xs text-gray-600 outline-none resize-none"
                                  />
                                </div>
                              </div>

                              <div className="pt-2 border-t flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMasterOptionPoolItem('dinner', dinner.id, dinner.name)}
                                  className="px-3 py-1 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-lg text-xs font-bold transition cursor-pointer"
                                >
                                  삭제
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* CATEGORIES 5, 6: GUIDE, MEAL */}
                {['guide', 'meal'].includes(poolCategory) && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-gray-50 p-3.5 rounded-2xl border border-gray-200">
                      <div className="text-xs text-gray-800">
                        <strong className="font-black">
                          {poolCategory === 'guide' ? '👨‍💼 세부 가이드 옵션 풀' : '🦞 세부 식사 옵션 풀'}
                        </strong>
                        <span className="block text-[11px] text-gray-500 mt-0.5">
                          상세 견적서 화면에서 선택할 수 있는 {poolCategory === 'guide' ? '가이드' : '식사'} 목록입니다.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPoolItem({
                            category: poolCategory as any,
                            name: '',
                            location: '호치민',
                            holes: 18,
                            type: 'hotel_5star',
                            priceDeltaUSD: 0,
                            description: '',
                            badge: ''
                          });
                          setShowAddPoolModal(true);
                        }}
                        className="px-3.5 py-1.5 bg-deepgreen text-white text-xs font-bold rounded-xl shadow hover:bg-gold-600 transition shrink-0"
                      >
                        + 새 옵션 추가
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {((poolCategory === 'guide' ? masterOptionPool.guides : masterOptionPool.meals) || []).map((item) => (
                        <div key={item.id} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition space-y-3 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-sm text-gray-900">{item.name}</span>
                              <span className="px-2 py-0.5 bg-gold-100 text-gold-800 text-[10px] font-bold rounded">
                                {item.badge || '옵션'}
                              </span>
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">항목명</label>
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) => handleUpdateMasterOptionPoolItem(poolCategory as any, item.id, 'name', e.target.value)}
                                className="w-full font-bold text-xs text-gray-900 border-b border-gray-200 pb-1 outline-none"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">1인 가격차액 ($ USD)</label>
                              <input
                                type="number"
                                value={item.priceDeltaUSD}
                                onChange={(e) => handleUpdateMasterOptionPoolItem(poolCategory as any, item.id, 'priceDeltaUSD', Number(e.target.value) || 0)}
                                className="w-full p-1.5 bg-gray-50 border rounded-lg text-xs font-black text-deepgreen outline-none"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-gray-400 block mb-0.5">설명</label>
                              <textarea
                                value={item.description}
                                onChange={(e) => handleUpdateMasterOptionPoolItem(poolCategory as any, item.id, 'description', e.target.value)}
                                rows={2}
                                className="w-full p-2 bg-gray-50 border rounded-xl text-xs text-gray-600 outline-none resize-none"
                              />
                            </div>
                          </div>

                          <div className="pt-2 border-t flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleDeleteMasterOptionPoolItem(poolCategory as any, item.id, item.name)}
                              className="px-3 py-1 bg-red-50 hover:bg-red-500 text-red-500 hover:text-white rounded-lg text-xs font-bold transition"
                            >
                              삭제
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Modal: Add New Pool Item */}
            {showAddPoolModal && (
              <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-0 md:p-4 overflow-y-auto">
                <div className="bg-white max-w-none md:max-w-lg w-full rounded-none md:rounded-3xl h-full md:h-auto max-h-none md:max-h-[92vh] overflow-y-auto px-3 py-4 md:p-6 shadow-2xl border-0 md:border md:border-gold-400 space-y-4 animate-scale-in">
                  <div className="flex justify-between items-center border-b pb-3">
                    <h4 className="text-base font-black text-deepgreen flex items-center gap-2">
                      <span>➕</span> 새 맞춤 풀(Pool) 옵션 항목 등록
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowAddPoolModal(false)}
                      className="text-gray-400 hover:text-gray-600 font-bold text-lg"
                    >
                      ✕
                    </button>
                  </div>

                  <form onSubmit={handleAddNewPoolItemSubmit} className="space-y-3.5 text-xs">
                    <div>
                      <label className="font-bold text-gray-700 block mb-1">옵션 분류</label>
                      <select
                        value={newPoolItem.category}
                        onChange={(e) => setNewPoolItem({ ...newPoolItem, category: e.target.value as any })}
                        className="w-full p-2.5 bg-white border border-gray-300 rounded-xl font-bold outline-none"
                      >
                        <option value="region">📍 1단계 여행 지역</option>
                        <option value="golf">⛳ 골프장 풀</option>
                        <option value="tour">🗺️ 여행/자유여행 상품 풀</option>
                        <option value="hotelTier">🏨 4단계 숙박 4종 카드</option>
                        <option value="hotel">🏨 지역별 세부 숙박/풀빌라 풀</option>
                        <option value="vehicle">🚐 5단계 차량 풀</option>
                        <option value="extra">✨ 6단계 기타 부가서비스</option>
                        <option value="dinner">🍽️ 세부식사 풀 (STEP 6 저녁식사)</option>
                        <option value="guide">👨‍💼 세부 가이드 풀</option>
                        <option value="meal">🦞 패키지 식사 옵션</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-gray-700 block mb-1">
                        {newPoolItem.category === 'dinner' ? '식사 메뉴명 *' : '항목명 *'}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={
                          newPoolItem.category === 'region' ? '예: 푸꾸옥' :
                          newPoolItem.category === 'golf' ? '예: 빈펄 골프 나트랑 CC (18홀)' :
                          newPoolItem.category === 'tour' ? '예: 나트랑 스노클링 호핑 투어' :
                          newPoolItem.category === 'vehicle' ? '예: 9인승 VIP 리무진 밴' :
                          newPoolItem.category === 'dinner' ? '예: 현지식 코스요리, 선상 디너 크루즈' :
                          '항목명 입력'
                        }
                        value={newPoolItem.name}
                        onChange={(e) => setNewPoolItem({ ...newPoolItem, name: e.target.value })}
                        className="w-full p-2.5 bg-white border border-gray-300 rounded-xl font-bold outline-none focus:ring-2 focus:ring-gold-400"
                      />
                    </div>

                    {(newPoolItem.category === 'region' || newPoolItem.category === 'hotelTier' || newPoolItem.category === 'vehicle' || newPoolItem.category === 'extra') && (
                      <div className="grid grid-cols-2 gap-3">
                        {newPoolItem.category === 'vehicle' && (
                          <div>
                            <label className="font-bold text-gray-700 block mb-1">버튼 단축명</label>
                            <input
                              type="text"
                              placeholder="예: 7인승, 9인승"
                              value={newPoolItem.shortName || ''}
                              onChange={(e) => setNewPoolItem({ ...newPoolItem, shortName: e.target.value })}
                              className="w-full p-2.5 bg-white border border-gray-300 rounded-xl font-bold outline-none"
                            />
                          </div>
                        )}
                        <div className={newPoolItem.category === 'vehicle' ? '' : 'col-span-2'}>
                          <label className="font-bold text-gray-700 block mb-1">아이콘 선택 / 이미지 업로드</label>
                          <button
                            type="button"
                            onClick={() => openIconPicker(
                              'newPoolItem',
                              newPoolItem.category as 'region' | 'hotelTier' | 'vehicle' | 'extra',
                              undefined,
                              newPoolItem.name || '새 항목',
                              newPoolItem.icon || '🌴'
                            )}
                            className="w-full p-2.5 bg-gray-50 hover:bg-emerald-50 border border-gray-300 hover:border-emerald-400 rounded-xl font-bold flex items-center justify-between transition cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              {isImageIconUrl(newPoolItem.icon) ? (
                                <img src={getFreshImageUrl(newPoolItem.icon)} alt="아이콘" className="w-6 h-6 object-contain rounded" />
                              ) : (
                                <span className="text-lg leading-none">{newPoolItem.icon || '🌴'}</span>
                              )}
                              <span className="text-gray-600 text-xs">현재 선택된 아이콘</span>
                            </span>
                            <span className="text-deepgreen text-xs font-extrabold whitespace-nowrap">아이콘 변경 &gt;</span>
                          </button>
                        </div>
                        {newPoolItem.category === 'region' && (
                          <div className="col-span-2 space-y-1.5 pt-1 border-t border-gray-100">
                            <label className="font-bold text-gray-700 block">카드 배경 사진 (16:9)</label>
                            {newPoolItem.image && (
                              <div className="aspect-video w-full rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
                                <img src={getFreshImageUrl(newPoolItem.image)} alt="미리보기" className="w-full h-full object-cover" />
                              </div>
                            )}
                            <div className="flex gap-2">
                              <label className="flex-1 py-2 bg-deepgreen hover:bg-gold-600 text-white rounded-xl font-bold text-center cursor-pointer transition">
                                📷 배경 사진 업로드
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => handleFileUpload(e, (url) => setNewPoolItem(prev => ({ ...prev, image: url })))}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => setImagePickerTarget({
                                  label: '새 지역 카드 배경 이미지 선택',
                                  currentUrl: newPoolItem.image || '',
                                  onSelect: (url) => setNewPoolItem(prev => ({ ...prev, image: url }))
                                })}
                                className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl font-bold cursor-pointer"
                              >
                                🎨 추천 사진
                              </button>
                            </div>
                            <input
                              type="text"
                              value={newPoolItem.image || ''}
                              onChange={(e) => setNewPoolItem({ ...newPoolItem, image: e.target.value })}
                              placeholder="배경 이미지 URL (https://... 또는 /images/...)"
                              className="w-full p-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:bg-white focus:border-deepgreen"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {(newPoolItem.category === 'golf' || newPoolItem.category === 'hotel' || newPoolItem.category === 'tour' || newPoolItem.category === 'dinner') && (
                      <div className="grid grid-cols-2 gap-3">
                        <div className={newPoolItem.category === 'dinner' ? 'col-span-2' : ''}>
                          <label className="font-bold text-gray-700 block mb-1">지역 선택 (최대 6개 등록 가능)</label>
                          <select
                            value={newPoolItem.location}
                            onChange={(e) => setNewPoolItem({ ...newPoolItem, location: e.target.value })}
                            className="w-full p-2.5 bg-white border border-gray-300 rounded-xl font-bold outline-none"
                          >
                            {newPoolItem.category === 'tour' && <option value="전체">전체 (자유여행)</option>}
                            <option value="호치민">호치민</option>
                            <option value="붕따우">붕따우</option>
                            <option value="무이네">무이네</option>
                            <option value="나트랑">나트랑</option>
                            <option value="달랏">달랏</option>
                          </select>
                        </div>
                        {newPoolItem.category === 'golf' ? (
                          <div>
                            <label className="font-bold text-gray-700 block mb-1">홀수</label>
                            <select
                              value={newPoolItem.holes || 18}
                              onChange={(e) => setNewPoolItem({ ...newPoolItem, holes: Number(e.target.value) })}
                              className="w-full p-2.5 bg-white border border-gray-300 rounded-xl font-bold outline-none"
                            >
                              <option value={18}>18홀</option>
                              <option value={27}>27홀</option>
                              <option value={36}>36홀</option>
                            </select>
                          </div>
                        ) : newPoolItem.category === 'hotel' ? (
                          <div>
                            <label className="font-bold text-gray-700 block mb-1">숙박 형태</label>
                            <select
                              value={newPoolItem.type || 'hotel_5star'}
                              onChange={(e) => setNewPoolItem({ ...newPoolItem, type: e.target.value as any })}
                              className="w-full p-2.5 bg-white border border-gray-300 rounded-xl font-bold outline-none"
                            >
                              <option value="hotel_5star">고급 호텔</option>
                              <option value="pool_villa">독채 풀빌라</option>
                              <option value="resort">리조트</option>
                              <option value="hotel_4star">4성급 호텔</option>
                            </select>
                          </div>
                        ) : newPoolItem.category === 'tour' ? (
                          <div>
                            <label className="font-bold text-gray-700 block mb-1">과금 유형</label>
                            <select
                              value={newPoolItem.isFreeTravel ? 'free' : 'tour'}
                              onChange={(e) => setNewPoolItem({ ...newPoolItem, isFreeTravel: e.target.value === 'free' })}
                              className="w-full p-2.5 bg-white border border-gray-300 rounded-xl font-bold outline-none"
                            >
                              <option value="tour">추천 관광 상품</option>
                              <option value="free">자유 여행 옵션</option>
                            </select>
                          </div>
                        ) : null}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      {['region', 'golf', 'tour', 'hotelTier', 'vehicle', 'extra', 'dinner'].includes(newPoolItem.category) ? (
                        <div>
                          <label className="font-bold text-gray-700 block mb-1">
                            {newPoolItem.category === 'hotelTier' ? '1박 단가 ($ USD)' :
                             newPoolItem.category === 'vehicle' ? '1일 단가 ($ USD · 팀 기준)' :
                             newPoolItem.category === 'golf' ? '1회 라운딩 단가 ($ USD)' :
                             newPoolItem.category === 'dinner' ? '1인당 가격 ($ USD)' :
                             '단가 ($ USD)'}
                          </label>
                          <input
                            type="number"
                            value={newPoolItem.priceUSD ?? 0}
                            onChange={(e) => setNewPoolItem({ ...newPoolItem, priceUSD: Number(e.target.value) })}
                            className="w-full p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl font-black text-deepgreen outline-none"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="font-bold text-gray-700 block mb-1">1인 가격 차액 ($ USD)</label>
                          <input
                            type="number"
                            placeholder="0 (기준가 동일) 또는 +50, -30"
                            value={newPoolItem.priceDeltaUSD}
                            onChange={(e) => setNewPoolItem({ ...newPoolItem, priceDeltaUSD: Number(e.target.value) })}
                            className="w-full p-2.5 bg-white border border-gray-300 rounded-xl font-black text-deepgreen outline-none"
                          />
                        </div>
                      )}
                      <div>
                        <label className="font-bold text-gray-700 block mb-1">
                          {newPoolItem.category === 'dinner' ? '뱃지/태그 (선택)' : '강조 뱃지 (선택)'}
                        </label>
                        <input
                          type="text"
                          placeholder={newPoolItem.category === 'dinner' ? '예: 인기, 야경 추천, VIP' : '예: 인기 1위, 바베큐 가능'}
                          value={newPoolItem.badge}
                          onChange={(e) => setNewPoolItem({ ...newPoolItem, badge: e.target.value })}
                          className="w-full p-2.5 bg-white border border-gray-300 rounded-xl outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="font-bold text-gray-700 block mb-1">고객 안내용 세부 설명</label>
                      <textarea
                        rows={3}
                        placeholder="위치, 특장점, 시설 설명 또는 서비스 구성 안내"
                        value={newPoolItem.description}
                        onChange={(e) => setNewPoolItem({ ...newPoolItem, description: e.target.value })}
                        className="w-full p-2.5 bg-white border border-gray-300 rounded-xl outline-none resize-none"
                      />
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowAddPoolModal(false)}
                        className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition"
                      >
                        취소
                      </button>
                      <button
                        type="submit"
                        className="flex-1 py-3 bg-deepgreen hover:bg-gold-600 text-white font-black rounded-xl shadow transition"
                      >
                        등록 완료
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Modal: Icon Picker & Custom Image Upload */}
            {iconPickerTarget && (
              <div
                className="fixed inset-0 z-[10000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-0 md:p-4 overflow-y-auto"
              >
                <div
                  className="bg-white max-w-none md:max-w-md w-full rounded-none md:rounded-3xl h-full md:h-auto overflow-y-auto px-3 py-4 md:p-6 shadow-2xl border-0 md:border md:border-emerald-200 space-y-4 animate-scale-in"
                >
                  <div className="flex justify-between items-center border-b pb-3 gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                        {isImageIconUrl(iconPickerTarget.currentIcon) ? (
                          <img src={getFreshImageUrl(iconPickerTarget.currentIcon)} alt="" className="w-7 h-7 object-contain rounded" />
                        ) : (
                          <span className="text-2xl leading-none">{iconPickerTarget.currentIcon || '🌴'}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm sm:text-base font-black text-deepgreen truncate">
                          {iconPickerTarget.label} 아이콘 변경
                        </h4>
                        <p className="text-[11px] text-gray-500">이모지를 클릭하거나 이미지 아이콘을 업로드하세요.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIconPickerTarget(null)}
                      className="text-gray-400 hover:text-gray-700 font-bold text-lg px-2 py-1 shrink-0"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Preset Icon Grid */}
                  <div>
                    <label className="text-[11px] font-bold text-gray-500 block mb-2">추천 아이콘 (클릭 시 즉시 적용)</label>
                    <div className="grid grid-cols-6 sm:grid-cols-7 gap-2 max-h-52 overflow-y-auto p-1">
                      {ICON_PRESETS_BY_CATEGORY[iconPickerTarget.category].map((emoji) => {
                        const isCurrent = iconPickerTarget.currentIcon === emoji;
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => applyPickedIcon(emoji)}
                            className={`h-11 rounded-xl border text-2xl flex items-center justify-center transition cursor-pointer ${
                              isCurrent
                                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-300 shadow-xs'
                                : 'bg-gray-50 hover:bg-emerald-50 border-gray-200 hover:border-emerald-300'
                            }`}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Image File Upload */}
                  <div className="pt-2 border-t border-gray-100 space-y-2">
                    <label className="text-[11px] font-bold text-gray-500 block">직접 이미지 아이콘 업로드</label>
                    <label className="w-full py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-deepgreen border border-emerald-300 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap">
                      <span>🖼️</span>
                      <span>내 기기에서 이미지 선택 (PNG / JPG / WebP)</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleFileUpload(e, (url) => {
                            applyPickedIcon(url);
                          });
                        }}
                      />
                    </label>
                  </div>

                  {/* Custom Emoji or Image URL Input */}
                  <div className="pt-2 border-t border-gray-100 space-y-2">
                    <label className="text-[11px] font-bold text-gray-500 block">직접 입력 (이모지 또는 이미지 URL)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={iconCustomInput}
                        onChange={(e) => setIconCustomInput(e.target.value)}
                        placeholder="이모지 붙여넣기 또는 https://... 이미지 주소"
                        className="flex-1 px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs sm:text-sm outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => applyPickedIcon(iconCustomInput)}
                        className="px-4 py-2 bg-deepgreen hover:bg-gold-600 text-white text-xs font-bold rounded-xl transition whitespace-nowrap shrink-0"
                      >
                        적용
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Page Editor (Golf, Hotel, etc) */}
        {activeTab === 'pages' && (
          <div className="animate-fade-in-up px-2.5 sm:px-0">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-5 sm:mb-8 border-b pb-4 sm:pb-6">
               <h3 className="text-lg sm:text-2xl font-bold text-gray-800 whitespace-nowrap">서브 페이지 통합 편집기</h3>
               <select 
                className="p-2.5 sm:p-3 bg-white border-2 border-deepgreen rounded-xl sm:rounded-2xl font-bold text-deepgreen shadow-md outline-none text-xs sm:text-sm"
                value={selectedPageId}
                onChange={(e) => setSelectedPageId(e.target.value)}
              >
                <option value="business">비지니스</option>
                <option value="golf">골프</option>
                <option value="hotel">호텔&빌라</option>
                <option value="food">먹거리</option>
                <option value="culture">베트남 문화</option>
                <option value="men">FOR MEN</option>
                <option value="tour">관광</option>
                <option value="event">이벤트</option>
                <option value="community">커뮤니티 (상단 배너)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
               {/* Hero & Intro Section */}
               <div className="space-y-4">
                  <div className="space-y-2">
                    <h4 className="font-bold text-deepgreen uppercase tracking-wider flex items-center gap-2">
                        <span className="text-xl">1️⃣</span> 상단 배너 설정 (Hero)
                    </h4>
                    <div className="bg-gray-50 p-4 rounded-3xl border border-gray-100 space-y-2.5 shadow-sm">
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-400">메인 타이틀</label>
                            <input className="w-full p-3 border rounded-xl font-bold shadow-sm focus:ring-2 focus:ring-gold-500 outline-none bg-white" value={pageForm.heroTitle} onChange={(e) => handlePageFieldChange('heroTitle', e.target.value)} placeholder="큰 제목" />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-400">서브 타이틀 (작은 글씨)</label>
                            <input className="w-full p-3 border rounded-xl font-bold shadow-sm focus:ring-2 focus:ring-gold-500 outline-none bg-white" value={pageForm.heroSubtitle} onChange={(e) => handlePageFieldChange('heroSubtitle', e.target.value)} placeholder="부제목" />
                        </div>
                        <div className={`h-36 bg-white rounded-2xl overflow-hidden relative border-2 shadow-sm ${brokenImages[`page-hero-${selectedPageId}`] ? 'border-red-500' : 'border-white'}`}>
                          <img
                            src={getFreshImageUrl(pageForm.heroImage)}
                            onLoad={() => clearImageBroken(`page-hero-${selectedPageId}`)}
                            onError={() => markImageBroken(`page-hero-${selectedPageId}`)}
                            className="w-full h-full object-cover"
                            alt="Hero Banner"
                          />
                          {brokenImages[`page-hero-${selectedPageId}`] && (
                            <span className="absolute top-2 right-2 bg-red-600 text-white text-[10px] px-2.5 py-1 rounded-full font-bold shadow">
                              ⚠️ 깨진 이미지
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <label className="px-3.5 py-2 bg-deepgreen hover:bg-gold-600 text-white rounded-xl text-xs font-bold cursor-pointer transition">
                            📷 배너 파일 교체
                            <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, (url) => { clearImageBroken(`page-hero-${selectedPageId}`); handlePageFieldChange('heroImage', url); })} />
                          </label>
                          <button
                            type="button"
                            onClick={() => setImagePickerTarget({
                              label: `${selectedPageId} 상단 배너 선택`,
                              currentUrl: pageForm.heroImage,
                              onSelect: (url) => {
                                clearImageBroken(`page-hero-${selectedPageId}`);
                                handlePageFieldChange('heroImage', url);
                              }
                            })}
                            className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-xs font-bold cursor-pointer"
                          >
                            🎨 추천 사진
                          </button>
                        </div>
                        <input
                          type="text"
                          value={pageForm.heroImage}
                          onChange={(e) => {
                            clearImageBroken(`page-hero-${selectedPageId}`);
                            handlePageFieldChange('heroImage', e.target.value);
                          }}
                          placeholder="배너 이미지 URL 직접 입력"
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-deepgreen"
                        />
                    </div>
                  </div>

                  <div className="space-y-2">
                     <h4 className="font-bold text-deepgreen uppercase tracking-wider flex items-center gap-2">
                        <span className="text-xl">2️⃣</span> 소개 섹션 (Intro)
                    </h4>
                    <div className="bg-gray-50 p-4 rounded-3xl border border-gray-100 space-y-2.5 shadow-sm">
                        <input className="w-full p-3 border rounded-xl font-bold shadow-sm bg-white" value={pageForm.introTitle} onChange={(e) => handlePageFieldChange('introTitle', e.target.value)} placeholder="소개 제목" />
                        <textarea className="w-full p-3 border rounded-xl h-32 text-sm leading-relaxed outline-none focus:ring-2 focus:ring-gold-500 resize-none bg-white" value={pageForm.introText} onChange={(e) => handlePageFieldChange('introText', e.target.value)} placeholder="소개글 본문" />
                        <div className={`h-36 bg-white rounded-2xl overflow-hidden relative border-2 shadow-sm ${brokenImages[`page-intro-${selectedPageId}`] ? 'border-red-500' : 'border-white'}`}>
                            <img
                              src={getFreshImageUrl(pageForm.introImage)}
                              onLoad={() => clearImageBroken(`page-intro-${selectedPageId}`)}
                              onError={() => markImageBroken(`page-intro-${selectedPageId}`)}
                              className="w-full h-full object-cover"
                              alt="Intro Banner"
                            />
                            {brokenImages[`page-intro-${selectedPageId}`] && (
                              <span className="absolute top-2 right-2 bg-red-600 text-white text-[10px] px-2.5 py-1 rounded-full font-bold shadow">
                                ⚠️ 깨진 이미지
                              </span>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <label className="px-3.5 py-2 bg-deepgreen hover:bg-gold-600 text-white rounded-xl text-xs font-bold cursor-pointer transition">
                            📷 소개 파일 교체
                            <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, (url) => { clearImageBroken(`page-intro-${selectedPageId}`); handlePageFieldChange('introImage', url); })} />
                          </label>
                          <button
                            type="button"
                            onClick={() => setImagePickerTarget({
                              label: `${selectedPageId} 소개 이미지 선택`,
                              currentUrl: pageForm.introImage,
                              onSelect: (url) => {
                                clearImageBroken(`page-intro-${selectedPageId}`);
                                handlePageFieldChange('introImage', url);
                              }
                            })}
                            className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-xs font-bold cursor-pointer"
                          >
                            🎨 추천 사진
                          </button>
                        </div>
                        <input
                          type="text"
                          value={pageForm.introImage}
                          onChange={(e) => {
                            clearImageBroken(`page-intro-${selectedPageId}`);
                            handlePageFieldChange('introImage', e.target.value);
                          }}
                          placeholder="소개 이미지 URL 직접 입력"
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs outline-none focus:border-deepgreen"
                        />
                    </div>
                  </div>
               </div>

               {/* Sections & Gallery */}
               <div className="space-y-4">
                  {/* 갤러리 슬라이드 관리 */}
                  <div className="space-y-2">
                     <div className="flex flex-wrap justify-between items-center gap-2">
                        <h4 className="font-bold text-deepgreen uppercase tracking-wider flex items-center gap-2">
                           <span className="text-xl">🖼️</span> 갤러리 슬라이드 관리
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          <label className="bg-gold-500 text-white text-[10px] px-3 py-1.5 rounded-full font-bold shadow-sm hover:bg-gold-600 transition cursor-pointer">
                            + 파일 추가
                            <input type="file" className="hidden" accept="image/*" onChange={handlePageSlideAdd} />
                          </label>
                          <button
                            type="button"
                            onClick={() => setImagePickerTarget({
                              label: `${selectedPageId} 슬라이드 이미지 추가`,
                              currentUrl: '',
                              onSelect: (url) => {
                                const newSlides = [...(pageForm.slides || []), { image: url, description: '' }];
                                handlePageFieldChange('slides', newSlides);
                              }
                            })}
                            className="bg-amber-50 text-amber-800 border border-amber-300 text-[10px] px-3 py-1.5 rounded-full font-bold hover:bg-amber-100 transition cursor-pointer"
                          >
                            🎨 + 추천 추가
                          </button>
                        </div>
                     </div>
                     <div className="flex gap-1.5">
                       <input
                         type="text"
                         value={newSlideUrl}
                         onChange={(e) => setNewSlideUrl(e.target.value)}
                         placeholder="새 슬라이드 이미지 URL 입력"
                         className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:border-deepgreen"
                       />
                       <button
                         type="button"
                         onClick={() => {
                           if (!newSlideUrl.trim()) return;
                           const newSlides = [...(pageForm.slides || []), { image: withImageVersion(newSlideUrl.trim()), description: '' }];
                           handlePageFieldChange('slides', newSlides);
                           setNewSlideUrl('');
                         }}
                         className="px-3 py-1.5 bg-deepgreen text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
                       >
                         URL 추가
                       </button>
                     </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                       {pageForm.slides?.map((slide, idx) => {
                         const sKey = `page-slide-${selectedPageId}-${idx}`;
                         const isBrokenSlide = Boolean(brokenImages[sKey]);
                         return (
                           <div key={idx} className={`bg-white p-3 rounded-2xl border shadow-sm space-y-2 relative ${isBrokenSlide ? 'border-red-400' : 'border-gray-200'}`}>
                             <button 
                               type="button"
                               onClick={() => handlePageSlideRemove(idx)}
                               className="absolute top-2 right-2 z-10 w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center text-xs shadow cursor-pointer"
                               title="슬라이드 삭제"
                             >
                               ✕
                             </button>
                             <div className="h-32 rounded-xl overflow-hidden bg-gray-100 relative">
                               <img
                                 src={getFreshImageUrl(slide.image)}
                                 onLoad={() => clearImageBroken(sKey)}
                                 onError={() => markImageBroken(sKey)}
                                 className="w-full h-full object-cover"
                                 alt={`Slide ${idx}`}
                               />
                               {isBrokenSlide && (
                                 <span className="absolute bottom-1.5 left-1.5 bg-red-600 text-white text-[9px] px-2 py-0.5 rounded-full font-bold">⚠️ 깨짐</span>
                               )}
                             </div>
                             <div className="flex gap-1.5">
                               <label className="flex-1 py-1 bg-deepgreen text-white rounded-lg text-[10px] font-bold text-center cursor-pointer">
                                 📷 교체
                                 <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, (url) => { clearImageBroken(sKey); handlePageSlideChange(idx, 'image', url); })} />
                               </label>
                               <button
                                 type="button"
                                 onClick={() => setImagePickerTarget({
                                   label: `슬라이드 #${idx + 1} 교체`,
                                   currentUrl: slide.image,
                                   onSelect: (url) => {
                                     clearImageBroken(sKey);
                                     handlePageSlideChange(idx, 'image', url);
                                   }
                                 })}
                                 className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-300 rounded-lg text-[10px] font-bold cursor-pointer"
                               >
                                 🎨 추천
                               </button>
                             </div>
                             <input
                               type="text"
                               value={slide.image}
                               onChange={(e) => { clearImageBroken(sKey); handlePageSlideChange(idx, 'image', e.target.value); }}
                               placeholder="슬라이드 이미지 URL"
                               className="w-full text-[10px] px-2 py-1 border rounded-lg outline-none focus:border-deepgreen bg-gray-50"
                             />
                             <textarea 
                               className="w-full text-[10px] p-2 border rounded-lg h-12 resize-none outline-none focus:border-gold-500"
                               value={slide.description}
                               onChange={(e) => handlePageSlideChange(idx, 'description', e.target.value)}
                               placeholder="슬라이드 설명 (선택)"
                             />
                           </div>
                         );
                       })}
                     </div>
                  </div>

                  <div className="space-y-4">
                     <div className="flex justify-between items-center">
                        <h4 className="font-bold text-deepgreen uppercase tracking-wider flex items-center gap-2">
                           <span className="text-xl">3️⃣</span> 텍스트 섹션 관리
                        </h4>
                        <button 
                          onClick={handleAddSection}
                          className="bg-deepgreen text-white text-[10px] px-3 py-1 rounded-full font-bold shadow-sm hover:bg-green-800 transition"
                        >
                          + 섹션 추가
                        </button>
                     </div>
                     <div className="space-y-3">
                        {pageForm.sections.map((section, idx) => (
                            <div key={idx} className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-2 relative group">
                                <button 
                                  onClick={() => handleRemoveSection(idx)}
                                  className="absolute top-2 right-2 w-6 h-6 bg-red-50 text-red-400 hover:text-red-600 hover:bg-red-100 rounded-full flex items-center justify-center transition-all shadow-sm z-10"
                                  title="섹션 삭제"
                                >
                                  ✕
                                </button>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="w-5 h-5 rounded-full bg-deepgreen text-white flex items-center justify-center text-[10px] font-bold">{idx + 1}</span>
                                    <input 
                                        className="flex-1 font-bold text-sm border-b focus:border-gold-500 outline-none" 
                                        value={section.title}
                                        onChange={(e) => handleSectionChange(idx, 'title', e.target.value)}
                                        placeholder="섹션 제목"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-gray-500 block">
                                      목록 카드 요약 글 (목록 카드에 짧게 표시됨)
                                    </label>
                                    <textarea 
                                        className="w-full text-xs text-gray-600 bg-gray-50 p-2 rounded-lg outline-none resize-none h-16 border-transparent focus:bg-white focus:border-gold-200 border"
                                        value={section.content}
                                        onChange={(e) => handleSectionChange(idx, 'content', e.target.value)}
                                        placeholder="섹션 요약 내용 (목록에 표시됨)"
                                    />
                                </div>

                                {/* Detail Page Rich Editor Management */}
                                <div className="pt-2 border-t border-gray-100 space-y-2">
                                    <div className="flex flex-wrap justify-between items-center gap-1.5">
                                        <label className="text-[11px] font-extrabold text-[#0A7E54]">
                                          상세 보기 본문 에디터 (제목 크게 · 글자 굵게 · 포토 섹션 틀 추가 · 본문 중간 사진 삽입)
                                        </label>
                                    </div>
                                    <RichTextEditor
                                      key={`section-rich-${selectedPageId}-${idx}`}
                                      value={section.detailContent !== undefined ? section.detailContent : (section.content || '')}
                                      onChange={(html) => handleSectionChange(idx, 'detailContent', html)}
                                      placeholder="[제목 크게], [글자 굵게], [📐 포토 섹션 틀 추가], [본문 중간에 사진 삽입] 버튼으로 글과 다중 포토 섹션을 자유롭게 배치하세요. (고객 상세보기 화면에 그대로 출력됩니다)"
                                      minHeightClass="min-h-[220px]"
                                    />
                                    
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                          <label className="text-[10px] font-bold text-gray-500 block">상단 대표 슬라이드 이미지 (여러 장 가능)</label>
                                          <button
                                            type="button"
                                            onClick={() => setImagePickerTarget({
                                              label: `'${section.title}' 상세 이미지 추가`,
                                              currentUrl: '',
                                              onSelect: (url) => {
                                                const newSections = [...pageForm.sections];
                                                const detailImages = [...(newSections[idx].detailImages || []), url];
                                                newSections[idx] = { ...newSections[idx], detailImages };
                                                handlePageFieldChange('sections', newSections);
                                              }
                                            })}
                                            className="text-[10px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md cursor-pointer"
                                          >
                                            🎨 추천 사진 추가
                                          </button>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {section.detailImages?.map((img, imgIdx) => {
                                                const sdKey = `sec-detail-${selectedPageId}-${idx}-${imgIdx}`;
                                                const isSdBroken = Boolean(brokenImages[sdKey]);
                                                return (
                                                  <div key={imgIdx} className={`w-16 h-16 rounded-lg overflow-hidden relative border shadow-sm ${isSdBroken ? 'border-red-500 ring-2 ring-red-200' : 'border-gray-200'}`}>
                                                      <img
                                                        src={getFreshImageUrl(img)}
                                                        onLoad={() => clearImageBroken(sdKey)}
                                                        onError={() => markImageBroken(sdKey)}
                                                        className="w-full h-full object-cover"
                                                        alt={`Detail ${imgIdx}`}
                                                      />
                                                      {isSdBroken && (
                                                        <span className="absolute bottom-0 inset-x-0 bg-red-600 text-white text-[8px] text-center font-bold">깨짐</span>
                                                      )}
                                                      <button 
                                                          type="button"
                                                          onClick={() => handleSectionDetailImageRemove(idx, imgIdx)}
                                                          className="absolute top-0.5 right-0.5 w-5 h-5 bg-red-600 text-white rounded-full flex items-center justify-center text-[10px] font-bold shadow cursor-pointer"
                                                          title="삭제"
                                                      >
                                                          ✕
                                                      </button>
                                                  </div>
                                                );
                                            })}
                                            <label className="w-16 h-16 rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center text-gray-400 hover:border-gold-400 hover:text-gold-500 transition cursor-pointer">
                                                <span className="text-lg leading-none">+</span>
                                                <span className="text-[9px] font-bold mt-0.5">파일</span>
                                                <input 
                                                    type="file" 
                                                    className="hidden" 
                                                    accept="image/*" 
                                                    onChange={(e) => handleSectionDetailImageAdd(idx, e)} 
                                                />
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                        {pageForm.sections.length === 0 && (
                          <p className="text-center text-gray-400 text-xs py-4 italic">등록된 섹션이 없습니다. [섹션 추가] 버튼을 눌러주세요.</p>
                        )}
                     </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                        <h4 className="font-bold text-deepgreen uppercase tracking-wider flex items-center gap-2">
                            <span className="text-xl">4️⃣</span> 갤러리 이미지 (총 {pageForm.galleryImages.length}개)
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          <label className="bg-gold-500 text-white text-[10px] px-3 py-1.5 rounded-full font-bold shadow-sm hover:bg-gold-600 transition cursor-pointer">
                            + 파일 추가
                            <input 
                              type="file" 
                              className="hidden" 
                              accept="image/*" 
                              onChange={(e) => handleFileUpload(e, (url) => {
                                handlePageFieldChange('galleryImages', [...pageForm.galleryImages, url]);
                              })} 
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setImagePickerTarget({
                              label: `${selectedPageId} 갤러리 이미지 추가`,
                              currentUrl: '',
                              onSelect: (url) => handlePageFieldChange('galleryImages', [...pageForm.galleryImages, url])
                            })}
                            className="bg-amber-50 text-amber-800 border border-amber-300 text-[10px] px-3 py-1.5 rounded-full font-bold hover:bg-amber-100 transition cursor-pointer"
                          >
                            🎨 + 추천 추가
                          </button>
                        </div>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newGalleryUrl}
                        onChange={(e) => setNewGalleryUrl(e.target.value)}
                        placeholder="새 갤러리 이미지 URL 입력"
                        className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:border-deepgreen"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newGalleryUrl.trim()) return;
                          handlePageFieldChange('galleryImages', [...pageForm.galleryImages, withImageVersion(newGalleryUrl.trim())]);
                          setNewGalleryUrl('');
                        }}
                        className="px-3 py-1.5 bg-deepgreen text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
                      >
                        URL 추가
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {pageForm.galleryImages.map((img, idx) => {
                            const gKey = `page-gal-${selectedPageId}-${idx}`;
                            const isGBroken = Boolean(brokenImages[gKey]);
                            return (
                              <div key={idx} className={`bg-white border rounded-2xl overflow-hidden shadow-sm flex flex-col ${isGBroken ? 'border-red-400 ring-2 ring-red-200' : 'border-gray-200'}`}>
                                <div className="aspect-square bg-gray-100 relative">
                                  <img
                                    src={getFreshImageUrl(img)}
                                    onLoad={() => clearImageBroken(gKey)}
                                    onError={() => markImageBroken(gKey)}
                                    className="w-full h-full object-cover"
                                    alt={`Gallery ${idx}`}
                                  />
                                  {isGBroken && (
                                    <span className="absolute top-2 right-2 bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow">⚠️ 깨짐</span>
                                  )}
                                </div>
                                <div className="p-2 space-y-1.5">
                                  <input
                                    type="text"
                                    value={img}
                                    onChange={(e) => {
                                      clearImageBroken(gKey);
                                      const ng = [...pageForm.galleryImages];
                                      ng[idx] = e.target.value;
                                      handlePageFieldChange('galleryImages', ng);
                                    }}
                                    placeholder="이미지 URL"
                                    className="w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[10px] outline-none focus:bg-white focus:border-deepgreen"
                                  />
                                  <div className="flex gap-1">
                                    <label className="flex-1 bg-deepgreen text-white px-2 py-1 rounded-lg text-[10px] font-bold text-center cursor-pointer hover:bg-gold-600">
                                      📷 교체
                                      <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, (url) => {
                                        clearImageBroken(gKey);
                                        const ng = [...pageForm.galleryImages]; ng[idx] = url; handlePageFieldChange('galleryImages', ng);
                                      })} />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => setImagePickerTarget({
                                        label: `갤러리 이미지 #${idx + 1} 교체`,
                                        currentUrl: img,
                                        onSelect: (url) => {
                                          clearImageBroken(gKey);
                                          const ng = [...pageForm.galleryImages];
                                          ng[idx] = url;
                                          handlePageFieldChange('galleryImages', ng);
                                        }
                                      })}
                                      className="px-2 py-1 bg-amber-50 text-amber-800 border border-amber-300 rounded-lg text-[10px] font-bold cursor-pointer"
                                    >
                                      🎨
                                    </button>
                                    <button 
                                      type="button"
                                      onClick={() => handleRemoveGalleryImage(idx)}
                                      className="px-2 py-1 bg-red-50 text-red-600 border border-red-200 rounded-lg text-[10px] font-bold hover:bg-red-600 hover:text-white cursor-pointer"
                                    >
                                      🗑️
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                        })}
                        {pageForm.galleryImages.length === 0 && (
                          <div className="col-span-3 aspect-video border-2 border-dashed border-gray-200 rounded-2xl flex items-center justify-center text-gray-400 italic text-xs">
                            이미지가 없습니다.
                          </div>
                        )}
                    </div>
                  </div>
               </div>
            </div>

            <div className="mt-16 flex flex-col items-center">
               <button onClick={() => setCurrentPage('home')} className="bg-deepgreen text-white px-24 py-5 rounded-3xl font-bold text-xl hover:shadow-2xl transition transform active:scale-95 shadow-xl flex items-center gap-3">
                   <span>💾</span> 저장 후 홈으로 이동
               </button>
               <p className="text-gray-400 text-xs mt-3">※ 입력하신 내용은 자동으로 저장됩니다.</p>
            </div>
          </div>
        )}

        {/* Community Posts & Image Management Tab */}
        {activeTab === 'posts' && (() => {
          const brokenOrEmptyCount = posts.filter(post => !post.image || brokenImages[`post-${post.id}`]).length;
          const filteredPosts = posts.filter(post => {
            if (postFilterRegion === '⚠️ 깨진/없는 이미지') {
              if (post.image && !brokenImages[`post-${post.id}`]) return false;
            } else if (postFilterRegion !== '전체') {
              if (post.region !== postFilterRegion) return false;
            }
            if (postSearchQuery.trim()) {
              const q = postSearchQuery.trim().toLowerCase();
              const match = (post.title || '').toLowerCase().includes(q)
                || (post.content || '').toLowerCase().includes(q)
                || (post.author || '').toLowerCase().includes(q);
              if (!match) return false;
            }
            return true;
          });

          const handlePostFieldChange = (postId: string, field: keyof CommunityPost, value: any) => {
            setPosts(posts.map(p => p.id === postId ? { ...p, [field]: value } : p));
          };

          const handleAddAdminPost = () => {
            const newPost: CommunityPost = {
              id: `post-${Date.now()}`,
              title: '새 커뮤니티 게시글',
              content: '여행 후기나 안내 내용을 입력하세요.',
              author: 'MANGO TOUR',
              date: new Date().toISOString().split('T')[0],
              region: '호치민',
              theme: '골프 여행',
              image: VERIFIED_IMAGE_PRESETS[0].url,
              comments: [],
              views: 55,
              likes: 12,
              isPrivate: false
            };
            setPosts([newPost, ...posts]);
            setExpandedPostId(newPost.id);
            showToast('✨ 새 커뮤니티 게시글이 추가되었습니다.');
          };

          return (
            <div className="animate-fade-in-up px-2.5 sm:px-0 space-y-5">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-4">
                <div>
                  <h3 className="text-lg sm:text-2xl font-bold text-gray-800 flex items-center gap-2">
                    <span>💬</span> 커뮤니티 게시글 · 이미지 관리 (총 {posts.length}개)
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    깨지거나 내용과 맞지 않는 게시글 사진을 파일 업로드, 추천 사진 선택, 또는 URL 직접 수정으로 즉시 교체하세요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddAdminPost}
                  className="bg-gold-500 hover:bg-gold-600 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md transition cursor-pointer whitespace-nowrap"
                >
                  + 새 게시글 추가
                </button>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center bg-gray-50 p-3 rounded-2xl border border-gray-200">
                <div className="flex flex-wrap gap-1.5">
                  {['전체', '⚠️ 깨진/없는 이미지', '호치민', '붕따우', '무이네', '달랏'].map(filterName => (
                    <button
                      key={filterName}
                      type="button"
                      onClick={() => setPostFilterRegion(filterName)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        postFilterRegion === filterName
                          ? filterName === '⚠️ 깨진/없는 이미지' ? 'bg-red-600 text-white shadow' : 'bg-deepgreen text-white shadow'
                          : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {filterName}
                      {filterName === '⚠️ 깨진/없는 이미지' && brokenOrEmptyCount > 0 ? ` (${brokenOrEmptyCount})` : ''}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={postSearchQuery}
                  onChange={(e) => setPostSearchQuery(e.target.value)}
                  placeholder="제목, 작성자, 내용 검색..."
                  className="px-3.5 py-2 bg-white border border-gray-300 rounded-xl text-xs outline-none focus:border-deepgreen md:w-64"
                />
              </div>

              {/* Posts Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPosts.map((post) => {
                  const pKey = `post-${post.id}`;
                  const isBroken = Boolean(brokenImages[pKey]);
                  const isExpanded = expandedPostId === post.id;

                  return (
                    <div
                      key={post.id}
                      className={`bg-white rounded-2xl border overflow-hidden shadow-sm flex flex-col justify-between transition ${
                        isBroken || !post.image ? 'border-red-300 ring-1 ring-red-100' : 'border-gray-200'
                      }`}
                    >
                      <div>
                        {/* Image Preview */}
                        <div className="relative h-44 bg-gray-100">
                          {post.image ? (
                            <img
                              src={getFreshImageUrl(post.image)}
                              alt={post.title}
                              onLoad={() => clearImageBroken(pKey)}
                              onError={() => markImageBroken(pKey)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 text-xs gap-1">
                              <span className="text-2xl">🖼️</span>
                              <span>등록된 사진 없음</span>
                            </div>
                          )}
                          <div className="absolute top-2 left-2 flex gap-1.5">
                            <span className="bg-black/65 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                              {post.region || '기타'} · {post.theme || '자유 여행'}
                            </span>
                          </div>
                          {isBroken && (
                            <div className="absolute top-2 right-2 bg-red-600 text-white text-[10px] px-2.5 py-0.5 rounded-full font-bold shadow">
                              ⚠️ 깨진 이미지
                            </div>
                          )}
                        </div>

                        {/* Always-visible Image Action Strip */}
                        <div className="p-3 bg-gray-50 border-b border-gray-100 space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            <label className="flex-1 py-1.5 bg-deepgreen hover:bg-gold-600 text-white rounded-lg text-[11px] font-bold text-center cursor-pointer transition">
                              📷 파일 교체
                              <input
                                type="file"
                                className="hidden"
                                accept="image/*"
                                onChange={(e) => handleFileUpload(e, (url) => {
                                  clearImageBroken(pKey);
                                  handlePostFieldChange(post.id, 'image', url);
                                  showToast('✅ 게시글 사진이 교체되었습니다.');
                                })}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => setImagePickerTarget({
                                label: `'${post.title}' 사진 선택`,
                                currentUrl: post.image || '',
                                onSelect: (url) => {
                                  clearImageBroken(pKey);
                                  handlePostFieldChange(post.id, 'image', url);
                                  showToast('✅ 추천 사진이 적용되었습니다.');
                                }
                              })}
                              className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-[11px] font-bold cursor-pointer"
                            >
                              🎨 추천 사진
                            </button>
                            {post.image && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (await appConfirm('이 게시글의 사진을 삭제하시겠습니까?')) {
                                    clearImageBroken(pKey);
                                    handlePostFieldChange(post.id, 'image', '');
                                  }
                                }}
                                className="px-2.5 py-1.5 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded-lg text-[11px] font-bold cursor-pointer"
                              >
                                🗑️ 사진 삭제
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={post.image || ''}
                            onChange={(e) => {
                              clearImageBroken(pKey);
                              handlePostFieldChange(post.id, 'image', e.target.value);
                            }}
                            placeholder="이미지 URL (https://... 또는 /images/...)"
                            className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-[11px] outline-none focus:border-deepgreen"
                          />
                        </div>

                        {/* Metadata & Content Editor */}
                        <div className="p-3.5 space-y-2.5">
                          <input
                            type="text"
                            value={post.title}
                            onChange={(e) => handlePostFieldChange(post.id, 'title', e.target.value)}
                            className="w-full font-bold text-sm text-gray-900 border-b border-gray-200 focus:border-deepgreen outline-none pb-1"
                            placeholder="게시글 제목"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={post.region || '호치민'}
                              onChange={(e) => handlePostFieldChange(post.id, 'region', e.target.value)}
                              className="px-2 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold outline-none focus:border-deepgreen"
                            >
                              <option value="호치민">호치민</option>
                              <option value="붕따우">붕따우</option>
                              <option value="무이네">무이네</option>
                              <option value="달랏">달랏</option>
                            </select>
                            <select
                              value={post.theme || '자유 여행'}
                              onChange={(e) => handlePostFieldChange(post.id, 'theme', e.target.value)}
                              className="px-2 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold outline-none focus:border-deepgreen"
                            >
                              <option value="골프 여행">골프 여행</option>
                              <option value="자유 여행">자유 여행</option>
                              <option value="단체 여행">단체 여행</option>
                            </select>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-gray-500">
                            <span>작성자: <strong className="text-gray-700">{post.author}</strong></span>
                            <span>{post.date} · 조회 {post.views} · ♥{post.likes ?? 0}</span>
                          </div>

                          {isExpanded && (
                            <div className="pt-2 space-y-2 border-t border-gray-100">
                              <textarea
                                value={post.content}
                                onChange={(e) => handlePostFieldChange(post.id, 'content', e.target.value)}
                                rows={5}
                                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs leading-relaxed outline-none focus:bg-white focus:border-deepgreen resize-y"
                                placeholder="게시글 본문"
                              />
                              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                                <input
                                  type="text"
                                  value={post.date}
                                  onChange={(e) => handlePostFieldChange(post.id, 'date', e.target.value)}
                                  className="px-2 py-1 border rounded-lg text-center"
                                  placeholder="YYYY-MM-DD"
                                />
                                <input
                                  type="number"
                                  value={post.views}
                                  onChange={(e) => handlePostFieldChange(post.id, 'views', parseInt(e.target.value, 10) || 0)}
                                  className="px-2 py-1 border rounded-lg text-center"
                                  placeholder="조회수"
                                />
                                <input
                                  type="number"
                                  value={post.likes ?? 0}
                                  onChange={(e) => handlePostFieldChange(post.id, 'likes', parseInt(e.target.value, 10) || 0)}
                                  className="px-2 py-1 border rounded-lg text-center"
                                  placeholder="좋아요"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="px-3.5 pb-3.5 flex gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                            isExpanded ? 'bg-gold-500 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                          }`}
                        >
                          {isExpanded ? '내용 접기 ▲' : '내용·날짜 상세 편집 ▼'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (await appConfirm(`'${post.title}' 게시글을 삭제하시겠습니까?`)) {
                              setPosts(posts.filter(p => p.id !== post.id));
                              showToast('🗑️ 게시글이 삭제되었습니다.');
                            }
                          }}
                          className="px-3 py-2 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded-xl text-xs font-bold transition cursor-pointer"
                        >
                          🗑️ 삭제
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredPosts.length === 0 && (
                <div className="py-16 text-center text-gray-400 text-sm">
                  조건에 해당하는 게시글이 없습니다.
                </div>
              )}
            </div>
          );
        })()}

        {/* Menu Icon Management */}
        {activeTab === 'menu' && (
           <div className="animate-fade-in-up px-2.5 sm:px-0">
            <h3 className="text-lg sm:text-2xl font-bold text-gray-800 mb-4 sm:mb-6">메인 아이콘 메뉴 관리</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-5">
              {menuItems.map((item, idx) => {
                const mKey = `menu-${idx}`;
                const isMenuBroken = Boolean(brokenImages[mKey]);
                return (
                <div key={idx} className={`border p-3 sm:p-4 rounded-2xl sm:rounded-3xl bg-gray-50 flex flex-col items-center hover:bg-white hover:shadow-xl transition-all duration-300 ${isMenuBroken ? 'border-red-400 ring-2 ring-red-200' : 'border-gray-200'}`}>
                  <div className="w-20 h-20 mb-2 bg-white rounded-2xl flex items-center justify-center p-3 relative overflow-hidden">
                    <img
                      src={getFreshImageUrl(item.icon)}
                      alt={item.label}
                      onLoad={() => clearImageBroken(mKey)}
                      onError={() => markImageBroken(mKey)}
                      className="w-full h-full object-contain mix-blend-multiply brightness-[1.04] contrast-[1.05]"
                    />
                    {isMenuBroken && (
                      <div className="absolute inset-x-0 bottom-0 bg-red-600 text-white text-[9px] text-center py-0.5 font-bold">
                        ⚠️ 깨짐
                      </div>
                    )}
                    {item.icon.startsWith('data:') && !isMenuBroken && (
                      <div className="absolute top-0 left-0 right-0 bg-red-500/80 text-white text-[7px] text-center py-0.5 font-bold">
                        Base64 ({(item.icon.length / 1024).toFixed(0)}KB)
                      </div>
                    )}
                  </div>
                  <input 
                    className="w-full border-b border-gray-200 bg-transparent text-center font-bold text-gray-800 focus:border-gold-500 outline-none transition text-sm py-1 mb-2" 
                    value={item.label} 
                    onChange={(e) => { 
                      const ni = [...menuItems]; 
                      ni[idx] = { ...ni[idx], label: e.target.value }; 
                      setMenuItems(ni); 
                    }} 
                  />
                  <input
                    type="text"
                    value={item.icon}
                    onChange={(e) => {
                      clearImageBroken(mKey);
                      const ni = [...menuItems];
                      ni[idx] = { ...ni[idx], icon: e.target.value };
                      setMenuItems(ni);
                    }}
                    placeholder="아이콘 URL"
                    className="w-full px-2 py-1 bg-white border border-gray-200 rounded-lg text-[10px] outline-none focus:border-deepgreen mb-2"
                  />
                  <div className="flex gap-1.5 w-full">
                    <label className="flex-1 py-1.5 bg-deepgreen hover:bg-gold-600 text-white rounded-lg text-[10px] font-bold text-center cursor-pointer transition">
                      🖼️ 변경
                      <input 
                        type="file" 
                        className="hidden" 
                        accept="image/*" 
                        onChange={(e) => handleFileUpload(e, (url) => { 
                          clearImageBroken(mKey);
                          const ni = [...menuItems]; 
                          ni[idx] = { ...ni[idx], icon: url }; 
                          setMenuItems(ni); 
                        })} 
                      />
                    </label>
                    <button 
                      type="button"
                      onClick={async () => {
                        if(await appConfirm('이 메뉴 아이콘을 삭제하시겠습니까?')) {
                          const ni = menuItems.filter((_, i) => i !== idx);
                          setMenuItems(ni);
                        }
                      }}
                      className="px-2.5 py-1.5 bg-red-50 text-red-600 border border-red-200 hover:bg-red-600 hover:text-white rounded-lg text-[10px] font-bold transition cursor-pointer"
                    >
                      삭제
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
            <div className="mt-6 sm:mt-8 flex justify-center">
              <button 
                type="button"
                onClick={() => {
                  const newItem: MenuItem = { label: '새 메뉴', icon: '/icon-192.png' };
                  setMenuItems([...menuItems, newItem]);
                }}
                className="bg-deepgreen text-white px-6 sm:px-8 py-3 rounded-2xl font-bold shadow-lg hover:bg-gold-600 transition flex items-center gap-2 whitespace-nowrap text-xs sm:text-sm"
              >
                <span>➕</span> 메뉴 아이콘 추가
              </button>
            </div>
            <p className="text-center text-gray-400 text-xs mt-6 sm:mt-8 bg-gray-50 p-3 rounded-xl inline-block mx-auto">※ 아이콘 메뉴의 이름과 이미지를 자유롭게 수정하거나 추가/삭제할 수 있습니다. 변경사항은 실시간으로 저장됩니다.</p>
          </div>
        )}

        {/* Notice Management (공지사항 관리) */}
        {activeTab === 'notices' && (
          <div className="animate-fade-in-up w-full px-2.5 sm:px-0 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div>
                <h3 className="text-lg sm:text-2xl font-bold text-gray-800">
                  공지사항 관리 (총 {notices.length}건)
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  메인 페이지 상단 슬라이드 아래 공지사항 바에 노출될 공지를 등록·수정·삭제할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingNoticeId(null);
                  setNoticeTitle('');
                  setNoticeContent('');
                  setNoticeIsImportant(false);
                  setNoticeIsActive(true);
                  setNoticeFormOpen(true);
                }}
                className="px-4 py-2.5 bg-deepgreen hover:bg-[#054e3a] text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
              >
                <span>＋</span>
                <span>새 공지 등록</span>
              </button>
            </div>

            {/* Create / Edit Notice Form */}
            {noticeFormOpen && (
              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                  <h4 className="text-sm sm:text-base font-extrabold text-gray-900">
                    {editingNoticeId ? '공지사항 수정' : '새 공지사항 등록'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setNoticeFormOpen(false);
                      setEditingNoticeId(null);
                    }}
                    className="text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                  >
                    닫기 ✕
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1">공지 제목 *</label>
                    <input
                      type="text"
                      value={noticeTitle}
                      onChange={(e) => setNoticeTitle(e.target.value)}
                      placeholder="예: [안내] 2026 성수기 베트남 골프 투어 예약 안내"
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-semibold text-gray-900 outline-none focus:border-deepgreen focus:ring-2 focus:ring-deepgreen/15"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1">상세 내용 *</label>
                    <textarea
                      value={noticeContent}
                      onChange={(e) => setNoticeContent(e.target.value)}
                      placeholder="공지사항 바를 클릭했을 때 모달에 표시될 전체 공지 내용을 입력하세요."
                      rows={5}
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl text-sm text-gray-800 outline-none focus:border-deepgreen focus:ring-2 focus:ring-deepgreen/15 resize-y leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer select-none text-xs sm:text-sm font-bold text-gray-800">
                      <input
                        type="checkbox"
                        checked={noticeIsImportant}
                        onChange={(e) => setNoticeIsImportant(e.target.checked)}
                        className="w-4 h-4 accent-[#065f46] rounded cursor-pointer"
                      />
                      <span>[중요] 공지로 강조 표시</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer select-none text-xs sm:text-sm font-bold text-gray-800">
                      <input
                        type="checkbox"
                        checked={noticeIsActive}
                        onChange={(e) => setNoticeIsActive(e.target.checked)}
                        className="w-4 h-4 accent-[#065f46] rounded cursor-pointer"
                      />
                      <span>메인 공지 바에 노출</span>
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => {
                      setNoticeFormOpen(false);
                      setEditingNoticeId(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-white border border-gray-300 text-gray-700 text-xs sm:text-sm font-bold hover:bg-gray-100 transition cursor-pointer whitespace-nowrap"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const trimmedTitle = noticeTitle.trim();
                      const trimmedContent = noticeContent.trim();
                      if (!trimmedTitle) {
                        await appAlert('공지 제목을 입력해 주세요.');
                        return;
                      }
                      if (!trimmedContent) {
                        await appAlert('공지 상세 내용을 입력해 주세요.');
                        return;
                      }

                      const today = new Date().toISOString().slice(0, 10);
                      let nextNotices: NoticeItem[];
                      if (editingNoticeId) {
                        nextNotices = notices.map(item =>
                          item.id === editingNoticeId
                            ? {
                                ...item,
                                title: trimmedTitle,
                                content: trimmedContent,
                                isImportant: noticeIsImportant,
                                isActive: noticeIsActive,
                                updatedAt: today
                              }
                            : item
                        );
                        showToast('✅ 공지사항이 수정되어 메인 페이지에 반영되었습니다.');
                      } else {
                        const newNotice: NoticeItem = {
                          id: `notice-${Date.now()}`,
                          title: trimmedTitle,
                          content: trimmedContent,
                          isImportant: noticeIsImportant,
                          isActive: noticeIsActive,
                          createdAt: today
                        };
                        nextNotices = [newNotice, ...notices];
                        showToast('✅ 새 공지사항이 등록되어 메인 페이지에 반영되었습니다.');
                      }

                      if (setNotices) {
                        setNotices(nextNotices);
                      }
                      setNoticeFormOpen(false);
                      setEditingNoticeId(null);
                      setNoticeTitle('');
                      setNoticeContent('');
                      setNoticeIsImportant(false);
                      setNoticeIsActive(true);
                    }}
                    className="px-5 py-2 rounded-xl bg-deepgreen hover:bg-[#054e3a] text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer whitespace-nowrap"
                  >
                    {editingNoticeId ? '수정 저장' : '공지 등록'}
                  </button>
                </div>
              </div>
            )}

            {/* Notice List */}
            <div className="space-y-3">
              {notices.length === 0 ? (
                <div className="bg-gray-50 border border-dashed border-gray-300 rounded-2xl p-8 text-center space-y-2">
                  <p className="text-sm font-bold text-gray-600">등록된 공지사항이 없습니다.</p>
                  <p className="text-xs text-gray-400">상단의 [+ 새 공지 등록] 버튼을 눌러 첫 공지사항을 등록해 보세요.</p>
                </div>
              ) : (
                notices.map((notice, idx) => {
                  const isActiveNotice = notice.isActive !== false;
                  return (
                    <div
                      key={notice.id}
                      className={`p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isActiveNotice
                          ? 'bg-white border-gray-200 shadow-xs hover:border-deepgreen/40'
                          : 'bg-gray-50 border-gray-200/80 opacity-75'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-gray-400 tabular-nums">#{idx + 1}</span>
                          {notice.isImportant && (
                            <span className="font-extrabold text-[#065f46]">[중요]</span>
                          )}
                          <span
                            className={`font-bold ${
                              isActiveNotice ? 'text-emerald-700' : 'text-gray-500'
                            }`}
                          >
                            {isActiveNotice ? '노출 중' : '숨김'}
                          </span>
                          <span className="text-gray-300" aria-hidden="true">·</span>
                          <span className="text-gray-500 tabular-nums">
                            {notice.createdAt}
                            {notice.updatedAt && notice.updatedAt !== notice.createdAt ? ` (수정 ${notice.updatedAt})` : ''}
                          </span>
                        </div>
                        <h4 className="text-sm sm:text-base font-extrabold text-gray-900 truncate">
                          {notice.title}
                        </h4>
                        <p className="text-xs text-gray-600 line-clamp-2 whitespace-pre-line">
                          {notice.content}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            if (idx === 0 || !setNotices) return;
                            const next = [...notices];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setNotices(next);
                          }}
                          title="위로 이동"
                          className="px-2 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:opacity-35 text-gray-700 text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          disabled={idx === notices.length - 1}
                          onClick={() => {
                            if (idx === notices.length - 1 || !setNotices) return;
                            const next = [...notices];
                            [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                            setNotices(next);
                          }}
                          title="아래로 이동"
                          className="px-2 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 disabled:opacity-35 text-gray-700 text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed"
                        >
                          ▼
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!setNotices) return;
                            const next = notices.map(item =>
                              item.id === notice.id ? { ...item, isActive: !isActiveNotice } : item
                            );
                            setNotices(next);
                            showToast(isActiveNotice ? '공지사항이 숨김 처리되었습니다.' : '공지사항이 메인 페이지에 노출됩니다.');
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                            isActiveNotice
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'
                          }`}
                        >
                          {isActiveNotice ? '숨기기' : '노출하기'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoticeId(notice.id);
                            setNoticeTitle(notice.title);
                            setNoticeContent(notice.content);
                            setNoticeIsImportant(Boolean(notice.isImportant));
                            setNoticeIsActive(notice.isActive !== false);
                            setNoticeFormOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!(await appConfirm(`'${notice.title}' 공지사항을 삭제하시겠습니까?`))) return;
                            if (setNotices) {
                              setNotices(notices.filter(item => item.id !== notice.id));
                            }
                            if (editingNoticeId === notice.id) {
                              setNoticeFormOpen(false);
                              setEditingNoticeId(null);
                            }
                            showToast('🗑️ 공지사항이 삭제되었습니다.');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-500 text-red-600 hover:text-white border border-red-200 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Popup Management */}
        {activeTab === 'popup' && (
          <div className="animate-fade-in-up w-full px-2 sm:px-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-6">
              <h3 className="text-lg sm:text-2xl font-bold text-gray-800">공지사항 팝업 관리</h3>
              <button
                type="button"
                onClick={() => setActiveTab('discountPopup')}
                className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-deepgreen border border-gold-400/60 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition shadow-xs cursor-pointer"
              >
                <span>🏷️</span>
                <span>추천상품 할인 팝업 관리로 이동</span>
                <span>→</span>
              </button>
            </div>
            <div className="bg-white rounded-2xl sm:rounded-[2.5rem] border border-gray-100 shadow-lg sm:shadow-xl overflow-hidden">
              <div className="p-3 sm:p-4 space-y-4">
                <div className="flex items-center justify-between bg-gray-50 p-3 sm:p-4 rounded-2xl sm:rounded-3xl">
                  <div>
                    <h4 className="font-bold text-gray-800">팝업 활성화 상태</h4>
                    <p className="text-xs text-gray-500">사용자가 웹을 열 때 팝업을 표시할지 결정합니다.</p>
                  </div>
                  <button 
                    type="button"
                    onClick={() => handlePopupChange('isActive', !popupDraft.isActive)}
                    className={`w-16 h-8 rounded-full transition-all relative ${popupDraft.isActive ? 'bg-deepgreen' : 'bg-gray-300'}`}
                  >
                    <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${popupDraft.isActive ? 'left-9' : 'left-1'}`}></div>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase ml-1">팝업 제목</label>
                      <input 
                        className="w-full p-4 bg-gray-50 rounded-2xl border-transparent focus:bg-white focus:border-gold-500 border outline-none font-bold"
                        value={popupDraft.title}
                        onChange={(e) => handlePopupChange('title', e.target.value)}
                        placeholder="팝업 제목을 입력하세요"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase ml-1">팝업 내용</label>
                      <textarea 
                        className="w-full p-4 bg-gray-50 rounded-2xl border-transparent focus:bg-white focus:border-gold-500 border outline-none h-40 resize-none text-sm"
                        value={popupDraft.content}
                        onChange={(e) => handlePopupChange('content', e.target.value)}
                        placeholder="팝업 내용을 입력하세요"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase ml-1">이동 링크 (선택)</label>
                      <input 
                        className="w-full p-4 bg-gray-50 rounded-2xl border-transparent focus:bg-white focus:border-gold-500 border outline-none text-sm"
                        value={popupDraft.link || ''}
                        onChange={(e) => handlePopupChange('link', e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-gray-500 uppercase ml-1 flex items-center gap-1.5">
                        <span>🖼️</span> 팝업 이미지 & 능동 조작 캔버스 (16:9 와이드)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-black bg-gold-100 text-deepgreen px-2 py-0.5 rounded-md border border-gold-300">
                          16:9 와이드 비율
                        </span>
                        {popupDraft.image && (
                          <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            이미지 등록됨
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Active Interactive Image Canvas (16:9 Aspect Ratio) */}
                    <div 
                      className={`aspect-video w-full rounded-3xl bg-gray-950 relative overflow-hidden flex items-center justify-center border border-gray-800 shadow-inner group select-none ${
                        popupZoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
                      }`}
                      onMouseDown={handlePopupMouseDown}
                      onMouseMove={handlePopupMouseMove}
                      onMouseUp={handlePopupMouseUp}
                      onMouseLeave={handlePopupMouseUp}
                    >
                      {popupDraft.image ? (
                        <>
                          {/* Ambient Blurred Backdrop */}
                          <img
                            src={getFreshImageUrl(popupDraft.image)}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover filter blur-2xl opacity-40 scale-125 pointer-events-none transition-all duration-300"
                          />

                          {/* Interactive Foreground Image */}
                          <img 
                            src={getFreshImageUrl(popupDraft.image)} 
                            alt="Popup Preview" 
                            style={{
                              transform: `scale(${popupZoom}) translate(${popupPan.x / popupZoom}px, ${popupPan.y / popupZoom}px)`,
                              transition: isPopupDragging ? 'none' : 'transform 0.2s ease-out',
                            }}
                            className={`relative z-10 max-h-full max-w-full duration-300 ${
                              popupDraft.imageFit === 'cover' ? 'w-full h-full object-cover' : 'object-contain'
                            }`}
                            onDoubleClick={() => {
                              if (popupZoom === 1) setPopupZoom(1.5);
                              else handlePopupResetZoom();
                            }}
                            title="더블클릭: 확대/축소 토글"
                          />

                          {/* Top Floating Quick Control Bar */}
                          <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none gap-2">
                            {/* Status Pills */}
                            <div className="pointer-events-auto flex items-center gap-1.5 bg-black/70 backdrop-blur-md text-white px-3 py-1 rounded-full text-[11px] font-bold shadow-md border border-white/10">
                              <span className="text-gold-300 font-black">16:9</span>
                              <span className="text-white/40">|</span>
                              <span className="text-gold-200">{popupDraft.imageFit === 'cover' ? '🔲 채우기' : '🖼️ 원본비율'}</span>
                              <span className="text-white/40">|</span>
                              <span className="text-white">{Math.round(popupZoom * 100)}%</span>
                              {popupZoom > 1 && (
                                <span className="text-emerald-400 font-extrabold text-[10px] bg-emerald-950/60 px-1.5 py-0.5 rounded">
                                  ✋ 드래그 이동
                                </span>
                              )}
                            </div>

                            {/* Zoom & Fullscreen Controls */}
                            <div className="pointer-events-auto flex items-center gap-1 bg-black/70 backdrop-blur-md p-1 rounded-full shadow-md border border-white/10">
                              <button
                                type="button"
                                onClick={handlePopupZoomOut}
                                disabled={popupZoom <= 1}
                                className="w-6 h-6 flex items-center justify-center text-white hover:text-gold-300 font-black rounded-full hover:bg-white/10 transition disabled:opacity-30 cursor-pointer text-xs"
                                title="축소"
                              >
                                －
                              </button>
                              <button
                                type="button"
                                onClick={handlePopupResetZoom}
                                className="px-1.5 py-0.5 text-white hover:text-gold-300 text-[10px] font-bold rounded hover:bg-white/10 transition cursor-pointer"
                                title="100% 리셋"
                              >
                                100%
                              </button>
                              <button
                                type="button"
                                onClick={handlePopupZoomIn}
                                disabled={popupZoom >= 3}
                                className="w-6 h-6 flex items-center justify-center text-white hover:text-gold-300 font-black rounded-full hover:bg-white/10 transition disabled:opacity-30 cursor-pointer text-xs"
                                title="확대"
                              >
                                ＋
                              </button>
                              <div className="w-[1px] h-3 bg-white/20 mx-0.5" />
                              <button
                                type="button"
                                onClick={() => setShowPopupFullscreen(true)}
                                className="px-2 py-0.5 text-white hover:text-gold-300 text-[11px] font-bold rounded-full hover:bg-white/10 transition cursor-pointer flex items-center gap-1"
                                title="전체화면으로 크게보기"
                              >
                                <span>🔍</span> 크게보기
                              </button>
                            </div>
                          </div>

                          {/* Bottom Action Bar */}
                          <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-center gap-2">
                            <label className="bg-white/90 hover:bg-white text-gray-800 px-3 py-1.5 rounded-xl font-bold text-xs cursor-pointer shadow-lg hover:shadow-xl transition flex items-center gap-1 active:scale-95">
                              <span>📁</span> 이미지 교체
                              <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, (url) => handlePopupChange('image', url))} />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setPopupUrlInput(popupDraft.image || '');
                                setShowPopupUrlModal(true);
                              }}
                              className="bg-white/90 hover:bg-white text-gray-800 px-3 py-1.5 rounded-xl font-bold text-xs shadow-lg hover:shadow-xl transition flex items-center gap-1 active:scale-95 cursor-pointer"
                            >
                              <span>🔗</span> URL 입력
                            </button>
                            <button 
                              type="button"
                              onClick={async () => {
                                if (await appConfirm('팝업 이미지를 삭제하시겠습니까?')) {
                                  handlePopupChange('image', undefined);
                                }
                              }}
                              className="bg-red-500/90 hover:bg-red-600 text-white px-3 py-1.5 rounded-xl font-bold text-xs shadow-lg hover:shadow-xl transition flex items-center gap-1 active:scale-95 cursor-pointer"
                            >
                              <span>🗑️</span> 삭제
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center p-6 text-center space-y-3">
                          <span className="text-5xl animate-bounce">🖼️</span>
                          <div>
                            <p className="text-sm font-bold text-white">등록된 팝업 이미지가 없습니다</p>
                            <p className="text-xs text-gray-400 mt-1">이벤트 포스터나 안내 이미지를 업로드하세요</p>
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                            <label className="bg-deepgreen text-white px-4 py-2 rounded-xl font-bold text-xs cursor-pointer hover:bg-gold-600 transition shadow-md flex items-center gap-1.5">
                              <span>📁</span> 내 PC에서 파일 선택
                              <input type="file" className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, (url) => handlePopupChange('image', url))} />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setPopupUrlInput('');
                                setShowPopupUrlModal(true);
                              }}
                              className="bg-white/10 hover:bg-white/20 text-white px-4 py-2 rounded-xl font-bold text-xs transition border border-white/20 flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>🔗</span> 웹 URL 입력
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Display Control Options: Fit Mode & Height */}
                    <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-3">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-[11px] font-bold text-gray-600">
                            1. 팝업 이미지 맞춤 방식 (Fit Mode)
                          </label>
                          <span className="text-[10px] text-gray-400">
                            {popupDraft.imageFit === 'cover' ? '영역 꽉 채우기' : '원본 비율 유지 (권장)'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handlePopupChange('imageFit', 'contain')}
                            className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                              popupDraft.imageFit !== 'cover'
                                ? 'bg-deepgreen text-white shadow-md'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            <span>🖼️</span> 원본 비율 (Contain)
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePopupChange('imageFit', 'cover')}
                            className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                              popupDraft.imageFit === 'cover'
                                ? 'bg-deepgreen text-white shadow-md'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            <span>🔲</span> 채우기 (Cover)
                          </button>
                        </div>
                        <p className="text-[10px] text-gray-400 mt-1 pl-1">
                          ※ 원본 비율 선택 시 세로형 포스터나 텍스트가 잘리지 않으며, 주변에 고급스러운 앰비언트 블러 배경이 채워집니다.
                        </p>
                      </div>

                      <div className="pt-2 border-t border-gray-200/60">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-[11px] font-bold text-gray-600">
                            2. 팝업 이미지 비율 및 높이 규격 (Aspect / Height)
                          </label>
                          <span className="text-[10px] text-gray-400 font-bold text-deepgreen">
                            {popupDraft.imageHeight === '16:9' || !popupDraft.imageHeight ? '⭐ 16:9 와이드 (표준)' :
                             popupDraft.imageHeight === 'compact' ? '슬림 190px' :
                             popupDraft.imageHeight === 'large' ? '확장 340px' :
                             popupDraft.imageHeight === 'auto' ? '자동 높이' : '표준 260px'}
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {[
                            { key: '16:9', label: '16:9 와이드', sub: '표준 와이드' },
                            { key: 'medium', label: '표준 높이', sub: '260px' },
                            { key: 'compact', label: '슬림 높이', sub: '190px' },
                            { key: 'large', label: '확장 높이', sub: '340px' },
                            { key: 'auto', label: '자동 비율', sub: 'Auto' },
                          ].map((item) => {
                            const isSelected = (popupDraft.imageHeight || '16:9') === item.key;
                            return (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => handlePopupChange('imageHeight', item.key)}
                                className={`py-1.5 px-1.5 rounded-xl text-center transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-deepgreen text-white shadow-xs'
                                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                                }`}
                              >
                                <div className="text-[10px] xs:text-[11px] font-bold leading-tight">{item.label}</div>
                                <div className="text-[9px] opacity-75 mt-0.5">{item.sub}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-200/60 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setShowPopupLivePreview(true)}
                          className="w-full py-2.5 bg-gold-500 hover:bg-gold-600 text-deepgreen rounded-xl font-black text-xs transition shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                        >
                          <span>👁️</span> 방문자 실제 팝업 실시간 미리보기
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 p-6 flex flex-col items-center justify-center gap-3 border-t border-gray-100">
                <div className="flex flex-wrap items-center justify-center gap-3 w-full">
                  <button
                    type="button"
                    onClick={() => void handleSavePopupSettings()}
                    disabled={isSavingPopup}
                    className="w-full sm:w-auto min-w-[280px] px-8 py-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-2xl font-black text-sm sm:text-base shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                  >
                    <span>{isSavingPopup ? '⏳' : '💾'}</span>
                    <span>{isSavingPopup ? '공지사항 팝업 저장 중...' : '공지사항 설정 저장 및 적용'}</span>
                  </button>
                </div>

                {popupSaveFeedback.status !== 'idle' && (
                  <p
                    className={`text-xs font-bold flex items-center gap-1.5 ${
                      popupSaveFeedback.status === 'error'
                        ? 'text-rose-600'
                        : popupSaveFeedback.status === 'saving'
                          ? 'text-amber-600'
                          : 'text-emerald-700'
                    }`}
                  >
                    <span>
                      {popupSaveFeedback.status === 'error'
                        ? '❌'
                        : popupSaveFeedback.status === 'saving'
                          ? '⏳'
                          : '✅'}
                    </span>
                    <span>{popupSaveFeedback.message}</span>
                  </p>
                )}

                <p className="text-xs text-gray-500">
                  {isPopupDirty
                    ? '⚠️ 저장되지 않은 변경 사항이 있습니다. 위 저장 버튼을 눌러야 DB와 실제 사이트에 적용됩니다.'
                    : '※ 수정 후 [공지사항 설정 저장 및 적용] 버튼을 눌러야 DB(Supabase/로컬 저장소)와 실제 사이트에 반영됩니다.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Recommended Product Discount Popup Management */}
        {activeTab === 'discountPopup' && (
          <div className="animate-fade-in-up w-full px-2 sm:px-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 sm:mb-6">
              <div>
                <h3 className="text-lg sm:text-2xl font-bold text-gray-800 flex items-center gap-2">
                  <span>🏷️</span>
                  <span>추천상품 할인 팝업 관리</span>
                </h3>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  고객이 <strong className="text-deepgreen">'추천 상품'</strong> 메뉴를 클릭해 진입할 때 표시되는 텍스트 카드형 특가 할인 팝업을 설정합니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDiscountPopupLivePreview(true)}
                className="px-4 py-2.5 bg-gold-500 hover:bg-gold-600 text-deepgreen rounded-xl font-black text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <span>👁️</span>
                <span>실제 팝업 모달 미리보기</span>
              </button>
            </div>

            <div className="bg-white rounded-2xl sm:rounded-[2.5rem] border border-gray-100 shadow-lg sm:shadow-xl overflow-hidden">
              <div className="p-3 sm:p-6 space-y-5">
                {/* ON / OFF Switch */}
                <div className="flex items-center justify-between bg-gray-50 p-3.5 sm:p-4 rounded-2xl border border-gray-200/70">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-gray-800 text-sm sm:text-base">팝업 노출 상태</h4>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                          recommendedDiscountPopup.isActive
                            ? 'bg-emerald-100 text-deepgreen'
                            : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {recommendedDiscountPopup.isActive ? 'ON (노출 중)' : 'OFF (비노출)'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      OFF로 설정하면 고객이 추천 상품 메뉴에 진입해도 할인 팝업이 뜨지 않습니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={recommendedDiscountPopup.isActive}
                    onClick={() => handleDiscountPopupChange('isActive', !recommendedDiscountPopup.isActive)}
                    className={`w-16 h-8 rounded-full transition-all relative shrink-0 cursor-pointer ${
                      recommendedDiscountPopup.isActive ? 'bg-deepgreen' : 'bg-gray-300'
                    }`}
                  >
                    <div
                      className={`absolute top-1 w-6 h-6 bg-white rounded-full shadow transition-all ${
                        recommendedDiscountPopup.isActive ? 'left-9' : 'left-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Form Fields */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1 block">
                          상단 뱃지 문구
                        </label>
                        <input
                          type="text"
                          className="w-full p-3.5 bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-gold-500 outline-none text-sm font-bold text-gray-900"
                          value={recommendedDiscountPopup.badgeText}
                          onChange={(e) => handleDiscountPopupChange('badgeText', e.target.value)}
                          placeholder="예: 선착순 특가, 이달의 한정 할인"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1 block">
                          할인율 강조 문구
                        </label>
                        <input
                          type="text"
                          className="w-full p-3.5 bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-gold-500 outline-none text-sm font-black text-red-600"
                          value={recommendedDiscountPopup.discountRate}
                          onChange={(e) => handleDiscountPopupChange('discountRate', e.target.value)}
                          placeholder="예: 30% OFF"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-gray-500 uppercase ml-1 block">
                        상품 제목
                      </label>
                      <input
                        type="text"
                        className="w-full p-3.5 bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-gold-500 outline-none text-sm font-bold text-gray-900"
                        value={recommendedDiscountPopup.productTitle}
                        onChange={(e) => handleDiscountPopupChange('productTitle', e.target.value)}
                        placeholder="예: 달랏 3박 5일 54홀 VIP 골프 투어"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1 block">
                          정상가 (취소선 표시용)
                        </label>
                        <input
                          type="text"
                          className="w-full p-3.5 bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-gold-500 outline-none text-sm font-semibold text-gray-600"
                          value={recommendedDiscountPopup.originalPrice}
                          onChange={(e) => handleDiscountPopupChange('originalPrice', e.target.value)}
                          placeholder="예: 1,500,000원"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-500 uppercase ml-1 block">
                          최종 할인가
                        </label>
                        <input
                          type="text"
                          className="w-full p-3.5 bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-gold-500 outline-none text-sm font-black text-deepgreen"
                          value={recommendedDiscountPopup.discountPrice}
                          onChange={(e) => handleDiscountPopupChange('discountPrice', e.target.value)}
                          placeholder="예: 1,050,000원"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-gray-500 uppercase ml-1 block">
                        혜택 / 옵션 요약
                      </label>
                      <textarea
                        rows={3}
                        className="w-full p-3.5 bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-gold-500 outline-none text-sm text-gray-800 resize-y"
                        value={recommendedDiscountPopup.benefitSummary}
                        onChange={(e) => handleDiscountPopupChange('benefitSummary', e.target.value)}
                        placeholder="예: 전 일정 리무진 + 그린피/캐디피 포함"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-gray-500 uppercase ml-1 block">
                        마감 기한
                      </label>
                      <input
                        type="text"
                        className="w-full p-3.5 bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-gold-500 outline-none text-sm font-bold text-gray-800"
                        value={recommendedDiscountPopup.deadline}
                        onChange={(e) => handleDiscountPopupChange('deadline', e.target.value)}
                        placeholder="예: 2026년 11월 30일 예약분까지"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-500 uppercase ml-1 block">
                        이동할 버튼 링크 ('특가 상품 자세히 보기' 클릭 시 이동)
                      </label>
                      <input
                        type="text"
                        className="w-full p-3.5 bg-gray-50 rounded-xl border border-gray-200 focus:bg-white focus:border-gold-500 outline-none text-sm text-gray-800"
                        value={recommendedDiscountPopup.link}
                        onChange={(e) => handleDiscountPopupChange('link', e.target.value)}
                        placeholder="https://open.kakao.com/... 또는 product:상품ID"
                      />
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          aria-label="등록된 추천 상품 연결 선택"
                          value={
                            recommendedDiscountPopup.link?.startsWith('product:')
                              ? recommendedDiscountPopup.link.slice('product:'.length)
                              : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) {
                              handleDiscountPopupChange('link', `product:${e.target.value}`);
                            }
                          }}
                          className="flex-1 p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs font-bold text-deepgreen outline-none"
                        >
                          <option value="">💡 등록된 상품 견적 팝업과 바로 연결하기 (선택)</option>
                          {products.map((prod) => (
                            <option key={prod.id} value={prod.id}>
                              [{prod.location}] {prod.title}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleDiscountPopupChange('link', 'https://open.kakao.com/o/sSFSVlZi')}
                          className="px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer"
                        >
                          💬 카카오톡 상담 링크 적용
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Live Text Card Preview */}
                  <div className="lg:col-span-5 bg-gray-900/95 p-4 sm:p-6 rounded-2xl border border-gray-800 flex flex-col items-center">
                    <div className="w-full flex items-center justify-between mb-4">
                      <span className="text-xs font-black text-gold-400 uppercase tracking-wider flex items-center gap-1.5">
                        <span>📱</span> 실시간 카드 미리보기
                      </span>
                      <span className="text-[11px] text-gray-400 font-medium">
                        너비 88~90% (최대 400px)
                      </span>
                    </div>
                    <div className="w-full max-w-[380px]">
                      <RecommendedDiscountCard
                        data={recommendedDiscountPopup}
                        onClose={() => {}}
                        onHideToday={() => showToast('※ 미리보기에서는 오늘 하루 보지 않기가 저장되지 않습니다.')}
                        isPreview={true}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 p-5 text-center border-t border-gray-100">
                <p className="text-xs text-gray-500">
                  ※ 입력하신 모든 항목은 변경 즉시 저장 및 실시간으로 반영됩니다.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* User Admin */}
        {activeTab === 'users' && (() => {
          const adminUsers = [...users]
            .filter(u => u.role === 'admin')
            .sort((a, b) => {
              if (a.username === 'admin' && b.username !== 'admin') return -1;
              if (b.username === 'admin' && a.username !== 'admin') return 1;
              return (a.username || '').localeCompare(b.username || '');
            });

          const memberUsers = [...users]
            .filter(u => u.role !== 'admin')
            .sort((a, b) => (a.username || '').localeCompare(b.username || ''));

          const orderedGroups = [
            { key: 'admins', title: `👑 관리자 계정 (${adminUsers.length}명)`, list: adminUsers, isMemberGroup: false },
            { key: 'members', title: `👤 일반 회원 정보 (${memberUsers.length}명)`, list: memberUsers, isMemberGroup: true },
          ];

          return (
            <div className="animate-fade-in-up w-full">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 px-2.5 sm:px-0 mb-3 sm:mb-6">
                <div>
                  <h3 className="text-lg sm:text-2xl font-bold text-gray-800 flex flex-wrap items-center gap-2">
                    <span>👥 회원 및 관리자 계정 관리</span>
                    <span className="text-xs bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-bold tabular-nums whitespace-nowrap">
                      총 {users.length}명 (관리자 {adminUsers.length} · 회원 {memberUsers.length})
                    </span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    상단에 관리자 계정이 배치되며, 아래로 일반 회원 계정이 정렬됩니다.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleRefreshUsersClick}
                    disabled={isRefreshingUsers}
                    className={`w-full sm:w-auto px-3.5 py-2.5 sm:py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-xs border active:scale-98 whitespace-nowrap cursor-pointer ${
                      isRefreshingUsers
                        ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-wait'
                        : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
                    }`}
                  >
                    <span className={isRefreshingUsers ? 'animate-spin inline-block' : ''}>🔄</span>
                    <span>{isRefreshingUsers ? '불러오는 중...' : '새로고침'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddUserModal(true)}
                    className="w-full sm:w-auto px-4 py-2.5 sm:py-2 bg-deepgreen text-white hover:bg-emerald-800 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-sm active:scale-98 shrink-0 whitespace-nowrap cursor-pointer"
                  >
                    <span>➕</span> 신규 회원/관리자 추가
                  </button>
                </div>
              </div>

              {/* Mobile Horizontal Scroll Hint */}
              <div className="md:hidden px-2.5 pb-1.5 flex items-center justify-between text-[11px] font-medium text-gray-400">
                <span>↔ 표를 좌우로 스크롤하여 전체 항목을 확인하세요</span>
              </div>

              {/* Full-Width Horizontally Scrollable Table (Mobile + Desktop Unified) */}
              <div className="w-full overflow-x-auto rounded-none sm:rounded-2xl border-y sm:border border-gray-200 shadow-xs bg-white">
                <table className="w-full min-w-[560px] text-xs sm:text-sm border-collapse">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="py-3 px-3 sm:p-4 text-left font-bold text-gray-600 whitespace-nowrap">아이디</th>
                      <th className="py-3 px-3 sm:p-4 text-left font-bold text-gray-600 whitespace-nowrap">닉네임</th>
                      <th className="py-3 px-3 sm:p-4 text-left font-bold text-gray-600 whitespace-nowrap">권한</th>
                      <th className="py-3 px-3 sm:p-4 text-center font-bold text-gray-600 whitespace-nowrap">권한 변경</th>
                      <th className="py-3 px-3 sm:p-4 text-right font-bold text-gray-600 whitespace-nowrap">계정 관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {orderedGroups.map((group) => (
                      <React.Fragment key={group.key}>
                        <tr className={group.isMemberGroup ? 'bg-slate-50/90' : 'bg-rose-50/60'}>
                          <td
                            colSpan={5}
                            className={`px-3 sm:px-4 py-2 sm:py-2.5 text-xs font-extrabold tracking-wide tabular-nums whitespace-nowrap ${
                              group.isMemberGroup ? 'text-slate-700' : 'text-rose-800'
                            }`}
                          >
                            {group.title}
                          </td>
                        </tr>
                        {group.list.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="p-6 text-center text-xs text-gray-400">
                              {group.isMemberGroup ? '등록된 일반 회원이 없습니다.' : '등록된 관리자가 없습니다.'}
                            </td>
                          </tr>
                        ) : (
                          group.list.map((u) => (
                            <tr key={u.id} className="hover:bg-gray-50/80 transition-colors">
                              <td className="py-3 px-3 sm:p-4 font-bold text-gray-800 font-mono whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <span>{u.username}</span>
                                  {u.username === 'admin' && (
                                    <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-bold whitespace-nowrap">
                                      최고관리자
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 sm:p-4 text-gray-700 font-medium whitespace-nowrap">{u.nickname || '-'}</td>
                              <td className="py-3 px-3 sm:p-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${
                                    u.role === 'admin'
                                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                      : 'bg-blue-100 text-blue-700 border border-blue-200'
                                  }`}
                                >
                                  {u.role === 'admin' ? '👑 관리자' : '👤 일반회원'}
                                </span>
                              </td>
                              <td className="py-3 px-3 sm:p-4 text-center whitespace-nowrap">
                                {u.username !== 'admin' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleUserRole(u)}
                                    className="text-xs px-2.5 py-1 rounded-lg border border-gray-300 hover:bg-gray-100 text-gray-700 font-medium transition whitespace-nowrap"
                                  >
                                    {u.role === 'admin' ? '일반회원으로 변경' : '👑 관리자로 승격'}
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-gray-400 italic whitespace-nowrap">변경 불가</span>
                                )}
                              </td>
                              <td className="py-3 px-3 sm:p-4 text-right whitespace-nowrap">
                                {u.username !== 'admin' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(u)}
                                    className="text-xs px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-bold transition border border-red-200 whitespace-nowrap"
                                  >
                                    🗑️ 삭제
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-gray-400 italic whitespace-nowrap">영구 보호</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

            {/* 신규 회원 추가 모달 */}
            {showAddUserModal && (
              <div className="fixed inset-0 z-[10000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-0 md:p-4 animate-fade-in">
                <div className="bg-white w-full max-w-none md:max-w-md h-full md:h-auto rounded-none md:rounded-3xl shadow-2xl border-0 md:border md:border-gray-100 overflow-y-auto animate-scale-in px-3.5 py-5 md:p-6 flex flex-col justify-center">
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                    <h4 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                      <span>👤</span> 신규 회원/관리자 계정 추가
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowAddUserModal(false)}
                      className="text-gray-400 hover:text-gray-600 text-lg font-bold p-1"
                    >
                      ✕
                    </button>
                  </div>

                  <form onSubmit={handleAddUser} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">아이디 (ID) *</label>
                      <input
                        type="text"
                        value={newUsername}
                        onChange={e => setNewUsername(e.target.value)}
                        required
                        className="w-full p-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-deepgreen text-sm"
                        placeholder="예: mangotour_user"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">비밀번호 *</label>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        required
                        className="w-full p-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-deepgreen text-sm"
                        placeholder="비밀번호를 입력하세요"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">닉네임</label>
                      <input
                        type="text"
                        value={newNickname}
                        onChange={e => setNewNickname(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-deepgreen text-sm"
                        placeholder="예: 호치민골프러버"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">계정 권한</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setNewRole('user')}
                          className={`p-2.5 rounded-xl font-bold text-xs border transition ${
                            newRole === 'user'
                              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                              : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          👤 일반 회원
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewRole('admin')}
                          className={`p-2.5 rounded-xl font-bold text-xs border transition ${
                            newRole === 'admin'
                              ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                              : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          👑 관리자
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-3 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => setShowAddUserModal(false)}
                        className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition"
                      >
                        취소
                      </button>
                      <button
                        type="submit"
                        disabled={isAddingUser}
                        className={`flex-1 py-2.5 text-white font-bold rounded-xl text-xs transition shadow-md ${
                          isAddingUser
                            ? 'bg-gray-400 cursor-wait'
                            : 'bg-deepgreen hover:bg-emerald-800 cursor-pointer'
                        }`}
                      >
                        {isAddingUser ? '저장 중...' : '계정 생성 및 저장'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
          );
        })()}
      </div>

      {/* 0. General Product Delete Confirmation Modal */}
      {productToDelete && (
        <div className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-0 md:p-4 animate-fade-in">
          <div className="bg-white w-full max-w-none md:max-w-md h-full md:h-auto rounded-none md:rounded-3xl shadow-2xl border-0 md:border md:border-red-200 overflow-y-auto animate-scale-in px-3.5 py-5 md:p-6 text-center space-y-4 flex flex-col justify-center">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-2xl mx-auto shadow-inner">
              🛍️
            </div>
            
            <div>
              <h4 className="text-lg font-black text-gray-900">일반 상품 삭제</h4>
              <p className="text-xs text-gray-500 mt-1">
                선택하신 상품을 상품 목록 및 DB에서 영구히 삭제하시겠습니까?
              </p>
            </div>

            <div className="bg-red-50/80 p-3.5 rounded-2xl border border-red-200 text-left flex items-center gap-3">
              {productToDelete.image && (
                <img 
                  src={getFreshImageUrl(productToDelete.image)} 
                  alt={productToDelete.title} 
                  className="w-12 h-12 rounded-xl object-cover border border-red-200 shrink-0" 
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold text-red-600">[{productToDelete.type || '상품'}] {productToDelete.location} · {productToDelete.duration}</div>
                <div className="text-xs font-black text-gray-900 truncate">{productToDelete.title}</div>
                <div className="text-[11px] text-gray-500 font-bold mt-0.5">${productToDelete.price?.toLocaleString()}</div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProductToDelete(null)}
                className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProduct}
                className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-black text-xs rounded-xl transition shadow-md shadow-red-200 active:scale-95 cursor-pointer flex items-center justify-center gap-1"
              >
                <span>🗑️</span> 영구 삭제하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Custom Trip Package Delete Confirmation Modal */}
      {packageToDelete && (
        <div className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-0 md:p-4 animate-fade-in">
          <div className="bg-white w-full max-w-none md:max-w-md h-full md:h-auto rounded-none md:rounded-3xl shadow-2xl border-0 md:border md:border-red-200 overflow-y-auto animate-scale-in px-3.5 py-5 md:p-6 text-center space-y-4 flex flex-col justify-center">
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-2xl mx-auto shadow-inner">
              🗑️
            </div>
            
            <div>
              <h4 className="text-lg font-black text-gray-900">맞춤 여행 상품 삭제</h4>
              <p className="text-xs text-gray-500 mt-1">
                선택하신 상품을 데이터베이스 및 목록에서 영구히 삭제하시겠습니까?
              </p>
            </div>

            <div className="bg-red-50/80 p-3.5 rounded-2xl border border-red-200 text-left flex items-center gap-3">
              {packageToDelete.image && (
                <img 
                  src={getFreshImageUrl(packageToDelete.image)} 
                  alt={packageToDelete.title} 
                  className="w-12 h-12 rounded-xl object-cover border border-red-200 shrink-0" 
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold text-red-600">📍 {packageToDelete.location} · {packageToDelete.duration}</div>
                <div className="text-xs font-black text-gray-900 truncate">{packageToDelete.title}</div>
                <div className="text-[11px] text-gray-500 font-bold mt-0.5">기본 ${packageToDelete.basePriceUSD?.toLocaleString()}</div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPackageToDelete(null)}
                className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmDeletePackage}
                className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-black text-xs rounded-xl transition shadow-md shadow-red-200 active:scale-95 cursor-pointer flex items-center justify-center gap-1"
              >
                <span>🗑️</span> 영구 삭제하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Custom Trip Package Reset Confirmation Modal */}
      {showResetPackageModal && (
        <div className="fixed inset-0 z-[10000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-0 md:p-4 animate-fade-in">
          <div className="bg-white w-full max-w-none md:max-w-md h-full md:h-auto rounded-none md:rounded-3xl shadow-2xl border-0 md:border md:border-amber-200 overflow-y-auto animate-scale-in px-3.5 py-5 md:p-6 text-center space-y-4 flex flex-col justify-center">
            <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center text-2xl mx-auto shadow-inner">
              🔄
            </div>
            
            <div>
              <h4 className="text-lg font-black text-gray-900">맞춤 상품 목록 기본값 복구</h4>
              <p className="text-xs text-gray-500 mt-1">
                현재 등록/수정된 맞춤 여행 상품 목록을 초기 표준 10개 상품 데이터로 덮어쓰시겠습니까?
              </p>
            </div>

            <div className="bg-amber-50 p-3 rounded-2xl border border-amber-200 text-xs text-amber-800 font-bold text-left">
              ⚠️ 주의: 사용자가 임의로 추가하거나 수정한 맞춤 여행 상품이 기본 템플릿 데이터로 초기화됩니다.
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetPackageModal(false)}
                className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmResetPackages}
                className="flex-1 py-3 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-xl transition shadow-md shadow-amber-200 active:scale-95 cursor-pointer flex items-center justify-center gap-1"
              >
                <span>🔄</span> 기본값으로 복구
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Popup Image URL Input Modal */}
      {showPopupUrlModal && (
        <div className="fixed inset-0 z-[10005] bg-black/70 backdrop-blur-sm flex items-center justify-center p-0 md:p-4 animate-fade-in">
          <div className="bg-white rounded-none md:rounded-3xl px-3.5 py-5 md:p-6 max-w-none md:max-w-md w-full h-full md:h-auto overflow-y-auto shadow-2xl space-y-4 animate-scale-in flex flex-col justify-center">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-black text-gray-900 flex items-center gap-2">
                <span>🔗</span> 팝업 이미지 웹 URL 입력
              </h4>
              <button
                type="button"
                onClick={() => setShowPopupUrlModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center font-bold text-sm transition"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-500">
              인터넷에 올라와 있는 이미지나 포스터 링크(URL)를 직접 붙여넣어 팝업으로 등록할 수 있습니다.
            </p>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-400 uppercase">이미지 주소 (URL)</label>
              <input
                type="url"
                value={popupUrlInput}
                onChange={(e) => setPopupUrlInput(e.target.value)}
                placeholder="https://images.unsplash.com/... 또는 https://example.com/poster.jpg"
                className="w-full p-3.5 bg-gray-50 rounded-2xl border border-gray-200 focus:bg-white focus:border-deepgreen outline-none text-xs"
                autoFocus
              />
            </div>

            {popupUrlInput.trim() && (
              <div className="rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 h-36 flex items-center justify-center">
                <img
                  src={getFreshImageUrl(popupUrlInput.trim())}
                  alt="URL Preview"
                  className="max-h-full max-w-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPopupUrlModal(false)}
                className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handlePopupApplyUrl}
                className="flex-1 py-3 bg-deepgreen hover:bg-gold-600 text-white font-bold text-xs rounded-xl transition shadow-md cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>✓</span> 이미지 적용
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Fullscreen Lightbox Modal for Notice Image */}
      {showPopupFullscreen && popupDraft.image && (
        <div 
          className="fixed inset-0 z-[10010] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-0 md:p-4 animate-fade-in select-none"
        >
          {/* Top Control Bar */}
          <div 
            className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between gap-3"
          >
            <div className="bg-white/10 backdrop-blur-md text-white px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 border border-white/20">
              <span className="text-gold-300">📢 팝업 공지 이미지 원본 보기</span>
              <span className="opacity-40">|</span>
              <span>{Math.round(popupZoom * 100)}%</span>
              {popupZoom > 1 && (
                <span className="text-emerald-400 text-[10px] bg-emerald-950/60 px-2 py-0.5 rounded font-extrabold">
                  드래그하여 이동
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Zoom Controls */}
              <div className="flex items-center gap-1 bg-white/10 backdrop-blur-md p-1 rounded-full border border-white/20 text-white">
                <button
                  type="button"
                  onClick={handlePopupZoomOut}
                  disabled={popupZoom <= 1}
                  className="w-7 h-7 flex items-center justify-center hover:text-gold-300 font-black rounded-full hover:bg-white/10 transition disabled:opacity-30 cursor-pointer text-sm"
                  title="축소"
                >
                  －
                </button>
                <button
                  type="button"
                  onClick={handlePopupResetZoom}
                  className="px-2 py-1 hover:text-gold-300 text-xs font-bold rounded hover:bg-white/10 transition cursor-pointer"
                  title="100% 리셋"
                >
                  100%
                </button>
                <button
                  type="button"
                  onClick={handlePopupZoomIn}
                  disabled={popupZoom >= 3}
                  className="w-7 h-7 flex items-center justify-center hover:text-gold-300 font-black rounded-full hover:bg-white/10 transition disabled:opacity-30 cursor-pointer text-sm"
                  title="확대"
                >
                  ＋
                </button>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setShowPopupFullscreen(false)}
                className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center font-black text-base transition border border-white/30 cursor-pointer"
                title="닫기 (ESC)"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Canvas */}
          <div 
            className="w-full h-full max-w-5xl max-h-[85vh] relative flex items-center justify-center overflow-hidden rounded-3xl"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={handlePopupMouseDown}
            onMouseMove={handlePopupMouseMove}
            onMouseUp={handlePopupMouseUp}
            onMouseLeave={handlePopupMouseUp}
          >
            {/* Ambient Blurred Backdrop */}
            <img
              src={getFreshImageUrl(popupDraft.image)}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover filter blur-3xl opacity-30 scale-125 pointer-events-none"
            />
            {/* Foreground Main Poster */}
            <img
              src={getFreshImageUrl(popupDraft.image)}
              alt="Popup Fullscreen"
              style={{
                transform: `scale(${popupZoom}) translate(${popupPan.x / popupZoom}px, ${popupPan.y / popupZoom}px)`,
                transition: isPopupDragging ? 'none' : 'transform 0.2s ease-out',
              }}
              className="relative z-10 max-w-full max-h-full object-contain cursor-grab active:cursor-grabbing"
              onDoubleClick={() => {
                if (popupZoom === 1) setPopupZoom(2);
                else handlePopupResetZoom();
              }}
            />
          </div>

          <div className="absolute bottom-4 text-center text-white/50 text-xs pointer-events-none">
            더블클릭으로 200% 확대 / 확대 후 마우스 드래그로 이동 / 우측 상단 ✕ 버튼으로 닫기
          </div>
        </div>
      )}

      {/* 5. Live Visitor Popup Preview Modal */}
      {showPopupLivePreview && (
        <div 
          className="fixed inset-0 z-[10008] bg-black/75 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-fade-in"
        >
          {/* Header Banner */}
          <div 
            className="mb-3 md:mb-4 bg-gold-400 text-deepgreen px-3 md:px-5 py-1.5 md:py-2 rounded-full font-black text-xs flex items-center gap-2 shadow-xl border border-gold-300 shrink-0"
          >
            <span>📱</span> [실제 방문자 화면 미리보기] 모드
          </div>

          {/* Exact Visitor Popup Simulation */}
          <div className="w-[92%] max-w-[440px] max-h-[80vh] md:max-h-[88vh] overflow-y-auto rounded-[20px] relative animate-scale-in">
            <button
              type="button"
              onClick={() => setShowPopupLivePreview(false)}
              className="absolute top-3 right-3 z-30 w-8 h-8 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center font-bold text-sm transition cursor-pointer"
              aria-label="미리보기 닫기"
            >
              ✕
            </button>
            <WelcomePopupCard
              popup={popupDraft}
              isPreview={true}
              onClose={() => setShowPopupLivePreview(false)}
              onQuoteAction={() => {
                const link = (popupDraft.link || '').trim();
                void appAlert(
                  link
                    ? `[링크 이동 테스트]\n${link} 로 이동합니다.`
                    : '[견적 문의 이동 테스트]\n"여행 만들기" 맞춤 견적 섹션으로 이동합니다.'
                );
              }}
            />
          </div>
        </div>
      )}

      {/* 5-2. Recommended Discount Popup Live Preview Modal */}
      <RecommendedDiscountModal
        isOpen={showDiscountPopupLivePreview}
        data={recommendedDiscountPopup}
        onClose={() => setShowDiscountPopupLivePreview(false)}
        onHideToday={() => {
          setShowDiscountPopupLivePreview(false);
          showToast('※ 미리보기 모드에서는 오늘 하루 보지 않기가 저장되지 않습니다.');
        }}
        isPreview={true}
      />

      {/* 5-2b. Product Rich Text Registration / Editor Modal */}
      {productEditorModal && (
        <AdminProductEditorModal
          isOpen={Boolean(productEditorModal)}
          mode={productEditorModal.mode}
          initialProduct={productEditorModal.product}
          onSave={handleSaveProductFromModal}
          onClose={() => setProductEditorModal(null)}
          onOpenImagePicker={(currentUrl, onSelect) =>
            setImagePickerTarget({
              label: '상품 대표 이미지 선택',
              currentUrl,
              onSelect,
            })
          }
        />
      )}

      {/* 5-3. Verified Preset Image Picker Modal */}
      {imagePickerTarget && (
        <div
          className="fixed inset-0 z-[10002] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fade-in"
        >
          <div
            className="bg-white w-full max-w-3xl max-h-[88vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-gray-200 animate-scale-in"
          >
            <div className="bg-deepgreen text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h4 className="font-bold text-base sm:text-lg">🎨 {imagePickerTarget.label}</h4>
                <p className="text-[11px] text-emerald-200">검증된 고화질 여행·골프 사진을 클릭하면 즉시 적용됩니다.</p>
              </div>
              <button
                type="button"
                onClick={() => setImagePickerTarget(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex flex-wrap gap-1.5">
              {['전체', '골프', '호치민', '붕따우', '무이네', '달랏', '호텔·리조트', '관광·미식'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setImagePickerCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    imagePickerCategory === cat
                      ? 'bg-deepgreen text-white shadow-xs'
                      : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="p-5 overflow-y-auto flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {VERIFIED_IMAGE_PRESETS.filter(p => imagePickerCategory === '전체' || p.category === imagePickerCategory).map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    imagePickerTarget.onSelect(withImageVersion(preset.url));
                    setImagePickerTarget(null);
                  }}
                  className="text-left bg-white rounded-2xl border border-gray-200 hover:border-deepgreen hover:shadow-md overflow-hidden transition group cursor-pointer"
                >
                  <div className="aspect-video bg-gray-100 overflow-hidden">
                    <img
                      src={getFreshImageUrl(preset.url)}
                      alt={preset.label}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  </div>
                  <div className="p-2">
                    <span className="text-[10px] font-bold text-deepgreen block">{preset.category}</span>
                    <p className="text-xs font-bold text-gray-800 truncate">{preset.label}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[10001] bg-gray-900/95 backdrop-blur-md text-white px-5 py-3 rounded-2xl shadow-2xl border border-white/20 flex items-center gap-3 animate-fade-in-up">
          <span className="text-sm font-black">{toastMessage}</span>
          <button 
            type="button" 
            onClick={() => setToastMessage(null)}
            className="text-white/60 hover:text-white text-xs font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
