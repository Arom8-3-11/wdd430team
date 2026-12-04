import type { PageMeta } from "@/lib/api-response";
import { secondaryButton } from "@/components/ui/button-styles";

type PaginationProps = {
  meta: PageMeta;
  onPageChange: (page: number) => void;
  disabled?: boolean;
};

export default function Pagination({
  meta,
  onPageChange,
  disabled,
}: PaginationProps) {
  if (meta.totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-3"
    >
      <button
        type="button"
        className={secondaryButton}
        disabled={disabled || meta.page <= 1}
        onClick={() => onPageChange(meta.page - 1)}
      >
        Previous
      </button>
      <p className="text-sm text-slate-700" aria-live="polite">
        Page {meta.page} of {meta.totalPages}
      </p>
      <button
        type="button"
        className={secondaryButton}
        disabled={disabled || meta.page >= meta.totalPages}
        onClick={() => onPageChange(meta.page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
