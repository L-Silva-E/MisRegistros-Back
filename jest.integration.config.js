// Tests HTTP con PostgreSQL real. Comparten la base, así que deben ejecutarse con --runInBand
module.exports = {
  displayName: "integration",
  preset: "ts-jest",
  testEnvironment: "node",
  clearMocks: true,
  testMatch: ["<rootDir>/src/tests/integration/**/*.test.ts"],
  globalSetup: "<rootDir>/src/tests/support/global-setup.ts",
  setupFiles: [
    "<rootDir>/src/shared/jest/setup.env.ts",
    "<rootDir>/src/tests/support/setup.env.ts",
  ],
  setupFilesAfterEnv: ["<rootDir>/src/tests/support/setup.ts"],
};
