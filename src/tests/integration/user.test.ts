import { prisma } from "../support/database";
import { sendMail } from "../support/external-services";
import { api, createSession, createUser, PASSWORD } from "../support/fixtures";

const newUser = {
  email: "ana@example.com",
  username: "ana",
  password: "first-password",
};

const login = (email: string, password: string) =>
  api("post", "/user/login").send({ email, password });

const requestResetToken = async (email: string): Promise<string> => {
  await api("post", "/user/forgot-password").send({ email });

  const { reset_link: link } = sendMail.mock.calls[0][0].dynamicTemplateData;
  return new URL(link).searchParams.get("token") as string;
};

describe("User registration and login", () => {
  it("should register, log in and read the profile", async () => {
    const registered = await api("post", "/user/register").send(newUser);

    expect(registered.status).toBe(201);
    expect(registered.body.data).toMatchObject({
      email: newUser.email,
      username: newUser.username,
      role: "USER",
      isActive: true,
    });
    expect(registered.body.data).not.toHaveProperty("passwordHash");

    const session = await login(newUser.email, newUser.password);

    expect(session.status).toBe(200);
    expect(session.body.data.user).not.toHaveProperty("passwordHash");

    const profile = await api("get", "/user/me", session.body.data.token);

    expect(profile.status).toBe(200);
    expect(profile.body.data.email).toBe(newUser.email);
    expect(profile.body.data.lastLoginAt).not.toBeNull();
  });

  it("should store the password as a hash and ignore a requested role", async () => {
    await api("post", "/user/register").send({ ...newUser, role: "ADMIN" });

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: newUser.email },
    });

    expect(user.role).toBe("USER");
    expect(user.passwordHash).not.toContain(newUser.password);
  });

  it.each([
    ["email", { username: "other" }],
    ["username", { email: "other@example.com" }],
  ])("should reject a repeated %s", async (_field, change) => {
    await api("post", "/user/register").send(newUser);

    const response = await api("post", "/user/register").send({
      ...newUser,
      ...change,
    });

    expect(response.status).toBe(409);
    expect(await prisma.user.count()).toBe(1);
  });

  it("should list the invalid fields", async () => {
    const response = await api("post", "/user/register").send({
      email: "invalid",
      username: "a",
      password: "short",
    });

    expect(response.status).toBe(400);
    expect(
      response.body.validations.map(({ path }: { path: string }) => path),
    ).toEqual(["body.email", "body.username", "body.password"]);
  });

  it("should give the same answer to every failed login", async () => {
    await createUser("ana");
    await createUser("inactive", { isActive: false });

    const responses = [
      await login("ana@example.com", "wrong-password"),
      await login("missing@example.com", PASSWORD),
      await login("inactive@example.com", PASSWORD),
    ];

    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: "Unauthorized",
        details: "Invalid email or password",
      });
    }
  });

  it("should answer 404 when the user of the session no longer exists", async () => {
    const { user, token } = await createSession("ana");
    await prisma.user.delete({ where: { id: user.id } });

    expect((await api("get", "/user/me", token)).status).toBe(404);
  });
});

describe("Password recovery", () => {
  it("should change the password with the emailed link, only once", async () => {
    const { email } = await createUser("ana");
    const token = await requestResetToken(email);

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: email,
        from: "noreply@example.com",
        templateId: "test-template",
      }),
    );

    const reset = { token, newPassword: "second-password" };

    expect((await api("post", "/user/reset-password").send(reset)).status).toBe(200);
    expect((await login(email, PASSWORD)).status).toBe(401);
    expect((await login(email, reset.newPassword)).status).toBe(200);
    expect((await api("post", "/user/reset-password").send(reset)).status).toBe(400);
  });

  it("should reject an expired token and keep the password", async () => {
    const { id, email } = await createUser("ana");
    const token = await requestResetToken(email);
    await prisma.user.update({
      where: { id },
      data: { resetTokenExpires: new Date(Date.now() - 1000) },
    });

    const response = await api("post", "/user/reset-password").send({
      token,
      newPassword: "second-password",
    });

    expect(response.status).toBe(400);
    expect(response.body.details).toContain("expired");
    expect((await login(email, PASSWORD)).status).toBe(200);
  });

  it("should answer the same without sending an email when there is no active account", async () => {
    await createUser("ana");
    await createUser("inactive", { isActive: false });

    const existing = await api("post", "/user/forgot-password").send({
      email: "ana@example.com",
    });
    sendMail.mockClear();

    for (const email of ["missing@example.com", "inactive@example.com"]) {
      const response = await api("post", "/user/forgot-password").send({ email });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(existing.body);
    }
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("should answer 500 when the email cannot be sent", async () => {
    const { email } = await createUser("ana");
    sendMail.mockRejectedValueOnce(new Error("SendGrid is down"));

    const response = await api("post", "/user/forgot-password").send({ email });

    expect(response.status).toBe(500);
  });
});
