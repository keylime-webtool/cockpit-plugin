import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Masthead, MastheadContent, Page, PageSection, PageSidebar, PageSidebarBody } from '@patternfly/react-core';
import { usePageLocation } from './hooks/usePageLocation';
import { useCockpitAuth } from './store/cockpitAuth';
import { useVisualizationStore } from './store/visualizationStore';
import { NavigationMenu } from './components/Layout/NavigationMenu';
import { NotificationBell } from './components/notifications/NotificationBell';
import { NotificationProvider } from './components/notifications/NotificationProvider';
import { ToastProvider } from './components/notifications/ToastProvider';
import { Dashboard } from './pages/Dashboard/Dashboard';
import { AgentList } from './pages/Agents/AgentList';
import { AgentDetail } from './pages/Agents/AgentDetail';
import { Attestations } from './pages/Attestations/Attestations';
import { Policies } from './pages/Policies/Policies';
import { Certificates } from './pages/Certificates/Certificates';
import { CertificateDetail } from './pages/Certificates/CertificateDetail';
import { Alerts } from './pages/Alerts/Alerts';
import { Performance } from './pages/Performance/Performance';
import { AuditLog } from './pages/AuditLog/AuditLog';
import { Integrations } from './pages/Integrations/Integrations';
import { Settings } from './pages/Settings/Settings';
import { NotFoundPage } from './pages/NotFoundPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AppRouter() {
  const location = usePageLocation();
  const [page, ...params] = location.path;

  switch (page) {
  case '':
  case undefined:
    return <Dashboard />;
  case 'agents':
    return params[0]
      ? <AgentDetail id={params[0]} />
      : <AgentList />;
  case 'attestations':
    return <Attestations />;
  case 'policies':
    return <Policies />;
  case 'certificates':
    return params[0]
      ? <CertificateDetail id={params[0]} />
      : <Certificates />;
  case 'alerts':
    return <Alerts />;
  case 'performance':
    return <Performance />;
  case 'audit':
    return <AuditLog />;
  case 'integrations':
    return <Integrations />;
  case 'settings':
    return <Settings />;
  default:
    return <NotFoundPage />;
  }
}

export function App() {
  const initialize = useCockpitAuth((s) => s.initialize);
  const initialized = useCockpitAuth((s) => s.initialized);
  const autoRefresh = useVisualizationStore((s) => s.autoRefresh);
  const refreshInterval = useVisualizationStore((s) => s.refreshInterval);

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (autoRefresh) {
      queryClient.setDefaultOptions({
        queries: {
          refetchInterval: refreshInterval * 1000,
        },
      });
    } else {
      queryClient.setDefaultOptions({
        queries: {
          refetchInterval: false,
        },
      });
    }
  }, [autoRefresh, refreshInterval]);

  if (!initialized) {
    return (
      <PageSection variant="default">
                Loading...
      </PageSection>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <NotificationProvider>
          <Page
            masthead={
              <Masthead>
                <MastheadContent>
                  {/* FR-009: global notification bell. */}
                  <NotificationBell />
                </MastheadContent>
              </Masthead>
            }
            sidebar={
              <PageSidebar>
                <PageSidebarBody>
                  <NavigationMenu />
                </PageSidebarBody>
              </PageSidebar>
            }
          >
            <AppRouter />
          </Page>
        </NotificationProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
