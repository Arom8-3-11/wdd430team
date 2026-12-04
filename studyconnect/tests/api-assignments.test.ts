import { describe, expect, it } from "vitest";
import * as register from "@/app/api/auth/register/route";
import * as list from "@/app/api/assignments/route";
import * as item from "@/app/api/assignments/[id]/route";
import * as summary from "@/app/api/assignments/summary/route";
import { HAS_DB, call, registerUser, useTestDatabase } from "./helpers/api";

const day = 86_400_000;
const iso = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * day).toISOString();

describe("assignments API without a session", () => {
  it.skipIf(!HAS_DB)("returns 401 for every endpoint", async () => {
    expect((await call(list.GET, "GET", "/api/assignments")).status).toBe(401);
    expect(
      (await call(list.POST, "POST", "/api/assignments", { body: {} })).status,
    ).toBe(401);
    expect(
      (await call(summary.GET, "GET", "/api/assignments/summary")).status,
    ).toBe(401);
    for (const [handler, method] of [
      [item.GET, "GET"],
      [item.PATCH, "PATCH"],
      [item.DELETE, "DELETE"],
    ] as const) {
      const r = await call(handler, method, "/api/assignments/x", {
        params: { id: "x" },
        body: {},
      });
      expect(r.status).toBe(401);
    }
  });
});

