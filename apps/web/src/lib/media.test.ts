import { describe, expect, it } from 'vitest';
import { formatBytes, validateMediaQuota } from './media';

describe('Media helpers (D5)', () => {
  it('bloqueia 6ª foto e 2º vídeo por etapa', () => {
    expect(validateMediaQuota(4, 0, 'IMAGEM').ok).toBe(true);
    expect(validateMediaQuota(5, 0, 'IMAGEM').ok).toBe(false);

    expect(validateMediaQuota(5, 0, 'VIDEO').ok).toBe(true);
    expect(validateMediaQuota(0, 1, 'VIDEO').ok).toBe(false);
  });

  it('formata tamanhos de arquivo legíveis', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(400 * 1024)).toBe('400 KB');
    expect(formatBytes(12.5 * 1024 * 1024)).toBe('12.5 MB');
  });
});
