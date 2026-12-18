import React from 'react';
import { PhotoSectionLayoutType, PhotoSectionSlot, PostContentBlock } from '../types';
import { getFreshImageUrl } from '../utils/imageUtils';
import { hasHtmlTags, isSafeLinkUrl, isSafeMediaUrl, parseSafeStyleObject } from '../utils/richTextUtils';
import PhotoSectionBlockView from './PhotoSectionBlockView';

interface Props {
  content?: string;
  className?: string;
}

const parseMangoSectionBlock = (el: HTMLElement, key: string | number): PostContentBlock | null => {
  const rawLayout = el.getAttribute('data-mango-section');
  if (rawLayout !== 'two-col' && rawLayout !== 'bento-3' && rawLayout !== 'three-card') {
    return null;
  }
  const layout: PhotoSectionLayoutType = rawLayout;
  const categoryLabel =
    (el.querySelector('[data-mango-part="category"]')?.textContent || '').trim();
  const sectionTitle =
    (el.querySelector('[data-mango-part="title"]')?.textContent || '').trim();
  const descEl = el.querySelector('[data-mango-part="desc"]');
  const description = descEl
    ? (descEl.innerHTML || '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div)>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .trim()
    : '';

  const slotEls = Array.from(el.querySelectorAll('[data-mango-part="slot"]'));
  const slots: PhotoSectionSlot[] = slotEls.map((slotEl, idx) => {
    const imgEl = slotEl.querySelector('img');
    const rawSrc = imgEl?.getAttribute('src') || '';
    const url = isSafeMediaUrl(rawSrc) ? rawSrc : '';
    const cardEl = slotEl.closest('[data-mango-part="card"]');
    const numLabel =
      slotEl.getAttribute('data-mango-num') ||
      (cardEl?.querySelector('[data-mango-part="num"]')?.textContent || '').trim() ||
      `0${idx + 1}`;
    const subtitle =
      (cardEl?.querySelector('[data-mango-part="subtitle"]')?.textContent || '').trim();
    const cardDescEl = cardEl?.querySelector('[data-mango-part="card-desc"]');
    const cardDesc = cardDescEl
      ? (cardDescEl.innerHTML || '')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/(p|div)>/gi, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/gi, ' ')
          .trim()
      : '';
    return {
      id: `rich-slot-${key}-${idx}`,
      url,
      numberLabel: numLabel,
      subtitle,
      description: cardDesc,
    };
  });

  return {
    id: `rich-section-${key}`,
    type: 'photoSection',
    layout,
    categoryLabel,
    sectionTitle,
    description,
    slots,
  };
};

