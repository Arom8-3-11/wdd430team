"use client";

import { useState, type FormEvent } from "react";
import type { MaterialDTO } from "@/lib/shared/types";
import { ApiClientError, apiFetch } from "@/lib/client/api";
import {
  ALLOWED_EXTENSIONS,
  MAX_UPLOAD_BYTES,
  checkFileForUpload,
  formatBytes,
} from "@/lib/shared/files";
import { materialMetaSchema } from "@/lib/validations/material";
import Field from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import { inputClass } from "@/components/ui/form-styles";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";

type Props = {
  open: boolean;
  /** Pass a material to edit its details (the file can't be replaced). */
  material?: MaterialDTO | null;
  onClose: () => void;
  onSaved: (material: MaterialDTO, mode: "created" | "updated") => void;
};

export default function MaterialFormDialog({
  open,
  material,
  onClose,
  onSaved,
}: Props) {
  return (
    <Modal
      open={open}
      title={material ? "Edit material" : "Share a material"}
      onClose={onClose}
    >
      <MaterialForm
        material={material ?? null}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Modal>
  );
}

function MaterialForm({
  material,
  onClose,
  onSaved,
}: Omit<Props, "open" | "material"> & { material: MaterialDTO | null }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const data = new FormData(event.currentTarget);
    const parsed = materialMetaSchema.safeParse({
      title: data.get("title"),
      subject: data.get("subject"),
      description: data.get("description"),
      notes: data.get("notes"),
    });
    const next: Record<string, string> = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues)
        next[String(issue.path[0])] ??= issue.message;
    }

    const file = data.get("file");
    const hasFile = file instanceof File && file.size > 0;
    const notes = parsed.success ? parsed.data.notes : "";

    if (!material) {
      if (hasFile) {
        const problem = checkFileForUpload(file);
        if (problem) next.file = problem;
      } else if (parsed.success && !notes) {
        next.file = "Attach a file or add notes.";
      }
    } else if (!material.fileName && parsed.success && !notes) {
      next.notes = "This material has no file, so it needs notes.";
    }

    if (Object.keys(next).length > 0 || !parsed.success) {
      setErrors(next);
      setFormError(null);
      return;
    }

    setBusy(true);
    setErrors({});
    setFormError(null);

    try {
      let saved: MaterialDTO;
      if (material) {
        ({ data: saved } = await apiFetch<MaterialDTO>(
          `/api/materials/${material.id}`,
          {
            method: "PATCH",
            json: parsed.data,
          },
        ));
      } else {
        // The browser sets the multipart boundary; don't set Content-Type here.
        ({ data: saved } = await apiFetch<MaterialDTO>("/api/materials", {
          method: "POST",
          body: data,
        }));
      }
      onSaved(saved, material ? "updated" : "created");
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

      <Field id="m-title" label="Title" error={errors.title}>
        {(p) => (
          <input
            {...p}
            name="title"
            required
            maxLength={100}
            defaultValue={material?.title}
            className={inputClass}
          />
        )}
      </Field>
      <Field id="m-subject" label="Subject" error={errors.subject}>
        {(p) => (
          <input
            {...p}
            name="subject"
            required
            maxLength={60}
            placeholder="Biology"
            defaultValue={material?.subject}
            className={inputClass}
          />
        )}
      </Field>
      <Field
        id="m-desc"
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
            defaultValue={material?.description}
            className={inputClass}
          />
        )}
      </Field>

      <Field
        id="m-notes"
        label={material?.fileName ? "Notes (optional)" : "Notes"}
        error={errors.notes}
        hint="Share text notes instead of (or along with) a file. Up to 5000 characters."
      >
        {(p) => (
          <textarea
            {...p}
            name="notes"
            rows={4}
            maxLength={5000}
            defaultValue={material?.notes}
            className={inputClass}
          />
        )}
      </Field>

      {!material ? (
        <Field
          id="m-file"
          label="File (optional if you add notes)"
          error={errors.file}
          hint={`${ALLOWED_EXTENSIONS.join(", ")} · up to ${formatBytes(MAX_UPLOAD_BYTES)}`}
        >
          {(p) => (
            <input
              {...p}
              name="file"
              type="file"
              accept={ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",")}
              className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-emerald-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-emerald-900`}
            />
          )}
        </Field>
      ) : null}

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
          {busy
            ? material
              ? "Saving…"
              : "Uploading…"
            : material
              ? "Save changes"
              : "Share material"}
        </button>
      </div>
    </form>
  );
}
