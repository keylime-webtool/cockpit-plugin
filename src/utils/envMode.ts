/**
 * Environment modes for the Keylime connection (FR-074).
 *
 * Cockpit divergence: the backend address is fixed by cockpit-bridge
 * (http://127.0.0.1:8080) and not user-configurable, so only the
 * verifier and registrar URLs participate in mode detection here. The
 * standalone frontend additionally tracks a browser-stored backend URL.
 */
export const ENV_DEFAULTS = {
  mock: { verifier: 'http://localhost:3000', registrar: 'http://localhost:3001' },
  production: { verifier: 'https://localhost:8881', registrar: 'https://localhost:8891' },
} as const;

export type EnvMode = 'mock' | 'production';

export function detectEnvMode(verifier: string, registrar: string): EnvMode {
  if (
    verifier === ENV_DEFAULTS.mock.verifier &&
    registrar === ENV_DEFAULTS.mock.registrar
  ) return 'mock';
  return 'production';
}
