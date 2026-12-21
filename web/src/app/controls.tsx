import { useSyncExternalStore } from "react";
import { storageFailed, observeStorage } from "../storage";
export function StorageNotice() {
  const failed = useSyncExternalStore(observeStorage, storageFailed);
  return failed ? (
    <p role="status" className="feedback">
      Browser storage is unavailable. Reloading may lose your progress.
    </p>
  ) : null;
}
export function Toggle({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <label className="setting">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
    </label>
  );
}
