import { ResponsiveSelect, type ResponsiveSelectOption } from './ResponsiveSelect';

const STATUS_TONE_CLASSES: Record<string, string> = {
  Completed: 'bg-success-light/60 text-success-text border-success/40',
  Paid: 'bg-success-light/60 text-success-text border-success/40',
  Present: 'bg-success-light/60 text-success-text border-success/40',
  ACTIVE: 'bg-success-light/60 text-success-text border-success/40',
  'Move to main list': 'bg-success-light/60 text-success-text border-success/40',
  'On Development': 'bg-project-light/60 text-project-accent border-project-accent/40',
  'In Process': 'bg-warning-light/70 text-warning-text border-warning/40',
  'In Future': 'bg-warning-light/70 text-warning-text border-warning/40',
  Partial: 'bg-warning-light/70 text-warning-text border-warning/40',
  Pending: 'bg-warning-light/70 text-warning-text border-warning/40',
  Open: 'bg-sales-light/70 text-sales-text border-sales-accent/40',
  Discussed: 'bg-info-light/70 text-info-text border-info/40',
  Lost: 'bg-danger-light/70 text-danger-text border-danger/40',
  Closed: 'bg-danger-light/70 text-danger-text border-danger/40',
  Absent: 'bg-danger-light/70 text-danger-text border-danger/40',
  Unpaid: 'bg-danger-light/70 text-danger-text border-danger/40',
  Cancelled: 'bg-danger-light/70 text-danger-text border-danger/40',
  REVOKED: 'bg-danger-light/70 text-danger-text border-danger/40',
};

export function StatusDropdown<T extends string>({
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  loading = false,
  ariaLabel = 'Change status',
  menuMinWidth = 176,
}: {
  value: T;
  options: ReadonlyArray<ResponsiveSelectOption<T> | T>;
  onChange: (nextStatus: T) => void;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  ariaLabel?: string;
  menuMinWidth?: number;
}) {
  const toneClass =
    STATUS_TONE_CLASSES[value] ??
    'bg-light-elevated dark:bg-dark-elevated text-light-on-surface dark:text-dark-on-surface border-light-border dark:border-dark-border';

  return (
    <div className="min-w-[136px] max-w-[190px]">
      <ResponsiveSelect<T>
        value={value}
        options={options}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        loading={loading}
        ariaLabel={ariaLabel}
        size="sm"
        menuMinWidth={menuMinWidth}
        triggerClassName={`font-label rounded-full ${toneClass}`}
      />
    </div>
  );
}
