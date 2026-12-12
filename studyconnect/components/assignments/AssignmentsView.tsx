"use client";

import { useState } from "react";
import Link from "next/link";
import type { Assignment, StatusFilter } from "@/lib/assignments";
import type { AssignmentSummaryDTO } from "@/lib/shared/types";
import { apiFetch, buildQuery, errorMessage } from "@/lib/client/api";
import { useApi, useDebounced } from "@/lib/client/use-api";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import PageHeader from "@/components/ui/PageHeader";
import Pagination from "@/components/ui/Pagination";
import SearchBox from "@/components/ui/SearchBox";
import { useToast } from "@/components/ui/Toast";
import { ListIcon } from "@/components/ui/icons";
import { inputClass } from "@/components/ui/form-styles";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";
import AssignmentActions from "./AssignmentActions";
import AssignmentFilters from "./AssignmentFilters";
import AssignmentFormDialog from "./AssignmentFormDialog";
import AssignmentList from "./AssignmentList";
import { AssignmentListSkeleton } from "./AssignmentSkeletons";

const SORTS = [
  { value: "due-asc", label: "Due date (soonest)" },
  { value: "due-desc", label: "Due date (latest)" },
  { value: "recent", label: "Recently added" },
  { value: "title", label: "Title (A–Z)" },
] as const;

export default function AssignmentsView() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [course, setCourse] = useState("");
  const [sort, setSort] = useState<(typeof SORTS)[number]["value"]>("due-asc");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [deleting, setDeleting] = useState<Assignment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const q = useDebounced(search.trim());
  const list = useApi<Assignment[]>(
    `/api/assignments${buildQuery({
      q,
      course,
      sort,
      page,
      pageSize: 12,
      status: filter === "all" ? undefined : filter,
    })}`,
  );
  const summary = useApi<AssignmentSummaryDTO>("/api/assignments/summary");

  const refresh = () => {
    list.reload();
    summary.reload();
  };

  async function changeStatus(a: Assignment, status: Assignment["status"]) {
    setBusyId(a.id);
    try {
      await apiFetch(`/api/assignments/${a.id}`, {
        method: "PATCH",
        json: { status },
      });
      toast.success(`Marked “${a.title}” as ${status.replace("-", " ")}.`);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  async function remove() {
    if (!deleting) return;
    try {
      await apiFetch(`/api/assignments/${deleting.id}`, { method: "DELETE" });
    } catch (error) {
      throw new Error(errorMessage(error));
    }
    toast.success("Assignment deleted.");
    setDeleting(null);
    refresh();
  }

  const stats = summary.state.status === "success" ? summary.state.data : null;
  const filtering = Boolean(q || course || filter !== "all");
  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:py-12">
      <PageHeader
        title="My Assignments"
        description="Keep track of your coursework, deadlines, and progress."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard" className={secondaryButton}>
              Back to dashboard
            </Link>
            <button
              type="button"
              className={primaryButton}
              onClick={() => setFormOpen(true)}
            >
              New assignment
            </button>
          </div>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBox
          label="Search assignments"
          placeholder="Search by title, course or description"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <div className="grid grid-cols-2 gap-3 lg:flex">
          <div>
            <label htmlFor="course-filter" className="sr-only">
              Filter by course
            </label>
            <select
              id="course-filter"
              value={course}
              onChange={(event) => {
                setCourse(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="">All courses</option>
              {(stats?.courses ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sort-by" className="sr-only">
              Sort assignments
            </label>
            <select
              id="sort-by"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as typeof sort);
                setPage(1);
              }}
              className={inputClass}
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <AssignmentFilters
        value={filter}
        summary={stats}
        onChange={(next) => {
          setFilter(next);
          setPage(1);
        }}
      />

      {list.state.status === "loading" ? (
        <div role="status" aria-live="polite">
          <span className="sr-only">Loading assignments...</span>
          <AssignmentListSkeleton />
        </div>
      ) : null}

      {list.state.status === "error" ? (
        <ErrorState
          title="We couldn't load your assignments"
          message={list.state.message}
          onRetry={refresh}
        />
      ) : null}

      {list.state.status === "success" ? (
        <div
          aria-busy={list.state.refreshing}
          className={list.state.refreshing ? "opacity-70 transition" : ""}
        >
          <p aria-live="polite" className="mb-4 text-sm text-slate-600">
            {list.state.meta?.total ?? list.state.data.length}{" "}
            {(list.state.meta?.total ?? list.state.data.length) === 1
              ? "assignment"
              : "assignments"}
          </p>
          {list.state.data.length === 0 ? (
            filtering ? (
              <EmptyState
                icon={<ListIcon className="size-7" />}
                title="No assignments found"
                description="Nothing matches your search or filters."
                action={
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => {
                      setSearch("");
                      setFilter("all");
                      setCourse("");
                      setPage(1);
                    }}
                  >
                    Clear filters
                  </button>
                }
              />
            ) : (
              <EmptyState
                icon={<ListIcon className="size-7" />}
                title="No assignments yet"
                description="Add your first assignment to start tracking deadlines and progress."
                action={
                  <button
                    type="button"
                    className={primaryButton}
                    onClick={() => setFormOpen(true)}
                  >
                    Add an assignment
                  </button>
                }
              />
            )
          ) : (
            <div className="space-y-6">
              <AssignmentList
                assignments={list.state.data}
                now={list.state.loadedAt}
                label="Assignments"
                renderActions={(a) => (
                  <AssignmentActions
                    assignment={a}
                    busy={busyId === a.id}
                    onStatusChange={(status) => void changeStatus(a, status)}
                    onEdit={() => setEditing(a)}
                    onDelete={() => setDeleting(a)}
                  />
                )}
              />
              {list.state.meta ? (
                <Pagination
                  meta={list.state.meta}
                  onPageChange={setPage}
                  disabled={list.state.refreshing}
                />
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      <AssignmentFormDialog
        open={formOpen || editing !== null}
        assignment={editing}
        onClose={closeForm}
        onSaved={(a, mode) => {
          closeForm();
          toast.success(
            mode === "created"
              ? `Added “${a.title}”.`
              : `Updated “${a.title}”.`,
          );
          refresh();
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete assignment?"
        message={`“${deleting?.title ?? "This assignment"}” will be permanently deleted. This can't be undone.`}
        confirmLabel="Delete assignment"
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
