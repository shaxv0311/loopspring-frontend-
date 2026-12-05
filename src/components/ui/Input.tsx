import {
  Children,
  isValidElement,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactElement,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { ResponsiveSelect, type ResponsiveSelectOption } from './ResponsiveSelect';

export function InputField({
  label,
  error,
  hint,
  icon,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
  icon?: string;
}) {
  return (
    <label className="flex flex-col gap-xs">
      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
        {label}
      </span>
      <div className="relative flex items-center">
        {icon && (
          <span
            className="material-symbols-outlined text-[18px] text-light-on-surface-secondary dark:text-dark-on-surface-secondary absolute left-md pointer-events-none"
            aria-hidden="true"
          >
            {icon}
          </span>
        )}
        <input
          aria-invalid={Boolean(error)}
          className={`w-full rounded border bg-light-card dark:bg-dark-elevated py-sm text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-secondary focus:outline-none focus:ring-2 ${
            icon ? 'pl-2xl pr-md' : 'px-md'
          } ${
            error
              ? 'border-danger focus:border-danger focus:ring-danger/20'
              : 'border-light-border dark:border-dark-border focus:border-light-primary focus:ring-light-primary/20'
          } ${className}`}
          {...props}
        />
      </div>
      {error && (
        <span role="alert" className="font-body text-body-sm text-danger-text dark:text-danger">
          {error}
        </span>
      )}
      {!error && hint && (
        <span className="font-body text-body-sm text-light-on-surface-secondary dark:text-dark-on-surface-secondary">
          {hint}
        </span>
      )}
    </label>
  );
}

export function SelectField({
  label,
  error,
  children,
  options,
  value = '',
  onChange,
  disabled,
  className = '',
  id,
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  label: string;
  error?: string;
  children?: SelectHTMLAttributes<HTMLSelectElement>['children'];
  options?: ReadonlyArray<ResponsiveSelectOption | string>;
}) {
  const parsedOptions: ResponsiveSelectOption[] = options
    ? options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
    : Children.toArray(children)
        .filter((node): node is ReactElement<{ value?: string; disabled?: boolean; children?: unknown }> =>
          isValidElement(node) && node.type === 'option'
        )
        .map((opt) => ({
          value: String(opt.props.value ?? ''),
          label: String(opt.props.children ?? opt.props.value ?? ''),
          disabled: Boolean(opt.props.disabled),
        }));

  return (
    <div className="flex flex-col gap-xs">
      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
        {label}
      </span>
      <ResponsiveSelect
        id={id}
        value={String(value)}
        options={parsedOptions}
        disabled={disabled}
        ariaLabel={label}
        triggerClassName={error ? 'border-danger focus:border-danger focus:ring-danger/20' : ''}
        className={className}
        onChange={(nextValue) => {
          onChange?.({
            target: { value: nextValue },
            currentTarget: { value: nextValue },
          } as ChangeEvent<HTMLSelectElement>);
        }}
      />
      {error && (
        <span role="alert" className="font-body text-body-sm text-danger-text dark:text-danger">
          {error}
        </span>
      )}
    </div>
  );
}

export function TextareaField({
  label,
  error,
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
}) {
  return (
    <label className="flex flex-col gap-xs">
      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
        {label}
      </span>
      <textarea
        aria-invalid={Boolean(error)}
        className={`w-full rounded border bg-light-card dark:bg-dark-elevated px-md py-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 ${
          error
            ? 'border-danger focus:border-danger focus:ring-danger/20'
            : 'border-light-border dark:border-dark-border focus:border-light-primary focus:ring-light-primary/20'
        } ${className}`}
        {...props}
      />
      {error && (
        <span role="alert" className="font-body text-body-sm text-danger-text dark:text-danger">
          {error}
        </span>
      )}
    </label>
  );
}
