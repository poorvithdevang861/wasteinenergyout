import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  disabled = false,
  size = 'md',
  className = '',
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const heightCls = size === 'sm' ? 'h-8 text-[12px]' : 'h-9 text-[13px]';

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {label && (
        <label id={labelId} className="mb-1 block text-[12px] font-medium text-[#525252]">
          {label}
        </label>
      )}
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={label ? labelId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left transition-ui focus:outline-none focus:ring-2 focus:ring-[#2f5d3a]/25 disabled:cursor-not-allowed disabled:opacity-60 ${heightCls} ${
          open ? 'border-[#2f5d3a]' : 'border-black/12 hover:border-black/25'
        }`}
      >
        <span className={`truncate ${selected ? 'text-[#171717]' : 'text-[#737373]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#737373] transition-ui ${open ? 'rotate-180' : ''}`}
          strokeWidth={1.5}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1 max-h-60 overflow-y-auto rounded-xl border border-black/10 bg-white p-1 shadow-[0_8px_24px_rgba(0,0,0,0.08)]"
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-[12px] text-[#737373]">No options available</div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-ui ${
                    isSelected
                      ? 'bg-[#edf4ef] font-medium text-[#1e4027]'
                      : 'text-[#171717] hover:bg-[#f4f4f5]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{opt.label}</div>
                    {opt.hint && <div className="truncate text-[11px] text-[#737373]">{opt.hint}</div>}
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#2f5d3a]" strokeWidth={1.75} />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
