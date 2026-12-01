import { Scale } from "lucide-react";
import { SITE } from "../config";

export function Logo({ showTag = true }: { showTag?: boolean }) {
  return (
    <span className="brand">
      <span className="brand__mark" aria-hidden="true">
        <Scale size={24} />
      </span>
      <span>
        <span className="brand__name">{SITE.name}</span>
        {showTag && <span className="brand__tag">{SITE.tagline}</span>}
      </span>
    </span>
  );
}
