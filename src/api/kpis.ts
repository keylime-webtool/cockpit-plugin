import { apiGet } from './client';
import type { FleetKpis } from '@/types';

export const kpisApi = {
  fleetKpis(): Promise<FleetKpis> {
    return apiGet<FleetKpis>('/kpis');
  },
};
