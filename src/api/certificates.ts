import { apiGet } from './client';
import type {
  Certificate, CertificateExpirySummary,
  CertificateTimelineEntry, PaginatedResponse,
  CertificateType, ExpiryCategory,
} from '@/types';

export interface CertificateListParams {
  type?: CertificateType;
  expiry_category?: ExpiryCategory;
}

export const certificatesApi = {
  list(params?: CertificateListParams): Promise<PaginatedResponse<Certificate>> {
    return apiGet<PaginatedResponse<Certificate>>(
      '/certificates',
      params as Record<string, string | number | undefined>,
    );
  },

  get(certId: string): Promise<Certificate> {
    return apiGet<Certificate>(`/certificates/${certId}`);
  },

  expirySummary(): Promise<CertificateExpirySummary> {
    return apiGet<CertificateExpirySummary>('/certificates/expiry');
  },

  timeline(): Promise<CertificateTimelineEntry[]> {
    return apiGet<CertificateTimelineEntry[]>('/certificates/timeline');
  },

  downloadPem(certId: string): Promise<string> {
    return apiGet<string>(`/certificates/${certId}/download/pem`);
  },

  downloadDer(certId: string): Promise<string> {
    return apiGet<string>(`/certificates/${certId}/download/der`);
  },
};
