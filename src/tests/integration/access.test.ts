import jwt from "jsonwebtoken";
import environment from "../../shared/environment";
import { api, apiWithoutKey, createSession } from "../support/fixtures";

const writes = (path: string) =>
  [
    ["post", path],
    ["patch", `${path}/1`],
    ["delete", `${path}/1`],
  ] as const;

const adminWrites = ["/category", "/ingredient", "/origin", "/feature"].flatMap(
  writes,
);

describe("API access", () => {
  it.each([
    "/category",
    "/ingredient",
    "/origin",
    "/step",
    "/feature",
    "/recipe",
    "/metadata/usage-count",
    "/user/me",
  ])("should reject GET %s without a valid api-key", async (path) => {
    const missing = await apiWithoutKey("get", path);
    const wrong = await apiWithoutKey("get", path).set("api-key", "wrong");

    expect(missing.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(wrong.body.details).toBe("Invalid or missing API key");
  });

  it.each([
    ...adminWrites,
    ...writes("/step"),
    ...writes("/recipe"),
    ["get", "/user/me"],
    ["patch", "/user/me/avatar"],
    ["delete", "/user/me/avatar"],
  ] as const)("should require a session on %s %s", async (method, path) => {
    const response = await api(method, path);

    expect(response.status).toBe(401);
    expect(response.body.details).toBe("No token provided");
  });

  it.each(adminWrites)("should require the ADMIN role on %s %s", async (method, path) => {
    const { token } = await createSession("ana");
    const response = await api(method, path, token);

    expect(response.status).toBe(403);
    expect(response.body.error).toBe("Forbidden");
  });

  it("should reject expired tokens and tokens signed with another secret", async () => {
    const payload = { id: 1, email: "a@example.com", username: "a", role: "ADMIN" };
    const expired = jwt.sign(payload, environment.JWT_SECRET, { expiresIn: -1 });
    const forged = jwt.sign(payload, "another-secret");

    for (const token of [expired, forged]) {
      const response = await api("get", "/user/me", token);

      expect(response.status).toBe(401);
      expect(response.body.details).toBe("Invalid or expired token");
    }
  });

  it("should answer 400 to malformed JSON and 404 to unknown routes", async () => {
    const malformed = await api("post", "/user/login")
      .set("Content-Type", "application/json")
      .send('{"email":');
    const unknown = await api("get", "/unknown");

    expect(malformed.status).toBe(400);
    expect(unknown.status).toBe(404);
  });
});
