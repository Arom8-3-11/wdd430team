"use client";

import { useState } from "react";
import type { MaterialDTO } from "@/lib/shared/types";
import { apiFetch, buildQuery, errorMessage } from "@/lib/client/api";
import { useApi, useDebounced } from "@/lib/client/use-api";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import PageHeader from "@/components/ui/PageHeader";
import Pagination from "@/components/ui/Pagination";
import SearchBox from "@/components/ui/SearchBox";
import Skeleton from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { BookIcon } from "@/components/ui/icons";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";
import { linkButton } from "@/components/ui/form-styles";
import MaterialCard from "./MaterialCard";
import MaterialFormDialog from "./MaterialFormDialog";

export default function MaterialsView() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialDTO | null>(null);
  const [deleting, setDeleting] = useState<MaterialDTO | null>(null);

  const q = useDebounced(search.trim());
  const { state, reload } = useApi<MaterialDTO[]>(
    `/api/materials${buildQuery({ q, mine, page, pageSize: 12 })}`,
  );

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await apiFetch(`/api/materials/${deleting.id}`, { method: "DELETE" });
    } catch (error) {
      throw new Error(errorMessage(error));
    }
    toast.success(`Deleted “${deleting.title}”.`);
    setDeleting(null);
    if (state.status === "success" && state.data.length === 1 && page > 1)
      setPage(page - 1);
    reload();
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:py-12">
      <PageHeader
        title="Study Materials"
        description="Discover and share helpful learning resources."
        actions={
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Share a material
          </button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBox
          label="Search materials"
          placeholder="Search by title, subject or description"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <button
          type="button"
          aria-pressed={mine}
          onClick={() => {
            setMine((current) => !current);
            setPage(1);
          }}
          className={`inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
            mine
              ? "bg-emerald-800 text-white"
              : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          My uploads
        </button>
      </div>

      {state.status === "loading" ? (
        <div
          role="status"
          aria-live="polite"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <span className="sr-only">Loading materials…</span>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : null}

      {state.status === "error" ? (
        <ErrorState
          title="We couldn't load materials"
          message={state.message}
          onRetry={reload}
        />
      ) : null}

      {state.status === "success" ? (
        <div
          aria-busy={state.refreshing}
          className={state.refreshing ? "opacity-70 transition" : "transition"}
        >
          {state.data.length === 0 ? (
            q || mine ? (
              <EmptyState
                icon={<BookIcon className="size-7" />}
                title="No materials found"
                description="Nothing matches your search. Try different words."
                action={
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => {
                      setSearch("");
                      setMine(false);
                      setPage(1);
                    }}
                  >
                    Clear search
                  </button>
                }
              />
            ) : (
              <EmptyState
                icon={<BookIcon className="size-7" />}
                title="No materials shared yet"
                description="Share notes or study guides to help your classmates."
                action={
                  <button
                    type="button"
                    className={primaryButton}
                    onClick={() => setFormOpen(true)}
                  >
                    Share the first material
                  </button>
                }
              />
            )
          ) : (
            <div className="space-y-6">
              <ul
                aria-label="Study materials"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {state.data.map((material) => (
                  <li key={material.id}>
                    <MaterialCard
                      material={material}
                      actions={
                        material.canManage ? (
                          <>
                            <button
                              type="button"
                              className={linkButton}
                              aria-label={`Edit ${material.title}`}
                              onClick={() => {
                                setEditing(material);
                                setFormOpen(true);
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={`${linkButton} !text-red-700`}
                              aria-label={`Delete ${material.title}`}
                              onClick={() => setDeleting(material)}
                            >
                              Delete
                            </button>
                          </>
                        ) : null
                      }
                    />
                  </li>
                ))}
              </ul>
              {state.meta ? (
                <Pagination
                  meta={state.meta}
                  onPageChange={setPage}
                  disabled={state.refreshing}
                />
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      <MaterialFormDialog
        open={formOpen}
        material={editing}
        onClose={() => setFormOpen(false)}
        onSaved={(saved, mode) => {
          setFormOpen(false);
          toast.success(
            mode === "created"
              ? `Shared “${saved.title}”.`
              : `Saved “${saved.title}”.`,
          );
          reload();
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete material?"
        message={`“${deleting?.title ?? ""}” will be permanently deleted for everyone, including any attached file. This can't be undone.`}
        confirmLabel="Delete material"
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
