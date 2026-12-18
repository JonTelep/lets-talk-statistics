import { SelectHTMLAttributes } from 'react';

interface SelectOption {
  value: string | number;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
  fullWidth?: boolean;
}

export default function Select({
  label,
  options,
  error,
  fullWidth = false,
  className = '',
  ...props
}: SelectProps) {
  const widthClass = fullWidth ? 'w-full' : '';

  return (
    <div className={`${widthClass} ${className}`}>
      {label && (
        <label className="kicker mb-2 block">
          {label}
        </label>
      )}
      <select
        className={`
          ${widthClass}
          block rounded-[2px] border bg-surface-900 px-3 py-2 text-sm text-foreground
          focus:border-accent focus:ring-accent
          disabled:cursor-not-allowed disabled:bg-surface-800
          ${error ? 'border-red-500' : 'border-border'}
        `}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
    </div>
  );
}
