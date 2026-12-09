import { createContext, useContext } from 'react';
import type { NotificationRecord } from '@/types';

export interface ToastContextValue {
  showToast: (notification: NotificationRecord) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToasts(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToasts must be used within a ToastProvider');
  }
  return context;
}
