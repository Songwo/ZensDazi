import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"]
]);

function isLocalAvatarPath(value?: string | null) {
  return Boolean(value && value.startsWith("/uploads/avatars/"));
}

export async function saveAvatarFileForUser(userId: string, file: File, previousImage?: string | null) {
  if (!file || file.size <= 0) {
    throw new Error("请选择头像文件。");
  }

  if (file.size > MAX_AVATAR_SIZE) {
    throw new Error("头像文件不能超过 2MB。");
  }

  const extension = ALLOWED_MIME_TYPES.get(file.type);

  if (!extension) {
    throw new Error("仅支持 JPG、PNG、WebP 或 GIF 头像。");
  }

  const avatarDirectory = path.join(process.cwd(), "public", "uploads", "avatars");
  await mkdir(avatarDirectory, { recursive: true });

  const fileName = `${userId}-${Date.now()}${extension}`;
  const absolutePath = path.join(avatarDirectory, fileName);
  const buffer = Buffer.from(await file.arrayBuffer());

  await writeFile(absolutePath, buffer);

  if (isLocalAvatarPath(previousImage)) {
    const previousFileName = previousImage!.replace("/uploads/avatars/", "");
    const previousAbsolutePath = path.join(avatarDirectory, previousFileName);

    if (previousAbsolutePath !== absolutePath) {
      await unlink(previousAbsolutePath).catch(() => undefined);
    }
  }

  return `/uploads/avatars/${fileName}`;
}
