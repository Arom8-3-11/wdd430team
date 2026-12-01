"use client";

import { useState, type FormEvent } from "react";
import {
  fromLocalInputValue,
  toLocalInputValue,
  type Assignment,
} from "@/lib/assignments";
import { ApiClientError, apiFetch } from "@/lib/client/api";
import { assignmentSchema } from "@/lib/validations/assignment";
import Field from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import { inputClass } from "@/components/ui/form-styles";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";

type Props = {
  open: boolean;
  /** Pass an assignment to edit it; omit to create a new one. */
  assignment?: Assignment | null;
  onClose: () => void;
  onSaved: (assignment: Assignment, mode: "created" | "updated") => void;
};

export default function AssignmentFormDialog({
  open,
  assignment,
  onClose,
  onSaved,
}: Props) {
  return (
    <Modal
      open={open}
      title={assignment ? "Edit assignment" : "New assignment"}
      onClose={onClose}
    >
      <AssignmentForm
        assignment={assignment ?? null}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Modal>
  );
}

function AssignmentForm({
  assignment,
  onClose,
  onSaved,
}: Omit<Props, "open" | "assignment"> & { assignment: Assignment | null }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return; // block double submits

    const data = new FormData(event.currentTarget);
    const parsed = assignmentSchema.safeParse({
      title: data.get("title"),
      course: data.get("course"),
      description: data.get("description"),
      status: data.get("status"),
      dueDate:
        fromLocalInputValue(String(data.get("dueDate") ?? "")) || undefined,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues)
        next[String(issue.path[0])] ??= issue.message;
      setErrors(next);
      setFormError(null);
      return;
    }

    setBusy(true);
    setErrors({});
    setFormError(null);

    try {
      const { data: saved } = await apiFetch<Assignment>(
        assignment ? `/api/assignments/${assignment.id}` : "/api/assignments",
        { method: assignment ? "PATCH" : "POST", json: parsed.data },
      );
      onSaved(saved, assignment ? "updated" : "created");
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrors(error.fields);
        setFormError(Object.keys(error.fields).length ? null : error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} aria-busy={busy} className="space-y-4">
      {formError ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          {formError}
        </p>
      ) : null}

      <Field id="a-title" label="Title" error={errors.title}>
        {(p) => (
          <input
            {...p}
            name="title"
            required
            maxLength={100}
            defaultValue={assignment?.title}
            className={inputClass}
          />
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="a-course" label="Course (optional)" error={errors.course}>
          {(p) => (
            <input
              {...p}
              name="course"
              maxLength={40}
              placeholder="MATH 215"
              defaultValue={assignment?.course}
              className={inputClass}
            />
          )}
        </Field>
        <Field id="a-status" label="Status" error={errors.status}>
          {(p) => (
            <select
              {...p}
              name="status"
              defaultValue={assignment?.status ?? "todo"}
              className={inputClass}
            >
              <option value="todo">To do</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>
          )}
        </Field>
      </div>

      <Field id="a-due" label="Due date and time" error={errors.dueDate}>
        {(p) => (
          <input
            {...p}
            name="dueDate"
            type="datetime-local"
            required
            defaultValue={
              assignment ? toLocalInputValue(assignment.dueDate) : ""
            }
            className={inputClass}
          />
        )}
      </Field>

      <Field
        id="a-desc"
        label="Description (optional)"
        error={errors.description}
        hint="Up to 500 characters."
      >
        {(p) => (
          <textarea
            {...p}
            name="description"
            rows={3}
            maxLength={500}
            defaultValue={assignment?.description}
            className={inputClass}
          />
        )}
      </Field>

      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className={secondaryButton}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy}
          className={`${primaryButton} disabled:opacity-60`}
        >
          {busy ? "Saving…" : assignment ? "Save changes" : "Add assignment"}
        </button>
      </div>
    </form>
  );
}
