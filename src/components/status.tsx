import { statusLabel } from "@/core/format";
import type { Status } from "@/core/types";

// Status colours (spec §7.1). Fills are for shapes (plans, 3D); text colours reach 4.5:1 on their soft background.
export const STATUS_FILL: Record<Status, string> = { liber: "#4ade80", rezervat: "#fbbf24", vandut: "#a1a1aa" };
export const STATUS_STROKE: Record<Status, string> = { liber: "#166534", rezervat: "#92400e", vandut: "#3f3f46" };

const badge: Record<Status, string> = {
  liber: "bg-liber-soft text-liber-text",
  rezervat: "bg-rezervat-soft text-rezervat-text",
  vandut: "bg-vandut-soft text-vandut-text",
};
const dot: Record<Status, string> = { liber: "bg-liber-fill", rezervat: "bg-rezervat-fill", vandut: "bg-vandut-fill" };

export const StatusBadge = ({ status, className = "" }: { status: Status; className?: string }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge[status]} ${className}`}>
    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot[status]}`} />
    {statusLabel(status)}
  </span>
);

export const Legend = () => (
  <ul aria-label="Legendă" className="flex flex-wrap gap-2">
    {(["liber", "rezervat", "vandut"] as Status[]).map((s) => (
      <li key={s}>
        <StatusBadge status={s} />
      </li>
    ))}
  </ul>
);
