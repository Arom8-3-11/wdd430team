"use client";

import { useState } from "react";
import Link from "next/link";
import {
  filterAssignments,
  sortAssignments,
  summarizeAssignments,
  type Assignment,
  type StatusFilter,
} from "@/lib/assignments";
import type { AssignmentInput } from "@/lib/validations/assignment";
import {
  useAssignments,
  type AssignmentsSuccessState,
} from "@/lib/use-assignments";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import PageHeader from "@/components/ui/PageHeader";
import { ListIcon } from "@/components/ui/icons";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";
import AssignmentFilters from "./AssignmentFilters";
import AssignmentCard from "./AssignmentCard";
import AssignmentForm from "./AssignmentForm";
import { AssignmentListSkeleton } from "./AssignmentSkeletons";
import SampleDataNotice from "./SampleDataNotice";

export default function AssignmentsView() {
  const { state, retry } = useAssignments();

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:py-12">
      <PageHeader
        title="My Assignments"
        description="Keep track of your coursework, deadlines, and progress."
        actions={
          <Link href="/dashboard" className={secondaryButton}>
            Back to dashboard
          </Link>
        }
      />

      {state.status === "loading" && (
        <div role="status" aria-live="polite">
          <span className="sr-only">Loading assignments...</span>
          <AssignmentListSkeleton />
        </div>
      )}

      {state.status === "error" && (
        <ErrorState
          title="We couldn't load your assignments"
          message={state.message}
          onRetry={retry}
        />
      )}

      {state.status === "success" && <AssignmentsContent state={state} />}
    </div>
  );
}

function AssignmentsContent({ state }: { state: AssignmentsSuccessState }) {
  const [assignments, setAssignments] = useState<Assignment[]>(
    state.assignments,
  );
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [message, setMessage] = useState("");

  const now = state.loadedAt;
  const summary = summarizeAssignments(assignments, now);
  const visible = sortAssignments(
    filterAssignments(assignments, filter, now),
    now,
  );

  function closeForm() {
    setShowForm(false);
    setEditing(null);
  }

  function saveAssignment(input: AssignmentInput) {
    if (editing) {
      setAssignments((current) =>
        current.map((assignment) =>
          assignment.id === editing.id
            ? { ...assignment, ...input }
            : assignment,
        ),
      );
      setMessage("Assignment updated successfully.");
    } else {
      const assignment: Assignment = {
        ...input,
        id: crypto.randomUUID(),
      };

      setAssignments((current) => [...current, assignment]);
      setMessage("Assignment created successfully.");
    }

    setFilter("all");
    closeForm();
  }

  function editAssignment(assignment: Assignment) {
    setEditing(assignment);
    setShowForm(true);
    setMessage("");
  }

  function deleteAssignment(assignment: Assignment) {
    if (!window.confirm(`Delete "${assignment.title}"?`)) {
      return;
    }

    setAssignments((current) =>
      current.filter((item) => item.id !== assignment.id),
    );

    if (editing?.id === assignment.id) {
      closeForm();
    }

    setMessage("Assignment deleted successfully.");
  }

  return (
    <div className="space-y-6">
      {state.isSample && <SampleDataNotice />}

      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Preview mode: assignment changes are temporary and will reset when the
        page is refreshed.
      </p>

      <div className="flex justify-end">
        <button
          type="button"
          className={primaryButton}
          onClick={() => {
            setEditing(null);
            setShowForm(true);
            setMessage("");
          }}
        >
          + New Assignment
        </button>
      </div>

      {message && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-emerald-800"
        >
          {message}
        </p>
      )}

      {showForm && (
        <AssignmentForm
          key={editing?.id ?? "new"}
          initial={editing ?? undefined}
          onSave={saveAssignment}
          onCancel={closeForm}
        />
      )}

      <AssignmentFilters
        value={filter}
        summary={summary}
        onChange={setFilter}
      />

      <p aria-live="polite" className="text-sm text-slate-600">
        Showing {visible.length} of {summary.total} assignments
      </p>

      {visible.length === 0 ? (
        <EmptyState
          icon={<ListIcon className="size-7" />}
          title="No assignments found"
          description="Add an assignment or change your filter."
          action={
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                setFilter("all");
                setEditing(null);
                setShowForm(true);
              }}
            >
              Add Assignment
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((assignment) => (
            <div key={assignment.id} className="flex flex-col gap-2">
              <AssignmentCard assignment={assignment} now={now} />

              <div className="flex gap-2">
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => editAssignment(assignment)}
                >
                  Edit
                </button>

                <button
                  type="button"
                  className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                  onClick={() => deleteAssignment(assignment)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
