"use client";

import { useState } from "react";
import type { GroupDTO } from "@/lib/shared/types";
import { apiFetch, buildQuery, errorMessage } from "@/lib/client/api";
import { useApi, useDebounced } from "@/lib/client/use-api";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import PageHeader from "@/components/ui/PageHeader";
import Pagination from "@/components/ui/Pagination";
import SearchBox from "@/components/ui/SearchBox";
import Skeleton from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { UsersIcon } from "@/components/ui/icons";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";
import GroupCard from "./GroupCard";
import GroupFormDialog from "./GroupFormDialog";

export default function GroupsView() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const q = useDebounced(search.trim());
  const { state, reload } = useApi<GroupDTO[]>(
    `/api/groups${buildQuery({ q, mine, page, pageSize: 12 })}`,
  );

  async function membership(group: GroupDTO, action: "join" | "leave") {
    setBusyId(group.id);
    try {
      await apiFetch(`/api/groups/${group.id}/members`, {
        method: action === "join" ? "POST" : "DELETE",
      });
      toast.success(
        action === "join"
          ? `You joined “${group.name}”.`
          : `You left “${group.name}”.`,
      );
      reload();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8 sm:py-12">
      <PageHeader
        title="Study Groups"
        description="Connect with classmates and learn together."
        actions={
          <button
            type="button"
            className={primaryButton}
            onClick={() => setFormOpen(true)}
          >
            New study group
          </button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBox
          label="Search study groups"
          placeholder="Search by name, subject or description"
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
          My groups
        </button>
      </div>

      {state.status === "loading" ? (
        <div
          role="status"
          aria-live="polite"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <span className="sr-only">Loading study groups…</span>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : null}

      {state.status === "error" ? (
        <ErrorState
          title="We couldn't load study groups"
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
                icon={<UsersIcon className="size-7" />}
                title="No groups found"
                description="No study groups match your search. Try different words, or start your own group."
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
                icon={<UsersIcon className="size-7" />}
                title="No study groups yet"
                description="Be the first to start one and invite classmates to join."
                action={
                  <button
                    type="button"
                    className={primaryButton}
                    onClick={() => setFormOpen(true)}
                  >
                    Create a study group
                  </button>
                }
              />
            )
          ) : (
            <div className="space-y-6">
              <ul
                aria-label="Study groups"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {state.data.map((group) => (
                  <li key={group.id}>
                    <GroupCard
                      group={group}
                      actions={
                        group.isOwner ? null : group.isMember ? (
                          <button
                            type="button"
                            disabled={busyId === group.id}
                            onClick={() => void membership(group, "leave")}
                            className={`${secondaryButton} disabled:opacity-60`}
                            aria-label={`Leave ${group.name}`}
                          >
                            Leave
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === group.id}
                            onClick={() => void membership(group, "join")}
                            className={`${primaryButton} disabled:opacity-60`}
                            aria-label={`Join ${group.name}`}
                          >
                            Join group
                          </button>
                        )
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

      <GroupFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={(group) => {
          setFormOpen(false);
          toast.success(`Created “${group.name}”.`);
          reload();
        }}
      />
    </div>
  );
}
