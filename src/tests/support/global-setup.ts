import { execFileSync } from "child_process";
import { getTestDatabaseUrl } from "./database-url";

export default function globalSetup(): void {
  const databaseUrl = getTestDatabaseUrl();

  try {
    execFileSync(
      process.execPath,
      [require.resolve("prisma/build/index.js"), "migrate", "deploy"],
      { env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: "pipe" },
    );
  } catch (error) {
    const { stderr } = error as { stderr?: Buffer };

    throw new Error(
      `Could not prepare the test database. Is it running? Start it with 'pnpm test:db:up'.\n${stderr ?? error}`,
    );
  }
}
