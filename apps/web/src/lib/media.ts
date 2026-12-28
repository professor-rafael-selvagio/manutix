import { MEDIA_LIMITS } from '@manutix/shared';

export interface SelectedMediaItem {
  localId: string;
  kind: 'IMAGEM' | 'VIDEO';
  file: File;
  previewUrl: string;
  mimeType: string;
  tamanhoBytes: number;
  larguraPx?: number;
  alturaPx?: number;
  duracaoSegundos?: number;
}

export function validateMediaQuota(
  existingImages: number,
  existingVideos: number,
  incomingKind: 'IMAGEM' | 'VIDEO',
): { ok: boolean; error?: string } {
  if (
    incomingKind === 'IMAGEM' &&
    existingImages >= MEDIA_LIMITS.MAX_IMAGES_PER_STAGE
  ) {
    return {
      ok: false,
      error: `Limite de ${MEDIA_LIMITS.MAX_IMAGES_PER_STAGE} fotos por etapa atingido.`,
    };
  }
  if (
    incomingKind === 'VIDEO' &&
    existingVideos >= MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE
  ) {
    return {
      ok: false,
      error: `Limite de ${MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE} vídeo por etapa atingido.`,
    };
  }
  return { ok: true };
}

export async function compressImageFile(file: File): Promise<{
  file: File;
  mimeType: string;
  larguraPx: number;
  alturaPx: number;
}> {
  if (
    !(MEDIA_LIMITS.ALLOWED_IMAGE_MIMES as readonly string[]).includes(file.type)
  ) {
    throw new Error('Formato de imagem inválido. Use JPG, PNG ou WebP.');
  }

  const bitmap = await createImageBitmap(file);
  const maxDim = MEDIA_LIMITS.MAX_IMAGE_DIMENSION_PX;
  const ratio = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * ratio));
  const height = Math.max(1, Math.round(bitmap.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Falha ao inicializar processamento de imagem.');
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const encode = (mime: string, quality: number) =>
    new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), mime, quality),
    );

  let targetMime = 'image/webp';
  let blob = await encode(targetMime, 0.82);

  if (!blob || blob.type !== 'image/webp') {
    targetMime = 'image/jpeg';
    blob = await encode(targetMime, 0.82);
  }

  if (blob && blob.size > MEDIA_LIMITS.TARGET_COMPRESSED_IMAGE_BYTES) {
    const smaller = await encode(targetMime, 0.64);
    if (smaller) blob = smaller;
  }

  if (!blob) {
    throw new Error('Não foi possível comprimir a imagem selecionada.');
  }

  const ext = targetMime === 'image/webp' ? 'webp' : 'jpg';
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'foto';
  const compressedFile = new File([blob], `${baseName}.${ext}`, {
    type: targetMime,
  });

  return {
    file: compressedFile,
    mimeType: targetMime,
    larguraPx: width,
    alturaPx: height,
  };
}

export async function validateVideoFile(
  file: File,
): Promise<{ duracaoSegundos: number }> {
  if (
    !(MEDIA_LIMITS.ALLOWED_VIDEO_MIMES as readonly string[]).includes(file.type)
  ) {
    throw new Error('Formato de vídeo não suportado. Use MP4, WebM ou MOV.');
  }

  if (file.size > MEDIA_LIMITS.MAX_VIDEO_SIZE_BYTES_CLIENT) {
    throw new Error('O vídeo excede o limite de 48 MB.');
  }

  const duration = await new Promise<number>((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    const objectUrl = URL.createObjectURL(file);

    video.onloadedmetadata = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(Math.ceil(video.duration || 0));
    };
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Não foi possível ler a duração do vídeo.'));
    };

    video.src = objectUrl;
  });

  if (duration > MEDIA_LIMITS.MAX_VIDEO_DURATION_SECONDS) {
    throw new Error(
      `O vídeo possui ${duration}s. O limite máximo é de ${MEDIA_LIMITS.MAX_VIDEO_DURATION_SECONDS} segundos.`,
    );
  }

  return { duracaoSegundos: duration };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
