import type { ReactNode } from 'react';
import type { Diagnostic, VerificationStatus } from '../../types/aerospace';

export type BadgeTone = 'good' | 'caution' | 'quiet' | 'info' | 'danger';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  title?: string;
}

export function Badge({ tone = 'quiet', children, title }: BadgeProps) {
  return (
    <span className={`badge badge--${tone}`} title={title}>
      {children}
    </span>
  );
}

const verificationMap: Record<VerificationStatus, { label: string; tone: BadgeTone }> = {
  verified: { label: 'Verified', tone: 'good' },
  'manufacturer-published': { label: 'Manufacturer published', tone: 'good' },
  'secondary-source': { label: 'Secondary source', tone: 'caution' },
  estimated: { label: 'Estimated', tone: 'caution' },
  experimental: { label: 'Experimental', tone: 'quiet' },
  unverified: { label: 'Unverified', tone: 'quiet' }
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const entry = verificationMap[status];
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}

const severityTone: Record<Diagnostic['severity'], BadgeTone> = {
  info: 'info',
  warning: 'caution',
  error: 'danger',
  critical: 'danger'
};

export function SeverityBadge({ severity }: { severity: Diagnostic['severity'] }) {
  return <Badge tone={severityTone[severity]}>{severity}</Badge>;
}
