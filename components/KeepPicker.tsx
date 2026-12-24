import { KEEP_OPTIONS } from "@/lib/retention";
import type { KeepDays } from "@/lib/types";

/** The "Delete after" choice. Used on the confirmation screen and in the edit dialog. */
export default function KeepPicker({ value, onChange }: { value?: KeepDays; onChange: (days?: KeepDays) => void }) {
  return (
    <div className="segmented keep" role="radiogroup" aria-label="Delete after">
      {KEEP_OPTIONS.map((o) => (
        <button
          key={o.label}
          type="button"
          role="radio"
          aria-checked={value === o.days}
          className={value === o.days ? "on" : ""}
          onClick={() => onChange(o.days)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
