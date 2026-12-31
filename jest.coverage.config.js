// Cobertura de los tests unitarios y de integración en conjunto
module.exports = {
  projects: [
    "<rootDir>/jest.config.js",
    "<rootDir>/jest.integration.config.js",
  ],
  collectCoverageFrom: [
    "src/**/*.ts",
    "!src/**/*.test.ts",
    "!src/tests/**",
    "!src/shared/jest/**",
    "!src/shared/prisma/seeds/**",
  ],

  // Las rutas terminadas en "/" se evalúan por carpeta; con un patrón "**", Jest evalúa cada archivo.
  // "global" abarca el resto de los archivos.
  coverageThreshold: {
    global: { branches: 60, functions: 75, lines: 80, statements: 80 },
    "./src/modules/recipeBook/controllers/": {
      branches: 55,
      functions: 85,
      lines: 95,
      statements: 95,
    },
    "./src/modules/recipeBook/services/": {
      branches: 90,
      functions: 95,
      lines: 95,
      statements: 95,
    },
    "./src/modules/user/": {
      branches: 70,
      functions: 75,
      lines: 90,
      statements: 90,
    },
  },
};
