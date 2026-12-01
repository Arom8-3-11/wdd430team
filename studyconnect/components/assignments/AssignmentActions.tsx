"use client";

import type { Assignment } from "@/lib/assignments";
import { linkButton } from "@/components/ui/form-styles";

type Props = {
  assignment: Assignment;
  busy: boolean;
  onStatusChange: (status: Assignment["status"]) => void;
  onEdit: () => void;
  onDelete: () => void;
};

export default function AssignmentActions({
  assignment,
  busy,
  onStatusChange,
  onEdit,
  onDelete,
}: Props) {
  const label = assignment.title;

  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
      <label className="sr-only" htmlFor={`status-${assignment.id}`}>
        Status of {label}
      </label>
      <select
        id={`status-${assignment.id}`}
        value={assignment.status}
        disabled={busy}
        onChange={(event) =>
          onStatusChange(event.target.value as Assignment["status"])
        }
        className="min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-700"
      >
        <option value="todo">To do</option>
        <option value="in-progress">In progress</option>
        <option value="done">Done</option>
      </select>
      <button
        type="button"
        onClick={onEdit}
        disabled={busy}
        className={linkButton}
        aria-label={`Edit ${label}`}
      >
        Edit
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        className={`${linkButton} !text-red-700`}
        aria-label={`Delete ${label}`}
      >
        Delete
      </button>
    </div>
  );
}
