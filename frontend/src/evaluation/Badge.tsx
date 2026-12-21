import type { CSSProperties } from "react";
import { Icon } from "../app/controls";

export function QualityBadge({
  quality,
  named = false,
}: {
  quality: string;
  named?: boolean;
}) {
  const sign = quality.toLowerCase();
  return (
    <span
      className="quality"
      role={named ? undefined : "img"}
      aria-label={named ? undefined : quality}
      style={{ "--q": "var(--" + sign + ")" } as CSSProperties}
    >
      <b>
        <Icon name={sign} />
      </b>
      {named && quality}
    </span>
  );
}
