import { useCallback, useEffect, useRef, useState } from 'react';
import cockpit from 'cockpit';
import {
  Alert, AlertActionCloseButton, AlertGroup, AlertVariant, Button,
} from '@patternfly/react-core';
import { StatusBadge } from '@/components/common/StatusBadge';
import { alertCenterOptions, keylimeTypeLabel, notificationMessage } from '@/utils/notificationDisplay';
import type { NotificationRecord, Severity } from '@/types';
import { ToastContext, type AppToast } from './ToastContext';

/** FR-100: critical toasts auto-dismiss after 8 seconds. */
const TOAST_AUTO_DISMISS_MS = 8000;

const SEVERITY_VARIANTS: Record<Severity, AlertVariant> = {
  critical: AlertVariant.danger,
  warning: AlertVariant.warning,
  info: AlertVariant.info,
};

const APP_TOAST_VARIANTS: Record<AppToast['level'], AlertVariant> = {
  success: AlertVariant.success,
  error: AlertVariant.danger,
  warning: AlertVariant.warning,
};

type ToastEntry =
  | { id: string; kind: 'notification'; notification: NotificationRecord }
  | { id: string; kind: 'app'; appToast: AppToast };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const appToastIdRef = useRef(0);

  const dismissToast = useCallback((toastId: string) => {
    const timer = timersRef.current.get(toastId);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(toastId);
    }
    setToasts((current) => current.filter((toast) => toast.id !== toastId));
  }, []);

  const showToast = useCallback((notification: NotificationRecord) => {
    setToasts((current) => [...current, { id: notification.id, kind: 'notification', notification }]);
  }, []);

  const showAppToast = useCallback((appToast: AppToast) => {
    appToastIdRef.current += 1;
    const id = `app-toast-${appToastIdRef.current}`;
    setToasts((current) => [...current, { id, kind: 'app', appToast }]);
  }, []);

  useEffect(() => {
    for (const toast of toasts) {
      if (timersRef.current.has(toast.id)) continue;
      // FR-109: a toast carrying an action (retry affordance) never
      // auto-dismisses — the user must be able to reach the action.
      if (toast.kind === 'app' && toast.appToast.action) continue;
      timersRef.current.set(
        toast.id,
        setTimeout(() => dismissToast(toast.id), TOAST_AUTO_DISMISS_MS),
      );
    }
  }, [toasts, dismissToast]);

  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current.clear();
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, showAppToast }}>
      {children}
      <AlertGroup isToast isLiveRegion aria-label="Notification toasts">
        {toasts.map((toast) =>
          toast.kind === 'notification' ? (
            <NotificationToast
              key={toast.id}
              toast={toast}
              onDismiss={dismissToast}
            />
          ) : (
            <AppToastCard
              key={toast.id}
              toastId={toast.id}
              toast={toast.appToast}
              onDismiss={dismissToast}
            />
          )
        )}
      </AlertGroup>
    </ToastContext.Provider>
  );
}

function NotificationToast({ toast, onDismiss }: {
  toast: Extract<ToastEntry, { kind: 'notification' }>;
  onDismiss: (toastId: string) => void;
}) {
  const notification = toast.notification;

  // FR-100: clicking the toast navigates to the matching Alert Center
  // filters (comm_error -> agent_unresponsive, FR-098).
  const handleNavigate = () => {
    cockpit.location.go(['alerts'], alertCenterOptions(notification));
    onDismiss(toast.id);
  };

  return (
    <Alert
      variant={SEVERITY_VARIANTS[notification.severity] ?? AlertVariant.info}
      title={keylimeTypeLabel(notification.keylime_type)}
      actionClose={
        <AlertActionCloseButton
          aria-label={`Dismiss notification ${notification.id}`}
          onClose={() => onDismiss(toast.id)}
        />
      }
      isLiveRegion
      customIcon={<StatusBadge status={notification.severity} />}
    >
      <p>{notificationMessage(notification) || '--'}</p>
      <p>Agent {notification.agent_id}</p>
      <Button variant="link" isInline onClick={handleNavigate} aria-label={`View notification ${notification.id} in Alert Center`}>
        View in Alert Center
      </Button>
    </Alert>
  );
}

function AppToastCard({ toastId, toast, onDismiss }: {
  toastId: string;
  toast: AppToast;
  onDismiss: (toastId: string) => void;
}) {
  const runAction = () => {
    toast.action?.onAction();
    onDismiss(toastId);
  };

  return (
    <Alert
      variant={APP_TOAST_VARIANTS[toast.level]}
      title={toast.title}
      actionClose={
        <AlertActionCloseButton
          aria-label={`Dismiss ${toast.title}`}
          onClose={() => onDismiss(toastId)}
        />
      }
      isLiveRegion
    >
      <p>{toast.message}</p>
      {toast.action && (
        <Button variant="link" isInline onClick={runAction} aria-label={toast.action.label}>
          {toast.action.label}
        </Button>
      )}
    </Alert>
  );
}
