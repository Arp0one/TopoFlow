import { useEffect, useState } from "react";
export function Field({
  label,
  value,
  onChange,
  onInput,
  multiline = false,
  type = "text",
  placeholder = "",
  readOnly = false,
  maxLength = 10000,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onInput?: (value: string) => void;
  multiline?: boolean;
  type?: string;
  placeholder?: string;
  readOnly?: boolean;
  maxLength?: number;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const props = {
    "aria-label": label,
    maxLength,
    value: draft,
    placeholder,
    readOnly,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setDraft(e.target.value);
      onInput?.(e.target.value);
    },
    onBlur: () => {
      if (draft !== value) {
        setDraft(value);
        onChange(draft);
      }
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !multiline) (e.target as HTMLInputElement).blur();
    },
  };
  return (
    <label className="field">
      <span>{label}</span>
      {multiline ? <textarea {...props} rows={3} /> : <input {...props} type={type} />}
    </label>
  );
}
export function SelectField({
  label,
  value,
  onChange,
  options,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
