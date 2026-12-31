// Tests unitarios: no necesitan base de datos
module.exports = {
  displayName: "unit",
  preset: "ts-jest",
  testEnvironment: "node",
  clearMocks: true,
  setupFiles: ["<rootDir>/src/shared/jest/setup.env.ts"],

  // build/ puede contener tests compilados de versiones anteriores
  testPathIgnorePatterns: [
    "/node_modules/",
    "/build/",
    "/src/tests/integration/",
  ],
};
