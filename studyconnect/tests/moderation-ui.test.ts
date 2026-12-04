import { createElement, Suspense } from "react";
import { renderToReadableStream } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import GroupDetailView from "@/components/groups/GroupDetailView";
import MaterialsView from "@/components/materials/MaterialsView";
import type { GroupDTO, MaterialDTO } from "@/lib/shared/types";

const mocks = vi.hoisted(() => ({ useApi: vi.fn() }));

vi.mock("@/lib/client/use-api", () => ({
  useApi: mocks.useApi,
  useDebounced: (value: string) => value,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const group: GroupDTO = {
  id: "group1",
  name: "Study group",
  subject: "Math",
  description: "Group description",
  memberCount: 1,
  ownerName: "Owner",
  isOwner: false,
  isMember: false,
  canManage: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const material: MaterialDTO = {
  id: "material1",
  title: "Study notes",
  subject: "Math",
  description: "",
  notes: "Notes",
  fileName: null,
  mimeType: null,
  sizeBytes: null,
  uploaderName: "Owner",
  isOwner: false,
  canManage: true,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const result = (data: unknown) => ({
  state: { status: "success", data, refreshing: false },
  reload: vi.fn(),
});

async function render(element: React.ReactNode) {
  const stream = await renderToReadableStream(
    createElement(Suspense, null, element),
  );
  return new Response(stream).text();
}

describe("moderation controls", () => {
  beforeEach(() => mocks.useApi.mockReset());

  it("shows a non-member admin group controls and the member list", async () => {
    mocks.useApi.mockImplementation((path: string | null) =>
      path?.endsWith("/members")
        ? result([
            { userId: "owner", name: "Owner", role: "owner" },
            { userId: "student", name: "Student", role: "member" },
          ])
        : result(group),
    );
    const html = await render(
      createElement(GroupDetailView, {
        params: Promise.resolve({ id: group.id }),
      }),
    );
    expect(html).toContain(">Edit</button>");
    expect(html).toContain(">Delete</button>");
    expect(html).toContain(">Join group</button>");
    expect(html).toContain('aria-label="Remove Student"');
    expect(html).not.toContain('aria-label="Remove Owner"');
    expect(html).not.toContain("Join this group to see who else is in it.");
    expect(mocks.useApi).toHaveBeenCalledWith("/api/groups/group1/members");
  });

  it("does not show group management controls to other students", async () => {
    mocks.useApi.mockReturnValue(result({ ...group, canManage: false }));
    const html = await render(
      createElement(GroupDetailView, {
        params: Promise.resolve({ id: group.id }),
      }),
    );
    expect(html).not.toContain(">Edit</button>");
    expect(html).not.toContain(">Delete</button>");
    expect(html).toContain("Join this group to see who else is in it.");
    expect(mocks.useApi).toHaveBeenCalledWith(null);
  });

  it("shows material controls only when the viewer can manage it", async () => {
    mocks.useApi.mockReturnValue(result([material]));
    const adminHtml = await render(createElement(MaterialsView));
    expect(adminHtml).toContain('aria-label="Edit Study notes"');
    expect(adminHtml).toContain('aria-label="Delete Study notes"');

    mocks.useApi.mockReturnValue(result([{ ...material, canManage: false }]));
    const studentHtml = await render(createElement(MaterialsView));
    expect(studentHtml).not.toContain('aria-label="Edit Study notes"');
    expect(studentHtml).not.toContain('aria-label="Delete Study notes"');
  });
});
