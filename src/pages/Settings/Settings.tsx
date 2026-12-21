import { useState } from 'react';
import {
  PageSection, Title, Card, CardBody, CardTitle, Form, FormGroup,
  TextInput, Button, Alert, AlertVariant, ToggleGroup, ToggleGroupItem, FormHelperText, HelperText, HelperTextItem,
} from '@patternfly/react-core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '@/api/settings';
import { alertsApi, type AlertThresholds } from '@/api/alerts';
import { useCockpitAuth } from '@/store/cockpitAuth';
import { ENV_DEFAULTS, detectEnvMode, type EnvMode } from '@/utils/envMode';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/**
 * FR-011: deployment-wide alert threshold defaults. Threshold
 * evaluation is backend-only (every FR-087 observation cycle and every
 * FR-115 generation event); these values are what the backend applies
 * when no custom value is configured.
 */
const THRESHOLD_DEFAULTS: AlertThresholds = {
  attestation_success_rate: 99,
  latency_ceiling_factor: 2,
  cert_expiry_days: 30,
  consecutive_failures: 3,
  consecutive_timeouts: 3,
  revocation_events_24h: 5,
};

/**
 * FR-011 alert-threshold configuration (Admin only, SR-003). There is
 * no GET endpoint, so the form starts from the FR-011 defaults and
 * PUT /api/alerts/thresholds persists changes. The backend handler is
 * still a stub returning 500 "not implemented", which is surfaced as
 * a clear "not available yet" state instead of a generic failure.
 */
function AlertThresholdsCard() {
  const isAdmin = useCockpitAuth((s) => s.isAdmin);
  const role = useCockpitAuth((s) => s.role);
  const [values, setValues] = useState<AlertThresholds>(THRESHOLD_DEFAULTS);
  const [status, setStatus] = useState<SaveStatus>('idle');

  const updateMutation = useMutation({
    mutationFn: (config: AlertThresholds) => alertsApi.updateThresholds(config),
    onMutate: () => setStatus('saving'),
    onSuccess: () => {
      setStatus('saved');
      setTimeout(() => setStatus('idle'), 3000);
    },
    onError: () => {
      setStatus('error');
    },
  });

  // SR-003: configuring alert thresholds is Admin-only; everyone else
  // sees the admin-required message.
  if (!isAdmin()) {
    return (
      <Card>
        <CardTitle>Alert Thresholds</CardTitle>
        <CardBody>
          <Alert variant={AlertVariant.info} title="Admin access required" isInline />
          <p style={{ marginTop: '8px' }}>
            You are logged in as {role}. Contact an admin to change alert thresholds.
          </p>
        </CardBody>
      </Card>
    );
  }

  const setField = (field: keyof AlertThresholds, value: string) => {
    const parsed = Number(value);
    setValues((current) => ({
      ...current,
      [field]: Number.isFinite(parsed) ? parsed : current[field],
    }));
  };

  const hasChanges = (Object.keys(THRESHOLD_DEFAULTS) as Array<keyof AlertThresholds>)
    .some((field) => values[field] !== THRESHOLD_DEFAULTS[field]);

  return (
    <Card>
      <CardTitle>Alert Thresholds</CardTitle>
      <CardBody>
        <Form>
          <FormGroup label="Attestation success-rate floor (%)">
            <TextInput
              type="number"
              id="threshold-success-rate"
              aria-label="Attestation success-rate floor"
              value={values.attestation_success_rate}
              onChange={(_event, value) => setField('attestation_success_rate', value)}
            />
            <FormHelperText>
              <HelperText>
                <HelperTextItem>
                  Breached when the FR-001 fleet success rate is strictly below the floor; not evaluated on an empty fleet.
                </HelperTextItem>
              </HelperText>
            </FormHelperText>
          </FormGroup>
          <FormGroup label="Latency ceiling (× quote interval)">
            <TextInput
              type="number"
              id="threshold-latency-ceiling"
              aria-label="Latency ceiling factor"
              value={values.latency_ceiling_factor}
              onChange={(_event, value) => setField('latency_ceiling_factor', value)}
            />
          </FormGroup>
          <FormGroup label="Certificate expiry warning window (days)">
            <TextInput
              type="number"
              id="threshold-cert-expiry"
              aria-label="Certificate expiry warning window"
              value={values.cert_expiry_days}
              onChange={(_event, value) => setField('cert_expiry_days', value)}
            />
          </FormGroup>
          <FormGroup label="Consecutive failure count (per agent)">
            <TextInput
              type="number"
              id="threshold-consecutive-failures"
              aria-label="Consecutive failure count"
              value={values.consecutive_failures}
              onChange={(_event, value) => setField('consecutive_failures', value)}
            />
          </FormGroup>
          <FormGroup label="Consecutive timeout count (per agent)">
            <TextInput
              type="number"
              id="threshold-consecutive-timeouts"
              aria-label="Consecutive timeout count"
              value={values.consecutive_timeouts}
              onChange={(_event, value) => setField('consecutive_timeouts', value)}
            />
          </FormGroup>
          <FormGroup label="Revocation events (rolling 24-hour window)">
            <TextInput
              type="number"
              id="threshold-revocation-24h"
              aria-label="Revocation events in a rolling 24-hour window"
              value={values.revocation_events_24h}
              onChange={(_event, value) => setField('revocation_events_24h', value)}
            />
          </FormGroup>
          <FormHelperText>
            <HelperText>
              <HelperTextItem>
                Thresholds are evaluated by the backend on every FR-087 observation cycle and every FR-115 generation event.
                Escalation SLA defaults (FR-048): CRITICAL 15 minutes, WARNING 60 minutes, INFO none unless configured.
              </HelperTextItem>
            </HelperText>
          </FormHelperText>

          {status === 'saved' && (
            <Alert variant={AlertVariant.success} title="Alert thresholds applied" isInline />
          )}
          {status === 'error' && (
            <Alert
              variant={AlertVariant.warning}
              title="Alert threshold configuration is not available yet"
              isInline
            >
              The backend does not implement PUT /api/alerts/thresholds yet. The
              FR-011 defaults continue to apply; try again once the backend ships
              the thresholds handler.
            </Alert>
          )}

          <Button
            variant="primary"
            onClick={() => updateMutation.mutate(values)}
            isDisabled={!hasChanges || status === 'saving'}
          >
            {status === 'saving' ? 'Applying...' : 'Apply Thresholds'}
          </Button>
        </Form>
      </CardBody>
    </Card>
  );
}

