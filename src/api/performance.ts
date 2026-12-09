import { apiGet } from './client';
import type { IntegrationService, PerformanceSummary } from '@/types';

export const performanceApi = {
  summary(): Promise<PerformanceSummary> {
    return apiGet<PerformanceSummary>('/performance/summary');
  },

  registrar(): Promise<PerformanceSummary> {
    return apiGet<PerformanceSummary>('/performance/registrar');
  },

  verifiers(): Promise<unknown> {
    return apiGet('/performance/verifiers');
  },

  database(): Promise<unknown> {
    return apiGet('/performance/database');
  },

  apiResponseTimes(): Promise<unknown> {
    return apiGet('/performance/api-response-times');
  },

  capacity(): Promise<unknown> {
    return apiGet('/performance/capacity');
  },

  integrations(): Promise<IntegrationService[]> {
    return apiGet<IntegrationService[]>('/integrations/status');
  },
};