describe.skipIf(!HAS_DB)("assignments API", () => {
  useTestDatabase();

  async function create(cookie: string, body: Record<string, unknown>) {
    return call(list.POST, "POST", "/api/assignments", { cookie, body });
  }

  it("creates, reads, updates and deletes an assignment", async () => {
    const { cookie } = await registerUser(register.POST, "Crud User");

    const created = await create(cookie, {
      title: "Essay draft",
      course: "ENG 110",
      dueDate: iso(3),
    });
    expect(created.status).toBe(201);
    const id = created.json.data.id as string;
    expect(created.json.data).toMatchObject({
      status: "todo",
      course: "ENG 110",
      description: "",
    });

    const read = await call(item.GET, "GET", `/api/assignments/${id}`, {
      cookie,
      params: { id },
    });
    expect(read.json.data.title).toBe("Essay draft");

    const patched = await call(item.PATCH, "PATCH", `/api/assignments/${id}`, {
      cookie,
      params: { id },
      body: { status: "done" },
    });
    expect(patched.status).toBe(200);
    expect(patched.json.data).toMatchObject({
      status: "done",
      title: "Essay draft",
      course: "ENG 110",
    });

    const removed = await call(
      item.DELETE,
      "DELETE",
      `/api/assignments/${id}`,
      { cookie, params: { id } },
    );
    expect(removed.status).toBe(200);
    const gone = await call(item.GET, "GET", `/api/assignments/${id}`, {
      cookie,
      params: { id },
    });
    expect(gone.status).toBe(404);
  });

  it("validates input and unknown ids", async () => {
    const { cookie } = await registerUser(register.POST, "Validation User");

    const bad = await create(cookie, {
      title: "a",
      dueDate: "nope",
      status: "finished",
    });
    expect(bad.status).toBe(422);

    const malformed = await call(list.POST, "POST", "/api/assignments", {
      cookie,
      body: "{not json",
    });
    expect(malformed.status).toBe(400);
    expect(malformed.json.error.code).toBe("INVALID_JSON");

    const emptyPatch = await call(
      item.PATCH,
      "PATCH",
      "/api/assignments/" + "a".repeat(24),
      {
        cookie,
        params: { id: "a".repeat(24) },
        body: {},
      },
    );
    expect(emptyPatch.status).toBe(422);

    const badId = await call(item.GET, "GET", "/api/assignments/not-an-id", {
      cookie,
      params: { id: "not-an-id" },
    });
    expect(badId.status).toBe(404);
  });

  it("prevents duplicate submissions", async () => {
    const { cookie } = await registerUser(register.POST, "Double Click");
    const body = {
      title: "Lab report",
      course: "BIO 221",
      dueDate: "2031-05-01T10:00:00.000Z",
    };
    const [a, b] = await Promise.all([
      create(cookie, body),
      create(cookie, body),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
  });

  it("keeps each student's data private (read, update, delete, list)", async () => {
    const alice = await registerUser(register.POST, "Alice Owner");
    const bob = await registerUser(register.POST, "Bob Intruder");
    const created = await create(alice.cookie, {
      title: "Alice secret",
      dueDate: iso(5),
    });
    const id = created.json.data.id as string;

    const asBob = { cookie: bob.cookie, params: { id } };
    expect((await call(item.GET, "GET", "/x", asBob)).status).toBe(404);
    expect(
      (
        await call(item.PATCH, "PATCH", "/x", {
          ...asBob,
          body: { title: "Hacked" },
        })
      ).status,
    ).toBe(404);
    expect((await call(item.DELETE, "DELETE", "/x", asBob)).status).toBe(404);

    const bobList = await call(list.GET, "GET", "/api/assignments", {
      cookie: bob.cookie,
    });
    expect(bobList.json.data).toEqual([]);

    const stillThere = await call(item.GET, "GET", "/x", {
      cookie: alice.cookie,
      params: { id },
    });
    expect(stillThere.json.data.title).toBe("Alice secret");
  });

  it("filters by derived status and returns summary counts", async () => {
    const { cookie } = await registerUser(register.POST, "Filter User");
    await create(cookie, { title: "Late one", dueDate: iso(-2) });
    await create(cookie, {
      title: "Late but done",
      dueDate: iso(-3),
      status: "done",
    });
    await create(cookie, {
      title: "Upcoming",
      dueDate: iso(4),
      course: "MATH 215",
    });

    const get = (query: Record<string, string>) =>
      call(list.GET, "GET", "/api/assignments", { cookie, query });
    const titles = async (query: Record<string, string>) =>
      ((await get(query)).json.data as { title: string }[]).map((a) => a.title);

    expect(await titles({ status: "overdue" })).toEqual(["Late one"]);
    expect(await titles({ status: "pending" })).toEqual(["Upcoming"]);
    expect(await titles({ status: "completed" })).toEqual(["Late but done"]);
    expect((await titles({ status: "open" })).sort()).toEqual([
      "Late one",
      "Upcoming",
    ]);
    expect(await titles({ course: "math 215" })).toEqual(["Upcoming"]);

    const stats = await call(summary.GET, "GET", "/api/assignments/summary", {
      cookie,
    });
    expect(stats.json.data).toMatchObject({
      total: 3,
      pending: 1,
      overdue: 1,
      completed: 1,
      completionRate: 33,
    });
    expect(stats.json.data.courses).toEqual(["MATH 215"]);
  });

  it("searches, sorts and paginates; treats search text literally", async () => {
    const { cookie } = await registerUser(register.POST, "Search User");
    for (let i = 1; i <= 5; i++) {
      await create(cookie, { title: `Problem set ${i}`, dueDate: iso(i) });
    }
    await create(cookie, { title: "Reading (ch. 4)", dueDate: iso(9) });

    const get = (query: Record<string, string | number>) =>
      call(list.GET, "GET", "/api/assignments", { cookie, query });

    const page1 = await get({ pageSize: 2, page: 1 });
    expect(page1.json.meta).toEqual({
      page: 1,
      pageSize: 2,
      total: 6,
      totalPages: 3,
    });
    expect(page1.json.data.map((a: { title: string }) => a.title)).toEqual([
      "Problem set 1",
      "Problem set 2",
    ]);

    const page3 = await get({ pageSize: 2, page: 3 });
    expect(page3.json.data).toHaveLength(2);

    const desc = await get({ sort: "due-desc", pageSize: 1 });
    expect(desc.json.data[0].title).toBe("Reading (ch. 4)");

    expect((await get({ q: "problem" })).json.meta.total).toBe(5);
    // A regex-looking query must be matched literally, not executed.
    expect((await get({ q: "(ch. 4)" })).json.meta.total).toBe(1);
    expect((await get({ q: ".*" })).json.meta.total).toBe(0);

    expect((await get({ pageSize: 999 })).status).toBe(422);
    expect((await get({ sort: "password" })).status).toBe(422);
  });

  it("an update can't collide with another of the user's assignments", async () => {
    const { cookie } = await registerUser(register.POST, "Collide User");
    const due = "2032-01-01T10:00:00.000Z";
    await create(cookie, { title: "Same", dueDate: due });
    const other = await create(cookie, { title: "Other", dueDate: due });
    const id = other.json.data.id as string;

    const clash = await call(item.PATCH, "PATCH", "/x", {
      cookie,
      params: { id },
      body: { title: "Same" },
    });
    expect(clash.status).toBe(409);
  });
});
