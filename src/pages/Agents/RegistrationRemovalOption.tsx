import { Checkbox } from '@patternfly/react-core';

interface RegistrationRemovalOptionProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
}

export const REGISTRATION_REMOVAL_LABEL = 'Also delete Registrar registration';

/**
 * FR-109: explanatory text required next to the checkbox. A removed
 * registration is not a no-op — the agent must re-register before it
 * can be re-attested.
 */
export const REGISTRATION_REMOVAL_EXPLANATION =
    'A removed registration requires the agent to re-register with the Registrar before it can be re-attested.';

/**
 * FR-109: the optional chained Registrar registration removal offered in
 * every delete confirmation dialog. Callers keep the state so it is
 * NEVER pre-checked (upstream `keylime_tenant -c delete` default).
 */
export function RegistrationRemovalOption({ checked, onChange }: RegistrationRemovalOptionProps) {
  return (
    <div>
      <Checkbox
        id="remove-registration"
        aria-label={REGISTRATION_REMOVAL_LABEL}
        isChecked={checked}
        onChange={(_event, value) => onChange(value)}
        label={REGISTRATION_REMOVAL_LABEL}
      />
      <p style={{ margin: '4px 0 0 24px', fontSize: '13px', color: 'var(--pf-t--global--text--color--subtle)' }}>
        {REGISTRATION_REMOVAL_EXPLANATION}
      </p>
    </div>
  );
}
