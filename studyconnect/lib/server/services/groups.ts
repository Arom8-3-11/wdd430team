import type { GroupDTO, GroupMemberDTO } from "@/lib/shared/types";
import { ObjectId, type Filter } from "mongodb";
import { pageMeta, skipFor } from "@/lib/server/pagination";
import {
  collections,
  escapeRegex,
  type GroupDoc,
  type UserDoc,
} from "@/lib/server/db";
import {
  conflict,
  forbidden,
  notFound,
  isDuplicateKeyError,
} from "@/lib/server/errors";
import { namesById } from "@/lib/server/services/users";
import type {
  GroupInput,
  GroupQuery,
  GroupUpdateInput,
} from "@/lib/validations/group";

const isAdmin = (user: UserDoc) => user.role === "admin";
const canManage = (user: UserDoc, group: GroupDoc) =>
  isAdmin(user) || group.ownerId.equals(user._id);

const DUPLICATE_NAME = () =>
  conflict("DUPLICATE_GROUP", "You already own a group with that name.");

async function toDTOs(groups: GroupDoc[], user: UserDoc): Promise<GroupDTO[]> {
  if (groups.length === 0) return [];

  const { groupMembers } = await collections();
  const [names, memberships] = await Promise.all([
    namesById(groups.map((g) => g.ownerId)),
    groupMembers
      .find({ userId: user._id, groupId: { $in: groups.map((g) => g._id) } })
      .toArray(),
  ]);
  const joined = new Set(memberships.map((m) => m.groupId.toHexString()));

  return groups.map((g) => ({
    id: g._id.toHexString(),
    name: g.name,
    subject: g.subject,
    description: g.description,
    memberCount: g.memberCount,
    ownerName: names.get(g.ownerId.toHexString()) ?? "Unknown",
    isOwner: g.ownerId.equals(user._id),
    isMember: joined.has(g._id.toHexString()),
    canManage: canManage(user, g),
    createdAt: g.createdAt.toISOString(),
  }));
}

export async function listGroups(user: UserDoc, query: GroupQuery) {
  const { groups, groupMembers } = await collections();
  const filter: Filter<GroupDoc> = {};

  if (query.subject) {
    filter.subject = {
      $regex: `^${escapeRegex(query.subject)}$`,
      $options: "i",
    };
  }

  if (query.q) {
    const rx = { $regex: escapeRegex(query.q), $options: "i" };
    filter.$or = [{ name: rx }, { subject: rx }, { description: rx }];
  }

  if (query.mine) {
    const memberships = await groupMembers
      .find({ userId: user._id }, { projection: { groupId: 1 } })
      .toArray();
    filter._id = { $in: memberships.map((m) => m.groupId) };
  }

  const [items, total] = await Promise.all([
    groups
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skipFor(query.page, query.pageSize))
      .limit(query.pageSize)
      .toArray(),
    groups.countDocuments(filter),
  ]);

  return {
    items: await toDTOs(items, user),
    meta: pageMeta(query.page, query.pageSize, total),
  };
}

async function requireGroup(id: ObjectId) {
  const { groups } = await collections();
  const group = await groups.findOne({ _id: id });
  if (!group) throw notFound("Group");
  return group;
}

export async function getGroup(user: UserDoc, id: ObjectId) {
  const group = await requireGroup(id);
  return (await toDTOs([group], user))[0];
}

export async function createGroup(user: UserDoc, input: GroupInput) {
  const { groups, groupMembers } = await collections();
  const now = new Date();
  const group: GroupDoc = {
    _id: new ObjectId(),
    ownerId: user._id,
    name: input.name,
    nameKey: input.name.toLowerCase(),
    subject: input.subject,
    description: input.description,
    memberCount: 1,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await groups.insertOne(group);
  } catch (error) {
    if (isDuplicateKeyError(error)) throw DUPLICATE_NAME();
    throw error;
  }

  try {
    await groupMembers.insertOne({
      _id: new ObjectId(),
      groupId: group._id,
      userId: user._id,
      role: "owner",
      joinedAt: now,
    });
  } catch (error) {
    // No multi-document transactions on a standalone server: undo by hand.
    await groups.deleteOne({ _id: group._id });
    throw error;
  }

  return (await toDTOs([group], user))[0];
}

