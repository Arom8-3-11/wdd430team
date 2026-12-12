import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GroupDoc, MaterialDoc, UserDoc } from "@/lib/server/db";
import { getGroup } from "@/lib/server/services/groups";
import { getMaterial } from "@/lib/server/services/materials";

const mocks = vi.hoisted(() => ({
  findGroup: vi.fn(),
  findMaterial: vi.fn(),
  findMemberships: vi.fn(),
}));

vi.mock("@/lib/server/db", () => ({
  collections: async () => ({
    groups: { findOne: mocks.findGroup },
    materials: { findOne: mocks.findMaterial },
    groupMembers: {
      find: mocks.findMemberships,
    },
  }),
}));

vi.mock("@/lib/server/services/users", () => ({
  namesById: async () => new Map(),
}));

describe("moderation permissions in resource details", () => {
  const ownerId = new ObjectId();
  const now = new Date();
  const group: GroupDoc = {
    _id: new ObjectId(),
    ownerId,
    name: "Study group",
    nameKey: "study group",
    subject: "Math",
    description: "",
    memberCount: 1,
    createdAt: now,
    updatedAt: now,
  };
  const material: MaterialDoc = {
    _id: new ObjectId(),
    ownerId,
    title: "Study notes",
    subject: "Math",
    description: "",
    notes: "Notes",
    createdAt: now,
    updatedAt: now,
  };
  const user = (id: ObjectId, role: UserDoc["role"]): UserDoc => ({
    _id: id,
    name: "User",
    email: "user@example.com",
    emailKey: "user@example.com",
    passwordHash: null,
    role,
    createdAt: now,
  });

  beforeEach(() => {
    mocks.findGroup.mockResolvedValue(group);
    mocks.findMaterial.mockResolvedValue(material);
    mocks.findMemberships.mockReturnValue({ toArray: async () => [] });
  });

  it.each([
    ["owner", user(ownerId, "student"), true, true],
    ["admin", user(new ObjectId(), "admin"), false, true],
    ["other student", user(new ObjectId(), "student"), false, false],
  ])(
    "reports ownership separately from management permission for %s",
    async (_label, viewer, isOwner, canManage) => {
      expect(await getGroup(viewer, group._id)).toMatchObject({
        isOwner,
        canManage,
      });
      expect(await getMaterial(viewer, material._id)).toMatchObject({
        isOwner,
        canManage,
      });
    },
  );
});
