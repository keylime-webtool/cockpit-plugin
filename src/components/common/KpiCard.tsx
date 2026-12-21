import cockpit from 'cockpit';
import {
  Card, CardTitle, CardBody,
} from '@patternfly/react-core';

type KpiVariant = 'default' | 'success' | 'warning' | 'danger';

const VARIANT_COLORS: Record<KpiVariant, string | undefined> = {
  default: undefined,
  success: 'var(--pf-t--global--color--status--success--default)',
  warning: 'var(--pf-t--global--color--status--warning--default)',
  danger: 'var(--pf-t--global--color--status--danger--default)',
};

interface KpiCardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    variant?: KpiVariant;
    linkTo?: string;
    /** Hash options passed to cockpit.location.go alongside linkTo. */
    linkOptions?: Record<string, string>;
    /** In-page action (e.g. an FR-110 result-filter toggle). */
    onClick?: () => void;
    /** Marks the card as the active filter (FR-110). */
    active?: boolean;
}

export function KpiCard({ title, value, subtitle, variant = 'default', linkTo, linkOptions, onClick, active }: KpiCardProps) {
  const interactive = !!(linkTo || onClick);
  const handleClick = onClick
    ? onClick
    : linkTo
      ? () => {
        if (linkOptions) {
          cockpit.location.go([linkTo], linkOptions);
        } else {
          cockpit.location.go([linkTo]);
        }
      }
      : undefined;
  const borderColor = VARIANT_COLORS[variant];
  const cardStyle: React.CSSProperties = {
    ...(interactive ? { cursor: 'pointer' } : {}),
    ...(borderColor ? { borderLeft: `4px solid ${borderColor}` } : {}),
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!handleClick) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleClick();
    }
  };

  return (
    <Card
      isCompact
      isClickable={interactive}
      isSelectable={interactive}
      isSelected={interactive ? active : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      style={cardStyle}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-pressed={onClick && active !== undefined ? active : undefined}
    >
      <CardTitle>{title}</CardTitle>
      <CardBody>
        <div style={{ fontSize: 'var(--pf-t--global--font--size--heading--2xl)', fontWeight: 'bold' }}>
          {value}
        </div>
        {subtitle && (
          <div style={{ color: 'var(--pf-t--global--color--nonstatus--gray--default)' }}>
            {subtitle}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
