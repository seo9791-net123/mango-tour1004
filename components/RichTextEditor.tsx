import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Minus,
  Underline,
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
  placeholder = '네이버 블로그처럼 글자 크기, 굵기, 정렬을 설정하고 글 중간 원하는 위치에 사진을 업로드해 보세요.',
  minHeightClass = 'min-h-[300px]',
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedHtmlRef = useRef<string>('');

  const [fontSize, setFontSize] = useState<string>('15px');
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [isEmpty, setIsEmpty] = useState<boolean>(() => !stripHtmlToPlainText(value) && !/<img\b/i.test(value || ''));

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const normalizedIncoming = normalizeLegacyPlainTextToHtml(value || '');
    if (normalizedIncoming !== lastEmittedHtmlRef.current && el.innerHTML !== normalizedIncoming) {
      el.innerHTML = normalizedIncoming;
      lastEmittedHtmlRef.current = normalizedIncoming;
    }
    const plain = stripHtmlToPlainText(normalizedIncoming);
    const hasImg = /<img\b/i.test(normalizedIncoming);
    setIsEmpty(!plain && !hasImg);
  }, [value]);

  const saveSelection = () => {
    const sel = window.getSelection();
    const el = editorRef.current;
    if (!sel || !el || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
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

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const cleanHtml = sanitizeRichHtml(el.innerHTML);
    lastEmittedHtmlRef.current = cleanHtml;
    const plain = stripHtmlToPlainText(cleanHtml);
    const hasImg = /<img\b/i.test(cleanHtml);
    setIsEmpty(!plain && !hasImg);
    onChange(cleanHtml);
  };

  const runExecCommand = (command: string, commandValue?: string) => {
    restoreSelection();
    try {
      document.execCommand(command, false, commandValue);
    } catch (err) {
      console.warn('execCommand error:', command, err);
    }
    saveSelection();
    emitChange();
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
      emitChange();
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
    emitChange();
  };

  const insertImageAtCursor = (imageUrl: string, altText: string) => {
    const el = editorRef.current;
    if (!el) return;
    const range = restoreSelection();
    if (!range) return;

    const wrapper = document.createElement('p');
    wrapper.style.textAlign = 'center';
    wrapper.style.margin = '12px 0';

    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = altText || '상품 상세 사진';
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    img.style.borderRadius = '12px';
    img.style.margin = '0 auto';
    img.style.display = 'block';
    wrapper.appendChild(img);

    const trailingParagraph = document.createElement('p');
    trailingParagraph.innerHTML = '<br>';

    range.deleteContents();
    range.insertNode(trailingParagraph);
    range.insertNode(wrapper);

    const afterRange = document.createRange();
    afterRange.setStart(trailingParagraph, 0);
    afterRange.collapse(true);

    const sel = window.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(afterRange);
    }
    savedRangeRef.current = afterRange.cloneRange();
    emitChange();
  };

  const uploadAndInsertFiles = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    setIsUploadingImage(true);
    setUploadProgress(0);
    setUploadNotice(null);

    try {
      let supabaseCount = 0;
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
      }
      if (supabaseCount > 0) {
        setUploadNotice('Supabase Storage 업로드 완료');
        setTimeout(() => setUploadNotice(null), 2600);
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

        <div className="w-px h-5 bg-gray-200 mx-0.5" />

        {/* Text Emphasis */}
        <button
          type="button"
          title="굵게"
          onMouseDown={(e) => {
            e.preventDefault();
            runExecCommand('bold');
          }}
          className="w-8 h-8 rounded-lg bg-white border border-gray-200 hover:bg-[#ECFDF5] hover:text-[#0A7E54] hover:border-[#0A7E54]/40 flex items-center justify-center text-gray-700 transition cursor-pointer"
        >
          <Bold className="w-4 h-4" />
        </button>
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

        <div className="w-px h-5 bg-gray-200 mx-0.5" />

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

        <div className="w-px h-5 bg-gray-200 mx-0.5" />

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
          onClick={() => fileInputRef.current?.click()}
          className="ml-auto inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0A7E54] hover:bg-[#086945] text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>{isUploadingImage ? `업로드 ${uploadProgress}%` : '본문에 사진 삽입'}</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileInputChange}
          className="hidden"
        />
      </div>

      {/* Upload Status Strip */}
      {(isUploadingImage || uploadNotice) && (
        <div className="px-3 py-1.5 bg-[#ECFDF5] border-b border-[#0A7E54]/15 flex items-center justify-between text-[11px] font-bold text-[#0A7E54]">
          <span>
            {isUploadingImage
              ? `Supabase Storage에 이미지를 업로드하여 본문에 삽입하는 중... (${uploadProgress}%)`
              : `✅ ${uploadNotice}`}
          </span>
        </div>
      )}

      {/* Editable Content Area */}
      <div className="relative bg-white">
        {isEmpty && (
          <div className="pointer-events-none absolute top-4 left-4 right-4 text-xs sm:text-sm text-gray-400 leading-relaxed select-none">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onKeyUp={saveSelection}
          onMouseUp={saveSelection}
          onFocus={saveSelection}
          onBlur={() => {
            saveSelection();
            emitChange();
          }}
          onPaste={handlePaste}
          onDrop={handleDrop}
          className={`w-full ${minHeightClass} max-h-[520px] overflow-y-auto p-4 text-sm sm:text-[15px] text-gray-800 leading-relaxed outline-none break-keep [&_img]:max-w-full [&_img]:rounded-xl [&_img]:my-3 [&_img]:mx-auto [&_img]:block [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5`}
        />
      </div>

      {/* Helper Footer */}
      <div className="px-3 py-1.5 bg-gray-50 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
        <span>글 작성 중 커서 위치에 사진을 바로 삽입하거나 이미지를 드래그·붙여넣기 할 수 있습니다.</span>
        <span className="font-semibold text-[#0A7E54]">Supabase Storage 자동 연동</span>
      </div>
    </div>
  );
};

export default RichTextEditor;
