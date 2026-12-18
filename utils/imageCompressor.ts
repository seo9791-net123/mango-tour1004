import { uploadPrecompressedImage } from '../services/uploadService';

export const MAX_BLOG_IMAGES = 20;
const MAX_BLOG_DIMENSION = 1600;
const BLOG_IMAGE_QUALITY = 0.82;

const readFileAsDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(blob);
  });

const loadImageElement = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = src;
  });

const canvasToBlob = (
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> =>
  new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });

export const compressBlogImageToWebP = async (
  file: File,
  maxDimension: number = MAX_BLOG_DIMENSION,
  quality: number = BLOG_IMAGE_QUALITY
): Promise<{ blob: Blob; dataUrl: string }> => {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    let targetWidth = img.naturalWidth || img.width || 1;
    let targetHeight = img.naturalHeight || img.height || 1;

    if (targetWidth > maxDimension || targetHeight > maxDimension) {
      if (targetWidth >= targetHeight) {
        targetHeight = Math.max(1, Math.round((targetHeight * maxDimension) / targetWidth));
        targetWidth = maxDimension;
      } else {
        targetWidth = Math.max(1, Math.round((targetWidth * maxDimension) / targetHeight));
        targetHeight = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable');
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    let compressedBlob = await canvasToBlob(canvas, 'image/webp', quality);
    if (!compressedBlob || (compressedBlob.type !== 'image/webp' && compressedBlob.size === 0)) {
      compressedBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
    }
    if (!compressedBlob) {
      throw new Error('Failed to compress image');
    }

    const dataUrl = await readFileAsDataUrl(compressedBlob);
    return { blob: compressedBlob, dataUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

export interface BlogImageUploadResult {
  uploadedUrls: string[];
  rejectedCount: number;
  failedCount: number;
}

export const compressAndUploadBlogImages = async (
  files: FileList | File[],
  currentImageCount: number = 0,
  maxImages: number = MAX_BLOG_IMAGES
): Promise<BlogImageUploadResult> => {
  const fileList = Array.from(files || []).filter(
    (f): f is File => Boolean(f && f.type && f.type.startsWith('image/'))
  );
  const remainingSlots = Math.max(0, maxImages - currentImageCount);
  const rejectedCount = Math.max(0, fileList.length - remainingSlots);
  const targetFiles = fileList.slice(0, remainingSlots);

  const uploadedUrls: string[] = [];
  let failedCount = 0;

  for (const file of targetFiles) {
    try {
      const { blob, dataUrl } = await compressBlogImageToWebP(file);
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      const baseName = file.name.replace(/\.[^/.]+$/, '') || 'review_photo';
      const namedFile = new File([blob], `${baseName}.${ext}`, { type: blob.type });
      const url = await uploadPrecompressedImage(namedFile, dataUrl, 'community_images');
      if (url) {
        uploadedUrls.push(url);
      } else {
        failedCount += 1;
      }
    } catch (err) {
      console.warn('Blog image compress/upload failed:', err);
      failedCount += 1;
    }
  }

  return { uploadedUrls, rejectedCount, failedCount };
};

export const compressAndUploadSingleBlogImage = async (
  file: File,
  folderPrefix: string = 'community_images'
): Promise<string> => {
  if (!file || !file.type || !file.type.startsWith('image/')) {
    throw new Error('이미지 파일만 업로드할 수 있습니다.');
  }
  const { blob, dataUrl } = await compressBlogImageToWebP(file);
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const baseName = file.name.replace(/\.[^/.]+$/, '') || 'review_photo';
  const namedFile = new File([blob], `${baseName}.${ext}`, { type: blob.type });
  const url = await uploadPrecompressedImage(namedFile, dataUrl, folderPrefix);
  if (!url) {
    throw new Error('이미지 업로드에 실패했습니다.');
  }
  return url;
};

