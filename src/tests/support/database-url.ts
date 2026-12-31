const DEFAULT_URL =
  "postgresql://test:test@127.0.0.1:5433/misregistros_test?schema=public";

const LOCAL_HOSTS = ["127.0.0.1", "localhost"];

// Los tests vacían todas las tablas: solo se acepta una base local y exclusiva para tests
export const getTestDatabaseUrl = (): string => {
  const url = new URL(process.env.TEST_DATABASE_URL || DEFAULT_URL);
  const database = url.pathname.slice(1);

  if (!LOCAL_HOSTS.includes(url.hostname) || !database.endsWith("_test")) {
    throw new Error(
      "TEST_DATABASE_URL must point to a local database whose name ends with '_test'",
    );
  }

  return url.toString();
};
