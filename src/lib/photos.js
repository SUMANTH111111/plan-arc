import { supabase } from './supabase';

export const WORK_PHOTOS_BUCKET = 'work-photos';
export const MAX_WORK_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 1024 * 1024; // 1 MB
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const MAX_YOUTUBE_VIDEOS = 2;

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function buildPhotoPath(providerId, mimeType) {
  const ext = EXT_BY_MIME[mimeType] || 'jpg';
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${providerId}/${unique}.${ext}`;
}

export function extractYouTubeId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let id = null;

    if (host === 'youtu.be') {
      id = parsed.pathname.split('/').filter(Boolean)[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        id = parsed.searchParams.get('v');
      } else if (
        parsed.pathname.startsWith('/shorts/') ||
        parsed.pathname.startsWith('/embed/')
      ) {
        id = parsed.pathname.split('/')[2] || null;
      }
    }

    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function getYouTubeThumbnail(id) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(id) {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1`;
}

export function extractGoogleDriveId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host !== 'drive.google.com') return null;

    let id = null;
    const fileMatch = parsed.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch) {
      id = fileMatch[1];
    } else if (parsed.pathname === '/open' || parsed.pathname === '/uc') {
      id = parsed.searchParams.get('id');
    }

    return id && /^[a-zA-Z0-9_-]{10,}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function parseVideoLink(rawUrl) {
  const ytId = extractYouTubeId(rawUrl);
  if (ytId) {
    return {
      type: 'youtube',
      id: ytId,
      normalizedUrl: `https://www.youtube.com/watch?v=${ytId}`,
      thumbnailUrl: getYouTubeThumbnail(ytId),
      embedUrl: getYouTubeEmbedUrl(ytId),
    };
  }

  const driveId = extractGoogleDriveId(rawUrl);
  if (driveId) {
    return {
      type: 'drive',
      id: driveId,
      normalizedUrl: `https://drive.google.com/file/d/${driveId}/view`,
      thumbnailUrl: null,
      embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
    };
  }

  return null;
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
