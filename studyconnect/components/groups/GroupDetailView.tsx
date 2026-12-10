"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import type { GroupDTO, GroupMemberDTO } from "@/lib/shared/types";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { useApi } from "@/lib/client/use-api";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ErrorState from "@/components/ui/ErrorState";
import PageHeader from "@/components/ui/PageHeader";
import Skeleton from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";
import { dangerButton, linkButton } from "@/components/ui/form-styles";
import GroupFormDialog from "./GroupFormDialog";

export default function GroupDetailView({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();
  const group = useApi<GroupDTO>(`/api/groups/${id}`);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [removing, setRemoving] = useState<GroupMemberDTO | null>(null);
  const [busy, setBusy] = useState(false);

  const current = group.state.status === "success" ? group.state.data : null;
  const members = useApi<GroupMemberDTO[]>(
    current && (current.isMember || current.canManage)
      ? `/api/groups/${id}/members`
      : null,
  );

  function refresh() {
    group.reload();
    members.reload();
  }

  async function membership(action: "join" | "leave") {
    setBusy(true);
    try {
      await apiFetch(`/api/groups/${id}/members`, {
        method: action === "join" ? "POST" : "DELETE",
      });
      toast.success(
        action === "join" ? "You joined the group." : "You left the group.",
      );
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function removeGroup() {
    try {
      await apiFetch(`/api/groups/${id}`, { method: "DELETE" });
    } catch (error) {
      throw new Error(errorMessage(error));
    }
    toast.success("Group deleted.");
    router.replace("/groups");
  }

  async function removeMember() {
    if (!removing) return;
    try {
      await apiFetch(`/api/groups/${id}/members/${removing.userId}`, {
        method: "DELETE",
      });
    } catch (error) {
      throw new Error(errorMessage(error));
    }
    toast.success(`Removed ${removing.name}.`);
    setRemoving(null);
    refresh();
  }

  if (group.state.status === "loading") {
    return (
      <div
        role="status"
        className="mx-auto w-full max-w-4xl space-y-4 px-6 py-8 sm:py-12"
      >
        <span className="sr-only">Loading study group…</span>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    );
  }

  if (group.state.status === "error") {
    const notFound = /not found/i.test(group.state.message);
    return (
      <div className="mx-auto w-full max-w-4xl px-6 py-8 sm:py-12">
        <ErrorState
          title={notFound ? "Group not found" : "We couldn't load this group"}
          message={group.state.message}
          onRetry={notFound ? undefined : group.reload}
        />
        <p className="mt-4 text-center">
          <Link href="/groups" className={linkButton}>
            Back to study groups
          </Link>
        </p>
      </div>
    );
  }

  const data = group.state.data;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-6 py-8 sm:py-12">
      <p>
        <Link href="/groups" className={linkButton}>
          ← All study groups
        </Link>
      </p>

      <PageHeader
        eyebrow={data.subject}
        title={data.name}
        description={data.description || "No description yet."}
        actions={
          <div className="flex flex-wrap gap-2">
            {data.canManage ? (
              <>
                <button
                  type="button"
                  className={secondaryButton}
                  onClick={() => setEditOpen(true)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={dangerButton}
                  onClick={() => setDeleteOpen(true)}
                >
                  Delete
                </button>
              </>
            ) : null}
            {!data.isOwner && data.isMember ? (
              <button
                type="button"
                disabled={busy}
                className={secondaryButton}
                onClick={() => void membership("leave")}
              >
                Leave group
              </button>
            ) : !data.isOwner ? (
              <button
                type="button"
                disabled={busy}
                className={primaryButton}
                onClick={() => void membership("join")}
              >
                Join group
              </button>
            ) : null}
          </div>
        }
      />

      <section
        aria-labelledby="members-heading"
        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
      >
        <h2
          id="members-heading"
          className="text-lg font-semibold text-slate-950"
        >
          Members ({data.memberCount})
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Created by {data.ownerName}.
        </p>

        {!data.isMember && !data.canManage ? (
          <p className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700">
            Join this group to see who else is in it.
          </p>
        ) : members.state.status === "loading" ? (
          <Skeleton className="mt-4 h-24" />
        ) : members.state.status === "error" ? (
          <div className="mt-4">
            <ErrorState
              title="Couldn't load members"
              message={members.state.message}
              onRetry={members.reload}
            />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {members.state.data.map((member) => (
              <li
                key={member.userId}
                className="flex items-center justify-between gap-3 py-2"
              >
                <span className="min-w-0 truncate text-sm font-medium text-slate-900">
                  {member.name}
                  {member.role === "owner" ? (
                    <span className="ml-2 text-xs font-semibold text-emerald-800">
                      Owner
                    </span>
                  ) : null}
                </span>
                {data.canManage && member.role !== "owner" ? (
                  <button
                    type="button"
                    className={`${linkButton} !text-red-700`}
                    onClick={() => setRemoving(member)}
                    aria-label={`Remove ${member.name}`}
                  >
                    Remove
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <GroupFormDialog
        open={editOpen}
        group={data}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          toast.success("Group updated.");
          group.reload();
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        title="Delete study group?"
        message={`“${data.name}” and its memberships will be permanently deleted. This can't be undone.`}
        confirmLabel="Delete group"
        onConfirm={removeGroup}
        onCancel={() => setDeleteOpen(false)}
      />
      <ConfirmDialog
        open={removing !== null}
        title="Remove member?"
        message={`${removing?.name ?? "This member"} will lose access to the group and can join again later.`}
        confirmLabel="Remove member"
        onConfirm={removeMember}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
