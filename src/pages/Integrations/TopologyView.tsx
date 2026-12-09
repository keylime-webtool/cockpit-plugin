import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Bullseye, Card, CardBody } from '@patternfly/react-core';
import {
  BoltIcon, DatabaseIcon, ServerIcon, TopologyIcon, WarningTriangleIcon,
} from '@patternfly/react-icons';
import { useCockpitAuth } from '@/store/cockpitAuth';
import type { EnvMode } from '@/utils/envMode';
import type { IntegrationService, ServiceStatus } from '@/types';

interface TopologyViewProps {
  backendService: IntegrationService | null;
  services: IntegrationService[];
  backendUp: boolean;
  envMode: EnvMode;
}

const STATUS_BORDER_COLOR: Record<ServiceStatus, string> = {
  up: 'var(--pf-t--global--color--status--success--default)',
  down: 'var(--pf-t--global--color--status--danger--default)',
  high_load: 'var(--pf-t--global--color--status--warning--default)',
  timeout: 'var(--pf-t--global--color--status--danger--default)',
  not_configured: 'var(--pf-t--global--border--color--default)',
};

function ServiceIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes('timescaledb')) return <DatabaseIcon size={36} aria-hidden="true" />;
  if (lower.includes('redis')) return <BoltIcon size={36} aria-hidden="true" />;
  if (lower.includes('siem')) return <WarningTriangleIcon size={36} aria-hidden="true" />;
  if (lower.includes('verifier') || lower.includes('registrar')) return <ServerIcon size={36} aria-hidden="true" />;
  return <TopologyIcon size={36} aria-hidden="true" />;
}

function extractSshHost(endpoint: string): string {
  try {
    const url = new URL(endpoint);
    return url.hostname;
  } catch {
    return endpoint.replace(/:\d+$/, '').replace(/^https?:\/\//, '');
  }
}

interface TopologyNodeProps {
  service: IntegrationService;
  envMode: EnvMode;
  nodeRef?: (el: HTMLDivElement | null) => void;
}

function TopologyNode({ service, envMode, nodeRef }: TopologyNodeProps) {
  const canWrite = useCockpitAuth((s) => s.canWrite);
  const normalizedStatus = service.status.toLowerCase() as ServiceStatus;
  const borderColor = STATUS_BORDER_COLOR[normalizedStatus]
    ?? 'var(--pf-t--global--border--color--default)';
  const sshHost = extractSshHost(service.endpoint);

  return (
    <div ref={nodeRef}>
      <Card
        style={{
          border: `2px solid ${borderColor}`,
          minWidth: '180px',
          textAlign: 'center',
        }}
      >
        <CardBody>
          <Bullseye>
            <ServiceIcon name={service.name} />
          </Bullseye>
          <div style={{ fontWeight: 600 }}>{service.name}</div>
          <div style={{ wordBreak: 'break-all', color: 'var(--pf-t--global--text--color--subtle)' }}>
            {service.endpoint}
          </div>
          <div
            style={{
              fontWeight: 600,
              color: borderColor,
              textTransform: 'uppercase',
            }}
          >
            {normalizedStatus.replace('_', ' ')}
          </div>
          {service.latency_ms !== undefined && (
            <div style={{ color: 'var(--pf-t--global--text--color--subtle)' }}>
              {service.latency_ms}ms
            </div>
          )}
          {/* FR-086: the SSH Connect action is only rendered in
              Production environment mode (FR-074) and for Operator+
              roles (SR-003) — mock endpoints are not SSH-reachable
              hosts, so it MUST NOT be rendered in Mock mode. */}
          {envMode === 'production' && canWrite() && (
            <a
              href={`ssh://${sshHost}`}
              role="button"
              aria-label={`SSH to ${service.name}`}
              style={{
                display: 'inline-block',
                marginTop: '8px',
                textDecoration: 'none',
              }}
            >
              SSH
            </a>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

const ARROW_HEIGHT = 48;

export function TopologyView({ backendService, services, backendUp, envMode }: TopologyViewProps) {
  const servicesRowRef = useRef<HTMLDivElement>(null);
  const serviceNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const [connectorWidth, setConnectorWidth] = useState(0);
  const [targetXs, setTargetXs] = useState<number[]>([]);

  const setServiceRef = useCallback((name: string) => (el: HTMLDivElement | null) => {
    if (el) {
      serviceNodesRef.current.set(name, el);
    } else {
      serviceNodesRef.current.delete(name);
    }
  }, []);

  useLayoutEffect(() => {
    const row = servicesRowRef.current;
    if (!row || services.length === 0) {
      setTargetXs([]);
      setConnectorWidth(0);
      return;
    }

    const rowRect = row.getBoundingClientRect();
    setConnectorWidth(rowRect.width);

    const xs: number[] = [];
    services.forEach((svc) => {
      const el = serviceNodesRef.current.get(svc.name);
      if (el) {
        const r = el.getBoundingClientRect();
        xs.push(r.left + r.width / 2 - rowRect.left);
      }
    });
    setTargetXs(xs);
  }, [services]);

  const centerX = connectorWidth / 2;

  return (
    <div role="img" aria-label="Service topology diagram">
      {backendService && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <TopologyNode service={backendService} envMode={envMode} />
        </div>
      )}

      {!backendUp ? (
        <div style={{ marginTop: '16px', textAlign: 'center' }}>
          <p>Backend unavailable</p>
          <p>Core service topology requires a connection to the webtool backend.</p>
        </div>
      ) : services.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {connectorWidth > 0 && (
            <svg
              width={connectorWidth}
              height={ARROW_HEIGHT}
              aria-hidden="true"
              style={{ display: 'block' }}
            >
              <defs>
                <marker id="arrow-down" markerWidth="8" markerHeight="6" refX="4" refY="3" orient="auto">
                  <path d="M0,0 L8,3 L0,6" fill="var(--pf-t--global--text--color--subtle)" />
                </marker>
              </defs>
              {targetXs.map((tx, i) => (
                <line
                  key={i}
                  x1={centerX}
                  y1={0}
                  x2={tx}
                  y2={ARROW_HEIGHT}
                  stroke="var(--pf-t--global--text--color--subtle)"
                  strokeWidth="1.5"
                  markerEnd="url(#arrow-down)"
                />
              ))}
            </svg>
          )}
          <div
            ref={servicesRowRef}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '24px',
            }}
          >
            {services.map((svc) => (
              <TopologyNode key={svc.name} service={svc} envMode={envMode} nodeRef={setServiceRef(svc.name)} />
            ))}
          </div>
        </div>
      ) : (
        <div style={{ marginTop: '16px', textAlign: 'center' }}>
          <p>No services configured</p>
          <p>Service topology for Verifier, Registrar, TimescaleDB, Redis, and SIEM integrations.</p>
        </div>
      )}
    </div>
  );
}
