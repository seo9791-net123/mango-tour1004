import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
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
import { appAlert } from '../services/dialogService';

interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeightClass?: string;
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
  if (/<\/?(p|div|span|strong|b|em|i|u|s|h[1-4]|ul|ol|li|blockquote|figure|img|br|font)\b/i.test(trimmed)) {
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

const RichTextEditor: React.FC<Props> = ({
  value,
  onChange,
  placeholder = '상단 툴바의 [제목 크게], [글자 굵게], [본문 중간에 사진 삽입] 버튼으로 글과 사진을 자유롭게 배치해 보세요.',
  minHeightClass = 'min-h-[300px]',
}) => {
  const editorWrapperRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedHtmlRef = useRef<string>('');
  const selectedImgRef = useRef<HTMLImageElement | null>(null);
  const pendingReplaceImgRef = useRef<HTMLImageElement | null>(null);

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
    actionTop: number;
    actionRight: number;
  } | null>(null);
  const [imageWidthInput, setImageWidthInput] = useState<string>('100');
  const [isEmpty, setIsEmpty] = useState<boolean>(
    () => !stripHtmlToPlainText(value) && !/<img\b/i.test(value || '')
  );

  const clearSelectedImage = useCallback(() => {
    selectedImgRef.current = null;
    setSelectedImgRect(null);
  }, []);

  const syncWidthInputFromImage = useCallback((img: HTMLImageElement) => {
    const rawWidth = (img.style.width || '').trim();
    const match = rawWidth.match(/^(\d+(?:\.\d+)?)%$/);
    if (match) {
      const clamped = Math.min(100, Math.max(10, Math.round(Number(match[1]))));
      setImageWidthInput(String(clamped));
    } else {
      setImageWidthInput('100');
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
    const maxActionTop = Math.max(8, wrapperRect.height - 40);
    const actionTop = Math.min(maxActionTop, Math.max(8, top + 8));
    const maxActionRight = Math.max(8, wrapperRect.width - 280);
    const actionRight = Math.min(maxActionRight, Math.max(8, wrapperRect.right - imgRect.right + 8));

    setSelectedImgRect({ top, left, width, height, actionTop, actionRight });
  }, []);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const normalizedIncoming = normalizeLegacyPlainTextToHtml(value || '');
    if (normalizedIncoming !== lastEmittedHtmlRef.current && el.innerHTML !== normalizedIncoming) {
      el.innerHTML = normalizedIncoming;
      lastEmittedHtmlRef.current = normalizedIncoming;
      savedRangeRef.current = null;
      clearSelectedImage();
    }
    const plain = stripHtmlToPlainText(normalizedIncoming);
    const hasImg = /<img\b/i.test(normalizedIncoming);
    setIsEmpty(!plain && !hasImg);
  }, [value, clearSelectedImage]);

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
    const hasImg = /<img\b/i.test(cleanHtml);
    setIsEmpty(!plain && !hasImg);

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
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    img.style.borderRadius = '12px';
    img.style.margin = '0 auto';
    img.style.display = 'block';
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
        const res = await uploadEditorImageToSupabaseStorage(file, (p) => {
          setUploadProgress(p);
        });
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
    <div className="border border-gray-200 rounded-2xl bg-white overflow-hidden shadow-xs focus-within:border-[#0A7E54] focus-within:ring-2 focus-within:ring-[#0A7E54]/15 transition-all">
      {/* Toolbar */}
      <div className="bg-[#F8FAF9] border-b border-gray-200 px-2.5 py-2 flex flex-wrap items-center gap-1.5">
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
          className="ml-auto inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0A7E54] hover:bg-[#086945] text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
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
              const res = await uploadEditorImageToSupabaseStorage(file, (p) => {
                setUploadProgress(p);
              });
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
            const target = e.target as HTMLElement | null;
            if (target && target.tagName === 'IMG' && editorRef.current?.contains(target)) {
              const imgEl = target as HTMLImageElement;
              selectedImgRef.current = imgEl;
              syncWidthInputFromImage(imgEl);
              updateSelectedImageOverlay();
            } else {
              clearSelectedImage();
            }
          }}
          onScroll={updateSelectedImageOverlay}
          onInput={() => {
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
            saveSelection();
            emitChange();
          }}
          onPaste={handlePaste}
          onDrop={handleDrop}
          className={`w-full ${minHeightClass} max-h-[520px] overflow-y-auto p-4 text-sm sm:text-[15px] text-gray-800 leading-relaxed outline-none break-keep [&_h1]:text-2xl [&_h1]:font-extrabold [&_h1]:text-gray-900 [&_h1]:my-2.5 [&_h2]:text-lg [&_h2]:sm:text-xl [&_h2]:font-extrabold [&_h2]:text-gray-900 [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-gray-900 [&_h3]:my-1.5 [&_p]:my-1.5 [&_figure]:my-3.5 [&_figure]:text-center [&_img]:max-w-full [&_img]:rounded-xl [&_img]:my-2 [&_img]:mx-auto [&_img]:block [&_img]:cursor-pointer [&_img]:transition-shadow hover:[&_img]:ring-2 hover:[&_img]:ring-[#0A7E54]/45 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5`}
        />

        {/* Selected Image Floating Highlight & Width (%) / [적용] / [교체] / [삭제 (X)] Action Controls */}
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
              className="absolute z-20 flex flex-wrap items-center gap-1 bg-white/95 backdrop-blur-sm border border-black/10 rounded-xl p-1 shadow-lg animate-fade-in max-w-[calc(100%-16px)]"
              style={{
                top: `${selectedImgRect.actionTop}px`,
                right: `${selectedImgRect.actionRight}px`,
              }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {/* Percentage Width Control (10~100%) */}
              <div className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-1.5 h-7">
                <span className="text-[10px] font-bold text-gray-500 whitespace-nowrap">너비</span>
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
                      const img = selectedImgRef.current;
                      const el = editorRef.current;
                      if (!img || !el || !el.contains(img)) return;
                      const parsed = parseInt(imageWidthInput, 10);
                      const clamped = Number.isNaN(parsed) ? 100 : Math.min(100, Math.max(10, parsed));
                      setImageWidthInput(String(clamped));
                      img.style.width = `${clamped}%`;
                      img.style.maxWidth = '100%';
                      img.style.height = 'auto';
                      requestAnimationFrame(() => updateSelectedImageOverlay());
                      emitChange(true);
                    }
                  }}
                  className="w-11 text-center text-[11px] font-extrabold text-gray-900 bg-white border border-gray-200 rounded px-1 py-0.5 outline-none focus:border-[#0A7E54] tabular-nums"
                />
                <span className="text-[10px] font-bold text-gray-500">%</span>
                <button
                  type="button"
                  disabled={isReplacingImage || isUploadingImage}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const img = selectedImgRef.current;
                    const el = editorRef.current;
                    if (!img || !el || !el.contains(img)) return;
                    const parsed = parseInt(imageWidthInput, 10);
                    const clamped = Number.isNaN(parsed) ? 100 : Math.min(100, Math.max(10, parsed));
                    setImageWidthInput(String(clamped));
                    img.style.width = `${clamped}%`;
                    img.style.maxWidth = '100%';
                    img.style.height = 'auto';
                    requestAnimationFrame(() => updateSelectedImageOverlay());
                    emitChange(true);
                  }}
                  className="h-5 px-2 rounded bg-gray-800 hover:bg-[#0A7E54] text-white text-[10px] font-bold transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  적용
                </button>
              </div>

              <button
                type="button"
                disabled={isReplacingImage || isUploadingImage}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  pendingReplaceImgRef.current = selectedImgRef.current;
                  replaceFileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#0A7E54] hover:bg-[#086945] text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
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
                      parent.querySelectorAll('img').length === 1;
                    if (isFigure || isImageOnlyBlock) {
                      parent.remove();
                    } else {
                      img.remove();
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
};

export default RichTextEditor;
