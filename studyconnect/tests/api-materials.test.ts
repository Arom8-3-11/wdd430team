import { describe, expect, it, vi } from "vitest";
import * as register from "@/app/api/auth/register/route";
import * as materials from "@/app/api/materials/route";
import * as material from "@/app/api/materials/[id]/route";
import * as download from "@/app/api/materials/[id]/download/route";
import { ApiError } from "@/lib/server/errors";
import { readBlob, uploadMaterialBlob } from "@/lib/server/storage";
import { MAX_UPLOAD_BYTES } from "@/lib/shared/files";
import {
  HAS_DB,
  call,
  makeAdmin,
  registerUser,
  useTestDatabase,
} from "./helpers/api";

// In-memory stand-in for Vercel Blob so tests don't need a real token.
vi.mock("@/lib/server/storage", async () => {
  const { ApiError } = await import("@/lib/server/errors");
  const store = new Map<string, Buffer>();
  let counter = 0;

  return {
    uploadMaterialBlob: vi.fn(async (fileName: string, bytes: Buffer) => {
      const pathname = `materials/${++counter}-${fileName}`;
      const url = `https://blob.test/${pathname}`;
      store.set(url, Buffer.from(bytes));
      return { url, pathname };
    }),
    readBlob: vi.fn(async (url: string) => {
      const bytes = store.get(url);
      if (!bytes) {
        throw new ApiError(
          502,
          "DOWNLOAD_FAILED",
          "The file could not be retrieved from storage. Please try again.",
        );
      }
      return bytes;
    }),
    deleteBlob: vi.fn(async (url: string) => {
      store.delete(url);
    }),
  };
});

const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(16),
]);

function upload(
  name: string,
  bytes: Buffer,
  fields: Record<string, string> = {
    title: "Chapter notes",
    subject: "Biology",
  },
) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  form.set("file", new File([new Uint8Array(bytes)], name));
  return form;
}

