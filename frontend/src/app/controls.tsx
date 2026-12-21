export function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={"#i-" + name} />
    </svg>
  );
}
export function Toggle({
  label,
  on,
  change,
  disabled = false,
}: {
  label: string;
  on: boolean;
  change: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="switch"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={change}
    >
      {label}
      <span className={on ? "on" : ""}>{on ? "On" : "Off"}</span>
    </button>
  );
}
