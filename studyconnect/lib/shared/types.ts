/** Shapes returned by the API. Safe to import from client and server code. */

export type UserDTO = {
  id: string;
  name: string;
  email: string;
  role: "student" | "admin";
};

export type AssignmentDTO = {
  id: string;
  title: string;
  description: string;
  course: string;
  dueDate: string;
  status: "todo" | "in-progress" | "done";
};

export type AssignmentSummaryDTO = {
  total: number;
  pending: number;
  overdue: number;
  completed: number;
  completionRate: number;
  courses: string[];
};

export type GroupDTO = {
  id: string;
  name: string;
  subject: string;
  description: string;
  memberCount: number;
  ownerName: string;
  isOwner: boolean;
  isMember: boolean;
  canManage: boolean;
  createdAt: string;
};

export type GroupMemberDTO = {
  userId: string;
  name: string;
  role: "owner" | "member";
  joinedAt: string;
};

export type MaterialDTO = {
  id: string;
  title: string;
  subject: string;
  description: string;
  /** Plain-text study notes. A material has a file, notes, or both. */
  notes: string;
  /** null for notes-only materials (no attachment to download). */
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  uploaderName: string;
  isOwner: boolean;
  canManage: boolean;
  createdAt: string;
};