export async function updateGroup(
  user: UserDoc,
  id: ObjectId,
  input: GroupUpdateInput,
) {
  const group = await requireGroup(id);
  if (!canManage(user, group))
    throw forbidden("Only the group owner can edit this group.");

  const { groups } = await collections();
  const name = input.name ?? group.name;

  try {
    const updated = await groups.findOneAndUpdate(
      { _id: id },
      {
        $set: {
          name,
          nameKey: name.toLowerCase(),
          subject: input.subject ?? group.subject,
          description: input.description ?? group.description,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );
    if (!updated) throw notFound("Group");
    return (await toDTOs([updated], user))[0];
  } catch (error) {
    if (isDuplicateKeyError(error)) throw DUPLICATE_NAME();
    throw error;
  }
}

export async function deleteGroup(user: UserDoc, id: ObjectId) {
  const group = await requireGroup(id);
  if (!canManage(user, group))
    throw forbidden("Only the group owner can delete this group.");

  const { groups, groupMembers } = await collections();
  await groups.deleteOne({ _id: id });
  await groupMembers.deleteMany({ groupId: id });
}

export async function joinGroup(user: UserDoc, id: ObjectId) {
  await requireGroup(id);
  const { groupMembers } = await collections();

  try {
    await groupMembers.insertOne({
      _id: new ObjectId(),
      groupId: id,
      userId: user._id,
      role: "member",
      joinedAt: new Date(),
    });
    await syncMemberCount(id);
  } catch (error) {
    // Joining twice is a no-op, so repeated clicks never double-count.
    if (!isDuplicateKeyError(error)) throw error;
  }

  return getGroup(user, id);
}

export async function leaveGroup(user: UserDoc, id: ObjectId) {
  const group = await requireGroup(id);

  if (group.ownerId.equals(user._id)) {
    throw conflict(
      "OWNER_CANNOT_LEAVE",
      "Owners can't leave their own group. Delete the group instead.",
    );
  }

  await removeMembership(id, user._id);
  return getGroup(user, id);
}

export async function removeMember(
  user: UserDoc,
  id: ObjectId,
  memberId: ObjectId,
) {
  const group = await requireGroup(id);
  if (!canManage(user, group))
    throw forbidden("Only the group owner can remove members.");

  if (group.ownerId.equals(memberId)) {
    throw conflict("CANNOT_REMOVE_OWNER", "The group owner can't be removed.");
  }

  if (!(await removeMembership(id, memberId))) throw notFound("Member");
}

async function removeMembership(groupId: ObjectId, userId: ObjectId) {
  const { groupMembers } = await collections();
  const result = await groupMembers.deleteOne({ groupId, userId });

  if (result.deletedCount === 0) return false;

  await syncMemberCount(groupId);
  return true;
}

/**
 * Recounts memberships instead of using $inc, so concurrent joins/leaves (or
 * a failed write) can never leave the stored count permanently wrong.
 */
async function syncMemberCount(groupId: ObjectId) {
  const { groups, groupMembers } = await collections();
  const memberCount = await groupMembers.countDocuments({ groupId });
  await groups.updateOne({ _id: groupId }, { $set: { memberCount } });
}

/** Member lists are group-only content: members (and admins) may read them. */
export async function listMembers(
  user: UserDoc,
  id: ObjectId,
): Promise<GroupMemberDTO[]> {
  await requireGroup(id);
  const { groupMembers } = await collections();

  if (!isAdmin(user)) {
    const own = await groupMembers.findOne({ groupId: id, userId: user._id });
    if (!own) throw forbidden("Join this group to see its members.");
  }

  const members = await groupMembers
    .find({ groupId: id })
    .sort({ joinedAt: 1 })
    .toArray();
  const names = await namesById(members.map((m) => m.userId));

  return members.map((m) => ({
    userId: m.userId.toHexString(),
    name: names.get(m.userId.toHexString()) ?? "Unknown",
    role: m.role,
    joinedAt: m.joinedAt.toISOString(),
  }));
}