export function Settings() {
  const queryClient = useQueryClient();

  const { data: keylimeSettings } = useQuery({
    queryKey: ['settings', 'keylime'],
    queryFn: () => settingsApi.getKeylime(),
  });

  const [envMode, setEnvMode] = useState<EnvMode>('production');
  const [envModeDetected, setEnvModeDetected] = useState(false);
  const [verifierUrl, setVerifierUrl] = useState('');
  const [registrarUrl, setRegistrarUrl] = useState('');
  const [formLoaded, setFormLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  // Populate form fields once settings are loaded.
  if (keylimeSettings && !formLoaded) {
    setVerifierUrl(keylimeSettings.verifier_url);
    setRegistrarUrl(keylimeSettings.registrar_url);
    setFormLoaded(true);
  }

  // FR-074: auto-detect the environment mode from the saved URLs.
  if (formLoaded && !envModeDetected) {
    setEnvMode(detectEnvMode(verifierUrl, registrarUrl));
    setEnvModeDetected(true);
  }

  // FR-074: switching the mode populates the URL fields with the
  // mode's defaults.
  const handleEnvModeSwitch = (mode: EnvMode) => {
    setEnvMode(mode);
    const defaults = ENV_DEFAULTS[mode];
    setVerifierUrl(defaults.verifier);
    setRegistrarUrl(defaults.registrar);
  };

  const updateMutation = useMutation({
    mutationFn: (settings: Parameters<typeof settingsApi.updateKeylime>[0]) =>
      settingsApi.updateKeylime(settings),
    onMutate: () => setSaveStatus('saving'),
    onSuccess: () => {
      setSaveStatus('saved');
      queryClient.invalidateQueries({ queryKey: ['settings', 'keylime'] });
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      setTimeout(() => setSaveStatus('idle'), 3000);
    },
    onError: () => {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    },
  });

  const verifierUrlChanged = formLoaded && verifierUrl.trim() !== (keylimeSettings?.verifier_url ?? '');
  const registrarUrlChanged = formLoaded && registrarUrl.trim() !== (keylimeSettings?.registrar_url ?? '');
  const hasChanges = verifierUrlChanged || registrarUrlChanged;

  // Apply persists the URLs (and mock seeding) to the backend.
  const handleApply = () => {
    updateMutation.mutate({
      verifier_url: verifierUrl.trim(),
      registrar_url: registrarUrl.trim(),
      seed_mock_data: envMode === 'mock',
    });
  };

  return (
    <>
      <PageSection variant="default">
        <Title headingLevel="h1">Settings</Title>
      </PageSection>
      <PageSection>
        <Card>
          <CardTitle>Keylime Connection</CardTitle>
          <CardBody>
            <Form>
              <FormGroup
                label="Environment"
              >
                <ToggleGroup aria-label="Environment mode">
                  <ToggleGroupItem
                    text="Mock"
                    buttonId="env-mode-mock"
                    isSelected={envMode === 'mock'}
                    onChange={() => handleEnvModeSwitch('mock')}
                  />
                  <ToggleGroupItem
                    text="Production"
                    buttonId="env-mode-production"
                    isSelected={envMode === 'production'}
                    onChange={() => handleEnvModeSwitch('production')}
                  />
                </ToggleGroup>
                <FormHelperText>
                  <HelperText>
                    <HelperTextItem>
                      Switch the Verifier and Registrar URLs between mock and production defaults (FR-074)
                    </HelperTextItem>
                  </HelperText>
                </FormHelperText>
              </FormGroup>

              {/* The backend address is fixed by cockpit-bridge
                  (http://127.0.0.1:8080) and not configurable here. */}
              <FormGroup label="Verifier URL">
                <TextInput
                  isRequired
                  type="text"
                  id="verifier-url"
                  name="verifier-url"
                  aria-label="Verifier URL"
                  value={verifierUrl}
                  onChange={(_event, value) => setVerifierUrl(value)}
                  placeholder="https://localhost:8881"
                />
                {verifierUrl.trim().startsWith('http://') && (
                  <FormHelperText>
                    <HelperText>
                      <HelperTextItem variant="warning">
                        Note: The Keylime Verifier typically requires HTTPS. HTTP may only work with mock/development instances.
                      </HelperTextItem>
                    </HelperText>
                  </FormHelperText>
                )}
              </FormGroup>

              <FormGroup label="Registrar URL">
                <TextInput
                  isRequired
                  type="text"
                  id="registrar-url"
                  name="registrar-url"
                  aria-label="Registrar URL"
                  value={registrarUrl}
                  onChange={(_event, value) => setRegistrarUrl(value)}
                  placeholder="https://localhost:8891"
                />
                {registrarUrl.trim().startsWith('http://') && (
                  <FormHelperText>
                    <HelperText>
                      <HelperTextItem variant="warning">
                        Note: The Keylime Registrar typically requires HTTPS. HTTP may only work with mock/development instances.
                      </HelperTextItem>
                    </HelperText>
                  </FormHelperText>
                )}
              </FormGroup>

              {saveStatus === 'saved' && (
                <Alert variant={AlertVariant.success} title="Settings applied" isInline />
              )}
              {saveStatus === 'error' && (
                <Alert variant={AlertVariant.danger} title="Failed to apply settings" isInline />
              )}

              <Button
                variant="primary"
                onClick={handleApply}
                isDisabled={!hasChanges || saveStatus === 'saving'}
              >
                {saveStatus === 'saving' ? 'Applying...' : 'Apply Changes'}
              </Button>
            </Form>
          </CardBody>
        </Card>
      </PageSection>
      <PageSection>
        <AlertThresholdsCard />
      </PageSection>
    </>
  );
}
