import { getTestDatabaseUrl } from "./database-url";

describe("getTestDatabaseUrl", () => {
  const original = process.env.TEST_DATABASE_URL;

  afterEach(() => {
    if (original === undefined) delete process.env.TEST_DATABASE_URL;
    else process.env.TEST_DATABASE_URL = original;
  });

  it("should use the test database by default", () => {
    delete process.env.TEST_DATABASE_URL;

    expect(getTestDatabaseUrl()).toContain("127.0.0.1:5433/misregistros_test");
  });

  it("should accept another local test database", () => {
    process.env.TEST_DATABASE_URL = "postgresql://u:p@localhost:5432/other_test";

    expect(getTestDatabaseUrl()).toContain("/other_test");
  });

  it.each([
    ["a local database that is not for tests", "localhost:5432/misregistros"],
    ["a remote database", "db.example.com:5432/misregistros_test"],
    ["a URL without database", "localhost:5432"],
  ])("should reject %s without showing credentials", (_case, target) => {
    process.env.TEST_DATABASE_URL = `postgresql://user:secret-pass@${target}`;

    expect(getTestDatabaseUrl).toThrow("must point to a local database");
    expect(getTestDatabaseUrl).not.toThrow(/secret-pass/);
  });
});
