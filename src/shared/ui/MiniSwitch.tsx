/** A small on / off switch with its label, for the options of a dialog. */
export function MiniSwitch({ checked, label, onChange }: { checked: boolean; label: string; onChange: (checked: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="mini-switch" onClick={() => onChange(!checked)}>
      <span className="mini-switch-track" aria-hidden="true">
        <span />
      </span>
      <span>{label}</span>
    </button>
  );
}
