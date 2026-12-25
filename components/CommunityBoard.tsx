import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Lock, Pencil, Trash2, Image as ImageIcon, Camera } from 'lucide-react';
import {
  CommunityPost,
  User,
  Comment,
  PostContentBlock,
  PhotoSectionLayoutType,
} from '../types';
import { uploadFile } from '../services/uploadService';
import {
  supabaseService,
  hashPasswordSha256,
  verifyPasswordHash,
} from '../services/supabaseService';
import {
  compressAndUploadBlogImages,
  MAX_BLOG_IMAGES,
} from '../utils/imageCompressor';
import BackButton from './BackButton';
import PhotoSectionBlockEditor, {
  createDefaultPhotoSectionBlock,
} from './PhotoSectionBlockEditor';
import PhotoSectionBlockView from './PhotoSectionBlockView';
import PhotoSectionTemplatePicker from './PhotoSectionTemplatePicker';
import { getFreshImageUrl, withImageVersion } from '../utils/imageUtils';
import {
  getBrokenImageRescueUrl,
  getPostImageCandidates,
  getPostPhotoCount,
  getPostSnippetText,
  getPostThumbnailFallbackChain,
  preserveOriginalImageUrl,
  stripHtmlImgTags,
} from '../utils/postImageUtils';
import { VERIFIED_IMAGE_PRESETS } from '../constants';
import { appAlert, appConfirm } from '../services/dialogService';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { trackVisitorAction } from '../utils/analyticsTracker';

interface Props {
  posts: CommunityPost[];
  user: User | null;
  onUpdatePosts: (posts: CommunityPost[]) => void;
  onReqLogin: () => void;
  onBack?: () => void;
  heroImage?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  onUpdateHeroImage?: (url: string) => void;
  onInquireFromPost?: (post: CommunityPost) => void;
  autoOpenWriteForm?: boolean;
  onConsumedAutoOpenWrite?: () => void;
}

const DEFAULT_COMMUNITY_HERO =
  'https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=1600&q=80';

const createBlockId = (prefix: 'text' | 'image') =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const createInitialTextBlocks = (initialText = ''): PostContentBlock[] => [
  { id: createBlockId('text'), type: 'text', text: initialText },
];

const postToEditableBlocks = (post?: CommunityPost | null): PostContentBlock[] => {
  if (!post || typeof post !== 'object') return createInitialTextBlocks('');
  if (Array.isArray(post.contentBlocks) && post.contentBlocks.length > 0) {
    const cloned = post.contentBlocks
      .filter((b): b is PostContentBlock => Boolean(b && typeof b === 'object'))
      .map((b) =>
        b.type === 'photoSection'
          ? {
              ...b,
              slots: Array.isArray(b.slots) ? b.slots.map((s) => ({ ...s })) : [],
            }
          : { ...b }
      );
    if (cloned.length === 0) return createInitialTextBlocks('');
    if (cloned[cloned.length - 1]?.type !== 'text') {
      cloned.push({ id: createBlockId('text'), type: 'text', text: '' });
    }
    return cloned;
  }
  const blocks: PostContentBlock[] = [];
  const legacyImgs = getPostImageCandidates(post) || [];
  legacyImgs.forEach((url) => {
    if (url) blocks.push({ id: createBlockId('image'), type: 'image', url });
  });
  blocks.push({
    id: createBlockId('text'),
    type: 'text',
    text: stripHtmlImgTags(post.content) || '',
  });
  return blocks;
};

const mergeAdjacentTextBlocks = (blocks: PostContentBlock[]): PostContentBlock[] => {
  const safeBlocks = Array.isArray(blocks)
    ? blocks.filter((b): b is PostContentBlock => Boolean(b && typeof b === 'object'))
    : [];
  const result: PostContentBlock[] = [];
  for (const block of safeBlocks) {
    if (
      block.type === 'text' &&
      result.length > 0 &&
      result[result.length - 1]?.type === 'text'
    ) {
      const prev = result[result.length - 1];
      const prevText = typeof prev.text === 'string' ? prev.text : '';
      const currText = typeof block.text === 'string' ? block.text : '';
      const combined = [prevText, currText]
        .filter((part, idx) => idx === 0 || part.length > 0)
        .join(prevText && currText ? '\n' : '');
      result[result.length - 1] = { ...prev, text: combined };
    } else {
      result.push(block);
    }
  }
  if (result.length === 0) {
    return createInitialTextBlocks('');
  }
  if (result[result.length - 1]?.type !== 'text') {
    result.push({ id: createBlockId('text'), type: 'text', text: '' });
  }
  return result;
};

const insertBlocksAtCursor = (
  blocks: PostContentBlock[],
  insertedBlocks: PostContentBlock[],
  cursor: { blockId: string; start: number; end: number } | null
): { nextBlocks: PostContentBlock[]; focusBlockId: string } => {
  if (insertedBlocks.length === 0) {
    const fallbackText =
      [...blocks].reverse().find((b) => b.type === 'text')?.id || '';
    return { nextBlocks: blocks, focusBlockId: fallbackText };
  }

  let targetIdx = cursor
    ? blocks.findIndex((b) => b.id === cursor.blockId && b.type === 'text')
    : -1;
  if (targetIdx < 0) {
    for (let i = blocks.length - 1; i >= 0; i--) {
      if (blocks[i].type === 'text') {
        targetIdx = i;
        break;
      }
    }
  }

  if (targetIdx < 0) {
    const trailingId = createBlockId('text');
    return {
      nextBlocks: [
        ...blocks,
        ...insertedBlocks,
        { id: trailingId, type: 'text', text: '' },
      ],
      focusBlockId: trailingId,
    };
  }

  const targetBlock = blocks[targetIdx];
  const fullText = targetBlock.text || '';
  const start =
    cursor && cursor.blockId === targetBlock.id
      ? Math.max(0, Math.min(cursor.start, fullText.length))
      : fullText.length;
  const end =
    cursor && cursor.blockId === targetBlock.id
      ? Math.max(start, Math.min(cursor.end, fullText.length))
      : start;

  const beforeText = fullText.slice(0, start);
  const afterText = fullText.slice(end);
  const afterBlockId = createBlockId('text');

  const replacement: PostContentBlock[] = [];
  if (beforeText.length > 0 || targetIdx === 0) {
    replacement.push({
      id: targetBlock.id,
      type: 'text',
      text: beforeText,
    });
  }
  replacement.push(...insertedBlocks);
  replacement.push({
    id: afterBlockId,
    type: 'text',
    text: afterText,
  });

  const nextBlocks = [
    ...blocks.slice(0, targetIdx),
    ...replacement,
    ...blocks.slice(targetIdx + 1),
  ];

  return { nextBlocks, focusBlockId: afterBlockId };
};

const insertImagesIntoBlocks = (
  blocks: PostContentBlock[],
  imageUrls: string[],
  cursor: { blockId: string; start: number; end: number } | null
): { nextBlocks: PostContentBlock[]; focusBlockId: string } => {
  const imageBlocks: PostContentBlock[] = imageUrls.map((url) => ({
    id: createBlockId('image'),
    type: 'image',
    url,
  }));
  return insertBlocksAtCursor(blocks, imageBlocks, cursor);
};

const countBlockImages = (blocks: PostContentBlock[]): number => {
  let total = 0;
  for (const b of blocks) {
    if (!b) continue;
    if (b.type === 'image' && typeof b.url === 'string' && b.url.trim()) {
      total += 1;
    } else if (b.type === 'photoSection' && Array.isArray(b.slots)) {
      for (const s of b.slots) {
        if (typeof s?.url === 'string' && s.url.trim()) total += 1;
      }
    }
  }
  return total;
};

const isPhotoSectionPopulated = (b: PostContentBlock): boolean => {
  if (b.type !== 'photoSection') return false;
  if (typeof b.sectionTitle === 'string' && b.sectionTitle.trim().length > 0) return true;
  if (typeof b.description === 'string' && b.description.trim().length > 0) return true;
  if (Array.isArray(b.slots)) {
    return b.slots.some(
      (s) =>
        (typeof s?.url === 'string' && s.url.trim().length > 0) ||
        (typeof s?.subtitle === 'string' && s.subtitle.trim().length > 0) ||
        (typeof s?.description === 'string' && s.description.trim().length > 0)
    );
  }
  return false;
};

const serializeBlocksToPostFields = (blocks: PostContentBlock[]) => {
  const safeBlocks = Array.isArray(blocks)
    ? blocks.filter((b): b is PostContentBlock => Boolean(b && typeof b === 'object'))
    : [];
  const cleanedBlocks = safeBlocks.filter((b) => {
    if (b.type === 'image') return typeof b.url === 'string' && Boolean(b.url.trim());
    if (b.type === 'photoSection') return isPhotoSectionPopulated(b);
    return typeof b.text === 'string' && b.text.trim().length > 0;
  });

  const images: string[] = [];
  for (const b of cleanedBlocks) {
    if (b.type === 'image' && typeof b.url === 'string' && b.url.trim()) {
      images.push(b.url.trim());
    } else if (b.type === 'photoSection' && Array.isArray(b.slots)) {
      for (const s of b.slots) {
        if (typeof s?.url === 'string' && s.url.trim()) {
          images.push(s.url.trim());
        }
      }
    }
  }

  const textParts: string[] = [];
  for (const b of cleanedBlocks) {
    if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
      textParts.push(b.text.trim());
    } else if (b.type === 'photoSection') {
      if (typeof b.sectionTitle === 'string' && b.sectionTitle.trim()) {
        textParts.push(b.sectionTitle.trim());
      }
      if (typeof b.description === 'string' && b.description.trim()) {
        textParts.push(b.description.trim());
      }
      if (Array.isArray(b.slots)) {
        for (const s of b.slots) {
          if (typeof s?.subtitle === 'string' && s.subtitle.trim()) {
            textParts.push(s.subtitle.trim());
          }
          if (typeof s?.description === 'string' && s.description.trim()) {
            textParts.push(s.description.trim());
          }
        }
      }
    }
  }

  const content = textParts.join('\n\n');
  const coverImage = images[0] || '';
  return {
    cleanedBlocks,
    images,
    content,
    coverImage,
  };
};

