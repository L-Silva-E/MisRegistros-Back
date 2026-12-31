import "./shared/config";
import { createApp } from "./app";
import environment from "./shared/environment";
import logger from "./config/logger";

async function init() {
  const version = environment.API_VERSION;

  logger.debug(`Starting server on version '${version}'`);

  try {
    const application = createApp();

    await application.listen();

    logger.debug(
      `Server is running on port: ${environment.API_PORT} in '${environment.API_ENV}' mode`,
    );
  } catch (error) {
    logger.error("Error starting server", {
      metadata: {
        error: (error as Error).message,
        stack: (error as Error).stack,
      },
    });
    process.exit(1);
  }
}

process.on("unhandledRejection", (reason: unknown) => {
  logger.error("Unhandled Promise Rejection", {
    metadata: {
      reason: String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
    },
  });
});

process.on("uncaughtException", (error: Error) => {
  logger.error("Uncaught Exception", {
    metadata: {
      error: error.message,
      stack: error.stack,
    },
  });

  setTimeout(() => {
    process.exit(1);
  }, 1000);
});

init();
