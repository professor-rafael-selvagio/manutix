'use client';

import { MEDIA_LIMITS } from '@manutix/shared';
import { Camera, ImagePlus, Trash2, Video } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  compressImageFile,
  formatBytes,
  validateMediaQuota,
  validateVideoFile,
  type SelectedMediaItem,
} from '@/lib/media';

export function MediaPicker({
  items,
  onChange,
  disabled = false,
}: {
  items: SelectedMediaItem[];
  onChange: (next: SelectedMediaItem[]) => void;
  disabled?: boolean;
}) {
  const cameraPhotoRef = useRef<HTMLInputElement | null>(null);
  const cameraVideoRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const imageCount = items.filter((i) => i.kind === 'IMAGEM').length;
  const videoCount = items.filter((i) => i.kind === 'VIDEO').length;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setProcessing(true);

    try {
      const next = [...items];
      for (const file of Array.from(fileList)) {
        const isVideo = file.type.startsWith('video/');
        const kind = isVideo ? 'VIDEO' : 'IMAGEM';

        const currentImages = next.filter((i) => i.kind === 'IMAGEM').length;
        const currentVideos = next.filter((i) => i.kind === 'VIDEO').length;
        const quota = validateMediaQuota(currentImages, currentVideos, kind);
        if (!quota.ok) {
          setError(quota.error ?? 'Limite de anexos atingido.');
          break;
        }

        if (kind === 'IMAGEM') {
          const compressed = await compressImageFile(file);
          next.push({
            localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            kind: 'IMAGEM',
            file: compressed.file,
            previewUrl: URL.createObjectURL(compressed.file),
            mimeType: compressed.mimeType,
            tamanhoBytes: compressed.file.size,
            larguraPx: compressed.larguraPx,
            alturaPx: compressed.alturaPx,
          });
        } else {
          const { duracaoSegundos } = await validateVideoFile(file);
          next.push({
            localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            kind: 'VIDEO',
            file,
            previewUrl: URL.createObjectURL(file),
            mimeType: file.type,
            tamanhoBytes: file.size,
            duracaoSegundos,
          });
        }
      }
      onChange(next);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao processar arquivo.',
      );
    } finally {
      setProcessing(false);
    }
  };

  const removeItem = (localId: string) => {
    const target = items.find((i) => i.localId === localId);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange(items.filter((i) => i.localId !== localId));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-navy">
          Evidências (Câmera ou Galeria)
        </span>
        <span className="font-mono text-xs text-slate-600">
          Fotos: {imageCount}/{MEDIA_LIMITS.MAX_IMAGES_PER_STAGE} · Vídeo:{' '}
          {videoCount}/{MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE} (até 30s)
        </span>
      </div>

      {/* Inputs ocultos Mobile-First */}
      <input
        ref={cameraPhotoRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraVideoRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="outline"
          disabled={
            disabled ||
            processing ||
            imageCount >= MEDIA_LIMITS.MAX_IMAGES_PER_STAGE
          }
          onClick={() => cameraPhotoRef.current?.click()}
          className="px-2 text-xs sm:text-sm"
        >
          <Camera className="h-4 w-4 text-action" />
          <span>Foto</span>
        </Button>

        <Button
          variant="outline"
          disabled={
            disabled ||
            processing ||
            videoCount >= MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE
          }
          onClick={() => cameraVideoRef.current?.click()}
          className="px-2 text-xs sm:text-sm"
        >
          <Video className="h-4 w-4 text-amber-brand" />
          <span>Vídeo 30s</span>
        </Button>

        <Button
          variant="outline"
          disabled={disabled || processing}
          onClick={() => galleryRef.current?.click()}
          className="px-2 text-xs sm:text-sm"
        >
          <ImagePlus className="h-4 w-4 text-navy" />
          <span>Galeria</span>
        </Button>
      </div>

      {processing && (
        <p className="text-xs font-medium text-action">
          Otimizando mídia para envio rápido...
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.localId}
              className="relative overflow-hidden rounded-xl border border-border bg-canvas"
            >
              {item.kind === 'IMAGEM' ? (
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="h-28 w-full object-cover"
                />
              ) : (
                <video
                  src={item.previewUrl}
                  controls
                  playsInline
                  muted
                  className="h-28 w-full bg-black object-cover"
                />
              )}
              <div className="flex items-center justify-between px-2 py-1.5 text-[11px] text-slate-600">
                <span className="truncate font-mono">
                  {formatBytes(item.tamanhoBytes)}
                  {item.duracaoSegundos !== undefined
                    ? ` · ${item.duracaoSegundos}s`
                    : ''}
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeItem(item.localId)}
                  aria-label="Remover anexo"
                  className="rounded p-1 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
