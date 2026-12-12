"use client";

import { useState, type FormEvent } from "react";
import {
  assignmentSchema,
  type AssignmentInput,
} from "@/lib/validations/assignment";

type Props = {
  initial?: AssignmentInput;
  onSave: (assignment: AssignmentInput) => void;
  onCancel: () => void;
};

export default function AssignmentForm({ initial, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [dueDate, setDueDate] = useState(() => {
    if (!initial?.dueDate) return "";
    const date = new Date(initial.dueDate);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [status, setStatus] = useState<AssignmentInput["status"]>(
    initial?.status ?? "todo",
  );
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const date = new Date(dueDate);

    if (Number.isNaN(date.getTime())) {
      setError("Please enter a valid due date.");
      return;
    }

    const result = assignmentSchema.safeParse({
      title,
      description,
      dueDate: date.toISOString(),
      status,
    });

    if (!result.success) {
      setError(result.error.issues.map((issue) => issue.message).join(" "));
      return;
    }

    onSave(result.data);
  }

  const inputStyle =
    "w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900";

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-xl font-semibold text-slate-900">
        {initial ? "Edit Assignment" : "New Assignment"}
      </h2>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}

      <label className="block space-y-1">
        <span>Assignment title</span>
        <input
          className={inputStyle}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={3}
          maxLength={100}
        />
      </label>

      <label className="block space-y-1">
        <span>Description</span>
        <textarea
          className={inputStyle}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={500}
          rows={3}
        />
      </label>

      <label className="block space-y-1">
        <span>Due date</span>
        <input
          className={inputStyle}
          type="datetime-local"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          required
        />
      </label>

      <label className="block space-y-1">
        <span>Status</span>
        <select
          className={inputStyle}
          value={status}
          onChange={(e) =>
            setStatus(e.target.value as AssignmentInput["status"])
          }
        >
          <option value="todo">To do</option>
          <option value="in-progress">In progress</option>
          <option value="done">Completed</option>
        </select>
      </label>

      <div className="flex gap-3">
        <button
          type="submit"
          className="rounded-lg bg-emerald-700 px-5 py-2 text-white hover:bg-emerald-800"
        >
          Save Assignment
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 px-5 py-2"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