const CommunityBoard: React.FC<Props> = ({
  posts,
  user,
  onUpdatePosts,
  onReqLogin,
  onBack,
  heroImage,
  heroTitle,
  heroSubtitle,
  onUpdateHeroImage,
  onInquireFromPost,
  autoOpenWriteForm = false,
  onConsumedAutoOpenWrite,
}) => {
  const isAdmin = user?.role === 'admin';
  const [isAdding, setIsAdding] = useState(false);

  // New Post State (Naver-Blog-Style Block Editor)
  const [newPostAuthor, setNewPostAuthor] = useState(
    user?.nickname || user?.username || ''
  );
  const [newPostPin, setNewPostPin] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostRegion, setNewPostRegion] = useState('호치민');
  const [newPostTheme, setNewPostTheme] = useState('골프 여행');
  const [newPostBlocks, setNewPostBlocks] = useState<PostContentBlock[]>(() =>
    createInitialTextBlocks('')
  );
  const [isPrivate, setIsPrivate] = useState(false);
  const [postPassword, setPostPassword] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Cursor & Auto-Resize Refs for Write Form
  const writeFormRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const newCursorRef = useRef<{ blockId: string; start: number; end: number } | null>(
    null
  );
  const newTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  // Edit Form Block Editor & Refs
  const [editBlocks, setEditBlocks] = useState<PostContentBlock[]>([]);
  const editFileInputRef = useRef<HTMLInputElement>(null);
  const editCursorRef = useRef<{ blockId: string; start: number; end: number } | null>(
    null
  );
  const editTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const heroFileInputRef = useRef<HTMLInputElement>(null);

  // Detail & Edit Modal State
  const [viewingPost, setViewingPost] = useState<CommunityPost | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<CommunityPost | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPasswordPrompt, setShowPasswordPrompt] = useState<string | null>(null);
  const [pinActionModal, setPinActionModal] = useState<{
    action: 'edit' | 'delete';
    post: CommunityPost;
  } | null>(null);
  const [pinVerifyInput, setPinVerifyInput] = useState('');
  const [adminReplyInput, setAdminReplyInput] = useState('');
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [brokenBlockImages, setBrokenBlockImages] = useState<Record<string, boolean>>({});
  const [rescuedBlockUrls, setRescuedBlockUrls] = useState<Record<string, string>>({});
  const [viewCoverCandidateIdx, setViewCoverCandidateIdx] = useState(0);
  const [showEditPresetPicker, setShowEditPresetPicker] = useState(false);
  const [heroImageBroken, setHeroImageBroken] = useState(false);
  const [showHeroEditor, setShowHeroEditor] = useState(false);
  const [heroUrlDraft, setHeroUrlDraft] = useState(heroImage || DEFAULT_COMMUNITY_HERO);
  const [isUploadingHero, setIsUploadingHero] = useState(false);

  // Category Filter & Card Image Fallback State
  const FILTER_TABS = [
    '전체',
    '호치민',
    '붕따우',
    '무이네',
    '달랏',
    '골프 여행',
    '자유 여행',
    '단체 여행',
  ] as const;
  const [selectedFilter, setSelectedFilter] = useState<string>('전체');
  const [candidateIdxByPost, setCandidateIdxByPost] = useState<Record<string, number>>(
    {}
  );

  useBodyScrollLock(
    Boolean(viewingPost || showPasswordPrompt || pinActionModal)
  );

  // Sync logged-in nickname into author input when opening write form
  useEffect(() => {
    if (user && !newPostAuthor) {
      setNewPostAuthor(user.nickname || user.username || '');
    }
  }, [user, newPostAuthor]);

  // Handle autoOpenWriteForm triggered from HomeFeaturedReviews "[✍️ 후기 쓰기]"
  useEffect(() => {
    if (!autoOpenWriteForm) return;
    setIsAdding(true);
    onConsumedAutoOpenWrite?.();
    const timer = window.setTimeout(() => {
      writeFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [autoOpenWriteForm, onConsumedAutoOpenWrite]);

  const safePosts = useMemo(
    () =>
      Array.isArray(posts)
        ? posts.filter((p): p is CommunityPost => Boolean(p && typeof p === 'object'))
        : [],
    [posts]
  );

  const activePosts = useMemo(
    () => safePosts.filter((p) => !p.isDeleted),
    [safePosts]
  );

  const filteredPosts = useMemo(() => {
    if (selectedFilter === '전체') return activePosts;
    return activePosts.filter(
      (post) => post?.region === selectedFilter || post?.theme === selectedFilter
    );
  }, [activePosts, selectedFilter]);

  const newPostImageCount = useMemo(
    () => countBlockImages(newPostBlocks),
    [newPostBlocks]
  );

  const editImageCount = useMemo(
    () => countBlockImages(editBlocks),
    [editBlocks]
  );

  // Auto-resize textareas cleanly whenever blocks change
  const autoResizeTextarea = (el: HTMLTextAreaElement | null, minHeight: number) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(minHeight, el.scrollHeight)}px`;
  };

  useEffect(() => {
    if (!isAdding) return;
    newPostBlocks.forEach((b, idx) => {
      if (b.type === 'text') {
        autoResizeTextarea(newTextareaRefs.current[b.id] || null, idx === 0 ? 120 : 76);
      }
    });
  }, [newPostBlocks, isAdding]);

  useEffect(() => {
    if (!isEditing) return;
    editBlocks.forEach((b, idx) => {
      if (b.type === 'text') {
        autoResizeTextarea(editTextareaRefs.current[b.id] || null, idx === 0 ? 110 : 76);
      }
    });
  }, [editBlocks, isEditing]);

  // Listen for mobile bottom nav "뒤로가기" event
  useEffect(() => {
    const handleSubViewBack = (e: any) => {
      if (pinActionModal) {
        setPinActionModal(null);
        e?.detail?.handled?.();
        return;
      }
      if (isEditing) {
        setIsEditing(false);
        e?.detail?.handled?.();
        return;
      }
      if (viewingPost) {
        setViewingPost(null);
        e?.detail?.handled?.();
        return;
      }
      if (isAdding) {
        setIsAdding(false);
        e?.detail?.handled?.();
        return;
      }
      if (showPasswordPrompt) {
        setShowPasswordPrompt(null);
        e?.detail?.handled?.();
        return;
      }
    };

    window.addEventListener('mango_subview_back', handleSubViewBack as EventListener);
    return () => {
      window.removeEventListener('mango_subview_back', handleSubViewBack as EventListener);
    };
  }, [isEditing, viewingPost, isAdding, showPasswordPrompt, pinActionModal]);

  const syncCursor = (
    cursorRef: React.MutableRefObject<{ blockId: string; start: number; end: number } | null>,
    blockId: string,
    target: HTMLTextAreaElement
  ) => {
    cursorRef.current = {
      blockId,
      start: target.selectionStart ?? target.value.length,
      end: target.selectionEnd ?? target.value.length,
    };
  };

  // Handle Multi-Image Compression & Cursor-Exact Insertion in New Post
  const handleInsertNewImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (newPostImageCount >= MAX_BLOG_IMAGES) {
      await appAlert(`사진은 최대 ${MAX_BLOG_IMAGES}장까지 본문에 삽입할 수 있습니다.`);
      e.target.value = '';
      return;
    }

    setIsUploading(true);
    try {
      const { uploadedUrls, rejectedCount, failedCount } =
        await compressAndUploadBlogImages(files, newPostImageCount, MAX_BLOG_IMAGES);

      if (uploadedUrls.length > 0) {
        const versioned = uploadedUrls.map((u) => withImageVersion(u));
        const { nextBlocks, focusBlockId } = insertImagesIntoBlocks(
          newPostBlocks,
          versioned,
          newCursorRef.current
        );
        setNewPostBlocks(nextBlocks);
        newCursorRef.current = { blockId: focusBlockId, start: 0, end: 0 };

        window.requestAnimationFrame(() => {
          const nextEl = newTextareaRefs.current[focusBlockId];
          if (nextEl) {
            nextEl.focus();
            nextEl.setSelectionRange(0, 0);
          }
        });
      }

      if (rejectedCount > 0) {
        await appAlert(
          `최대 ${MAX_BLOG_IMAGES}장까지만 삽입 가능하여 ${rejectedCount}장은 제외되었습니다.`
        );
      } else if (failedCount > 0 && uploadedUrls.length === 0) {
        await appAlert('이미지 압축 또는 업로드에 실패했습니다. 다시 시도해주세요.');
      }
    } catch (error) {
      await appAlert('이미지 업로드 실패: ' + error);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  // Handle Multi-Image Compression & Cursor-Exact Insertion during Edit
  const handleInsertEditImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (editImageCount >= MAX_BLOG_IMAGES) {
      await appAlert(`사진은 최대 ${MAX_BLOG_IMAGES}장까지 삽입할 수 있습니다.`);
      e.target.value = '';
      return;
    }

    setIsUploading(true);
    try {
      const { uploadedUrls, rejectedCount, failedCount } =
        await compressAndUploadBlogImages(files, editImageCount, MAX_BLOG_IMAGES);

      if (uploadedUrls.length > 0) {
        const versioned = uploadedUrls.map((u) => withImageVersion(u));
        const { nextBlocks, focusBlockId } = insertImagesIntoBlocks(
          editBlocks,
          versioned,
          editCursorRef.current
        );
        setEditBlocks(nextBlocks);
        editCursorRef.current = { blockId: focusBlockId, start: 0, end: 0 };

        window.requestAnimationFrame(() => {
          const nextEl = editTextareaRefs.current[focusBlockId];
          if (nextEl) {
            nextEl.focus();
            nextEl.setSelectionRange(0, 0);
          }
        });
      }

      if (rejectedCount > 0) {
        await appAlert(
          `최대 ${MAX_BLOG_IMAGES}장까지만 삽입 가능하여 ${rejectedCount}장은 제외되었습니다.`
        );
      } else if (failedCount > 0 && uploadedUrls.length === 0) {
        await appAlert('이미지 업로드 실패');
      }
    } catch (error) {
      await appAlert('이미지 업로드 실패: ' + error);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  // Handle Hero Banner Image Upload for Admin
  const handleHeroBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onUpdateHeroImage) {
      setIsUploadingHero(true);
      try {
        const downloadUrl = withImageVersion(await uploadFile(file, 'community_images'));
        setHeroUrlDraft(downloadUrl);
        setHeroImageBroken(false);
        onUpdateHeroImage(downloadUrl);
        setShowHeroEditor(false);
      } catch (error) {
        await appAlert('배너 이미지 업로드 실패: ' + error);
      } finally {
        setIsUploadingHero(false);
      }
    }
    e.target.value = '';
  };

  const handleRemoveNewBlockImage = (blockId: string) => {
    setNewPostBlocks((prev) =>
      mergeAdjacentTextBlocks(prev.filter((b) => b.id !== blockId))
    );
  };

  const handleRemoveEditBlockImage = (blockId: string) => {
    setEditBlocks((prev) =>
      mergeAdjacentTextBlocks(prev.filter((b) => b.id !== blockId))
    );
  };

  const handleInsertNewPhotoSection = (layout: PhotoSectionLayoutType) => {
    const sectionBlock = createDefaultPhotoSectionBlock(layout);
    const { nextBlocks, focusBlockId } = insertBlocksAtCursor(
      newPostBlocks,
      [sectionBlock],
      newCursorRef.current
    );
    setNewPostBlocks(nextBlocks);
    newCursorRef.current = { blockId: focusBlockId, start: 0, end: 0 };
  };

  const handleInsertEditPhotoSection = (layout: PhotoSectionLayoutType) => {
    const sectionBlock = createDefaultPhotoSectionBlock(layout);
    const { nextBlocks, focusBlockId } = insertBlocksAtCursor(
      editBlocks,
      [sectionBlock],
      editCursorRef.current
    );
    setEditBlocks(nextBlocks);
    editCursorRef.current = { blockId: focusBlockId, start: 0, end: 0 };
  };

  const resetNewPostForm = () => {
    const initial = createInitialTextBlocks('');
    setNewPostTitle('');
    setNewPostBlocks(initial);
    setNewPostRegion('호치민');
    setNewPostTheme('골프 여행');
    setNewPostAuthor(user?.nickname || user?.username || '');
    setNewPostPin('');
    setIsPrivate(false);
    setPostPassword('');
    newCursorRef.current = { blockId: initial[0].id, start: 0, end: 0 };
    setIsAdding(false);
  };

  const handleAddPost = async () => {
    const finalAuthor =
      newPostAuthor.trim() || user?.nickname || user?.username || '';
    if (!finalAuthor) {
      await appAlert('작성자 닉네임을 입력해주세요.');
      return;
    }

    const cleanPin = newPostPin.trim();
    if (!user && !/^\d{4}$/.test(cleanPin)) {
      await appAlert('추후 수정·삭제를 위한 숫자 4자리 비밀번호를 입력해주세요.');
      return;
    }
    if (cleanPin && !/^\d{4}$/.test(cleanPin)) {
      await appAlert('비밀번호는 숫자 4자리로 입력해주세요.');
      return;
    }

    if (!newPostTitle.trim()) {
      await appAlert('제목을 입력해주세요.');
      return;
    }

    const { cleanedBlocks, images, content, coverImage } =
      serializeBlocksToPostFields(newPostBlocks);

    if (cleanedBlocks.length === 0) {
      await appAlert('본문 내용이나 사진을 1개 이상 작성해주세요.');
      return;
    }

    if (isPrivate && !postPassword.trim()) {
      await appAlert('비공개 글은 열람 비밀번호가 필요합니다.');
      return;
    }

    let passwordHash: string | undefined;
    if (cleanPin) {
      passwordHash = await hashPasswordSha256(cleanPin);
    }

    let privatePasswordHash: string | undefined;
    if (isPrivate && postPassword.trim()) {
      privatePasswordHash = await hashPasswordSha256(postPassword.trim());
    }

    const newPost: CommunityPost = {
      id: Date.now().toString(),
      title: newPostTitle.trim(),
      content: content || (images.length > 0 ? '사진 후기' : ''),
      contentBlocks: cleanedBlocks,
      author: finalAuthor,
      date: new Date().toISOString().split('T')[0],
      region: newPostRegion,
      theme: newPostTheme,
      image: coverImage,
      imageUrl: coverImage,
      images,
      comments: [],
      views: 0,
      likes: 0,
      isPrivate,
      password: isPrivate ? undefined : undefined,
      passwordHash: passwordHash || privatePasswordHash,
    };

    const nextPosts = [newPost, ...safePosts];
    onUpdatePosts(nextPosts);
    void supabaseService.upsertPost(newPost);
    resetNewPostForm();
  };

  const handlePostClick = async (post: CommunityPost) => {
    if (!post || typeof post !== 'object') return;
    const isLoggedInAuthor = Boolean(
      user && (post.author === user.nickname || post.author === user.username)
    );
    if (post.isPrivate && !isAdmin && !isLoggedInAuthor) {
      setShowPasswordPrompt(post.id);
      return;
    }

    openPost(post);
  };

  const openPost = (post: CommunityPost, startInEditMode = false) => {
    if (!post || typeof post !== 'object') return;
    const updatedPost = { ...post, views: (post.views ?? 0) + 1 };
    const updatedPosts = safePosts.map((p) => (p.id === post.id ? updatedPost : p));
    onUpdatePosts(updatedPosts);
    setViewingPost(updatedPost);
    setBrokenBlockImages({});
    setRescuedBlockUrls({});
    setViewCoverCandidateIdx(0);
    setShowEditPresetPicker(false);
    if (startInEditMode) {
      setEditForm({ ...updatedPost });
      setEditBlocks(postToEditableBlocks(updatedPost));
      setIsEditing(true);
    } else {
      setIsEditing(false);
      setEditForm(null);
      setEditBlocks([]);
    }
    setAdminReplyInput(typeof post.adminReply === 'string' ? post.adminReply : '');
    setShowPasswordPrompt(null);
    setPasswordInput('');
  };

  const handlePasswordSubmit = async () => {
    const post = safePosts.find((p) => p.id === showPasswordPrompt);
    if (!post) return;
    const matchesLegacy = Boolean(post.password && post.password === passwordInput);
    const matchesHash = post.passwordHash
      ? await verifyPasswordHash(passwordInput, post.passwordHash)
      : false;
    if (matchesLegacy || matchesHash) {
      openPost(post);
    } else {
      await appAlert('비밀번호가 일치하지 않습니다.');
    }
  };

  const handleSaveAdminReply = async () => {
    if (!viewingPost || !isAdmin) return;
    const updatedPost = { ...viewingPost, adminReply: adminReplyInput };
    setViewingPost(updatedPost);
    onUpdatePosts(safePosts.map((p) => (p.id === updatedPost.id ? updatedPost : p)));
    void supabaseService.upsertPost(updatedPost);
    await appAlert('답변이 저장되었습니다.');
  };

  const isLoggedInOwnerOf = (post?: CommunityPost | null): boolean => {
    if (!user || !post || typeof post !== 'object') return false;
    return post.author === user.nickname || post.author === user.username;
  };

  const canModifyPost = (post?: CommunityPost | null): boolean =>
    Boolean(post && typeof post === 'object' && (isAdmin || isLoggedInOwnerOf(post) || post.passwordHash));

  const executeDeletePost = async (targetPost: CommunityPost) => {
    if (!targetPost || typeof targetPost !== 'object') return;
    const nextPosts = safePosts.filter((p) => p.id !== targetPost.id);
    onUpdatePosts(nextPosts);
    void supabaseService.deletePost(targetPost);
    if (viewingPost?.id === targetPost.id) {
      setViewingPost(null);
      setIsEditing(false);
    }
  };

  const handleDeleteRequest = async (targetPost: CommunityPost) => {
    if (!targetPost || typeof targetPost !== 'object') return;
    if (isAdmin || isLoggedInOwnerOf(targetPost)) {
      if (await appConfirm('정말 게시글을 삭제하시겠습니까?')) {
        await executeDeletePost(targetPost);
      }
      return;
    }
    if (targetPost.passwordHash) {
      setPinVerifyInput('');
      setPinActionModal({ action: 'delete', post: targetPost });
    }
  };

  const handleStartEditRequest = () => {
    if (!viewingPost) return;
    if (isAdmin || isLoggedInOwnerOf(viewingPost)) {
      setEditForm({ ...viewingPost });
      setEditBlocks(postToEditableBlocks(viewingPost));
      setShowEditPresetPicker(false);
      setIsEditing(true);
      return;
    }
    if (viewingPost.passwordHash) {
      setPinVerifyInput('');
      setPinActionModal({ action: 'edit', post: viewingPost });
    }
  };

  const handleVerifyPinAction = async () => {
    if (!pinActionModal) return;
    const { action, post } = pinActionModal;
    const ok = await verifyPasswordHash(pinVerifyInput.trim(), post?.passwordHash);
    if (!ok) {
      await appAlert('비밀번호가 일치하지 않습니다.');
      return;
    }
    setPinActionModal(null);
    setPinVerifyInput('');
    if (action === 'edit') {
      setEditForm({ ...post });
      setEditBlocks(postToEditableBlocks(post));
      setShowEditPresetPicker(false);
      setIsEditing(true);
    } else {
      await executeDeletePost(post);
    }
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditForm(null);
    setEditBlocks([]);
    setShowEditPresetPicker(false);
  };

  const saveEdit = async () => {
    if (!editForm || !viewingPost) return;
    const trimmedTitle = typeof editForm.title === 'string' ? editForm.title.trim() : '';
    if (!trimmedTitle) {
      await appAlert('제목은 필수입니다.');
      return;
    }

    const { cleanedBlocks, images, content, coverImage } =
      serializeBlocksToPostFields(editBlocks);
    if (cleanedBlocks.length === 0) {
      await appAlert('본문 내용이나 사진을 1개 이상 작성해주세요.');
      return;
    }

    const updatedPost: CommunityPost = {
      ...editForm,
      title: trimmedTitle,
      content: content || (images.length > 0 ? '사진 후기' : ''),
      contentBlocks: cleanedBlocks,
      images,
      image: coverImage,
      imageUrl: coverImage,
    };

    const updatedPosts = safePosts.map((p) =>
      p.id === updatedPost.id ? updatedPost : p
    );
    onUpdatePosts(updatedPosts);
    void supabaseService.upsertPost(updatedPost);

    setViewingPost(updatedPost);
    setBrokenBlockImages({});
    setIsEditing(false);
    setEditForm(null);
    setEditBlocks([]);
    setShowEditPresetPicker(false);
  };

  const handleAddComment = async () => {
    if (!user) {
      if (await appConfirm('로그인이 필요한 서비스입니다. 로그인 하시겠습니까?')) {
        onReqLogin();
      }
      return;
    }
    if (!commentInput.trim() || !viewingPost) return;

    const newComment: Comment = {
      id: Date.now().toString(),
      author: user.nickname || user.username,
      content: commentInput,
      date: new Date().toISOString().split('T')[0],
      isAdmin,
    };

    const existingComments = Array.isArray(viewingPost.comments) ? viewingPost.comments : [];
    const updatedPost = {
      ...viewingPost,
      comments: [...existingComments, newComment],
    };

    setViewingPost(updatedPost);
    onUpdatePosts(safePosts.map((p) => (p.id === updatedPost.id ? updatedPost : p)));
    void supabaseService.upsertPost(updatedPost);
    setCommentInput('');
  };

  const handleToggleLike = (post: CommunityPost) => {
    if (!post || typeof post !== 'object') return;
    const postId = String(post.id ?? '');
    const alreadyLiked = Boolean(likedPostIds?.[postId]);
    const currentLikes = post.likes ?? 0;
    const nextLikes = alreadyLiked ? Math.max(0, currentLikes - 1) : currentLikes + 1;
    const updatedPost = { ...post, likes: nextLikes };
    setLikedPostIds((prev) => ({ ...prev, [postId]: !alreadyLiked }));
    setViewingPost(updatedPost);
    onUpdatePosts(safePosts.map((p) => (p.id === post.id ? updatedPost : p)));
    void supabaseService.upsertPost(updatedPost);
  };

  // Helper to get index among images only (to mark 1st photo as cover)
  const getImageOrderIndex = (blocks: PostContentBlock[], blockId: string): number => {
    let idx = 0;
    for (const b of blocks) {
      if (b.type === 'image' && b.url) {
        if (b.id === blockId) return idx;
        idx += 1;
      }
    }
    return -1;
  };

  return (
    <div className="bg-[#F2F2F7] text-[#3A3A3C] font-sans">
      {/* Compact Hero */}
      {onBack ? (
        <div className="w-full bg-[#F2F2F7] pb-2 md:pb-3">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-0 md:pt-3">
            <section
              className="relative h-[220px] md:h-[240px] lg:h-[260px] flex items-center justify-center overflow-hidden bg-black rounded-none md:rounded-[20px] shadow-none md:shadow-sm"
              style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
            >
              <div
                className="absolute inset-0 z-0 bg-cover bg-center"
                style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
              >
                <img
                  src={getFreshImageUrl(heroImage || DEFAULT_COMMUNITY_HERO)}
                  alt="Community Hero"
                  onLoad={() => setHeroImageBroken(false)}
                  onError={() => setHeroImageBroken(true)}
                  className="w-full h-full object-cover object-center opacity-60"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/25"></div>
              </div>

              {isAdmin && onUpdateHeroImage && (
                <button
                  type="button"
                  onClick={() => {
                    setHeroUrlDraft(heroImage || DEFAULT_COMMUNITY_HERO);
                    setShowHeroEditor((prev) => !prev);
                  }}
                  className={`absolute top-3 right-3 sm:top-4 sm:right-4 z-50 px-3 py-1.5 rounded-xl text-[11px] font-bold shadow-lg transition cursor-pointer flex items-center gap-1.5 backdrop-blur-md border ${
                    heroImageBroken
                      ? 'bg-red-600/95 text-white border-red-300'
                      : 'bg-black/65 hover:bg-[#0A7E54] text-white border-white/25'
                  }`}
                >
                  <span>{heroImageBroken ? '⚠️' : '🖼️'}</span>
                  <span>{heroImageBroken ? '배너 깨짐 · 수정' : '배너 사진 수정'}</span>
                </button>
              )}

              <div className="relative z-10 text-center px-4">
                <h1 className="text-xl xs:text-2xl sm:text-3xl md:text-4xl font-bold text-white drop-shadow mb-0.5 sm:mb-1 uppercase tracking-tight break-keep">
                  {heroTitle || '커뮤니티 & 여행 후기'}
                </h1>
                <p className="text-[10px] xs:text-[11px] md:text-sm font-semibold tracking-[0.2em] text-emerald-300 uppercase break-keep">
                  {heroSubtitle || 'MEMBER STORIES & REVIEWS'}
                </p>
              </div>
            </section>

            {/* Admin Inline Banner Photo Editor */}
            {isAdmin && onUpdateHeroImage && showHeroEditor && (
              <div className="mt-2.5 bg-white p-3.5 sm:p-4 rounded-2xl shadow-lg border border-emerald-200 space-y-3 animate-fade-in-up">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold text-[#0A7E54]">
                    🖼️ 커뮤니티 상단 배너 사진 변경
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowHeroEditor(false)}
                    className="text-xs text-gray-500 hover:text-gray-800 font-bold px-2 py-1"
                  >
                    닫기 ✕
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={heroUrlDraft}
                    onChange={(e) => setHeroUrlDraft(e.target.value)}
                    placeholder="배너 이미지 URL을 입력하거나 파일을 업로드하세요"
                    className="flex-1 border border-gray-300 rounded-xl px-3 py-2 text-xs outline-none focus:border-[#0A7E54]"
                  />
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => heroFileInputRef.current?.click()}
                      disabled={isUploadingHero}
                      className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      {isUploadingHero ? '업로드 중...' : '📁 파일 선택'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!heroUrlDraft.trim()) return;
                        setHeroImageBroken(false);
                        onUpdateHeroImage(withImageVersion(heroUrlDraft.trim()));
                        setShowHeroEditor(false);
                      }}
                      className="px-4 py-2 bg-[#0A7E54] hover:bg-[#086945] text-white rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      적용 저장
                    </button>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    ref={heroFileInputRef}
                    onChange={handleHeroBannerUpload}
                    className="hidden"
                  />
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {VERIFIED_IMAGE_PRESETS.slice(0, 8).map((preset, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        const versioned = withImageVersion(preset.url);
                        setHeroUrlDraft(versioned);
                        setHeroImageBroken(false);
                        onUpdateHeroImage(versioned);
                        setShowHeroEditor(false);
                      }}
                      className="shrink-0 w-24 text-left group cursor-pointer"
                    >
                      <div className="w-24 h-14 rounded-lg overflow-hidden border border-gray-200 group-hover:border-[#0A7E54]">
                        <img
                          src={getFreshImageUrl(preset.url)}
                          alt={preset.label}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-[10px] text-gray-600 truncate mt-1 font-medium">
                        {preset.label}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}

      <section className="pt-0 pb-0">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-2.5 md:space-y-4">
          {/* Header & Category Filter Bar */}
          <div className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex flex-row justify-between items-center gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-lg md:text-xl font-bold text-gray-900 tracking-tight truncate">
                  생생한 여행 이야기
                </h2>
                <p className="text-xs md:text-sm text-[#8E8E93] font-normal mt-0.5 break-keep">
                  실제 라운딩 사진과 여행 꿀팁을 블로그처럼 자유롭게 작성하고 공유해 보세요.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsAdding((prev) => !prev)}
                className="bg-[#0A7E54] hover:bg-[#086945] text-white px-4 sm:px-5 py-2.5 rounded-2xl font-bold transition-all duration-200 flex items-center gap-1.5 text-xs sm:text-sm shrink-0 active:scale-95 whitespace-nowrap cursor-pointer shadow-xs"
              >
                <span aria-hidden="true">✍️</span>
                <span>{isAdding ? '작성 닫기' : '새 글 작성'}</span>
              </button>
            </div>

            {/* Interactive Category Filter Tabs */}
            <div className="pt-3 border-t border-black/[0.06] flex items-center gap-2 overflow-x-auto scrollbar-hide pb-0.5">
              {FILTER_TABS.map((tab) => {
                const isActive = selectedFilter === tab;
                const count =
                  tab === '전체'
                    ? activePosts.length
                    : activePosts.filter(
                        (p) => p?.region === tab || p?.theme === tab
                      ).length;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setSelectedFilter(tab);
                      void trackVisitorAction('filter_search', `[필터/검색] 커뮤니티 · ${tab}`);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-[#0A7E54] text-white shadow-xs'
                        : 'bg-[#F2F2F7] text-[#3A3A3C] hover:bg-emerald-50 hover:text-[#0A7E54]'
                    }`}
                  >
                    <span>{tab}</span>
                    <span
                      className={`text-[10px] sm:text-[11px] tabular-nums ${
                        isActive ? 'text-emerald-100' : 'text-gray-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Naver-Blog-Style Write Post Form */}
          {isAdding && (
            <div
              ref={writeFormRef}
              className="bg-white p-5 sm:p-6 md:p-7 rounded-none md:rounded-[20px] shadow-none md:shadow-sm border-y md:border border-emerald-200/70 animate-fade-in-up scroll-mt-16"
            >
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-extrabold text-base md:text-lg text-gray-900">
                    ✍️ 생생 여행 후기 작성
                  </h3>
                  <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5">
                    글을 쓰다 원하는 위치에 사진을 바로 끼워 넣고, 사진 아래에 이어서 글을 작성할 수 있습니다.
                  </p>
                </div>
              </div>

              <div className="space-y-3.5">
                {/* Author & 4-digit PIN (Allows non-member write & later edit/delete) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      작성자 닉네임 *
                    </label>
                    <input
                      type="text"
                      value={newPostAuthor}
                      onChange={(e) => setNewPostAuthor(e.target.value)}
                      placeholder="예: 나이스샷김프로"
                      maxLength={24}
                      className="w-full border border-gray-300 px-3 py-2.5 rounded-xl focus:ring-2 focus:ring-[#0A7E54]/30 focus:border-[#0A7E54] outline-none text-xs md:text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      수정·삭제 비밀번호 (숫자 4자리) {!user ? '*' : '(선택)'}
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={newPostPin}
                      onChange={(e) =>
                        setNewPostPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder="예: 1234"
                      className="w-full border border-gray-300 px-3 py-2.5 rounded-xl focus:ring-2 focus:ring-[#0A7E54]/30 focus:border-[#0A7E54] outline-none text-xs md:text-sm bg-white tabular-nums"
                    />
                  </div>
                </div>

                {/* Region & Theme */}
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={newPostRegion}
                    onChange={(e) => setNewPostRegion(e.target.value)}
                    className="w-full border border-gray-300 px-3 py-2.5 rounded-xl focus:ring-2 focus:ring-[#0A7E54]/30 focus:border-[#0A7E54] outline-none text-xs md:text-sm bg-white font-medium"
                  >
                    <option value="호치민">호치민</option>
                    <option value="붕따우">붕따우</option>
                    <option value="무이네">무이네</option>
                    <option value="달랏">달랏</option>
                  </select>
                  <select
                    value={newPostTheme}
                    onChange={(e) => setNewPostTheme(e.target.value)}
                    className="w-full border border-gray-300 px-3 py-2.5 rounded-xl focus:ring-2 focus:ring-[#0A7E54]/30 focus:border-[#0A7E54] outline-none text-xs md:text-sm bg-white font-medium"
                  >
                    <option value="골프 여행">골프 여행</option>
                    <option value="자유 여행">자유 여행</option>
                    <option value="단체 여행">단체 여행</option>
                  </select>
                </div>

                {/* Title */}
                <input
                  className="w-full border border-gray-300 px-3.5 py-2.5 rounded-xl focus:ring-2 focus:ring-[#0A7E54]/30 focus:border-[#0A7E54] outline-none text-sm md:text-base font-bold text-gray-900"
                  placeholder="제목을 입력하세요 (예: 11월 호치민 트윈도브스 라운딩 후기)"
                  value={newPostTitle}
                  onChange={(e) => setNewPostTitle(e.target.value)}
                />

                {/* Naver-Blog-Style Editor Toolbar & Unified Canvas */}
                <div className="rounded-2xl border border-gray-300 bg-white focus-within:border-[#0A7E54] focus-within:ring-2 focus-within:ring-[#0A7E54]/20 transition">
                  {/* Sticky-like Editor Toolbar */}
                  <div className="px-3.5 py-2.5 bg-[#F5F7F6] border-b border-gray-200 rounded-t-2xl flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading || newPostImageCount >= MAX_BLOG_IMAGES}
                        className="px-3.5 py-2 bg-[#0A7E54] hover:bg-[#086945] text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition active:scale-95 disabled:opacity-50 cursor-pointer shadow-xs"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>
                          {isUploading
                            ? '고화질 압축·업로드 중...'
                            : '📷 본문 중간에 사진 추가'}
                        </span>
                      </button>
                      <PhotoSectionTemplatePicker
                        onSelectLayout={handleInsertNewPhotoSection}
                        disabled={isUploading}
                      />
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        ref={fileInputRef}
                        onChange={handleInsertNewImages}
                        className="hidden"
                      />
                    </div>

                    <span className="text-[11px] font-semibold text-gray-500 tabular-nums">
                      사진 <strong className="text-[#0A7E54]">{newPostImageCount}</strong> /{' '}
                      {MAX_BLOG_IMAGES}장 · 고화질 자동 압축
                    </span>
                  </div>

                  {/* Unified White Canvas: Ordered [Text + Image + PhotoSection] Blocks */}
                  <div className="p-3.5 sm:p-4 space-y-2.5 bg-white rounded-b-2xl">
                    {newPostBlocks.map((block, index) => {
                      if (block.type === 'photoSection') {
                        return (
                          <PhotoSectionBlockEditor
                            key={block.id}
                            block={block}
                            remainingImageSlots={Math.max(
                              0,
                              MAX_BLOG_IMAGES - newPostImageCount
                            )}
                            onUploadingChange={setIsUploading}
                            onChange={(updated) =>
                              setNewPostBlocks((prev) =>
                                prev.map((item) =>
                                  item.id === block.id ? updated : item
                                )
                              )
                            }
                            onDelete={() => handleRemoveNewBlockImage(block.id)}
                          />
                        );
                      }

                      if (block.type === 'image' && block.url) {
                        const imgOrder = getImageOrderIndex(newPostBlocks, block.id);
                        return (
                          <div
                            key={block.id}
                            className="relative group rounded-2xl overflow-hidden border border-black/[0.08] bg-gray-50 my-2"
                          >
                            <img
                              src={getFreshImageUrl(block.url)}
                              alt={`삽입 사진 ${imgOrder + 1}`}
                              className="w-full max-h-[420px] object-contain mx-auto block bg-gray-50"
                            />
                            {imgOrder === 0 && (
                              <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#0A7E54]/90 text-white text-[10px] font-bold shadow-xs">
                                대표 썸네일
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveNewBlockImage(block.id)}
                              className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/70 hover:bg-red-600 text-white text-[11px] font-bold shadow-sm transition cursor-pointer"
                            >
                              ✕ 삭제
                            </button>
                          </div>
                        );
                      }

                      return (
                        <textarea
                          key={block.id}
                          ref={(el) => {
                            newTextareaRefs.current[block.id] = el;
                          }}
                          rows={index === 0 ? 4 : 2}
                          value={block.text || ''}
                          onFocus={(e) => syncCursor(newCursorRef, block.id, e.currentTarget)}
                          onClick={(e) => syncCursor(newCursorRef, block.id, e.currentTarget)}
                          onKeyUp={(e) => syncCursor(newCursorRef, block.id, e.currentTarget)}
                          onSelect={(e) => syncCursor(newCursorRef, block.id, e.currentTarget)}
                          onChange={(e) => {
                            const val = e.target.value;
                            syncCursor(newCursorRef, block.id, e.currentTarget);
                            autoResizeTextarea(
                              e.currentTarget,
                              index === 0 ? 120 : 76
                            );
                            setNewPostBlocks((prev) =>
                              prev.map((item) =>
                                item.id === block.id ? { ...item, text: val } : item
                              )
                            );
                          }}
                          placeholder={
                            index === 0
                              ? '여행 후기를 자유롭게 작성하세요. 글 작성 중 원하는 위치에 [📷 본문 중간에 사진 추가] 버튼을 누르면 커서 자리에 사진이 들어갑니다!'
                              : '사진 아래에 이어서 글을 작성하세요...'
                          }
                          className="w-full border-0 bg-transparent p-1.5 outline-none resize-none text-sm md:text-[15px] text-gray-800 leading-relaxed placeholder:text-gray-400"
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Private Option */}
                <div className="flex flex-wrap items-center gap-3 p-3 bg-[#F5F7F6] rounded-xl">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPrivate}
                      onChange={(e) => setIsPrivate(e.target.checked)}
                      className="w-4 h-4 accent-[#0A7E54]"
                    />
                    <span className="text-xs md:text-sm font-bold text-gray-700">
                      비공개 글 설정
                    </span>
                  </label>
                  {isPrivate && (
                    <input
                      type="password"
                      placeholder="비공개 열람 비밀번호 입력"
                      value={postPassword}
                      onChange={(e) => setPostPassword(e.target.value)}
                      className="flex-1 min-w-[160px] border border-gray-300 px-3 py-2 rounded-lg text-xs md:text-sm outline-none focus:border-[#0A7E54] bg-white"
                    />
                  )}
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={resetNewPostForm}
                    className="px-4 py-2.5 text-gray-600 font-semibold hover:bg-gray-100 rounded-xl transition text-xs md:text-sm whitespace-nowrap cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={handleAddPost}
                    disabled={isUploading}
                    className="px-5 py-2.5 bg-[#0A7E54] hover:bg-[#086945] text-white rounded-xl font-bold shadow-xs transition text-xs md:text-sm disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {isUploading ? '사진 업로드 중...' : '후기 등록하기'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Photo-First Card Gallery Grid */}
          {filteredPosts.length === 0 ? (
            <div className="bg-white rounded-none md:rounded-[20px] shadow-none md:shadow-sm py-20 px-4 text-center text-[#8E8E93]">
              <span className="text-4xl block mb-3">🧳</span>
              <p className="text-base font-bold text-gray-900">
                {selectedFilter === '전체'
                  ? '등록된 게시글이 없습니다.'
                  : `'${selectedFilter}' 카테고리의 게시글이 아직 없습니다.`}
              </p>
              <p className="text-xs text-[#8E8E93] mt-1">
                {selectedFilter === '전체'
                  ? '첫 번째 여행 이야기나 후기를 남겨보세요!'
                  : '다른 카테고리를 선택하거나 첫 후기를 작성해 보세요.'}
              </p>
              {selectedFilter !== '전체' && (
                <button
                  type="button"
                  onClick={() => setSelectedFilter('전체')}
                  className="mt-4 px-4 py-2 bg-[#F2F2F7] hover:bg-gray-200 text-[#3A3A3C] text-xs font-semibold rounded-xl transition cursor-pointer"
                >
                  전체 게시글 보기
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 md:gap-6 pb-4">
              {filteredPosts.map((post, idx) => {
                const postId = String(post?.id ?? `post-${idx}`);
                const commentCount = Array.isArray(post?.comments) ? post.comments.length : 0;
                const categoryText = [post?.region, post?.theme]
                  .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                  .join(' · ');
                const candidates = getPostThumbnailFallbackChain(post) || [];
                const candidateIdx = candidateIdxByPost?.[postId] ?? 0;
                const thumbUrl = candidates?.[candidateIdx] || '';
                const photoCount = getPostPhotoCount(post);
                const hasValidImage = Boolean(thumbUrl);
                const authorName =
                  typeof post?.author === 'string' && post.author.trim()
                    ? post.author.trim()
                    : '여행자';
                const titleText =
                  typeof post?.title === 'string' ? post.title : String(post?.title ?? '');
                const dateText =
                  typeof post?.date === 'string' ? post.date : String(post?.date ?? '');
                const snippet = getPostSnippetText(post);

                return (
                  <article
                    key={postId}
                    onClick={() => handlePostClick(post)}
                    className="group bg-white rounded-none md:rounded-2xl overflow-hidden border-y border-x-0 md:border border-black/[0.06] shadow-none md:shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col cursor-pointer"
                  >
                    {/* Top Image Area (16:9 Widescreen) */}
                    <div className="relative aspect-video w-full overflow-hidden bg-gray-100 shrink-0">
                      {hasValidImage ? (
                        <img
                          src={thumbUrl}
                          alt={titleText}
                          referrerPolicy={/^https?:\/\//i.test(thumbUrl) ? 'no-referrer' : undefined}
                          loading="lazy"
                          onError={() =>
                            setCandidateIdxByPost((prev) => ({
                              ...prev,
                              [postId]: (prev?.[postId] ?? 0) + 1,
                            }))
                          }
                          className="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-emerald-50 via-teal-50/70 to-amber-50/60 flex flex-col items-center justify-center text-[#0A7E54]/70 gap-1 px-4 text-center">
                          <ImageIcon className="w-7 h-7 stroke-[1.5]" />
                          <span className="text-[11px] font-semibold text-gray-500 line-clamp-1">
                            {categoryText || 'MANGO TOUR STORY'}
                          </span>
                        </div>
                      )}

                      {post?.isPrivate && (
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-black/65 backdrop-blur-xs text-white text-[10px] font-semibold flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" />
                          <span>비공개</span>
                        </div>
                      )}

                      {photoCount > 1 && (
                        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold tabular-nums">
                          📷 {photoCount}
                        </div>
                      )}
                    </div>

                    {/* Middle & Bottom Content */}
                    <div className="p-3.5 sm:p-4 flex-1 flex flex-col">
                      {categoryText && (
                        <p className="text-[11px] font-bold text-[#0A7E54] tracking-tight mb-1 truncate">
                          {categoryText}
                        </p>
                      )}

                      <h3 className="font-bold text-sm sm:text-[15px] text-gray-900 group-hover:text-[#0A7E54] transition-colors line-clamp-2 leading-snug break-keep">
                        {titleText}
                      </h3>

                      {snippet && (
                        <p className="text-xs text-gray-400 line-clamp-1 leading-normal mt-1 mb-2.5 font-normal">
                          {snippet}
                        </p>
                      )}

                      {/* Card Footer Meta */}
                      <div className="mt-auto pt-2.5 border-t border-black/[0.05] flex items-center justify-between gap-2 text-[11px] text-gray-500">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="w-4.5 h-4.5 rounded-full bg-emerald-50 text-[#0A7E54] font-bold text-[10px] flex items-center justify-center shrink-0">
                            {authorName.slice(0, 1)}
                          </span>
                          <span className="font-semibold text-gray-700 truncate">
                            {authorName}
                          </span>
                          <span className="text-gray-300 shrink-0" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-gray-400 tabular-nums shrink-0 whitespace-nowrap">
                            {dateText}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 tabular-nums whitespace-nowrap">
                          <span
                            className="inline-flex items-center gap-0.5 text-gray-400 font-medium"
                            title="조회수"
                          >
                            <Eye className="w-3 h-3" />
                            <span>{post?.views ?? 0}</span>
                          </span>
                          <span className="text-[#0A7E54] font-bold" title="댓글수">
                            [{commentCount}]
                          </span>
                          <span className="text-rose-500 font-semibold" title="좋아요">
                            ♥{post?.likes ?? 0}
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Private Post Password Prompt Modal */}
      {showPasswordPrompt &&
        createPortal(
          <div className="fixed inset-0 bg-black/55 flex items-end md:items-center justify-center z-[10005] p-0 md:p-4 backdrop-blur-sm animate-fade-in overscroll-contain">
            <div className="bg-white rounded-t-3xl md:rounded-[20px] px-5 py-6 md:p-6 w-full max-w-none md:max-w-xs shadow-2xl animate-ios-sheet-up">
              <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mb-4 md:hidden"></div>
              <div className="text-center mb-4">
                <span className="text-3xl">🔒</span>
                <h3 className="font-bold text-gray-900 mt-2">비공개 게시글</h3>
                <p className="text-xs text-[#8E8E93] mt-1">
                  작성자 또는 관리자만 볼 수 있습니다.
                  <br />
                  비밀번호를 입력해주세요.
                </p>
              </div>
              <input
                type="password"
                className="w-full bg-[#F2F2F7] p-3.5 rounded-xl outline-none focus:ring-2 focus:ring-[#0A7E54]/30 focus:bg-white text-center mb-4 transition"
                placeholder="비밀번호"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handlePasswordSubmit();
                  }
                }}
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordPrompt(null)}
                  className="flex-1 py-3 bg-[#F2F2F7] text-[#3A3A3C] rounded-2xl font-semibold text-xs hover:bg-gray-200 transition-all duration-200 active:scale-95 cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => void handlePasswordSubmit()}
                  className="flex-1 py-3 bg-[#0A7E54] text-white rounded-2xl font-semibold text-xs hover:bg-[#086945] transition-all duration-200 active:scale-95 cursor-pointer"
                >
                  확인
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 4-Digit Author PIN Verification Modal for Edit/Delete */}
      {pinActionModal &&
        createPortal(
          <div className="fixed inset-0 bg-black/55 flex items-end md:items-center justify-center z-[10006] p-0 md:p-4 backdrop-blur-sm animate-fade-in overscroll-contain">
            <div className="bg-white rounded-t-3xl md:rounded-[20px] px-5 py-6 md:p-6 w-full max-w-none md:max-w-xs shadow-2xl animate-ios-sheet-up">
              <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mb-4 md:hidden"></div>
              <div className="text-center mb-4">
                <span className="text-2xl">
                  {pinActionModal.action === 'delete' ? '🗑️' : '✏️'}
                </span>
                <h3 className="font-bold text-gray-900 mt-2">
                  {pinActionModal.action === 'delete'
                    ? '게시글 삭제 확인'
                    : '게시글 수정 확인'}
                </h3>
                <p className="text-xs text-[#8E8E93] mt-1">
                  작성 시 입력한 숫자 4자리 비밀번호를 입력해주세요.
                </p>
              </div>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                className="w-full bg-[#F2F2F7] p-3.5 rounded-xl outline-none focus:ring-2 focus:ring-[#0A7E54]/30 focus:bg-white text-center text-lg tracking-[0.4em] font-bold mb-4 transition tabular-nums"
                placeholder="••••"
                value={pinVerifyInput}
                onChange={(e) =>
                  setPinVerifyInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleVerifyPinAction();
                  }
                }}
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPinActionModal(null);
                    setPinVerifyInput('');
                  }}
                  className="flex-1 py-3 bg-[#F2F2F7] text-[#3A3A3C] rounded-2xl font-semibold text-xs hover:bg-gray-200 transition cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => void handleVerifyPinAction()}
                  className={`flex-1 py-3 text-white rounded-2xl font-semibold text-xs transition cursor-pointer ${
                    pinActionModal.action === 'delete'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-[#0A7E54] hover:bg-[#086945]'
                  }`}
                >
                  {pinActionModal.action === 'delete' ? '삭제하기' : '수정하기'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Post Detail & Edit Modal (Accessible to both Members and Non-Members) */}
      {viewingPost &&
        typeof viewingPost === 'object' &&
        (() => {
          const viewingPostId = String(viewingPost?.id ?? 'viewing');
          const viewingTitle =
            typeof viewingPost?.title === 'string'
              ? viewingPost.title
              : String(viewingPost?.title ?? '');
          const viewingAuthor =
            typeof viewingPost?.author === 'string' && viewingPost.author.trim()
              ? viewingPost.author.trim()
              : '여행자';
          const viewingDate =
            typeof viewingPost?.date === 'string'
              ? viewingPost.date
              : String(viewingPost?.date ?? '');
          const viewingMeta = [viewingPost?.region, viewingPost?.theme]
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .join(' · ');
          const viewingComments = Array.isArray(viewingPost?.comments)
            ? viewingPost.comments.filter((c): c is Comment =>
                Boolean(c && typeof c === 'object')
              )
            : [];
          const viewingBlocks = Array.isArray(viewingPost?.contentBlocks)
            ? viewingPost.contentBlocks.filter((b): b is PostContentBlock =>
                Boolean(b && typeof b === 'object')
              )
            : [];

          return createPortal(
          <div
            className="fixed inset-0 bg-black/55 min-[769px]:bg-[#F5F7F6] pt-safe min-[769px]:pt-0 flex items-end min-[769px]:block justify-center z-[10000] p-0 backdrop-blur-sm min-[769px]:backdrop-blur-none min-[769px]:overflow-y-auto animate-fade-in overscroll-contain"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            {/* Desktop (>= 769px) Sticky Full-Screen Top Navigation Bar */}
            <header
              className="hidden min-[769px]:block sticky top-0 z-30 bg-[#ffffff] border-b border-black/[0.07]"
              style={{
                backgroundColor: '#ffffff',
                paddingTop: 'env(safe-area-inset-top, 0px)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <BackButton
                    onClick={() => {
                      if (isEditing) {
                        cancelEdit();
                      } else {
                        setViewingPost(null);
                      }
                    }}
                    variant="light"
                    label={isEditing ? '편집 취소' : '뒤로가기'}
                    className="shrink-0 border border-black/[0.08]"
                  />
                  <span className="text-sm font-bold text-gray-900 truncate">
                    {viewingTitle}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    cancelEdit();
                    setViewingPost(null);
                  }}
                  aria-label="상세 페이지 닫기"
                  className="w-9 h-9 rounded-full bg-[#F2F2F7] flex items-center justify-center text-[#5A5A60] hover:text-gray-900 hover:bg-gray-200 active:scale-90 transition font-bold text-sm shrink-0 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </header>

            <div
              className="bg-white w-full max-h-[90vh] overflow-y-auto overscroll-contain rounded-t-3xl shadow-2xl flex flex-col animate-ios-sheet-up min-[769px]:bg-transparent min-[769px]:max-w-7xl min-[769px]:mx-auto min-[769px]:max-h-none min-[769px]:h-auto min-[769px]:rounded-none min-[769px]:shadow-none min-[769px]:overflow-visible min-[769px]:grid min-[769px]:grid-cols-12 min-[769px]:gap-6 min-[769px]:px-4 min-[769px]:py-7 min-[769px]:pb-16 min-[769px]:items-start min-[769px]:animate-none"
              style={{ WebkitOverflowScrolling: 'touch' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Left/Top: Content & Sequential Text/Images */}
              <div
                className={`bg-white px-5 py-5 sm:px-7 sm:py-6 min-[769px]:rounded-3xl min-[769px]:border min-[769px]:border-black/[0.07] min-[769px]:shadow-xs min-[769px]:p-9 ${
                  isEditing
                    ? 'min-[769px]:col-span-12 min-[769px]:max-w-4xl min-[769px]:mx-auto min-[769px]:w-full'
                    : 'min-[769px]:col-span-8'
                }`}
              >
                <div className="max-w-3xl mx-auto w-full">
                  <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto mb-4 min-[769px]:hidden"></div>

                <div className="flex justify-between items-start gap-3 mb-5 sm:mb-6">
                  {isEditing && editForm ? (
                    <div className="w-full space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={editForm.region || '호치민'}
                          onChange={(e) =>
                            setEditForm({ ...editForm, region: e.target.value })
                          }
                          className="border border-gray-300 rounded-lg px-2.5 py-2 text-xs font-bold text-gray-700 bg-white outline-none focus:border-[#0A7E54]"
                        >
                          <option value="호치민">호치민</option>
                          <option value="붕따우">붕따우</option>
                          <option value="무이네">무이네</option>
                          <option value="달랏">달랏</option>
                        </select>
                        <select
                          value={editForm.theme || '자유 여행'}
                          onChange={(e) =>
                            setEditForm({ ...editForm, theme: e.target.value })
                          }
                          className="border border-gray-300 rounded-lg px-2.5 py-2 text-xs font-bold text-gray-700 bg-white outline-none focus:border-[#0A7E54]"
                        >
                          <option value="골프 여행">골프 여행</option>
                          <option value="자유 여행">자유 여행</option>
                          <option value="단체 여행">단체 여행</option>
                        </select>
                      </div>
                      <input
                        className="w-full text-lg font-bold text-gray-900 border-b-2 border-[#0A7E54] outline-none pb-1.5 bg-transparent"
                        value={editForm.title ?? ''}
                        onChange={(e) =>
                          setEditForm({ ...editForm, title: e.target.value })
                        }
                        placeholder="제목을 입력하세요"
                      />
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1 text-center">
                      {viewingMeta && (
                        <p className="text-xs font-bold text-[#0A7E54] mb-1.5 text-center">
                          {viewingMeta}
                        </p>
                      )}
                      <h2 className="text-lg sm:text-xl min-[769px]:text-2xl font-extrabold text-gray-900 mb-3 leading-snug break-keep text-center">
                        {viewingTitle}
                      </h2>
                      <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs min-[769px]:text-sm text-gray-500">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                          <div className="flex items-center gap-1.5">
                            <div className="w-6 h-6 rounded-full bg-[#0A7E54] text-white flex items-center justify-center font-bold text-xs">
                              {viewingAuthor.slice(0, 1)}
                            </div>
                            <span className="font-semibold text-gray-800">
                              {viewingAuthor}
                            </span>
                          </div>
                          <span className="text-gray-300">·</span>
                          <span className="font-normal text-gray-400 tabular-nums">
                            {viewingDate}
                          </span>
                          <span className="text-gray-300">·</span>
                          <span className="font-normal text-gray-400 tabular-nums">
                            조회 {viewingPost?.views ?? 0}
                          </span>
                          <span className="text-gray-300">·</span>
                          <button
                            type="button"
                            onClick={() => handleToggleLike(viewingPost)}
                            className={`inline-flex items-center gap-1 font-semibold transition cursor-pointer ${
                              likedPostIds?.[viewingPostId]
                                ? 'text-rose-600'
                                : 'text-rose-500 hover:text-rose-600'
                            }`}
                          >
                            <span>{likedPostIds?.[viewingPostId] ? '❤️' : '🤍'}</span>
                            <span className="tabular-nums">
                              좋아요 {viewingPost?.likes ?? 0}
                            </span>
                          </button>
                        </div>

                        {canModifyPost(viewingPost) && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={handleStartEditRequest}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-[#0A7E54] text-[#0A7E54] hover:text-white border border-emerald-200 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>수정</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteRequest(viewingPost)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-500 text-red-600 hover:text-white border border-red-200 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>삭제</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => setViewingPost(null)}
                      className="min-[769px]:hidden w-8 h-8 rounded-full bg-[#F2F2F7] text-gray-500 hover:text-gray-800 flex items-center justify-center text-base shrink-0 cursor-pointer"
                      aria-label="닫기"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Edit Mode: Naver-Blog-Style Block Editor */}
                {isEditing && editForm ? (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-gray-300 bg-white focus-within:border-[#0A7E54] focus-within:ring-2 focus-within:ring-[#0A7E54]/20">
                      <div className="px-3.5 py-2.5 bg-[#F5F7F6] border-b border-gray-200 rounded-t-2xl flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => editFileInputRef.current?.click()}
                            disabled={isUploading || editImageCount >= MAX_BLOG_IMAGES}
                            className="px-3.5 py-2 bg-[#0A7E54] hover:bg-[#086945] text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>
                              {isUploading
                                ? '압축·업로드 중...'
                                : '📷 본문 중간에 사진 추가'}
                            </span>
                          </button>
                          <PhotoSectionTemplatePicker
                            onSelectLayout={handleInsertEditPhotoSection}
                            disabled={isUploading}
                          />
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setShowEditPresetPicker((prev) => !prev)}
                              className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl font-bold text-xs transition cursor-pointer"
                            >
                              🎨 {showEditPresetPicker ? '추천 사진 닫기' : '추천 사진 삽입'}
                            </button>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            ref={editFileInputRef}
                            onChange={handleInsertEditImages}
                            className="hidden"
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-gray-500 tabular-nums">
                          사진 <strong className="text-[#0A7E54]">{editImageCount}</strong> /{' '}
                          {MAX_BLOG_IMAGES}장
                        </span>
                      </div>

                      {showEditPresetPicker && isAdmin && (
                        <div className="p-3 bg-gray-50 border-b border-gray-200 space-y-2">
                          <p className="text-[11px] font-bold text-gray-600">
                            검증된 여행·골프 사진 커서 위치에 삽입
                          </p>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                            {VERIFIED_IMAGE_PRESETS.map((preset, pIdx) => (
                              <button
                                key={pIdx}
                                type="button"
                                onClick={() => {
                                  const { nextBlocks, focusBlockId } =
                                    insertImagesIntoBlocks(
                                      editBlocks,
                                      [preset.url],
                                      editCursorRef.current
                                    );
                                  setEditBlocks(nextBlocks);
                                  editCursorRef.current = {
                                    blockId: focusBlockId,
                                    start: 0,
                                    end: 0,
                                  };
                                  setShowEditPresetPicker(false);
                                }}
                                className="text-left group cursor-pointer"
                              >
                                <div className="aspect-video rounded-md overflow-hidden border border-gray-200 group-hover:border-[#0A7E54]">
                                  <img
                                    src={getFreshImageUrl(preset.url)}
                                    alt={preset.label}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <p className="text-[10px] text-gray-700 truncate mt-0.5 font-medium">
                                  {preset.label}
                                </p>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="p-3.5 sm:p-4 space-y-2.5 bg-white">
                        {editBlocks.map((block, index) => {
                          if (block.type === 'photoSection') {
                            return (
                              <PhotoSectionBlockEditor
                                key={block.id}
                                block={block}
                                remainingImageSlots={Math.max(
                                  0,
                                  MAX_BLOG_IMAGES - editImageCount
                                )}
                                onUploadingChange={setIsUploading}
                                onChange={(updated) =>
                                  setEditBlocks((prev) =>
                                    prev.map((item) =>
                                      item.id === block.id ? updated : item
                                    )
                                  )
                                }
                                onDelete={() => handleRemoveEditBlockImage(block.id)}
                              />
                            );
                          }

                          if (block.type === 'image' && block.url) {
                            const imgOrder = getImageOrderIndex(editBlocks, block.id);
                            return (
                              <div
                                key={block.id}
                                className="relative rounded-2xl overflow-hidden border border-black/[0.08] bg-gray-50 my-2"
                              >
                                <img
                                  src={getFreshImageUrl(block.url)}
                                  alt={`편집 사진 ${imgOrder + 1}`}
                                  className="w-full max-h-[420px] object-contain mx-auto block bg-gray-50"
                                />
                                {imgOrder === 0 && (
                                  <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#0A7E54]/90 text-white text-[10px] font-bold">
                                    대표 썸네일
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveEditBlockImage(block.id)}
                                  className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/70 hover:bg-red-600 text-white text-[11px] font-bold transition cursor-pointer"
                                >
                                  ✕ 삭제
                                </button>
                              </div>
                            );
                          }

                          return (
                            <textarea
                              key={block.id}
                              ref={(el) => {
                                editTextareaRefs.current[block.id] = el;
                              }}
                              rows={index === 0 ? 4 : 2}
                              value={block.text || ''}
                              onFocus={(e) =>
                                syncCursor(editCursorRef, block.id, e.currentTarget)
                              }
                              onClick={(e) =>
                                syncCursor(editCursorRef, block.id, e.currentTarget)
                              }
                              onKeyUp={(e) =>
                                syncCursor(editCursorRef, block.id, e.currentTarget)
                              }
                              onSelect={(e) =>
                                syncCursor(editCursorRef, block.id, e.currentTarget)
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                syncCursor(editCursorRef, block.id, e.currentTarget);
                                autoResizeTextarea(
                                  e.currentTarget,
                                  index === 0 ? 110 : 76
                                );
                                setEditBlocks((prev) =>
                                  prev.map((item) =>
                                    item.id === block.id ? { ...item, text: val } : item
                                  )
                                );
                              }}
                              placeholder={
                                index === 0
                                  ? '내용을 입력하세요...'
                                  : '사진 아래에 이어서 작성하세요...'
                              }
                              className="w-full border-0 bg-transparent p-1.5 outline-none resize-none text-sm md:text-[15px] text-gray-800 leading-relaxed"
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="px-4 py-2.5 bg-gray-200 text-gray-700 rounded-xl font-bold text-xs hover:bg-gray-300 whitespace-nowrap cursor-pointer"
                      >
                        취소
                      </button>
                      <button
                        type="button"
                        onClick={saveEdit}
                        disabled={isUploading}
                        className="px-5 py-2.5 bg-[#0A7E54] text-white rounded-xl font-bold text-xs hover:bg-[#086945] shadow-xs disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        {isUploading ? '업로드 중...' : '수정 저장'}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Read Mode: Naver-Blog-Style Sequential Content or Legacy Fallback */
                  <>
                    {viewingBlocks.length > 0 ? (
                      <div className="space-y-4">
                        {(() => {
                          const hasBlockImage = viewingBlocks.some(
                            (b) =>
                              (b.type === 'image' && Boolean(preserveOriginalImageUrl(b.url))) ||
                              (b.type === 'photoSection' &&
                                Array.isArray(b.slots) &&
                                b.slots.some((s) => Boolean(preserveOriginalImageUrl(s?.url))))
                          );
                          const coverCandidates = getPostThumbnailFallbackChain(viewingPost) || [];
                          const topCoverUrl = coverCandidates?.[viewCoverCandidateIdx] || '';
                          return !hasBlockImage && topCoverUrl ? (
                            <div className="mb-4 rounded-2xl overflow-hidden shadow-xs border border-gray-200 bg-gray-50">
                              <img
                                src={topCoverUrl}
                                alt={viewingTitle}
                                referrerPolicy={/^https?:\/\//i.test(topCoverUrl) ? 'no-referrer' : undefined}
                                onError={() => setViewCoverCandidateIdx((prev) => prev + 1)}
                                className="w-full h-auto max-h-[520px] object-cover mx-auto block"
                              />
                            </div>
                          ) : null;
                        })()}

                        {viewingBlocks.map((block, bIdx) => {
                          const blockKey = String(block?.id ?? `block-${bIdx}`);
                          if (block.type === 'photoSection') {
                            return (
                              <PhotoSectionBlockView
                                key={blockKey}
                                block={block}
                                postTitle={viewingTitle}
                              />
                            );
                          }
                          if (block.type === 'image') {
                            const rawUrl = preserveOriginalImageUrl(block.url);
                            const activeUrl = rescuedBlockUrls?.[blockKey] || rawUrl;
                            if (!activeUrl || brokenBlockImages?.[blockKey]) return null;
                            return (
                              <figure
                                key={blockKey}
                                className="my-4 sm:my-5 rounded-2xl overflow-hidden border border-black/[0.07] bg-gray-50 shadow-xs"
                              >
                                <img
                                  src={activeUrl}
                                  alt={viewingTitle}
                                  loading="lazy"
                                  referrerPolicy={/^https?:\/\//i.test(activeUrl) ? 'no-referrer' : undefined}
                                  onError={() => {
                                    if (!rescuedBlockUrls?.[blockKey]) {
                                      const rescue = getBrokenImageRescueUrl(activeUrl);
                                      if (rescue && rescue !== activeUrl) {
                                        setRescuedBlockUrls((prev) => ({
                                          ...prev,
                                          [blockKey]: rescue,
                                        }));
                                        return;
                                      }
                                    }
                                    setBrokenBlockImages((prev) => ({
                                      ...prev,
                                      [blockKey]: true,
                                    }));
                                  }}
                                  className="w-full h-auto max-h-[620px] object-contain mx-auto block"
                                />
                              </figure>
                            );
                          }
                          const cleanBlockText = stripHtmlImgTags(block?.text);
                          if (!cleanBlockText || !cleanBlockText.trim()) return null;
                          return (
                            <div
                              key={blockKey}
                              className="text-center prose max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed sm:leading-7 text-sm sm:text-[15px] min-[769px]:text-base font-normal break-keep"
                            >
                              {cleanBlockText}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <>
                        {(() => {
                          const legacyImgs = getPostImageCandidates(viewingPost) || [];
                          return legacyImgs.length > 0 ? (
                            <div className="mb-6 space-y-3">
                              {legacyImgs.map((rawUrl, idx) => {
                                const key = `legacy-${idx}`;
                                const activeUrl = rescuedBlockUrls?.[key] || rawUrl;
                                if (!activeUrl || brokenBlockImages?.[key]) return null;
                                return (
                                  <div
                                    key={key}
                                    className="rounded-2xl overflow-hidden shadow-xs border border-gray-200 bg-gray-50"
                                  >
                                    <img
                                      src={activeUrl}
                                      alt={`${viewingTitle} 사진 ${idx + 1}`}
                                      referrerPolicy={/^https?:\/\//i.test(activeUrl) ? 'no-referrer' : undefined}
                                      onError={() => {
                                        if (!rescuedBlockUrls?.[key]) {
                                          const rescue = getBrokenImageRescueUrl(activeUrl);
                                          if (rescue && rescue !== activeUrl) {
                                            setRescuedBlockUrls((prev) => ({
                                              ...prev,
                                              [key]: rescue,
                                            }));
                                            return;
                                          }
                                        }
                                        setBrokenBlockImages((prev) => ({
                                          ...prev,
                                          [key]: true,
                                        }));
                                      }}
                                      className="w-full h-auto max-h-[520px] object-cover mx-auto block"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          ) : null;
                        })()}

                        <div className="prose max-w-none text-gray-800 whitespace-pre-wrap leading-relaxed sm:leading-7 text-sm sm:text-[15px] min-[769px]:text-base font-normal break-keep">
                          {stripHtmlImgTags(viewingPost?.content)}
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* Admin Reply Section */}
                {typeof viewingPost?.adminReply === 'string' && viewingPost.adminReply.trim() && !isEditing && (
                  <div className="mt-8 bg-emerald-50/70 border border-emerald-200/80 p-5 rounded-2xl">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[#0A7E54] font-bold text-xs min-[769px]:text-sm">
                        👑 관리자 답변
                      </span>
                    </div>
                    <p className="text-xs min-[769px]:text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {viewingPost.adminReply}
                    </p>
                  </div>
                )}

                {/* Mint CTA Button: Inquire with same itinerary */}
                {!isEditing && onInquireFromPost && (
                  <div className="mt-6 pt-5 border-t border-black/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        const targetPost = viewingPost;
                        setViewingPost(null);
                        onInquireFromPost(targetPost);
                      }}
                      className="w-full py-3.5 px-4 rounded-2xl bg-[#D1FAE5] hover:bg-[#A7F3D0] border border-[#10B981]/50 text-[#065F46] font-extrabold text-xs sm:text-sm transition-all duration-200 active:scale-[0.99] flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                    >
                      <span>✈️</span>
                      <span>이 일정과 동일하게 맞춤 견적 문의하기</span>
                    </button>
                  </div>
                )}

                {/* Admin Reply Input (Only for Admins) */}
                {isAdmin && !isEditing && (
                  <div className="mt-8 pt-6 border-t border-gray-100">
                    <label className="block text-xs min-[769px]:text-sm font-bold text-gray-600 mb-2">
                      답변 작성 (관리자 전용)
                    </label>
                    <textarea
                      className="w-full p-3.5 border border-gray-200 rounded-xl text-xs min-[769px]:text-sm outline-none focus:ring-2 focus:ring-[#0A7E54] h-24 resize-none bg-gray-50"
                      placeholder="답변 내용을 입력하세요..."
                      value={adminReplyInput}
                      onChange={(e) => setAdminReplyInput(e.target.value)}
                    />
                    <div className="flex justify-end mt-2">
                      <button
                        type="button"
                        onClick={handleSaveAdminReply}
                        className="bg-[#0A7E54] text-white px-4 min-[769px]:px-5 py-2 rounded-lg text-[11px] min-[769px]:text-xs font-bold hover:bg-[#086945] transition cursor-pointer"
                      >
                        답변 저장하기
                      </button>
                    </div>
                  </div>
                )}
              </div>
              </div>

              {/* Right/Bottom: Comments */}
              {!isEditing && (
                <div className="w-full bg-gray-50 min-[769px]:bg-white border-t min-[769px]:border border-gray-200 min-[769px]:border-black/[0.07] min-[769px]:rounded-3xl min-[769px]:shadow-xs min-[769px]:overflow-hidden flex flex-col min-[769px]:w-auto min-[769px]:col-span-4 min-[769px]:max-h-[calc(100vh-7.5rem)] min-[769px]:sticky min-[769px]:top-20 shrink-0">
                  <div className="p-3.5 min-[769px]:px-5 min-[769px]:py-4 border-b border-gray-200 min-[769px]:border-black/[0.06] bg-white flex justify-between items-center">
                    <h3 className="font-bold text-gray-800 text-sm min-[769px]:text-base">
                      댓글 ({viewingComments.length})
                    </h3>
                  </div>

                  {/* Comment List */}
                  <div className="min-[769px]:flex-1 min-[769px]:overflow-y-auto overscroll-contain p-3.5 space-y-3">
                    {viewingComments.length === 0 ? (
                      <div className="text-center text-gray-400 py-8 text-xs min-[769px]:text-sm">
                        첫 번째 댓글을 남겨보세요!
                      </div>
                    ) : (
                      viewingComments.map((comment, cIdx) => {
                        const cAuthor =
                          typeof comment?.author === 'string' && comment.author.trim()
                            ? comment.author
                            : '회원';
                        const cDate = typeof comment?.date === 'string' ? comment.date : '';
                        const cContent =
                          typeof comment?.content === 'string' ? comment.content : '';
                        return (
                          <div
                            key={String(comment?.id ?? `comment-${cIdx}`)}
                            className={`p-2.5 rounded-lg shadow-sm border ${
                              comment?.isAdmin
                                ? 'bg-[#0A7E54]/5 border-[#0A7E54]/20'
                                : 'bg-white border-gray-100'
                            }`}
                          >
                            <div className="flex justify-between items-center mb-0.5">
                              <span
                                className={`font-bold text-[11px] min-[769px]:text-xs ${
                                  comment?.isAdmin ? 'text-[#0A7E54]' : 'text-gray-600'
                                }`}
                              >
                                {comment?.isAdmin && '👑 '}
                                {cAuthor}
                              </span>
                              <span className="text-[10px] min-[769px]:text-xs text-gray-400 tabular-nums">
                                {cDate}
                              </span>
                            </div>
                            <p className="text-[11px] min-[769px]:text-sm text-gray-700 leading-relaxed">
                              {cContent}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Comment Input */}
                  <div
                    className="p-3 bg-white border-t border-gray-200"
                    style={{
                      paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 0.75rem)',
                    }}
                  >
                    <div className="relative">
                      <input
                        className="w-full bg-gray-100 border-0 rounded-full py-2 min-[769px]:py-2.5 pl-3.5 pr-10 focus:ring-2 focus:ring-[#0A7E54]/40 outline-none text-xs min-[769px]:text-sm"
                        placeholder="댓글을 입력하세요..."
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleAddComment();
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => void handleAddComment()}
                        aria-label="댓글 등록"
                        className="absolute right-1.5 top-1 p-1.5 bg-[#0A7E54] text-white rounded-full hover:bg-[#086945] transition cursor-pointer"
                      >
                        <svg
                          className="w-3 h-3 transform rotate-90"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                          />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        );
        })()}
    </div>
  );
};

export default CommunityBoard;
