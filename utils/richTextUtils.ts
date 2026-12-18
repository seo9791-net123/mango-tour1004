const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'div',
  'section',
  'span',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'figure',
  'figcaption',
  'img',
  'a',
  'hr',
]);

const BLOCKED_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'textarea',
  'button',
  'select',
  'link',
  'meta',
  'svg',
]);

const SAFE_STYLE_PROPS = new Set([
  'font-size',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-align',
  'color',
  'background-color',
  'max-width',
  'width',
  'height',
  'border-radius',
  'margin',
  'margin-top',
  'margin-bottom',
  'margin-left',
  'margin-right',
  'display',
  'vertical-align',
  'line-height',
]);

export const isSafeMediaUrl = (url: string): boolean => {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,/i.test(trimmed)) return true;
  return false;
};

export const isSafeLinkUrl = (url: string): boolean => {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  return /^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed);
};

export const filterStyleString = (styleAttr: string): string => {
  if (!styleAttr) return '';
  const kept: string[] = [];
  for (const decl of styleAttr.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!SAFE_STYLE_PROPS.has(prop) || !val) continue;
    if (/expression|javascript:|vbscript:|url\s*\(/i.test(val)) continue;
    kept.push(`${prop}: ${val}`);
  }
  return kept.join('; ');
};

export const parseSafeStyleObject = (styleAttr: string): Record<string, string> => {
  const out: Record<string, string> = {};
  if (!styleAttr) return out;
  for (const decl of styleAttr.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!SAFE_STYLE_PROPS.has(prop) || !val) continue;
    if (/expression|javascript:|vbscript:|url\s*\(/i.test(val)) continue;
    const camelProp = prop.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
    out[camelProp] = val;
  }
  return out;
};

const legacyFontSizeToPx = (sizeAttr: string | null): string => {
  switch ((sizeAttr || '').trim()) {
    case '1':
      return '12px';
    case '2':
      return '13px';
    case '3':
      return '15px';
    case '4':
      return '18px';
    case '5':
      return '22px';
    case '6':
      return '26px';
    case '7':
      return '32px';
    default:
      return '15px';
  }
};

export const hasHtmlTags = (text?: string): boolean => {
  if (!text) return false;
  return /<\/?(p|div|section|span|strong|b|em|i|u|s|h[1-4]|ul|ol|li|blockquote|figure|img|br|font|a)\b[^>]*>/i.test(
    text
  );
};

export const sanitizeRichHtml = (rawHtml: string): string => {
  if (!rawHtml) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return rawHtml
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const sanitizeNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as HTMLElement;
    let tag = el.tagName.toLowerCase();

    if (BLOCKED_TAGS.has(tag)) {
      return null;
    }

    if (el.getAttribute('data-mango-editor-only') === 'true') {
      return null;
    }

    // Normalize legacy <font> tags produced by contentEditable execCommand
    if (tag === 'font') {
      const span = document.createElement('span');
      const color = el.getAttribute('color');
      const size = el.getAttribute('size');
      const styles: string[] = [];
      if (color && !/expression|javascript:|url\(/i.test(color)) {
        styles.push(`color: ${color}`);
      }
      if (size) {
        styles.push(`font-size: ${legacyFontSizeToPx(size)}`);
      }
      const existingStyle = filterStyleString(el.getAttribute('style') || '');
      if (existingStyle) styles.push(existingStyle);
      if (styles.length > 0) {
        span.setAttribute('style', styles.join('; '));
      }
      el.childNodes.forEach((child) => {
        const cleanChild = sanitizeNode(child);
        if (cleanChild) span.appendChild(cleanChild);
      });
      return span;
    }

    if (!ALLOWED_TAGS.has(tag)) {
      const fragment = document.createDocumentFragment();
      el.childNodes.forEach((child) => {
        const cleanChild = sanitizeNode(child);
        if (cleanChild) fragment.appendChild(cleanChild);
      });
      return fragment;
    }

    if (tag === 'b') tag = 'strong';
    if (tag === 'i') tag = 'em';

    const cleanEl = document.createElement(tag);

    const SAFE_DATA_ATTRS = [
      'data-mango-section',
      'data-mango-part',
      'data-mango-slot-idx',
      'data-mango-num',
    ];
    for (const attr of SAFE_DATA_ATTRS) {
      const attrVal = el.getAttribute(attr);
      if (attrVal && /^[a-z0-9_-]{1,32}$/i.test(attrVal)) {
        cleanEl.setAttribute(attr, attrVal);
      }
    }

    const safeStyle = filterStyleString(el.getAttribute('style') || '');
    const alignAttr = el.getAttribute('align');
    if (alignAttr && /^(left|center|right|justify)$/i.test(alignAttr)) {
      cleanEl.setAttribute(
        'style',
        safeStyle ? `${safeStyle}; text-align: ${alignAttr.toLowerCase()}` : `text-align: ${alignAttr.toLowerCase()}`
      );
    } else if (safeStyle) {
      cleanEl.setAttribute('style', safeStyle);
    }

    if (tag === 'img') {
      const src = el.getAttribute('src') || '';
      if (!isSafeMediaUrl(src)) return null;
      cleanEl.setAttribute('src', src);
      const alt = el.getAttribute('alt') || '상품 이미지';
      cleanEl.setAttribute('alt', alt);
      return cleanEl;
    }

    if (tag === 'a') {
      const href = el.getAttribute('href') || '';
      if (isSafeLinkUrl(href)) {
        cleanEl.setAttribute('href', href);
        cleanEl.setAttribute('target', '_blank');
        cleanEl.setAttribute('rel', 'noopener noreferrer');
      }
    }

    el.childNodes.forEach((child) => {
      const cleanChild = sanitizeNode(child);
      if (cleanChild) cleanEl.appendChild(cleanChild);
    });

    return cleanEl;
  };

  const container = document.createElement('div');
  doc.body.childNodes.forEach((child) => {
    const cleanChild = sanitizeNode(child);
    if (cleanChild) container.appendChild(cleanChild);
  });

  return container.innerHTML;
};

export const stripHtmlToPlainText = (raw?: string): string => {
  if (!raw) return '';
  if (!hasHtmlTags(raw)) return raw.replace(/\s+/g, ' ').trim();

  const spacedHtml = raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|section|li|h[1-6]|blockquote|figure|figcaption|tr|td|th)>/gi, '</$1> ');

  if (typeof window !== 'undefined' && typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(spacedHtml, 'text/html');
    doc.querySelectorAll('[data-mango-editor-only="true"]').forEach((node) => node.remove());
    const text = (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    return text;
  }

  return spacedHtml
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
};
