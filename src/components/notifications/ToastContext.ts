import { createContext, useContext } from 'react';
import type { NotificationRecord } from '@/types';

export type AppToastLevel = 'success' | 'error' | 'warning';

/**
 * Optional affordance rendered inside an app toast (e.g. the FR-109
 * "retry the Registrar deletion" button). Clicking the action runs it
 * and dismisses the toast; action toasts never auto-dismiss, so the
 * affordance stays available until the user acts.
 */
export interface AppToastAction {
  label: string;
  onAction: () => void;
}

/**
 * Simple application-level toast (API success/failure feedback).
 * Unlike Keylime notification toasts, it has no Alert Center
 * counterpart and does not navigate anywhere.
 */
export interface AppToast {
  title: string;
  message: string;
  level: AppToastLevel;
  action?: AppToastAction;
}

export interface ToastContextValue {
  showToast: (notification: NotificationRecord) => void;
  showAppToast: (toast: AppToast) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToasts(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToasts must be used within a ToastProvider');
  }
  return context;
}
