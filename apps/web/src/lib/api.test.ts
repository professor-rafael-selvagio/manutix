import { describe, expect, it } from 'vitest';
import { buildApiUrl, resolveApiBaseUrl } from './api';

describe('API URL helpers', () => {
  it('remove barras finais da URL base e aplica fallback padrão', () => {
    expect(resolveApiBaseUrl('https://manutix-api.onrender.com///')).toBe(
      'https://manutix-api.onrender.com',
    );
    expect(resolveApiBaseUrl('')).toBe('http://localhost:3333');
    expect(resolveApiBaseUrl(undefined)).toBe('http://localhost:3333');
  });

  it('monta URLs de endpoint corretamente', () => {
    expect(
      buildApiUrl('/api/v1/health', 'https://manutix-api.onrender.com/'),
    ).toBe('https://manutix-api.onrender.com/api/v1/health');
    expect(
      buildApiUrl('api/v1/health', 'https://manutix-api.onrender.com'),
    ).toBe('https://manutix-api.onrender.com/api/v1/health');
  });
});
