"use client";

import { useState, type FormEvent } from "react";
import type { GroupDTO } from "@/lib/shared/types";
import { ApiClientError, apiFetch } from "@/lib/client/api";
import { groupSchema } from "@/lib/validations/group";
import Field from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import { inputClass } from "@/components/ui/form-styles";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";

type Props = {
  open: boolean;
  group?: GroupDTO | null;
  onClose: () => void;
  onSaved: (group: GroupDTO, mode: "created" | "updated") => void;
};

export default function GroupFormDialog({
  open,
  group,
  onClose,
  onSaved,
}: Props) {
  return (
    <Modal
      open={open}
      title={group ? "Edit study group" : "New study group"}
      onClose={onClose}
    >
      <GroupForm group={group ?? null} onClose={onClose} onSaved={onSaved} />
    </Modal>
  );
}

function GroupForm({
  group,
  onClose,
  onSaved,
}: Omit<Props, "open" | "group"> & { group: GroupDTO | null }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const data = new FormData(event.currentTarget);
    const parsed = groupSchema.safeParse({
      name: data.get("name"),
      subject: data.get("subject"),
      description: data.get("description"),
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
      const { data: saved } = await apiFetch<GroupDTO>(
        group ? `/api/groups/${group.id}` : "/api/groups",
        {
          method: group ? "PATCH" : "POST",
          json: parsed.data,
        },
      );
      onSaved(saved, group ? "updated" : "created");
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
      <Field id="g-name" label="Group name" error={errors.name}>
        {(p) => (
          <input
            {...p}
            name="name"
            required
            maxLength={80}
            defaultValue={group?.name}
            className={inputClass}
          />
        )}
      </Field>
      <Field id="g-subject" label="Subject" error={errors.subject}>
        {(p) => (
          <input
            {...p}
            name="subject"
            required
            maxLength={60}
            placeholder="Calculus"
            defaultValue={group?.subject}
            className={inputClass}
          />
        )}
      </Field>
      <Field
        id="g-desc"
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
            defaultValue={group?.description}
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
          {busy ? "Saving…" : group ? "Save changes" : "Create group"}
        </button>
      </div>
    </form>
  );
}
