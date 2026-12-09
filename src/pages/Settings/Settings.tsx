import { useState } from 'react';
import {
  PageSection, Title, Card, CardBody, CardTitle, Form, FormGroup,
  TextInput, Button, Alert, AlertVariant, ToggleGroup, ToggleGroupItem, FormHelperText, HelperText, HelperTextItem,
} from '@patternfly/react-core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '@/api/settings';
import { ENV_DEFAULTS, detectEnvMode, type EnvMode } from '@/utils/envMode';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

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
    </>
  );
}
