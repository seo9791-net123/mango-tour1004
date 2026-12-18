import { CommunityPost } from '../types';

export const preserveOriginalImageUrl = (raw?: unknown): string => {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^(javascript:|vbscript:)/i.test(trimmed)) return '';
  return trimmed;
};

export const getBrokenImageRescueUrl = (raw?: unknown): string => {
  const url = preserveOriginalImageUrl(raw);
  if (!url) return '';

  // Try removing cache-buster queries if CDN rejects unknown query params
  if (/^https?:\/\//i.test(url) && /[?&](v|t)=\d+/.test(url)) {
    const stripped = url
      .replace(/([?&])(v|t)=\d+&?/g, '$1')
      .replace(/[?&]$/, '');
    if (stripped && stripped !== url) {
      return stripped;
    }
  }

  // Try HTTPS upgrade for legacy HTTP URLs
  if (url.startsWith('http://')) {
    return `https://${url.slice(7)}`;
  }

  return '';
};

export const extractHtmlImgSrcs = (html?: unknown): string[] => {
  if (typeof html !== 'string' || !html) return [];
  const results: string[] = [];
  const regex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const clean = preserveOriginalImageUrl(match[1]);
    if (clean) results.push(clean);
  }
  return results;
};

export const stripHtmlImgTags = (html?: unknown): string => {
  if (typeof html !== 'string') return '';
  return html
    .replace(/<img[^>]*>/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const dedupeUrls = (urls: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    const clean = preserveOriginalImageUrl(raw);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
};

export const getPostImageCandidates = (post?: CommunityPost | null): string[] => {
  if (!post || typeof post !== 'object') return [];
  const collected: string[] = [];

  const pushIfValid = (val?: unknown) => {
    const clean = preserveOriginalImageUrl(val);
    if (clean) collected.push(clean);
  };

  pushIfValid(post.imageUrl);
  pushIfValid(post.image);

  if (Array.isArray(post.images)) {
    for (const img of post.images) pushIfValid(img);
  }

  if (Array.isArray(post.contentBlocks)) {
    for (const block of post.contentBlocks) {
      if (!block) continue;
      if (block.type === 'image') {
        pushIfValid(block.url);
      } else if (block.type === 'photoSection' && Array.isArray(block.slots)) {
        for (const slot of block.slots) {
          pushIfValid(slot?.url);
        }
      }
    }
  }

  if (Array.isArray(post.blocks)) {
    for (const block of post.blocks) {
      if (block && typeof block === 'object') {
        pushIfValid(block.url);
        pushIfValid(block.src);
      }
    }
  }

  for (const src of extractHtmlImgSrcs(post.content)) {
    collected.push(src);
  }

  return dedupeUrls(collected);
};

export const getPostThumbnailFallbackChain = (post?: CommunityPost | null): string[] => {
  const baseCandidates = getPostImageCandidates(post);
  const expanded: string[] = [];
  for (const candidate of baseCandidates) {
    expanded.push(candidate);
    const rescue = getBrokenImageRescueUrl(candidate);
    if (rescue) expanded.push(rescue);
  }
  return dedupeUrls(expanded);
};

export const getPostPhotoCount = (post?: CommunityPost | null): number =>
  getPostImageCandidates(post).length;

export const getPostSnippetText = (post?: CommunityPost | null): string => {
  if (!post || typeof post !== 'object') return '';
  if (Array.isArray(post.contentBlocks) && post.contentBlocks.length > 0) {
    const parts: string[] = [];
    for (const b of post.contentBlocks) {
      if (!b) continue;
      if (b.type === 'text' && typeof b.text === 'string') {
        const clean = stripHtmlImgTags(b.text);
        if (clean) parts.push(clean);
      } else if (b.type === 'photoSection') {
        if (typeof b.sectionTitle === 'string' && b.sectionTitle.trim()) {
          parts.push(b.sectionTitle.trim());
        }
        if (typeof b.description === 'string' && b.description.trim()) {
          parts.push(b.description.trim());
        }
        if (Array.isArray(b.slots)) {
          for (const slot of b.slots) {
            if (typeof slot?.subtitle === 'string' && slot.subtitle.trim()) {
              parts.push(slot.subtitle.trim());
            }
            if (typeof slot?.description === 'string' && slot.description.trim()) {
              parts.push(slot.description.trim());
            }
          }
        }
      }
    }
    const combined = parts.join(' ').trim();
    if (combined) return combined;
  }
  if (Array.isArray(post.blocks) && post.blocks.length > 0) {
    const combined = post.blocks
      .map((b) => stripHtmlImgTags(b?.text || b?.content || ''))
      .filter(Boolean)
      .join(' ')
      .trim();
    if (combined) return combined;
  }
  return stripHtmlImgTags(post.content);
};
