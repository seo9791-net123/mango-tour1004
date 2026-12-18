import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronLeft,
  ChevronRight,
  Heading2,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Minus,
  RefreshCw,
  Underline,
  X,
} from 'lucide-react';
import { uploadEditorImageToSupabaseStorage } from '../services/uploadService';
import { sanitizeRichHtml, stripHtmlToPlainText } from '../utils/richTextUtils';
import { PhotoSectionLayoutType } from '../types';
import PhotoSectionTemplatePicker from './PhotoSectionTemplatePicker';
import { appAlert } from '../services/dialogService';

export interface RichTextEditorHandle {
  getHtml: () => string;
}

interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  uploadFolder?: string;
}

const FONT_SIZE_OPTIONS = [
  { label: '13px 작게', value: '13px' },
  { label: '15px 보통', value: '15px' },
  { label: '18px 조금 크게', value: '18px' },
  { label: '22px 크게', value: '22px' },
  { label: '26px 제목', value: '26px' },
];

const TEXT_COLOR_OPTIONS = [
  { label: '기본 검정', color: '#1F2937' },
  { label: '진한 회색', color: '#4B5563' },
  { label: '망고 딥그린', color: '#0A7E54' },
  { label: '강조 레드', color: '#DC2626' },
  { label: '포인트 블루', color: '#2563EB' },
  { label: '골드 브라운', color: '#B45309' },
];

const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE']);

const normalizeLegacyPlainTextToHtml = (raw: string): string => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/<\/?(p|div|section|span|strong|b|em|i|u|s|h[1-4]|ul|ol|li|blockquote|figure|img|br|font)\b/i.test(trimmed)) {
    return sanitizeRichHtml(trimmed);
  }
  const escaped = trimmed
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .split(/\n/)
    .map((line) => (line.trim() ? `<p>${line}</p>` : '<p><br></p>'))
    .join('');
};

