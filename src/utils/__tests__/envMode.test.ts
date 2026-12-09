import { describe, it, expect } from 'vitest';
import { ENV_DEFAULTS, detectEnvMode } from '../envMode';

describe('detectEnvMode', () => {
  it('detects the mock mode from the mock URL defaults', () => {
    expect(detectEnvMode(
      ENV_DEFAULTS.mock.verifier,
      ENV_DEFAULTS.mock.registrar,
    )).toBe('mock');
  });

  it('detects the production mode from the production URL defaults', () => {
    expect(detectEnvMode(
      ENV_DEFAULTS.production.verifier,
      ENV_DEFAULTS.production.registrar,
    )).toBe('production');
  });

  it('treats custom URLs as production', () => {
    expect(detectEnvMode('https://verifier.example.com:8881', 'https://registrar.example.com:8891'))
      .toBe('production');
  });

  it('treats partially customized URLs as production', () => {
    expect(detectEnvMode(ENV_DEFAULTS.mock.verifier, ENV_DEFAULTS.production.registrar))
      .toBe('production');
  });
});
