import { supabase } from './supabase';

export const WORK_PHOTOS_BUCKET = 'work-photos';
export const MAX_WORK_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 1024 * 1024; // 1 MB
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const MAX_WORK_VIDEOS = 2;
export const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB
export const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

export function buildPhotoPath(providerId, mimeType) {
  const ext = EXT_BY_MIME[mimeType] || 'jpg';
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${providerId}/${unique}.${ext}`;
}

export function buildVideoPath(providerId, mimeType) {
  const ext = EXT_BY_MIME[mimeType] || 'mp4';
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${providerId}/video-${unique}.${ext}`;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image file.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressImageUnder1MB(file) {
  if (!file || !ALLOWED_PHOTO_TYPES.includes(file.type)) {
    throw new Error('INVALID_TYPE');
  }

  if (file.size <= MAX_PHOTO_BYTES) {
    return { blob: file, mimeType: file.type };
  }

  const img = await loadImage(file);
  const maxDim = 1600;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('COMPRESS_FAILED');
  }

  // Use JPEG for reliable size reduction when compressing large photos.
  const outputType = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  const qualities = [0.85, 0.72, 0.58, 0.45];

  for (let scale = 1; scale >= 0.5; scale -= 0.25) {
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const quality of qualities) {
      const blob = await canvasToBlob(canvas, outputType, quality);
      if (blob && blob.size <= MAX_PHOTO_BYTES) {
        return { blob, mimeType: outputType };
      }
    }
  }

  throw new Error('COMPRESS_FAILED');
}

export async function listProviderPhotos(providerId) {
  if (!providerId) return [];

  const { data, error } = await supabase.storage
    .from(WORK_PHOTOS_BUCKET)
    .list(providerId, {
      limit: MAX_WORK_PHOTOS,
      sortBy: { column: 'created_at', order: 'desc' },
    });

  if (error || !data) {
    return [];
  }

  return data
    .filter(
      (item) =>
        item.name && !item.name.startsWith('.') && !item.name.startsWith('video-')
    )
    .slice(0, MAX_WORK_PHOTOS)
    .map((item) => {
      const path = `${providerId}/${item.name}`;
      const { data: urlData } = supabase.storage
        .from(WORK_PHOTOS_BUCKET)
        .getPublicUrl(path);
      return {
        name: item.name,
        path,
        url: urlData.publicUrl,
      };
    });
}

export async function listProviderVideos(providerId) {
  if (!providerId) return [];

  const { data, error } = await supabase.storage
    .from(WORK_PHOTOS_BUCKET)
    .list(providerId, {
      limit: 20,
      sortBy: { column: 'created_at', order: 'desc' },
    });

  if (error || !data) {
    return [];
  }

  return data
    .filter((item) => item.name && item.name.startsWith('video-'))
    .slice(0, MAX_WORK_VIDEOS)
    .map((item) => {
      const path = `${providerId}/${item.name}`;
      const { data: urlData } = supabase.storage
        .from(WORK_PHOTOS_BUCKET)
        .getPublicUrl(path);
      return {
        name: item.name,
        path,
        url: urlData.publicUrl,
      };
    });
}
