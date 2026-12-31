// Evita que un .env local complete las variables que cada prueba quita
jest.mock("dotenv", () => ({ config: jest.fn() }));

const loadEnvironment = () => {
  let environments: unknown;

  jest.isolateModules(() => {
    environments = jest.requireActual("../environment").default;
  });

  return environments;
};

describe("environment", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      JWT_SECRET: "test-jwt-secret",
      API_KEY: "test-api-key",
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("should load the required variables", () => {
    expect(loadEnvironment()).toMatchObject({
      JWT_SECRET: "test-jwt-secret",
      API_KEY: "test-api-key",
    });
  });

  it.each(["JWT_SECRET", "API_KEY"])("should fail when %s is missing", (name) => {
    delete process.env[name];

    expect(loadEnvironment).toThrow(
      `Missing required environment variables: ${name}`,
    );
  });

  it.each(["", "   "])("should treat '%s' as a missing value", (value) => {
    process.env.JWT_SECRET = value;

    expect(loadEnvironment).toThrow("JWT_SECRET");
  });

  it("should list every missing variable", () => {
    delete process.env.JWT_SECRET;
    delete process.env.API_KEY;

    expect(loadEnvironment).toThrow(
      "Missing required environment variables: API_KEY, JWT_SECRET",
    );
  });

  it("should not show the values of the other variables", () => {
    delete process.env.JWT_SECRET;

    expect(loadEnvironment).toThrow(
      expect.objectContaining({
        message: expect.not.stringContaining("test-api-key"),
      }),
    );
  });
});
