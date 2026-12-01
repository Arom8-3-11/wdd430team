import Link from "next/link";
import type { ReactNode } from "react";
import type { GroupDTO } from "@/lib/shared/types";
import { UsersIcon } from "@/components/ui/icons";

export default function GroupCard({
  group,
  actions,
}: {
  group: GroupDTO;
  actions?: ReactNode;
}) {
  const titleId = `group-${group.id}-title`;

  return (
    <article
      aria-labelledby={titleId}
      className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800">
          {group.subject}
        </p>
        {group.isOwner ? (
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
            Owner
          </span>
        ) : group.isMember ? (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            Joined
          </span>
        ) : null}
      </div>

      <h3
        id={titleId}
        className="mt-3 text-lg font-semibold leading-snug tracking-tight text-slate-950"
      >
        <Link
          href={`/groups/${group.id}`}
          className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          {group.name}
        </Link>
      </h3>

      {group.description ? (
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">
          {group.description}
        </p>
      ) : null}

      <div className="mt-auto pt-5">
        <p className="flex items-center gap-2 border-t border-slate-100 pt-4 text-sm text-slate-700">
          <UsersIcon className="size-4 shrink-0 text-slate-400" />
          {group.memberCount} {group.memberCount === 1 ? "member" : "members"} ·
          by {group.ownerName}
        </p>
        {actions ? (
          <div className="mt-3 flex flex-wrap gap-2">{actions}</div>
        ) : null}
      </div>
    </article>
  );
}
