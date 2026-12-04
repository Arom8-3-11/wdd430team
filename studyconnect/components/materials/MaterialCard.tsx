import type { ReactNode } from "react";
import type { MaterialDTO } from "@/lib/shared/types";
import { formatBytes, getExtension } from "@/lib/shared/files";
import { secondaryButton } from "@/components/ui/button-styles";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export default function MaterialCard({
  material,
  actions,
}: {
  material: MaterialDTO;
  actions?: ReactNode;
}) {
  const titleId = `material-${material.id}-title`;

  return (
    <article
      aria-labelledby={titleId}
      className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800">
          {material.subject}
        </p>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700">
          {material.fileName ? getExtension(material.fileName) : "notes"}
        </span>
      </div>

      <h3
        id={titleId}
        className="mt-3 text-lg font-semibold leading-snug tracking-tight text-slate-950"
      >
        {material.title}
      </h3>

      {material.description ? (
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">
          {material.description}
        </p>
      ) : null}

      {material.notes ? (
        <details className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <summary className="cursor-pointer font-medium text-emerald-900">
            Notes
          </summary>
          <p className="mt-2 whitespace-pre-wrap leading-6">
            {material.notes}
          </p>
        </details>
      ) : null}

      <div className="mt-auto pt-5">
        <p className="border-t border-slate-100 pt-4 text-sm text-slate-700">
          Shared by {material.uploaderName} ·{" "}
          <time dateTime={material.createdAt}>
            {dateFormatter.format(new Date(material.createdAt))}
          </time>
          <span className="block text-xs text-slate-600">
            {material.fileName && material.sizeBytes !== null
              ? `${material.fileName} · ${formatBytes(material.sizeBytes)}`
              : "Shared as notes"}
          </span>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {material.fileName ? (
            <a
              href={`/api/materials/${material.id}/download`}
              download={material.fileName}
              className={secondaryButton}
              aria-label={`Download ${material.title}`}
            >
              Download
            </a>
          ) : null}
          {actions}
        </div>
      </div>
    </article>
  );
}