const RichTextEditor = forwardRef<RichTextEditorHandle, Props>(({
  value,
  onChange,
  placeholder = '상단 툴바의 [제목 크게], [글자 굵게], [본문 중간에 사진 삽입] 버튼으로 글과 사진을 자유롭게 배치해 보세요.',
  minHeightClass = 'min-h-[300px]',
  uploadFolder = 'product-editor',
}, ref) => {
  const editorWrapperRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);
  const sectionSlotFileInputRef = useRef<HTMLInputElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedHtmlRef = useRef<string>('');
  const isComposingRef = useRef<boolean>(false);
  const selectedImgRef = useRef<HTMLImageElement | null>(null);
  const pendingReplaceImgRef = useRef<HTMLImageElement | null>(null);
  const pendingSectionSlotRef = useRef<HTMLElement | null>(null);

  useImperativeHandle(ref, () => ({
    getHtml: () => {
      const el = editorRef.current;
      return el ? sanitizeRichHtml(el.innerHTML) : sanitizeRichHtml(value || '');
    },
  }), [value]);

  const [fontSize, setFontSize] = useState<string>('15px');
  const [isBoldActive, setIsBoldActive] = useState<boolean>(false);
  const [isHeadingActive, setIsHeadingActive] = useState<boolean>(false);
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);
  const [isReplacingImage, setIsReplacingImage] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [selectedImgRect, setSelectedImgRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    barTop: number;
    barLeft: number;
  } | null>(null);
  const [imageWidthInput, setImageWidthInput] = useState<string>('100');
  const [selectedImageAlign, setSelectedImageAlign] = useState<'left' | 'center' | 'right'>('center');
  const [selectedImageNav, setSelectedImageNav] = useState<{ canPrev: boolean; canNext: boolean }>({
    canPrev: false,
    canNext: false,
  });
  const [isEmpty, setIsEmpty] = useState<boolean>(
    () =>
      !stripHtmlToPlainText(value) &&
      !/<(img|section)\b/i.test(value || '') &&
      !/data-mango-section=/i.test(value || '')
  );

  const hydrateBrochureSections = useCallback((rootEl: HTMLElement) => {
    const sections = Array.from(rootEl.querySelectorAll('[data-mango-section]')) as HTMLElement[];
    sections.forEach((sec) => {
      const layout = (sec.getAttribute('data-mango-section') || 'two-col') as PhotoSectionLayoutType;
      sec.setAttribute('contenteditable', 'false');
      sec.className =
        'my-4 rounded-2xl border border-[#0A7E54]/25 bg-[#F8FBF9] p-3.5 sm:p-4 space-y-3 select-none';

      // Remove existing editor-only chrome before re-hydrating cleanly
      sec.querySelectorAll('[data-mango-editor-only="true"]').forEach((n) => n.remove());

      const layoutLabel =
        layout === 'two-col'
          ? '템플릿 A · 2단 나란히 포토 섹션'
          : layout === 'bento-3'
            ? '템플릿 B · 3장 매거진 와이드 그리드'
            : '템플릿 C · 3열 포인트 카드 섹션';

      const headerBar = document.createElement('div');
      headerBar.setAttribute('data-mango-editor-only', 'true');
      headerBar.setAttribute('contenteditable', 'false');
      headerBar.className =
        'flex items-center justify-between gap-2 pb-2 border-b border-emerald-900/10';
      headerBar.innerHTML = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#0A7E54] text-[11px] font-extrabold">📐 ${layoutLabel}</span><button type="button" data-mango-action="delete-section" class="px-2.5 py-1 rounded-lg bg-white hover:bg-red-50 text-gray-500 hover:text-red-600 border border-gray-200 hover:border-red-200 text-[11px] font-bold transition cursor-pointer">틀 삭제</button>`;
      sec.insertBefore(headerBar, sec.firstChild);

      const categoryEl = sec.querySelector('[data-mango-part="category"]') as HTMLElement | null;
      if (categoryEl) {
        categoryEl.setAttribute('contenteditable', 'true');
        categoryEl.setAttribute('data-placeholder', '상단 라벨 (예: 골프장 소개 / 숙소·레스토랑)');
        categoryEl.className =
          'inline-block min-w-[160px] max-w-full px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-xs font-extrabold text-[#0A7E54] outline-none focus:border-[#0A7E54] empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400 empty:before:font-medium cursor-text select-text';
      }

      const titleEl = sec.querySelector('[data-mango-part="title"]') as HTMLElement | null;
      if (titleEl) {
        titleEl.setAttribute('contenteditable', 'true');
        titleEl.setAttribute('data-placeholder', '굵은 섹션 제목을 입력하세요');
        titleEl.className =
          'w-full px-3 py-2 rounded-xl bg-white border border-gray-200 focus:border-[#0A7E54] text-sm sm:text-base font-extrabold text-gray-900 outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400 empty:before:font-semibold cursor-text select-text';
      }

      const descEl = sec.querySelector('[data-mango-part="desc"]') as HTMLElement | null;
      if (descEl) {
        descEl.setAttribute('contenteditable', 'true');
        descEl.setAttribute('data-placeholder', '사진 아래에 표시될 상세 설명을 입력하세요...');
        descEl.className =
          'w-full min-h-[70px] px-3 py-2.5 rounded-xl bg-white border border-gray-200 focus:border-[#0A7E54] text-xs sm:text-sm text-gray-800 leading-relaxed outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400 cursor-text select-text';
      }

      const gridEl = sec.querySelector('[data-mango-part="grid"]') as HTMLElement | null;
      if (gridEl) {
        if (layout === 'two-col') {
          gridEl.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';
        } else if (layout === 'bento-3') {
          gridEl.className = 'grid grid-cols-2 gap-2.5 sm:gap-3';
        } else {
          gridEl.className = 'grid grid-cols-1 sm:grid-cols-3 gap-3';
        }
      }

      const cards = Array.from(sec.querySelectorAll('[data-mango-part="card"]')) as HTMLElement[];
      cards.forEach((card) => {
        card.className =
          'bg-white rounded-2xl border border-black/[0.07] p-2.5 flex flex-col gap-2 shadow-2xs';
        if (layout === 'three-card' && !card.querySelector('[data-mango-part="card-desc"]')) {
          const cardDesc = document.createElement('div');
          cardDesc.setAttribute('data-mango-part', 'card-desc');
          card.appendChild(cardDesc);
        }
      });

      const nums = Array.from(sec.querySelectorAll('[data-mango-part="num"]')) as HTMLElement[];
      nums.forEach((numEl) => {
        numEl.setAttribute('contenteditable', 'false');
        numEl.className =
          'inline-block w-fit px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#0A7E54]/20 text-[11px] font-extrabold text-[#0A7E54] tracking-wider tabular-nums';
      });

      const subtitles = Array.from(
        sec.querySelectorAll('[data-mango-part="subtitle"]')
      ) as HTMLElement[];
      subtitles.forEach((subEl) => {
        subEl.setAttribute('contenteditable', 'true');
        subEl.setAttribute('data-placeholder', '포인트 소제목 입력');
        subEl.className =
          'w-full px-2 py-1.5 rounded-lg bg-gray-50 focus:bg-white border border-gray-200 focus:border-[#0A7E54] text-xs font-bold text-gray-900 outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400 empty:before:font-medium cursor-text select-text';
      });

      const cardDescs = Array.from(
        sec.querySelectorAll('[data-mango-part="card-desc"]')
      ) as HTMLElement[];
      cardDescs.forEach((cdEl) => {
        cdEl.setAttribute('contenteditable', 'true');
        cdEl.setAttribute('data-placeholder', '간단 설명을 입력하세요...');
        cdEl.className =
          'w-full min-h-[44px] px-2 py-1.5 rounded-lg bg-gray-50 focus:bg-white border border-gray-200 focus:border-[#0A7E54] text-[11px] text-gray-700 leading-relaxed outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400 cursor-text select-text';
      });

      const slots = Array.from(sec.querySelectorAll('[data-mango-part="slot"]')) as HTMLElement[];
      slots.forEach((slotEl, sIdx) => {
        slotEl.setAttribute('contenteditable', 'false');
        const isWideBento = layout === 'bento-3' && sIdx === 0;
        const aspectCls = isWideBento
          ? 'col-span-2 aspect-[16/9] sm:aspect-[2/1]'
          : 'aspect-[4/3]';
        const img = slotEl.querySelector('img');
        if (img && (img.getAttribute('src') || '').trim()) {
          slotEl.className = `relative group rounded-2xl overflow-hidden border border-black/[0.08] bg-gray-100 cursor-pointer ${aspectCls}`;
          img.className = 'w-full h-full object-cover m-0 rounded-none block pointer-events-none';
          img.removeAttribute('style');
          const clearBtn = document.createElement('button');
          clearBtn.type = 'button';
          clearBtn.setAttribute('data-mango-editor-only', 'true');
          clearBtn.setAttribute('data-mango-action', 'clear-slot');
          clearBtn.setAttribute('aria-label', '슬롯 사진 비우기');
          clearBtn.className =
            'absolute top-2 right-2 w-6 h-6 rounded-lg bg-black/70 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center shadow-xs transition cursor-pointer z-10';
          clearBtn.textContent = '✕';
          slotEl.appendChild(clearBtn);
        } else {
          slotEl.className = `relative group rounded-2xl overflow-hidden border-2 border-dashed border-gray-300 hover:border-[#0A7E54] bg-white hover:bg-[#ECFDF5]/40 cursor-pointer flex items-center justify-center ${aspectCls}`;
          const hint = document.createElement('div');
          hint.setAttribute('data-mango-editor-only', 'true');
          hint.setAttribute('contenteditable', 'false');
          hint.className =
            'pointer-events-none flex flex-col items-center justify-center gap-1 px-2 text-center';
          hint.innerHTML = `<span class="w-8 h-8 rounded-full bg-emerald-50 text-[#0A7E54] flex items-center justify-center text-sm">📷</span><span class="text-[11px] font-bold text-gray-600">${
            isWideBento ? '클릭하여 상단 와이드 사진 추가' : '클릭하여 사진 추가'
          }</span>`;
          slotEl.appendChild(hint);
        }
      });
    });
  }, []);

  const clearSelectedImage = useCallback(() => {
    selectedImgRef.current = null;
    setSelectedImgRect(null);
  }, []);

  const syncImageMetaState = useCallback((img: HTMLImageElement) => {
    const rawWidth = (img.style.width || '').trim();
    const match = rawWidth.match(/^(\d+(?:\.\d+)?)%$/);
    if (match) {
      const clamped = Math.min(100, Math.max(10, Math.round(Number(match[1]))));
      setImageWidthInput(String(clamped));
    } else {
      setImageWidthInput('100');
    }

    const parent = img.parentElement;
    const rawAlign =
      parent && parent !== editorRef.current
        ? (parent.style.textAlign || '').toLowerCase()
        : '';
    if (rawAlign === 'left' || rawAlign === 'right' || rawAlign === 'center') {
      setSelectedImageAlign(rawAlign);
    } else {
      setSelectedImageAlign('center');
    }

    const el = editorRef.current;
    if (el) {
      const allImgs = Array.from(el.querySelectorAll('img'));
      const idx = allImgs.indexOf(img);
      setSelectedImageNav({
        canPrev: idx > 0,
        canNext: idx >= 0 && idx < allImgs.length - 1,
      });
    } else {
      setSelectedImageNav({ canPrev: false, canNext: false });
    }
  }, []);

  const updateSelectedImageOverlay = useCallback(() => {
    const img = selectedImgRef.current;
    const el = editorRef.current;
    const wrapper = editorWrapperRef.current;
    if (!img || !el || !wrapper || !el.contains(img)) {
      selectedImgRef.current = null;
      setSelectedImgRect(null);
      return;
    }

    const imgRect = img.getBoundingClientRect();
    const wrapperRect = wrapper.getBoundingClientRect();
    const editorRect = el.getBoundingClientRect();

    if (
      imgRect.width <= 0 ||
      imgRect.height <= 0 ||
      imgRect.bottom < editorRect.top + 8 ||
      imgRect.top > editorRect.bottom - 8
    ) {
      setSelectedImgRect(null);
      return;
    }

    const top = imgRect.top - wrapperRect.top;
    const left = imgRect.left - wrapperRect.left;
    const width = imgRect.width;
    const height = imgRect.height;

    const estimatedBarHeight = 84;
    const barTop =
      top >= estimatedBarHeight + 10
        ? top - estimatedBarHeight - 6
        : Math.max(8, Math.min(wrapperRect.height - estimatedBarHeight - 8, top + 8));

    const maxBarWidth = Math.min(540, Math.max(260, wrapperRect.width - 16));
    const barLeft = Math.max(
      8,
      Math.min(left, Math.max(8, wrapperRect.width - maxBarWidth - 8))
    );

    setSelectedImgRect({ top, left, width, height, barTop, barLeft });
    syncImageMetaState(img);
  }, [syncImageMetaState]);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const incomingRaw = value || '';

    // Never overwrite live contentEditable DOM when the prop echoes our own emitted HTML
    if (incomingRaw === lastEmittedHtmlRef.current) {
      const plain = stripHtmlToPlainText(incomingRaw);
      const hasMediaOrSection =
        /<(img|section)\b/i.test(incomingRaw) || /data-mango-section=/i.test(incomingRaw);
      setIsEmpty(!plain && !hasMediaOrSection);
      return;
    }

    const normalizedIncoming = normalizeLegacyPlainTextToHtml(incomingRaw);
    if (normalizedIncoming !== lastEmittedHtmlRef.current && el.innerHTML !== normalizedIncoming) {
      el.innerHTML = normalizedIncoming;
      hydrateBrochureSections(el);
      lastEmittedHtmlRef.current = normalizedIncoming;
      savedRangeRef.current = null;
      clearSelectedImage();
    }
    const plain = stripHtmlToPlainText(normalizedIncoming);
    const hasMediaOrSection =
      /<(img|section)\b/i.test(normalizedIncoming) ||
      /data-mango-section=/i.test(normalizedIncoming);
    setIsEmpty(!plain && !hasMediaOrSection);
  }, [value, clearSelectedImage, hydrateBrochureSections]);

  useEffect(() => {
    const handleDocumentMouseDown = (e: MouseEvent) => {
      if (isReplacingImage) return;
      if (editorWrapperRef.current && !editorWrapperRef.current.contains(e.target as Node)) {
        clearSelectedImage();
      }
    };
    const handleWindowResize = () => {
      if (selectedImgRef.current) {
        updateSelectedImageOverlay();
      }
    };
    document.addEventListener('mousedown', handleDocumentMouseDown);
    window.addEventListener('resize', handleWindowResize);
    return () => {
      document.removeEventListener('mousedown', handleDocumentMouseDown);
      window.removeEventListener('resize', handleWindowResize);
    };
  }, [clearSelectedImage, updateSelectedImageOverlay, isReplacingImage]);

  const refreshToolbarState = () => {
    const el = editorRef.current;
    const sel = typeof window !== 'undefined' ? window.getSelection() : null;
    if (!el || !sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;

    try {
      setIsBoldActive(Boolean(document.queryCommandState('bold')));
    } catch {
      setIsBoldActive(false);
    }

    let node: Node | null = range.startContainer;
    let headingFound = false;
    while (node && node !== el) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const tagName = (node as HTMLElement).tagName;
        if (tagName === 'H1' || tagName === 'H2' || tagName === 'H3') {
          headingFound = true;
          break;
        }
      }
      node = node.parentNode;
    }
    setIsHeadingActive(headingFound);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    const el = editorRef.current;
    if (!sel || !el || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
      refreshToolbarState();
    }
  };

  const restoreSelection = (): Range | null => {
    const el = editorRef.current;
    if (!el) return null;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return null;
    if (savedRangeRef.current && el.contains(savedRangeRef.current.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return savedRangeRef.current;
    }
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    savedRangeRef.current = range.cloneRange();
    return range;
  };

  const emitChange = (forceEmit = false) => {
    const el = editorRef.current;
    if (!el) return;
    const cleanHtml = sanitizeRichHtml(el.innerHTML);
    const plain = stripHtmlToPlainText(cleanHtml);
    const hasMediaOrSection =
      /<(img|section)\b/i.test(cleanHtml) || /data-mango-section=/i.test(cleanHtml);
    setIsEmpty(!plain && !hasMediaOrSection);

    if (forceEmit || cleanHtml !== lastEmittedHtmlRef.current) {
      lastEmittedHtmlRef.current = cleanHtml;
      onChange(cleanHtml);
    }
  };

  const runExecCommand = (command: string, commandValue?: string) => {
    restoreSelection();
    try {
      document.execCommand(command, false, commandValue);
    } catch (err) {
      console.warn('execCommand error:', command, err);
    }
    saveSelection();
    refreshToolbarState();
    emitChange(true);
  };

  const handleToggleHeading = () => {
    const el = editorRef.current;
    if (!el) return;
    const range = restoreSelection();
    if (!range) return;

    let insideHeading = false;
    let node: Node | null = range.startContainer;
    while (node && node !== el) {
      if (node.nodeType === Node.ELEMENT_NODE && /^H[1-3]$/.test((node as HTMLElement).tagName)) {
        insideHeading = true;
        break;
      }
      node = node.parentNode;
    }

    try {
      document.execCommand('formatBlock', false, insideHeading ? 'p' : 'h2');
    } catch (err) {
      console.warn('Heading toggle error:', err);
    }
    saveSelection();
    refreshToolbarState();
    emitChange(true);
  };

  const handleFontSizeChange = (nextSize: string) => {
    setFontSize(nextSize);
    const el = editorRef.current;
    if (!el) return;
    const range = restoreSelection();

    if (range && range.collapsed) {
      const span = document.createElement('span');
      span.style.fontSize = nextSize;
      span.innerHTML = '&#8203;';
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(span.firstChild || span, 1);
      nextRange.collapse(true);
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
      savedRangeRef.current = nextRange.cloneRange();
      emitChange(true);
      return;
    }

    try {
      document.execCommand('fontSize', false, '7');
      const legacyFonts = el.querySelectorAll('font[size="7"]');
      legacyFonts.forEach((fontEl) => {
        const span = document.createElement('span');
        span.style.fontSize = nextSize;
        while (fontEl.firstChild) {
          span.appendChild(fontEl.firstChild);
        }
        fontEl.parentNode?.replaceChild(span, fontEl);
      });
    } catch (err) {
      console.warn('Font size command error:', err);
    }
    saveSelection();
    emitChange(true);
  };

  const stripWhitespaceNodesInContainer = (container: HTMLElement) => {
    Array.from(container.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE && !(child.textContent || '').trim()) {
        child.remove();
      }
    });
  };

  const getImageWidthPercent = (img: HTMLImageElement): number => {
    const match = (img.style.width || '').trim().match(/^(\d+(?:\.\d+)?)%$/);
    if (match) return Math.min(100, Math.max(10, Number(match[1])));
    return 100;
  };

  const isEmptySpacerBlock = (node: Node | null): node is HTMLElement => {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    const el = node as HTMLElement;
    if (el.querySelector('img')) return false;
    return !(el.textContent || '').trim();
  };

  const isImageOnlyContainer = (node: Node | null): node is HTMLElement => {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    const el = node as HTMLElement;
    if (!/^(FIGURE|P|DIV)$/.test(el.tagName)) return false;
    const imgs = el.querySelectorAll('img');
    if (imgs.length === 0) return false;
    return !(el.textContent || '').trim();
  };

  const ensureImageBlockWrapper = (img: HTMLImageElement, editorEl: HTMLElement): HTMLElement => {
    const parent = img.parentElement;
    if (parent && parent !== editorEl && /^(FIGURE|P|DIV)$/.test(parent.tagName)) {
      if (!parent.style.textAlign) parent.style.textAlign = 'center';
      return parent;
    }
    const figure = document.createElement('figure');
    figure.style.textAlign = 'center';
    figure.style.margin = '14px 0';
    img.parentNode?.insertBefore(figure, img);
    figure.appendChild(img);
    return figure;
  };

  const applyImageWidthValue = (rawPercent: number) => {
    const img = selectedImgRef.current;
    const el = editorRef.current;
    if (!img || !el || !el.contains(img)) return;

    const clamped = Number.isNaN(rawPercent)
      ? 100
      : Math.min(100, Math.max(10, Math.round(rawPercent)));
    setImageWidthInput(String(clamped));

    img.style.width = `${clamped}%`;
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    img.style.display = 'inline-block';
    img.style.verticalAlign = 'top';
    img.style.margin = clamped >= 100 ? '6px 0' : '6px 0.6%';

    let container = ensureImageBlockWrapper(img, el);
    stripWhitespaceNodesInContainer(container);

    // If set to 100% inside a shared row container, split onto its own clean block
    const imgsInContainer = Array.from(container.querySelectorAll('img'));
    if (clamped >= 100 && imgsInContainer.length > 1) {
      const soloFigure = document.createElement('figure');
      soloFigure.style.textAlign = container.style.textAlign || 'center';
      soloFigure.style.margin = '14px 0';
      const idxInContainer = imgsInContainer.indexOf(img);
      const nextAfterContainer = container.nextSibling;
      el.insertBefore(soloFigure, idxInContainer === 0 ? container : nextAfterContainer);
      soloFigure.appendChild(img);
      container = soloFigure;
    } else if (clamped < 100 && imgsInContainer.length === 1 && isImageOnlyContainer(container)) {
      // Automatically group with an immediately adjacent (< 100%) image row if widths fit <= 100%
      let prevNode: Node | null = container.previousSibling;
      const prevSpacers: HTMLElement[] = [];
      while (prevNode && isEmptySpacerBlock(prevNode)) {
        prevSpacers.push(prevNode);
        prevNode = prevNode.previousSibling;
      }

      if (isImageOnlyContainer(prevNode)) {
        const prevImgs = Array.from(prevNode.querySelectorAll('img'));
        const prevSum = prevImgs.reduce((sum, im) => sum + getImageWidthPercent(im), 0);
        if (prevImgs.every((im) => getImageWidthPercent(im) < 100) && prevSum + clamped <= 100) {
          prevNode.appendChild(img);
          stripWhitespaceNodesInContainer(prevNode);
          prevSpacers.forEach((sp) => sp.remove());
          container.remove();
          container = prevNode;
        }
      } else {
        let nextNode: Node | null = container.nextSibling;
        const nextSpacers: HTMLElement[] = [];
        while (nextNode && isEmptySpacerBlock(nextNode)) {
          nextSpacers.push(nextNode);
          nextNode = nextNode.nextSibling;
        }
        if (isImageOnlyContainer(nextNode)) {
          const nextImgs = Array.from(nextNode.querySelectorAll('img'));
          const nextSum = nextImgs.reduce((sum, im) => sum + getImageWidthPercent(im), 0);
          if (nextImgs.every((im) => getImageWidthPercent(im) < 100) && nextSum + clamped <= 100) {
            nextNode.insertBefore(img, nextNode.firstChild);
            stripWhitespaceNodesInContainer(nextNode);
            nextSpacers.forEach((sp) => sp.remove());
            container.remove();
            container = nextNode;
          }
        }
      }
    }

    requestAnimationFrame(() => updateSelectedImageOverlay());
    emitChange(true);
  };

  const applyImageAlignment = (align: 'left' | 'center' | 'right') => {
    const img = selectedImgRef.current;
    const el = editorRef.current;
    if (!img || !el || !el.contains(img)) return;
    const container = ensureImageBlockWrapper(img, el);
    container.style.textAlign = align;
    setSelectedImageAlign(align);
    requestAnimationFrame(() => updateSelectedImageOverlay());
    emitChange(true);
  };

  const swapSelectedImageOrder = (direction: 'prev' | 'next') => {
    const img = selectedImgRef.current;
    const el = editorRef.current;
    if (!img || !el || !el.contains(img)) return;
    const allImgs = Array.from(el.querySelectorAll('img'));
    const idx = allImgs.indexOf(img);
    const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
    if (idx === -1 || targetIdx < 0 || targetIdx >= allImgs.length) return;
    const targetImg = allImgs[targetIdx];
    const imgParent = img.parentElement;
    const targetParent = targetImg.parentElement;
    if (!imgParent || !targetParent) return;

    const placeholder = document.createTextNode('');
    targetParent.insertBefore(placeholder, targetImg);
    imgParent.insertBefore(targetImg, img);
    targetParent.insertBefore(img, placeholder);
    placeholder.remove();

    if (imgParent instanceof HTMLElement) stripWhitespaceNodesInContainer(imgParent);
    if (targetParent instanceof HTMLElement && targetParent !== imgParent) {
      stripWhitespaceNodesInContainer(targetParent);
    }

    requestAnimationFrame(() => updateSelectedImageOverlay());
    emitChange(true);
  };

  const insertImageAtCursor = (imageUrl: string, altText: string) => {
    const el = editorRef.current;
    if (!el) return;
    const range = restoreSelection();
    if (!range) return;

    if (!range.collapsed) {
      range.deleteContents();
    }

    const figure = document.createElement('figure');
    figure.style.textAlign = 'center';
    figure.style.margin = '14px 0';

    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = altText || '상품 상세 사진';
    img.style.width = '100%';
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    img.style.borderRadius = '12px';
    img.style.margin = '6px 0';
    img.style.display = 'inline-block';
    img.style.verticalAlign = 'top';
    figure.appendChild(img);

    // Find top-level block child inside editorRef containing the cursor
    let topBlock: HTMLElement | null = null;
    let cursorNode: Node | null = range.startContainer;
    while (cursorNode && cursorNode !== el) {
      if (
        cursorNode.parentNode === el &&
        cursorNode.nodeType === Node.ELEMENT_NODE &&
        BLOCK_TAGS.has((cursorNode as HTMLElement).tagName)
      ) {
        topBlock = cursorNode as HTMLElement;
        break;
      }
      cursorNode = cursorNode.parentNode;
    }

    const trailingParagraph = document.createElement('p');

    if (topBlock && topBlock.parentNode === el) {
      // Split the block cleanly at the exact caret so text after cursor flows below the photo
      const tailRange = document.createRange();
      tailRange.setStart(range.startContainer, range.startOffset);
      tailRange.setEnd(topBlock, topBlock.childNodes.length);
      const tailFragment = tailRange.extractContents();
      trailingParagraph.appendChild(tailFragment);

      const hasTrailingContent =
        Boolean((trailingParagraph.textContent || '').trim()) ||
        Boolean(trailingParagraph.querySelector('img, br'));
      if (!hasTrailingContent) {
        trailingParagraph.innerHTML = '<br>';
      }

      const nextSibling = topBlock.nextSibling;
      el.insertBefore(trailingParagraph, nextSibling);
      el.insertBefore(figure, trailingParagraph);

      // Remove leading block if it became completely empty
      const hasLeadingContent =
        Boolean((topBlock.textContent || '').trim()) ||
        Boolean(topBlock.querySelector('img'));
      if (!hasLeadingContent && topBlock.parentNode === el) {
        el.removeChild(topBlock);
      }
    } else {
      trailingParagraph.innerHTML = '<br>';
      range.insertNode(trailingParagraph);
      range.insertNode(figure);
    }

    const afterRange = document.createRange();
    afterRange.setStart(trailingParagraph, 0);
    afterRange.collapse(true);

    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(afterRange);
    }
    savedRangeRef.current = afterRange.cloneRange();
    refreshToolbarState();
    emitChange(true);

    requestAnimationFrame(() => {
      try {
        img.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } catch {
        // ignore scroll errors
      }
    });
  };

  const insertBrochureSectionAtCursor = (layout: PhotoSectionLayoutType) => {
    const el = editorRef.current;
    if (!el) return;
    clearSelectedImage();
    const range = restoreSelection();
    if (!range) return;

    if (!range.collapsed) {
      range.deleteContents();
    }

    const sec = document.createElement('section');
    sec.setAttribute('data-mango-section', layout);

    if (layout === 'two-col' || layout === 'bento-3') {
      const cat = document.createElement('div');
      cat.setAttribute('data-mango-part', 'category');
      cat.textContent = layout === 'two-col' ? '골프장 소개' : '숙소 · 레스토랑';
      sec.appendChild(cat);

      const title = document.createElement('div');
      title.setAttribute('data-mango-part', 'title');
      sec.appendChild(title);

      const grid = document.createElement('div');
      grid.setAttribute('data-mango-part', 'grid');
      const slotCount = layout === 'two-col' ? 2 : 3;
      for (let i = 0; i < slotCount; i++) {
        const slot = document.createElement('div');
        slot.setAttribute('data-mango-part', 'slot');
        slot.setAttribute('data-mango-slot-idx', String(i));
        grid.appendChild(slot);
      }
      sec.appendChild(grid);

      const desc = document.createElement('div');
      desc.setAttribute('data-mango-part', 'desc');
      sec.appendChild(desc);
    } else {
      const grid = document.createElement('div');
      grid.setAttribute('data-mango-part', 'grid');
      for (let i = 0; i < 3; i++) {
        const card = document.createElement('div');
        card.setAttribute('data-mango-part', 'card');

        const slot = document.createElement('div');
        slot.setAttribute('data-mango-part', 'slot');
        slot.setAttribute('data-mango-slot-idx', String(i));
        slot.setAttribute('data-mango-num', `0${i + 1}`);
        card.appendChild(slot);

        const num = document.createElement('div');
        num.setAttribute('data-mango-part', 'num');
        num.textContent = `0${i + 1}`;
        card.appendChild(num);

        const sub = document.createElement('div');
        sub.setAttribute('data-mango-part', 'subtitle');
        card.appendChild(sub);

        const cardDesc = document.createElement('div');
        cardDesc.setAttribute('data-mango-part', 'card-desc');
        card.appendChild(cardDesc);

        grid.appendChild(card);
      }
      sec.appendChild(grid);
    }

    // Insert cleanly at top-level cursor block
    let topBlock: HTMLElement | null = null;
    let cursorNode: Node | null = range.startContainer;
    while (cursorNode && cursorNode !== el) {
      if (
        cursorNode.parentNode === el &&
        cursorNode.nodeType === Node.ELEMENT_NODE &&
        BLOCK_TAGS.has((cursorNode as HTMLElement).tagName)
      ) {
        topBlock = cursorNode as HTMLElement;
        break;
      }
      cursorNode = cursorNode.parentNode;
    }

    const trailingParagraph = document.createElement('p');
    trailingParagraph.innerHTML = '<br>';

    if (topBlock && topBlock.parentNode === el) {
      el.insertBefore(trailingParagraph, topBlock.nextSibling);
      el.insertBefore(sec, trailingParagraph);
    } else {
      el.appendChild(sec);
      el.appendChild(trailingParagraph);
    }

    hydrateBrochureSections(el);
    emitChange(true);

    requestAnimationFrame(() => {
      try {
        sec.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } catch {
        // ignore scroll errors
      }
    });
  };

  const uploadAndInsertFiles = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    setIsUploadingImage(true);
    setUploadProgress(0);
    setUploadNotice(null);

    try {
      let supabaseCount = 0;
      let insertedCount = 0;
      for (let i = 0; i < imageFiles.length; i++) {
        const file = imageFiles[i];
        if (file.size > 20 * 1024 * 1024) {
          await appAlert(`'${file.name}' 파일 용량이 20MB를 초과합니다.`);
          continue;
        }
        const res = await uploadEditorImageToSupabaseStorage(
          file,
          (p) => {
            setUploadProgress(p);
          },
          uploadFolder
        );
        if (res.provider === 'supabase_storage') {
          supabaseCount += 1;
        }
        insertImageAtCursor(res.url, file.name.replace(/\.[^.]+$/, ''));
        insertedCount += 1;
      }
      if (insertedCount > 0) {
        setUploadNotice(
          supabaseCount > 0
            ? 'Supabase Storage 업로드 및 본문 삽입 완료'
            : '이미지 본문 삽입 완료'
        );
        setTimeout(() => setUploadNotice(null), 2800);
      }
    } catch (err: any) {
      console.error('Editor image upload failed:', err);
      await appAlert(`이미지 업로드 중 오류가 발생했습니다: ${err?.message || '잠시 후 다시 시도해 주세요.'}`);
    } finally {
      setIsUploadingImage(false);
      setUploadProgress(0);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await uploadAndInsertFiles(files);
    }
    e.target.value = '';
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const clipboardFiles = e.clipboardData?.files;
    if (clipboardFiles && clipboardFiles.length > 0) {
      const hasImage = Array.from(clipboardFiles).some((f) => f.type.startsWith('image/'));
      if (hasImage) {
        e.preventDefault();
        saveSelection();
        await uploadAndInsertFiles(clipboardFiles);
      }
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    const droppedFiles = e.dataTransfer?.files;
    if (droppedFiles && droppedFiles.length > 0) {
      const hasImage = Array.from(droppedFiles).some((f) => f.type.startsWith('image/'));
      if (hasImage) {
        e.preventDefault();
        saveSelection();
        await uploadAndInsertFiles(droppedFiles);
      }
    }
  };

  return (
    <div className="border border-gray-200 rounded-2xl bg-white shadow-xs focus-within:border-[#0A7E54] focus-within:ring-2 focus-within:ring-[#0A7E54]/15 transition-all">
      {/* Toolbar */}
      <div className="bg-[#F8FAF9] border-b border-gray-200 rounded-t-2xl px-2.5 py-2 flex flex-wrap items-center gap-1.5">
        {/* Core Requested Toolbar Actions: [제목 크게], [글자 굵게], [본문 중간에 사진 삽입] */}
        <button
          type="button"
          title="제목 크게 (클릭 시 큰 제목 서식 적용/해제)"
          onMouseDown={(e) => {
            e.preventDefault();
            handleToggleHeading();
          }}
          className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
            isHeadingActive
              ? 'bg-[#0A7E54] text-white border-[#0A7E54] shadow-2xs'
              : 'bg-white text-gray-800 border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40'
          }`}
        >
          <Heading2 className="w-3.5 h-3.5 shrink-0" />
          <span>제목 크게</span>
        </button>

        <button
          type="button"
          title="글자 굵게"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('bold');
          }}
          className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
            isBoldActive
              ? 'bg-[#0A7E54] text-white border-[#0A7E54] shadow-2xs'
              : 'bg-white text-gray-800 border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40'
          }`}
        >
          <Bold className="w-3.5 h-3.5 shrink-0" />
          <span>글자 굵게</span>
        </button>

        <div className="w-px h-5 bg-gray-200 mx-0.5 hidden sm:block" />

        {/* Font Size */}
        <select
          aria-label="글자 크기"
          value={fontSize}
          onMouseDown={() => saveSelection()}
          onChange={(e) => handleFontSizeChange(e.target.value)}
          className="h-8 px-2 rounded-lg border border-gray-200 bg-white text-xs font-bold text-gray-800 outline-none focus:border-[#0A7E54] cursor-pointer"
        >
          {FONT_SIZE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {/* Secondary Text Formatting */}
        <button
          type="button"
          title="기울임"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('italic');
          }}
          className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40 flex items-center justify-center text-gray-700 transition cursor-pointer"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="밑줄"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('underline');
          }}
          className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40 flex items-center justify-center text-gray-700 transition cursor-pointer"
        >
          <Underline className="w-4 h-4" />
        </button>

        {/* Text Colors */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-1.5 h-8">
          {TEXT_COLOR_OPTIONS.map((item) => (
            <button
              key={item.color}
              type="button"
              title={item.label}
              onMouseDown={(e) => {
                e.preventDefault();
                runExecCommand('foreColor', item.color);
              }}
              className="w-4 h-4 rounded-full border border-black/15 hover:scale-115 transition-transform cursor-pointer"
              style={{ backgroundColor: item.color }}
              aria-label={item.label}
            />
          ))}
        </div>

        {/* Alignment */}
        <button
          type="button"
          title="왼쪽 정렬"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('justifyLeft');
          }}
          className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40 flex items-center justify-center text-gray-700 transition cursor-pointer"
        >
          <AlignLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="가운데 정렬"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('justifyCenter');
          }}
          className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40 flex items-center justify-center text-gray-700 transition cursor-pointer"
        >
          <AlignCenter className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="오른쪽 정렬"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('justifyRight');
          }}
          className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40 flex items-center justify-center text-gray-700 transition cursor-pointer"
        >
          <AlignRight className="w-4 h-4" />
        </button>

        {/* Lists & Divider */}
        <button
          type="button"
          title="글머리 기호"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('insertUnorderedList');
          }}
          className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40 flex items-center justify-center text-gray-700 transition cursor-pointer"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="번호 목록"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('insertOrderedList');
          }}
          className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40 flex items-center justify-center text-gray-700 transition cursor-pointer"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          title="구분선 삽입"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('insertHorizontalRule');
          }}
          className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40 flex items-center justify-center text-gray-700 transition cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>

        {/* Photo Section Brochure Template Picker */}
        <PhotoSectionTemplatePicker
          preserveFocus
          disabled={isUploadingImage}
          onBeforeOpen={saveSelection}
          onSelectLayout={insertBrochureSectionAtCursor}
          buttonClassName="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white hover:bg-[#ECFDF5] text-[#0A7E54] border border-[#0A7E54]/35 font-bold text-xs transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
        />

        {/* Image Upload & Insert CTA */}
        <button
          type="button"
          disabled={isUploadingImage}
          onMouseDown={(e) => {
            e.preventDefault();
            saveSelection();
          }}
          onTouchStart={() => saveSelection()}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0A7E54] hover:bg-[#086945] text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <ImagePlus className="w-3.5 h-3.5 shrink-0" />
          <span>{isUploadingImage ? `업로드 ${uploadProgress}%` : '본문 중간에 사진 삽입'}</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileInputChange}
          className="hidden"
        />
        <input
          ref={sectionSlotFileInputRef}
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            const slotEl = pendingSectionSlotRef.current;
            pendingSectionSlotRef.current = null;
            const el = editorRef.current;
            if (!file || !slotEl || !el?.contains(slotEl)) return;
            if (!file.type.startsWith('image/')) return;
            if (file.size > 20 * 1024 * 1024) {
              await appAlert(`'${file.name}' 파일 용량이 20MB를 초과합니다.`);
              return;
            }
            setIsUploadingImage(true);
            setUploadProgress(0);
            setUploadNotice(null);
            try {
              const res = await uploadEditorImageToSupabaseStorage(
                file,
                (p) => setUploadProgress(p),
                uploadFolder
              );
              slotEl.querySelectorAll('img').forEach((n) => n.remove());
              const img = document.createElement('img');
              img.src = res.url;
              img.alt = file.name.replace(/\.[^.]+$/, '') || '포토 섹션 사진';
              slotEl.appendChild(img);
              hydrateBrochureSections(el);
              emitChange(true);
              setUploadNotice('포토 섹션 사진 삽입 완료');
              setTimeout(() => setUploadNotice(null), 2500);
            } catch (err: any) {
              await appAlert(
                `이미지 업로드 중 오류가 발생했습니다: ${err?.message || '잠시 후 다시 시도해 주세요.'}`
              );
            } finally {
              setIsUploadingImage(false);
              setUploadProgress(0);
            }
          }}
          className="hidden"
        />
        <input
          ref={replaceFileInputRef}
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            const targetImg = pendingReplaceImgRef.current || selectedImgRef.current;
            pendingReplaceImgRef.current = null;
            if (!file || !targetImg || !editorRef.current?.contains(targetImg)) return;
            if (!file.type.startsWith('image/')) return;
            if (file.size > 20 * 1024 * 1024) {
              await appAlert(`'${file.name}' 파일 용량이 20MB를 초과합니다.`);
              return;
            }

            setIsReplacingImage(true);
            setIsUploadingImage(true);
            setUploadProgress(0);
            setUploadNotice(null);

            try {
              const res = await uploadEditorImageToSupabaseStorage(
                file,
                (p) => {
                  setUploadProgress(p);
                },
                uploadFolder
              );
              targetImg.src = res.url;
              targetImg.alt = file.name.replace(/\.[^.]+$/, '') || targetImg.alt || '상품 상세 사진';
              selectedImgRef.current = targetImg;
              targetImg.addEventListener('load', () => updateSelectedImageOverlay(), { once: true });
              requestAnimationFrame(() => updateSelectedImageOverlay());
              emitChange(true);
              setUploadNotice(
                res.provider === 'supabase_storage'
                  ? 'Supabase Storage 업로드 및 이미지 교체 완료'
                  : '이미지 교체 완료'
              );
              setTimeout(() => setUploadNotice(null), 2800);
            } catch (err: any) {
              console.error('Editor image replace failed:', err);
              await appAlert(`이미지 교체 중 오류가 발생했습니다: ${err?.message || '잠시 후 다시 시도해 주세요.'}`);
            } finally {
              setIsReplacingImage(false);
              setIsUploadingImage(false);
              setUploadProgress(0);
            }
          }}
          className="hidden"
        />
      </div>

      {/* Upload Status Strip */}
      {(isUploadingImage || uploadNotice) && (
        <div className="px-3 py-1.5 bg-[#ECFDF5] border-b border-[#0A7E54]/15 flex items-center justify-between text-[11px] font-bold text-[#0A7E54]">
          <span>
            {isUploadingImage
              ? isReplacingImage
                ? `Supabase Storage에 새 이미지를 업로드하여 교체하는 중... (${uploadProgress}%)`
                : `Supabase Storage에 이미지를 업로드하여 커서 위치에 삽입하는 중... (${uploadProgress}%)`
              : `✅ ${uploadNotice}`}
          </span>
        </div>
      )}

      {/* Editable Content Area */}
      <div ref={editorWrapperRef} className="relative bg-white overflow-hidden">
        {isEmpty && (
          <div className="pointer-events-none absolute top-4 left-4 right-4 text-xs sm:text-sm text-gray-400 leading-relaxed select-none">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onClick={(e) => {
            const el = editorRef.current;
            const target = e.target as HTMLElement | null;

            const deleteSecBtn = target?.closest('[data-mango-action="delete-section"]');
            if (deleteSecBtn && el) {
              e.preventDefault();
              e.stopPropagation();
              const sec = deleteSecBtn.closest('[data-mango-section]');
              sec?.remove();
              clearSelectedImage();
              emitChange(true);
              return;
            }

            const clearSlotBtn = target?.closest('[data-mango-action="clear-slot"]');
            if (clearSlotBtn && el) {
              e.preventDefault();
              e.stopPropagation();
              const slotEl = clearSlotBtn.closest('[data-mango-part="slot"]') as HTMLElement | null;
              if (slotEl) {
                slotEl.querySelectorAll('img').forEach((n) => n.remove());
                hydrateBrochureSections(el);
                emitChange(true);
              }
              return;
            }

            const slotEl = target?.closest('[data-mango-part="slot"]') as HTMLElement | null;
            if (slotEl && el?.contains(slotEl)) {
              e.preventDefault();
              e.stopPropagation();
              clearSelectedImage();
              pendingSectionSlotRef.current = slotEl;
              sectionSlotFileInputRef.current?.click();
              return;
            }

            if (target?.closest('[data-mango-section]')) {
              clearSelectedImage();
              return;
            }

            if (target && target.tagName === 'IMG' && el?.contains(target)) {
              const imgEl = target as HTMLImageElement;
              selectedImgRef.current = imgEl;
              syncImageMetaState(imgEl);
              updateSelectedImageOverlay();
              return;
            }
            clearSelectedImage();
            if (el && target === el) {
              const lastChild = el.lastElementChild;
              if (lastChild && (lastChild.tagName === 'FIGURE' || lastChild.hasAttribute('data-mango-section'))) {
                const lastRect = lastChild.getBoundingClientRect();
                if (e.clientY > lastRect.bottom) {
                  const p = document.createElement('p');
                  p.innerHTML = '<br>';
                  el.appendChild(p);
                  const r = document.createRange();
                  r.setStart(p, 0);
                  r.collapse(true);
                  const sel = window.getSelection();
                  if (sel) {
                    sel.removeAllRanges();
                    sel.addRange(r);
                  }
                  savedRangeRef.current = r.cloneRange();
                  emitChange(true);
                }
              }
            }
          }}
          onKeyDown={(e) => {
            const sel = window.getSelection();
            const anchorEl =
              sel && sel.rangeCount > 0
                ? sel.anchorNode instanceof HTMLElement
                  ? sel.anchorNode
                  : sel.anchorNode?.parentElement
                : null;
            const partEl = anchorEl?.closest('[data-mango-part]') as HTMLElement | null;
            if (partEl) {
              const partName = partEl.getAttribute('data-mango-part');
              if (
                e.key === 'Enter' &&
                (partName === 'category' || partName === 'title' || partName === 'subtitle')
              ) {
                e.preventDefault();
                return;
              }
              if (e.key === 'Backspace' && !(partEl.textContent || '').trim()) {
                e.preventDefault();
                return;
              }
            }
          }}
          onScroll={updateSelectedImageOverlay}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
            saveSelection();
            emitChange();
          }}
          onInput={() => {
            const el = editorRef.current;
            if (el) {
              const hasContent =
                Boolean((el.textContent || '').trim()) ||
                Boolean(el.querySelector('img, [data-mango-section]'));
              setIsEmpty(!hasContent);
            }
            if (isComposingRef.current) return;
            saveSelection();
            emitChange();
            if (selectedImgRef.current) {
              if (!editorRef.current?.contains(selectedImgRef.current)) {
                clearSelectedImage();
              } else {
                updateSelectedImageOverlay();
              }
            }
          }}
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
          onTouchEnd={saveSelection}
          onFocus={saveSelection}
          onBlur={() => {
            isComposingRef.current = false;
            saveSelection();
            emitChange(true);
          }}
          onPaste={handlePaste}
          onDrop={handleDrop}
          className={`w-full ${minHeightClass} max-h-[520px] overflow-y-auto p-4 text-sm sm:text-[15px] text-gray-800 leading-relaxed outline-none break-keep cursor-text [&_h1]:text-2xl [&_h1]:font-extrabold [&_h1]:text-gray-900 [&_h1]:my-2.5 [&_h2]:text-lg [&_h2]:sm:text-xl [&_h2]:font-extrabold [&_h2]:text-gray-900 [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-gray-900 [&_h3]:my-1.5 [&_p]:my-1.5 [&_figure]:my-3.5 [&_img]:inline-block [&_img]:align-top [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl [&_img]:my-1.5 [&_img]:cursor-pointer [&_img]:transition-shadow hover:[&_img]:ring-2 hover:[&_img]:ring-[#0A7E54]/45 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5`}
        />

        {/* Selected Image Floating Highlight & Mini Layout Control Bar */}
        {selectedImgRect && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute rounded-xl ring-2 ring-[#0A7E54] bg-[#0A7E54]/[0.04] transition-all duration-75"
              style={{
                top: `${selectedImgRect.top}px`,
                left: `${selectedImgRect.left}px`,
                width: `${selectedImgRect.width}px`,
                height: `${selectedImgRect.height}px`,
              }}
            />
            <div
              role="toolbar"
              aria-label="선택된 사진 배치 및 크기 설정"
              className="absolute z-20 flex flex-col gap-1.5 bg-white/95 backdrop-blur-sm border border-black/15 rounded-xl p-2 shadow-xl animate-fade-in max-w-[calc(100%-16px)]"
              style={{
                top: `${selectedImgRect.barTop}px`,
                left: `${selectedImgRect.barLeft}px`,
              }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {/* Row 1: Width Presets + Custom Percentage */}
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { pct: 100, label: '100% (1장 꽉 차게)' },
                  { pct: 48, label: '48% (한 줄에 2장 나란히)' },
                  { pct: 31, label: '31% (한 줄에 3장 나란히)' },
                ].map((preset) => {
                  const isActive = Number(imageWidthInput) === preset.pct;
                  return (
                    <button
                      key={preset.pct}
                      type="button"
                      disabled={isReplacingImage || isUploadingImage}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyImageWidthValue(preset.pct)}
                      className={`h-7 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                        isActive
                          ? 'bg-[#0A7E54] text-white shadow-2xs'
                          : 'bg-gray-100 hover:bg-[#ECFDF5] text-gray-800 hover:text-[#0A7E54] border border-gray-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}

                {/* Custom % Input */}
                <div className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-1.5 h-7">
                  <input
                    type="number"
                    min={10}
                    max={100}
                    step={1}
                    aria-label="사진 너비 퍼센트"
                    value={imageWidthInput}
                    onChange={(e) => setImageWidthInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        applyImageWidthValue(parseInt(imageWidthInput, 10));
                      }
                    }}
                    className="w-10 text-center text-[11px] font-extrabold text-gray-900 bg-white border border-gray-200 rounded px-0.5 py-0.5 outline-none focus:border-[#0A7E54] tabular-nums"
                  />
                  <span className="text-[10px] font-bold text-gray-500">%</span>
                  <button
                    type="button"
                    disabled={isReplacingImage || isUploadingImage}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyImageWidthValue(parseInt(imageWidthInput, 10))}
                    className="h-5 px-1.5 rounded bg-gray-800 hover:bg-[#0A7E54] text-white text-[10px] font-bold transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    적용
                  </button>
                </div>
              </div>

              {/* Row 2: Alignment, Order Swap (◀ / ▶), Replace & Delete */}
              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isReplacingImage || isUploadingImage}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyImageAlignment('left')}
                  className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                    selectedImageAlign === 'left'
                      ? 'bg-[#ECFDF5] text-[#0A7E54] border border-[#0A7E54]/30'
                      : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                  }`}
                >
                  <AlignLeft className="w-3 h-3 shrink-0" />
                  <span>왼쪽 정렬</span>
                </button>
                <button
                  type="button"
                  disabled={isReplacingImage || isUploadingImage}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyImageAlignment('center')}
                  className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                    selectedImageAlign === 'center'
                      ? 'bg-[#ECFDF5] text-[#0A7E54] border border-[#0A7E54]/30'
                      : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                  }`}
                >
                  <AlignCenter className="w-3 h-3 shrink-0" />
                  <span>가운데 정렬</span>
                </button>
                <button
                  type="button"
                  disabled={isReplacingImage || isUploadingImage}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyImageAlignment('right')}
                  className={`inline-flex items-center gap-1 h-7 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                    selectedImageAlign === 'right'
                      ? 'bg-[#ECFDF5] text-[#0A7E54] border border-[#0A7E54]/30'
                      : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200'
                  }`}
                >
                  <AlignRight className="w-3 h-3 shrink-0" />
                  <span>오른쪽 정렬</span>
                </button>

                <div className="w-px h-4 bg-gray-200 mx-0.5 hidden sm:block" />

                <button
                  type="button"
                  title="앞 사진과 순서 바꾸기(◀)"
                  aria-label="앞 사진과 순서 바꾸기"
                  disabled={!selectedImageNav.canPrev || isReplacingImage || isUploadingImage}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => swapSelectedImageOrder('prev')}
                  className="inline-flex items-center gap-0.5 h-7 px-2 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-[11px] font-bold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <ChevronLeft className="w-3 h-3 shrink-0" />
                  <span>◀ 앞</span>
                </button>
                <button
                  type="button"
                  title="뒤 사진과 순서 바꾸기(▶)"
                  aria-label="뒤 사진과 순서 바꾸기"
                  disabled={!selectedImageNav.canNext || isReplacingImage || isUploadingImage}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => swapSelectedImageOrder('next')}
                  className="inline-flex items-center gap-0.5 h-7 px-2 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-[11px] font-bold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <span>뒤 ▶</span>
                  <ChevronRight className="w-3 h-3 shrink-0" />
                </button>

                <div className="w-px h-4 bg-gray-200 mx-0.5 hidden sm:block" />

                <button
                  type="button"
                  disabled={isReplacingImage || isUploadingImage}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    pendingReplaceImgRef.current = selectedImgRef.current;
                    replaceFileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-[#0A7E54] hover:bg-[#086945] text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3 h-3 ${isReplacingImage ? 'animate-spin' : ''}`} />
                  <span>{isReplacingImage ? '교체 중...' : '교체'}</span>
                </button>
                <button
                  type="button"
                  disabled={isReplacingImage || isUploadingImage}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const img = selectedImgRef.current;
                    const el = editorRef.current;
                    if (!img || !el || !el.contains(img)) {
                      clearSelectedImage();
                      return;
                    }
                    const parent = img.parentElement;
                    if (parent && parent !== el) {
                      const isFigure = parent.tagName === 'FIGURE';
                      const isImageOnlyBlock =
                        (parent.tagName === 'P' || parent.tagName === 'DIV') &&
                        !(parent.textContent || '').trim() &&
                        parent.querySelectorAll('img').length <= 1;
                      if ((isFigure || isImageOnlyBlock) && parent.querySelectorAll('img').length <= 1) {
                        parent.remove();
                      } else {
                        img.remove();
                        stripWhitespaceNodesInContainer(parent);
                      }
                    } else {
                      img.remove();
                    }
                    clearSelectedImage();
                    emitChange(true);
                  }}
                  aria-label="이미지 삭제"
                  className="inline-flex items-center gap-0.5 h-7 px-2 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 text-[11px] font-bold transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <X className="w-3 h-3" />
                  <span>삭제</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Helper Footer */}
      <div className="px-3 py-1.5 bg-gray-50 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
        <span>글 작성 중 커서를 원하는 위치에 두고 [본문 중간에 사진 삽입]을 누르면 즉시 미리보기로 삽입됩니다.</span>
        <span className="font-semibold text-[#0A7E54]">Supabase Storage 자동 연동</span>
      </div>
    </div>
  );
});

RichTextEditor.displayName = 'RichTextEditor';

export default RichTextEditor;
