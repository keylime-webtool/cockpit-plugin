import {
  PageSection, Title, DescriptionList, DescriptionListGroup,
  DescriptionListTerm, DescriptionListDescription, Card, CardBody, CardTitle,
} from '@patternfly/react-core';
import { useQuery } from '@tanstack/react-query';
import { agentsApi } from '@/api/agents';
import { notificationsApi } from '@/api/notifications';
import { useMarkNotificationRead } from '@/hooks/useMarkNotificationRead';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { StatusBadge } from '@/components/common/StatusBadge';
import { NotificationList } from '@/components/notifications/NotificationList';
import { keylimeSeverityLabel } from '@/utils/notificationDisplay';
import { AgentActions } from './AgentActions';
// The page component is named AgentDetail to match the frontend; the
// domain type keeps its contract name and is aliased locally.
import type { AgentDetail as AgentDetailData, NotificationRecord } from '@/types';

interface AgentDetailProps {
    id: string;
}

export function AgentDetail({ id }: AgentDetailProps) {
  const { data: agent, isLoading } = useQuery({
    queryKey: ['agent', id],
    queryFn: () => agentsApi.get(id) as Promise<AgentDetailData>,
  });

  if (isLoading || !agent) {
    return (
      <PageSection variant="default">
        <Title headingLevel="h1">Loading...</Title>
      </PageSection>
    );
  }

  return (
    <>
      <PageSection variant="default">
        <Title headingLevel="h1">Agent {agent.id}</Title>
      </PageSection>
      <PageSection>
        <DescriptionList>
          <DescriptionListGroup>
            <DescriptionListTerm>ID</DescriptionListTerm>
            <DescriptionListDescription>{agent.id}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>IP:Port</DescriptionListTerm>
            <DescriptionListDescription>{agent.ip}:{agent.port}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>State</DescriptionListTerm>
            <DescriptionListDescription>
              <StatusBadge status={agent.state} />
            </DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>Mode</DescriptionListTerm>
            <DescriptionListDescription>{agent.attestation_mode}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>Failure Count</DescriptionListTerm>
            <DescriptionListDescription>{agent.failure_count}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>Last Attestation</DescriptionListTerm>
            <DescriptionListDescription>{agent.last_attestation}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>Registration Count</DescriptionListTerm>
            <DescriptionListDescription>{agent.regcount}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>TPM Encryption Algorithms</DescriptionListTerm>
            <DescriptionListDescription>{agent.accept_tpm_encryption_algs?.join(', ')}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>TPM Hash Algorithms</DescriptionListTerm>
            <DescriptionListDescription>{agent.accept_tpm_hash_algs?.join(', ')}</DescriptionListDescription>
          </DescriptionListGroup>
          <DescriptionListGroup>
            <DescriptionListTerm>TPM Signing Algorithms</DescriptionListTerm>
            <DescriptionListDescription>{agent.accept_tpm_signing_algs?.join(', ')}</DescriptionListDescription>
          </DescriptionListGroup>
        </DescriptionList>
      </PageSection>
      {/* FR-019/FR-109: per-agent actions (Delete, with the optional
          chained Registrar registration removal). Hidden for
          non-Admin roles (SR-003). */}
      <PageSection>
        <AgentActions agentId={id} />
      </PageSection>
      {/* FR-099: surface the verifier-reported severity of the last
          failure event, with a null indicator when the agent is healthy. */}
      <PageSection>
        <Card>
          <CardTitle>Last Failure Event</CardTitle>
          <CardBody>
            <DescriptionList isHorizontal>
              <DescriptionListGroup>
                <DescriptionListTerm>Severity</DescriptionListTerm>
                <DescriptionListDescription>
                  {keylimeSeverityLabel(agent.severity_level) ?? '—'}
                </DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Event</DescriptionListTerm>
                <DescriptionListDescription>
                  {agent.last_event_id ?? '—'}
                </DescriptionListDescription>
              </DescriptionListGroup>
            </DescriptionList>
          </CardBody>
        </Card>
      </PageSection>
      <PageSection>
        <RecentNotifications agentId={id} />
      </PageSection>
    </>
  );
}

function RecentNotifications({ agentId }: { agentId: string }) {
  const canWrite = useCockpitAuth((s) => s.canWrite);
  const markRead = useMarkNotificationRead();

  const { data } = useQuery({
    queryKey: ['notifications', 'agent', agentId],
    queryFn: () => notificationsApi.list({ agent_id: agentId }),
  });

  const notifications: NotificationRecord[] = data?.items ?? [];
  // Mark-read is Operator+ (SR-003): the affordance is absent for the
  // Viewer role.
  const handleMarkRead = canWrite()
    ? (notification: NotificationRecord) => markRead.mutate(notification.id)
    : undefined;

  return (
    <Card>
      <CardTitle>Recent Notifications</CardTitle>
      <CardBody style={{ padding: 0 }}>
        <NotificationList notifications={notifications} onMarkRead={handleMarkRead} />
      </CardBody>
    </Card>
  );
}