const renderDomNode = (node: ChildNode, key: string | number): React.ReactNode => {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (['script', 'style', 'iframe', 'object', 'embed', 'svg'].includes(tag)) {
    return null;
  }

  if (el.getAttribute('data-mango-editor-only') === 'true') {
    return null;
  }

  const mangoSectionLayout = el.getAttribute('data-mango-section');
  if (mangoSectionLayout) {
    const parsedBlock = parseMangoSectionBlock(el, key);
    if (parsedBlock) {
      return <PhotoSectionBlockView key={key} block={parsedBlock} />;
    }
  }

  const childNodes = Array.from(el.childNodes);
  const children = childNodes.map((child, idx) => {
    if (child.nodeType === Node.TEXT_NODE && !(child.textContent || '').trim()) {
      const prevEl = child.previousSibling as HTMLElement | null;
      const nextEl = child.nextSibling as HTMLElement | null;
      if (
        (prevEl && prevEl.nodeType === Node.ELEMENT_NODE && prevEl.tagName === 'IMG') ||
        (nextEl && nextEl.nodeType === Node.ELEMENT_NODE && nextEl.tagName === 'IMG')
      ) {
        return null;
      }
    }
    return renderDomNode(child, `${key}-${idx}`);
  });

  const styleObj = parseSafeStyleObject(el.getAttribute('style') || '') as React.CSSProperties;
  const alignAttr = el.getAttribute('align');
  if (alignAttr && /^(left|center|right|justify)$/i.test(alignAttr) && !styleObj.textAlign) {
    styleObj.textAlign = alignAttr.toLowerCase() as React.CSSProperties['textAlign'];
  }

  switch (tag) {
    case 'br':
      return <br key={key} />;
    case 'hr':
      return <hr key={key} className="my-4 border-black/[0.08]" />;
    case 'img': {
      const rawSrc = el.getAttribute('src') || '';
      if (!isSafeMediaUrl(rawSrc)) return null;
      const isExplicitBlock = styleObj.display === 'block';
      const widthMatch = typeof styleObj.width === 'string' ? styleObj.width.match(/^(\d+(?:\.\d+)?)%$/) : null;
      const isSubFullWidth = Boolean(widthMatch && Number(widthMatch[1]) < 100);
      const hasHorizontalMargin = Boolean(styleObj.margin || styleObj.marginLeft || styleObj.marginRight);
      const imgStyle: React.CSSProperties = {
        display: isExplicitBlock ? 'block' : 'inline-block',
        verticalAlign: isExplicitBlock ? undefined : 'top',
        ...(!isExplicitBlock && isSubFullWidth && !hasHorizontalMargin ? { margin: '6px 0.6%' } : {}),
        ...styleObj,
        maxWidth: '100%',
        height: 'auto',
      };
      return (
        <img
          key={key}
          src={getFreshImageUrl(rawSrc)}
          alt={el.getAttribute('alt') || '상품 안내 이미지'}
          loading="lazy"
          referrerPolicy="no-referrer"
          style={imgStyle}
          className={`max-w-full h-auto rounded-2xl border border-black/[0.06] shadow-xs ${
            isExplicitBlock ? 'my-3 block mx-auto' : 'my-1.5 inline-block align-top'
          }`}
        />
      );
    }
    case 'figure':
      return (
        <figure
          key={key}
          style={styleObj}
          className={`my-3.5 ${styleObj.textAlign ? '' : 'text-center'}`}
        >
          {children}
        </figure>
      );
    case 'figcaption':
      return (
        <figcaption key={key} style={styleObj} className="text-xs text-[#727278] mt-1.5">
          {children}
        </figcaption>
      );
    case 'h1':
      return (
        <h1 key={key} style={styleObj} className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-4 mb-2 leading-snug">
          {children}
        </h1>
      );
    case 'h2':
      return (
        <h2 key={key} style={styleObj} className="text-lg sm:text-xl font-extrabold text-gray-900 mt-3.5 mb-2 leading-snug">
          {children}
        </h2>
      );
    case 'h3':
      return (
        <h3 key={key} style={styleObj} className="text-base sm:text-lg font-bold text-gray-900 mt-3 mb-1.5 leading-snug">
          {children}
        </h3>
      );
    case 'h4':
      return (
        <h4 key={key} style={styleObj} className="text-sm sm:text-base font-bold text-gray-900 mt-2.5 mb-1">
          {children}
        </h4>
      );
    case 'p': {
      const hasBlockChild = Array.from(el.children).some((child) =>
        /^(P|DIV|H[1-4]|FIGURE|UL|OL|BLOCKQUOTE|HR)$/i.test(child.tagName)
      );
      if (hasBlockChild) {
        return (
          <div key={key} style={styleObj} className="my-1.5 leading-relaxed break-keep min-h-[1.2em]">
            {children}
          </div>
        );
      }
      return (
        <p key={key} style={styleObj} className="my-1.5 leading-relaxed break-keep min-h-[1.2em]">
          {children}
        </p>
      );
    }
    case 'div':
      return (
        <div key={key} style={styleObj} className="my-1.5 leading-relaxed break-keep min-h-[1.2em]">
          {children}
        </div>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          style={styleObj}
          className="my-3 pl-3.5 border-l-4 border-[#0A7E54]/45 text-[#3A3A3C] bg-[#ECFDF5]/40 py-2 pr-3 rounded-r-xl"
        >
          {children}
        </blockquote>
      );
    case 'ul':
      return (
        <ul key={key} style={styleObj} className="list-disc pl-5 my-2 space-y-1">
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} style={styleObj} className="list-decimal pl-5 my-2 space-y-1">
          {children}
        </ol>
      );
    case 'li':
      return (
        <li key={key} style={styleObj} className="leading-relaxed">
          {children}
        </li>
      );
    case 'strong':
    case 'b':
      return (
        <strong key={key} style={styleObj} className="font-bold">
          {children}
        </strong>
      );
    case 'em':
    case 'i':
      return (
        <em key={key} style={styleObj} className="italic">
          {children}
        </em>
      );
    case 'u':
      return (
        <u key={key} style={styleObj}>
          {children}
        </u>
      );
    case 's':
    case 'strike':
      return (
        <s key={key} style={styleObj}>
          {children}
        </s>
      );
    case 'a': {
      const href = el.getAttribute('href') || '';
      if (!isSafeLinkUrl(href)) {
        return <span key={key}>{children}</span>;
      }
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          style={styleObj}
          className="text-[#0A7E54] underline font-semibold hover:text-[#086945]"
        >
          {children}
        </a>
      );
    }
    case 'font': {
      const color = el.getAttribute('color') || undefined;
      const mergedStyle: React.CSSProperties = {
        ...styleObj,
        ...(color && !/expression|javascript:|url\(/i.test(color) ? { color } : {}),
      };
      return (
        <span key={key} style={mergedStyle}>
          {children}
        </span>
      );
    }
    case 'span':
    default:
      return (
        <span key={key} style={styleObj}>
          {children}
        </span>
      );
  }
};

const RichHtmlContent: React.FC<Props> = ({ content, className = '' }) => {
  const raw = (content || '').trim();
  if (!raw) return null;

  if (!hasHtmlTags(raw) || typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return (
      <div className={`text-[#3A3A3C] text-sm sm:text-base leading-relaxed whitespace-pre-line font-medium break-keep ${className}`}>
        {raw}
      </div>
    );
  }

  const doc = new DOMParser().parseFromString(raw, 'text/html');
  const nodes = Array.from(doc.body.childNodes).map((child, idx) =>
    renderDomNode(child, `root-${idx}`)
  );

  return (
    <div className={`text-[#3A3A3C] text-sm sm:text-base leading-relaxed font-normal break-keep ${className}`}>
      {nodes}
    </div>
  );
};

export default RichHtmlContent;
