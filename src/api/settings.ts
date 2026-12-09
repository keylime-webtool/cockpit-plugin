import { apiGet, apiPut } from './client';

export interface KeylimeSettings {
  verifier_url: string;
  registrar_url: string;
  seed_mock_data?: boolean;
}

export interface CertificateSettings {
  cert_path: string | null;
  key_path: string | null;
  ca_cert_path: string | null;
}

export const settingsApi = {
  getKeylime(): Promise<KeylimeSettings> {
    return apiGet<KeylimeSettings>('/settings/keylime');
  },

  updateKeylime(settings: KeylimeSettings): Promise<KeylimeSettings> {
    return apiPut<KeylimeSettings>('/settings/keylime', settings);
  },

  getCertificates(): Promise<CertificateSettings> {
    return apiGet<CertificateSettings>('/settings/certificates');
  },

  updateCertificates(settings: CertificateSettings): Promise<CertificateSettings> {
    return apiPut<CertificateSettings>('/settings/certificates', settings);
  },
};
