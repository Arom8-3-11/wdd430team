import { describe, expect, it } from "vitest";
import * as register from "@/app/api/auth/register/route";
import * as groups from "@/app/api/groups/route";
import * as group from "@/app/api/groups/[id]/route";
import * as members from "@/app/api/groups/[id]/members/route";
import * as member from "@/app/api/groups/[id]/members/[userId]/route";
import {
  HAS_DB,
  call,
  makeAdmin,
  registerUser,
  useTestDatabase,
} from "./helpers/api";

describe.skipIf(!HAS_DB)("study groups API", () => {
  useTestDatabase();

  const make = (cookie: string, name = "Calculus Crew") =>
    call(groups.POST, "POST", "/api/groups", {
      cookie,
      body: { name, subject: "Math", description: "Weekly problem sets" },
    });

  it("requires sign-in", async () => {
    expect((await call(groups.GET, "GET", "/api/groups")).status).toBe(401);
    expect(
      (await call(groups.POST, "POST", "/api/groups", { body: {} })).status,
    ).toBe(401);
  });

  it("creates a group owned by the caller, who is its first member", async () => {
    const owner = await registerUser(register.POST, "Group Owner");
    const created = await make(owner.cookie);

    expect(created.status).toBe(201);
    expect(created.json.data).toMatchObject({
      isOwner: true,
      isMember: true,
      memberCount: 1,
      ownerName: "Group Owner",
    });

    const list = await call(groups.GET, "GET", "/api/groups", {
      cookie: owner.cookie,
    });
    expect(list.json.data).toHaveLength(1);
    expect(list.json.meta.total).toBe(1);
  });

  it("validates input and rejects duplicate names per owner", async () => {
    const owner = await registerUser(register.POST, "Dup Owner");
    const bad = await call(groups.POST, "POST", "/api/groups", {
      cookie: owner.cookie,
      body: { name: "x" },
    });
    expect(bad.status).toBe(422);

    await make(owner.cookie, "Study Club");
    expect((await make(owner.cookie, "study club")).status).toBe(409);
  });

  it("join is idempotent and leave works; owners cannot leave", async () => {
    const owner = await registerUser(register.POST, "Join Owner");
    const student = await registerUser(register.POST, "Join Student");
    const id = (await make(owner.cookie)).json.data.id as string;
    const as = (u: { cookie: string }) => ({
      cookie: u.cookie,
      params: { id },
    });

    const first = await call(members.POST, "POST", "/x", as(student));
    expect(first.json.data).toMatchObject({ isMember: true, memberCount: 2 });

    const repeat = await Promise.all([
      call(members.POST, "POST", "/x", as(student)),
      call(members.POST, "POST", "/x", as(student)),
    ]);
    expect(repeat.map((r) => r.status)).toEqual([200, 200]);
    const detail = await call(group.GET, "GET", "/x", as(student));
    expect(detail.json.data.memberCount).toBe(2);

    const left = await call(members.DELETE, "DELETE", "/x", as(student));
    expect(left.json.data).toMatchObject({ isMember: false, memberCount: 1 });
    const leftAgain = await call(members.DELETE, "DELETE", "/x", as(student));
    expect(leftAgain.json.data.memberCount).toBe(1);

    const ownerLeave = await call(members.DELETE, "DELETE", "/x", as(owner));
    expect(ownerLeave.status).toBe(409);
    expect(ownerLeave.json.error.code).toBe("OWNER_CANNOT_LEAVE");
  });

  it("only members can read the member list", async () => {
    const owner = await registerUser(register.POST, "List Owner");
    const outsider = await registerUser(register.POST, "List Outsider");
    const id = (await make(owner.cookie)).json.data.id as string;

    expect(
      (
        await call(members.GET, "GET", "/x", {
          cookie: outsider.cookie,
          params: { id },
        })
      ).status,
    ).toBe(403);

    await call(members.POST, "POST", "/x", {
      cookie: outsider.cookie,
      params: { id },
    });
    const ok = await call(members.GET, "GET", "/x", {
      cookie: outsider.cookie,
      params: { id },
    });
    expect(ok.status).toBe(200);
    expect(ok.json.data.map((m: { name: string }) => m.name)).toEqual([
      "List Owner",
      "List Outsider",
    ]);
  });

  it("only the owner can edit, delete or remove members", async () => {
    const owner = await registerUser(register.POST, "Perm Owner");
    const other = await registerUser(register.POST, "Perm Other");
    const third = await registerUser(register.POST, "Perm Third");
    const id = (await make(owner.cookie)).json.data.id as string;
    await call(members.POST, "POST", "/x", {
      cookie: other.cookie,
      params: { id },
    });
    await call(members.POST, "POST", "/x", {
      cookie: third.cookie,
      params: { id },
    });

    const asOther = { cookie: other.cookie, params: { id } };
    expect(
      (
        await call(group.PATCH, "PATCH", "/x", {
          ...asOther,
          body: { name: "Hijacked" },
        })
      ).status,
    ).toBe(403);
    expect((await call(group.DELETE, "DELETE", "/x", asOther)).status).toBe(
      403,
    );
    expect(
      (
        await call(member.DELETE, "DELETE", "/x", {
          cookie: other.cookie,
          params: { id, userId: third.user.id },
        })
      ).status,
    ).toBe(403);

    const edited = await call(group.PATCH, "PATCH", "/x", {
      cookie: owner.cookie,
      params: { id },
      body: { name: "Renamed" },
    });
    expect(edited.json.data.name).toBe("Renamed");

    const removed = await call(member.DELETE, "DELETE", "/x", {
      cookie: owner.cookie,
      params: { id, userId: third.user.id },
    });
    expect(removed.status).toBe(200);
    const after = await call(group.GET, "GET", "/x", {
      cookie: owner.cookie,
      params: { id },
    });
    expect(after.json.data.memberCount).toBe(2);

    const selfRemove = await call(member.DELETE, "DELETE", "/x", {
      cookie: owner.cookie,
      params: { id, userId: owner.user.id },
    });
    expect(selfRemove.status).toBe(409);
  });

  it("deleting a group removes it and its memberships; admins may moderate", async () => {
    const owner = await registerUser(register.POST, "Del Owner");
    const admin = await registerUser(
      register.POST,
      "Admin User",
      "admin@example.com",
    );
    await makeAdmin("admin@example.com");
    const id = (await make(owner.cookie)).json.data.id as string;

    const adminView = await call(group.GET, "GET", "/x", {
      cookie: admin.cookie,
      params: { id },
    });
    expect(adminView.json.data).toMatchObject({
      isOwner: false,
      isMember: false,
      canManage: true,
    });
    expect(
      (
        await call(members.GET, "GET", "/x", {
          cookie: admin.cookie,
          params: { id },
        })
      ).status,
    ).toBe(200);

    const del = await call(group.DELETE, "DELETE", "/x", {
      cookie: admin.cookie,
      params: { id },
    });
    expect(del.status).toBe(200);
    expect(
      (
        await call(group.GET, "GET", "/x", {
          cookie: owner.cookie,
          params: { id },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await call(members.POST, "POST", "/x", {
          cookie: owner.cookie,
          params: { id },
        })
      ).status,
    ).toBe(404);
  });

  it("searches, filters by subject and lists 'mine'", async () => {
    const a = await registerUser(register.POST, "Search A");
    const b = await registerUser(register.POST, "Search B");
    await make(a.cookie, "Organic Chemistry Help");
    await call(groups.POST, "POST", "/x", {
      cookie: b.cookie,
      body: { name: "Linear Algebra", subject: "Topology" },
    });

    const get = (cookie: string, query: Record<string, string>) =>
      call(groups.GET, "GET", "/api/groups", { cookie, query });

    expect((await get(a.cookie, { q: "chem" })).json.data).toHaveLength(1);
    expect((await get(a.cookie, { q: "zzz" })).json.data).toHaveLength(0);
    expect((await get(a.cookie, { subject: "topology" })).json.meta.total).toBe(
      1,
    );
    expect(
      (await get(a.cookie, { mine: "true" })).json.data.map(
        (g: { name: string }) => g.name,
      ),
    ).toEqual(["Organic Chemistry Help"]);
  });
});
