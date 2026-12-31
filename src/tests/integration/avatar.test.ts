import { prisma } from "../support/database";
import {
  destroyImage,
  failNextUpload,
  imageUrl,
  uploadImage,
} from "../support/external-services";
import { api, createSession, PNG } from "../support/fixtures";

const FOLDER = "mis-registros/profile-pictures";
const upload = (token: string, content = PNG, contentType = "image/png") =>
  api("patch", "/user/me/avatar", token).attach("avatar", content, {
    filename: "avatar",
    contentType,
  });

describe("User avatar", () => {
  it("should upload, replace and delete the avatar", async () => {
    const { token } = await createSession("ana");

    const first = await upload(token);
    expect(first.status).toBe(200);
    expect(first.body.data.avatar).toBe(imageUrl(`${FOLDER}/image-1`));
    expect(destroyImage).not.toHaveBeenCalled();

    const second = await upload(token);
    expect(second.body.data.avatar).toBe(imageUrl(`${FOLDER}/image-2`));
    expect(destroyImage).toHaveBeenLastCalledWith(`${FOLDER}/image-1`);

    const deleted = await api("delete", "/user/me/avatar", token);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data.avatar).toBeNull();
    expect(destroyImage).toHaveBeenLastCalledWith(`${FOLDER}/image-2`);

    const repeated = await api("delete", "/user/me/avatar", token);
    expect(repeated.status).toBe(400);
  });

  it("should reject missing files, other formats and files over 5 MB", async () => {
    const { token } = await createSession("ana");

    const missing = await api("patch", "/user/me/avatar", token);
    const text = await upload(token, PNG, "text/plain");
    const large = await upload(token, Buffer.alloc(5 * 1024 * 1024 + 1));

    expect(missing.status).toBe(400);
    expect(text.status).toBe(415);
    expect(large.status).toBe(400);
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it("should keep the current avatar when the upload fails", async () => {
    const { user, token } = await createSession("ana");
    await upload(token);
    failNextUpload();

    expect((await upload(token)).status).toBe(500);

    const { avatar } = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(avatar).toBe(imageUrl(`${FOLDER}/image-1`));
    expect(destroyImage).not.toHaveBeenCalled();
  });

  it("should delete the uploaded image when the user cannot be updated", async () => {
    const { user, token } = await createSession("ana");
    uploadImage.mockImplementationOnce((_options, callback) => ({
      end: async () => {
        await prisma.user.delete({ where: { id: user.id } });
        callback(undefined, { secure_url: imageUrl("orphan"), public_id: "orphan" });
      },
    }));

    expect((await upload(token)).status).toBe(404);
    expect(destroyImage).toHaveBeenCalledWith("orphan");
  });
});