describe.skipIf(!HAS_DB)("materials API", () => {
  useTestDatabase();

  const post = (cookie: string, form: FormData) =>
    call(materials.POST, "POST", "/api/materials", { cookie, form });

  it("requires sign-in for list, upload and download", async () => {
    expect((await call(materials.GET, "GET", "/api/materials")).status).toBe(
      401,
    );
    expect(
      (
        await call(materials.POST, "POST", "/api/materials", {
          form: upload("a.pdf", PDF),
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await call(download.GET, "GET", "/x", {
          params: { id: "a".repeat(24) },
        })
      ).status,
    ).toBe(401);
  });

  it("uploads a valid PDF and downloads identical bytes as an attachment", async () => {
    const { cookie } = await registerUser(register.POST, "Uploader");
    const created = await post(cookie, upload("notes.pdf", PDF));

    expect(created.status).toBe(201);
    expect(created.json.data).toMatchObject({
      fileName: "notes.pdf",
      mimeType: "application/pdf",
      sizeBytes: PDF.length,
      uploaderName: "Uploader",
      isOwner: true,
    });

    const id = created.json.data.id as string;
    const file = await call(download.GET, "GET", "/x", {
      cookie,
      params: { id },
    });
    expect(file.status).toBe(200);
    expect(file.headers.get("content-disposition")).toMatch(/^attachment;/);
    expect(file.headers.get("x-content-type-options")).toBe("nosniff");
    expect(Buffer.from(await file.response.arrayBuffer()).equals(PDF)).toBe(
      true,
    );
  });

  it("rejects unsupported types, mismatched content, empty and oversized files", async () => {
    const { cookie } = await registerUser(register.POST, "Strict Uploader");

    const html = await post(
      cookie,
      upload("page.html", Buffer.from("<script>alert(1)</script>")),
    );
    expect(html.status).toBe(415);
    expect(html.json.error.code).toBe("UNSUPPORTED_FILE_TYPE");

    const disguised = await post(
      cookie,
      upload("evil.pdf", Buffer.from("<script>alert(1)</script>")),
    );
    expect(disguised.status).toBe(415);
    expect(disguised.json.error.code).toBe("FILE_CONTENT_MISMATCH");

    const swapped = await post(cookie, upload("image.png", PDF));
    expect(swapped.status).toBe(415);

    expect(
      (await post(cookie, upload("empty.txt", Buffer.alloc(0)))).status,
    ).toBe(422);
    expect(
      (
        await post(
          cookie,
          upload("big.txt", Buffer.alloc(MAX_UPLOAD_BYTES + 1, "a")),
        )
      ).status,
    ).toBe(413);
    expect(
      (await post(cookie, upload("bin.txt", Buffer.from([0x61, 0x00, 0x62]))))
        .status,
    ).toBe(415);
  });

  it("validates metadata and requires a file or notes", async () => {
    const { cookie } = await registerUser(register.POST, "Meta Uploader");
    const missingMeta = await post(
      cookie,
      upload("a.pdf", PDF, { title: "x" }),
    );
    expect(missingMeta.status).toBe(422);

    const form = new FormData();
    form.set("title", "Valid title");
    form.set("subject", "Biology");
    const nothingShared = await post(cookie, form);
    expect(nothingShared.status).toBe(422);
    expect(nothingShared.json.error.details[0].field).toBe("file");
    expect(nothingShared.json.error.message).toBe(
      "Attach a file or add notes.",
    );
  });

  it("shares notes-only materials and explains the missing download", async () => {
    const { cookie } = await registerUser(register.POST, "Notes Uploader");
    const form = new FormData();
    form.set("title", "Mitosis summary");
    form.set("subject", "Biology");
    form.set("notes", "Prophase, metaphase, anaphase, telophase.");

    const created = await post(cookie, form);
    expect(created.status).toBe(201);
    expect(created.json.data).toMatchObject({
      notes: "Prophase, metaphase, anaphase, telophase.",
      fileName: null,
      mimeType: null,
      sizeBytes: null,
    });

    const id = created.json.data.id as string;
    const file = await call(download.GET, "GET", "/x", {
      cookie,
      params: { id },
    });
    expect(file.status).toBe(404);
    expect(file.json.error.code).toBe("NO_FILE");

    // Notes are searchable and can't be cleared away (nothing would remain).
    const found = await call(materials.GET, "GET", "/api/materials", {
      cookie,
      query: { q: "telophase" },
    });
    expect(found.json.meta.total).toBe(1);

    const cleared = await call(material.PATCH, "PATCH", "/x", {
      cookie,
      params: { id },
      body: { notes: "" },
    });
    expect(cleared.status).toBe(422);
  });

  it("reports storage failures as clear errors", async () => {
    const { cookie } = await registerUser(register.POST, "Unlucky Uploader");

    vi.mocked(uploadMaterialBlob).mockRejectedValueOnce(
      new ApiError(
        502,
        "UPLOAD_FAILED",
        "The file could not be stored. Please try again.",
      ),
    );
    const failedUpload = await post(cookie, upload("a.pdf", PDF));
    expect(failedUpload.status).toBe(502);
    expect(failedUpload.json.error.code).toBe("UPLOAD_FAILED");

    const created = await post(cookie, upload("a.pdf", PDF));
    expect(created.status).toBe(201);

    vi.mocked(readBlob).mockRejectedValueOnce(
      new ApiError(
        502,
        "DOWNLOAD_FAILED",
        "The file could not be retrieved from storage. Please try again.",
      ),
    );
    const failedDownload = await call(download.GET, "GET", "/x", {
      cookie,
      params: { id: created.json.data.id as string },
    });
    expect(failedDownload.status).toBe(502);
    expect(failedDownload.json.error.code).toBe("DOWNLOAD_FAILED");
  });

  it("sanitises file names and blocks duplicate uploads by the same user", async () => {
    const { cookie } = await registerUser(register.POST, "Name Uploader");
    const first = await post(cookie, upload('../../etc/pa"ss.png', PNG));
    expect(first.status).toBe(201);
    expect(first.json.data.fileName).toBe("pass.png");

    const again = await post(
      cookie,
      upload("copy.png", PNG, { title: "Another title", subject: "Art" }),
    );
    expect(again.status).toBe(409);
    expect(again.json.error.code).toBe("DUPLICATE_MATERIAL");
  });

  it("only the uploader (or an admin) can edit or delete", async () => {
    const owner = await registerUser(register.POST, "Mat Owner");
    const other = await registerUser(register.POST, "Mat Other");
    const admin = await registerUser(
      register.POST,
      "Mat Admin",
      "matadmin@example.com",
    );
    await makeAdmin("matadmin@example.com");
    const id = (await post(owner.cookie, upload("a.pdf", PDF))).json.data
      .id as string;

    const asOther = { cookie: other.cookie, params: { id } };
    const otherView = await call(material.GET, "GET", "/x", asOther);
    expect(otherView.json.data.canManage).toBe(false);
    const adminView = await call(material.GET, "GET", "/x", {
      cookie: admin.cookie,
      params: { id },
    });
    expect(adminView.json.data).toMatchObject({
      isOwner: false,
      canManage: true,
    });
    expect(
      (
        await call(material.PATCH, "PATCH", "/x", {
          ...asOther,
          body: { title: "Hijacked" },
        })
      ).status,
    ).toBe(403);
    expect((await call(material.DELETE, "DELETE", "/x", asOther)).status).toBe(
      403,
    );

    const edited = await call(material.PATCH, "PATCH", "/x", {
      cookie: owner.cookie,
      params: { id },
      body: { title: "Better title" },
    });
    expect(edited.json.data.title).toBe("Better title");

    // Other students can still browse and download it.
    expect((await call(download.GET, "GET", "/x", asOther)).status).toBe(200);

    expect(
      (
        await call(material.DELETE, "DELETE", "/x", {
          cookie: admin.cookie,
          params: { id },
        })
      ).status,
    ).toBe(200);
    expect((await call(download.GET, "GET", "/x", asOther)).status).toBe(404);
  });

  it("searches, filters and paginates", async () => {
    const a = await registerUser(register.POST, "Browse A");
    const b = await registerUser(register.POST, "Browse B");
    await post(
      a.cookie,
      upload("a.pdf", PDF, { title: "Cell biology notes", subject: "Zoology" }),
    );
    await post(
      b.cookie,
      upload("b.png", PNG, { title: "Poster", subject: "Sculpture" }),
    );

    const get = (query: Record<string, string | number>) =>
      call(materials.GET, "GET", "/api/materials", { cookie: a.cookie, query });

    expect((await get({ q: "cell" })).json.meta.total).toBe(1);
    expect((await get({})).json.meta.total).toBeGreaterThanOrEqual(2);
    expect((await get({ q: "cell" })).json.data).toHaveLength(1);
    expect((await get({ subject: "sculpture" })).json.data[0].title).toBe(
      "Poster",
    );
    expect((await get({ mine: "true" })).json.data[0].title).toBe(
      "Cell biology notes",
    );
    expect((await get({ pageSize: 1, page: 2 })).json.data).toHaveLength(1);
  });
});
