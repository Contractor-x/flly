import type { CompatibilityIssue, CompatibilitySeverity } from '../../domain/compatibility';
import { Badge, type BadgeTone } from '../ui/Badge';
import { Icon } from '../ui/Icon';

interface CompatibilityListProps {
  issues: CompatibilityIssue[];
  emptyLabel?: string;
  limit?: number;
  onInspect?: (instanceId: string) => void;
}

const toneBySeverity: Record<CompatibilitySeverity, BadgeTone> = {
  error: 'danger',
  warning: 'caution',
  info: 'info'
};

const labelBySeverity: Record<CompatibilitySeverity, string> = {
  error: 'Error',
  warning: 'Warning',
  info: 'Note'
};

export function CompatibilityList({
  issues,
  emptyLabel = 'No compatibility issues in this configuration.',
  limit,
  onInspect
}: CompatibilityListProps) {
  if (issues.length === 0) {
    return (
      <p className="compat-empty">
        <Icon name="check" size={14} />
        {emptyLabel}
      </p>
    );
  }

  const shown = limit ? issues.slice(0, limit) : issues;

  return (
    <ul className="compat-list">
      {shown.map((issue, index) => (
        <li
          className="compat-item"
          key={`${issue.id}:${index}`}
          data-severity={issue.severity}
        >
          <div className="compat-item__head">
            <Badge tone={toneBySeverity[issue.severity]}>{labelBySeverity[issue.severity]}</Badge>
            <span className="compat-item__title">{issue.title}</span>
          </div>
          <p className="compat-item__detail">{issue.detail}</p>
          {issue.instanceId && onInspect ? (
            <button
              type="button"
              className="compat-item__action"
              onClick={() => onInspect(issue.instanceId as string)}
            >
              Inspect part
              <Icon name="arrow" size={12} />
            </button>
          ) : null}
        </li>
      ))}
      {limit && issues.length > limit ? (
        <li className="compat-item compat-item--more">
          {issues.length - limit} more {issues.length - limit === 1 ? 'issue' : 'issues'} in this
          configuration.
        </li>
      ) : null}
    </ul>
  );
}
