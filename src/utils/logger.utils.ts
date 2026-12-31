import logger from "../config/logger";

interface LogContext {
  [key: string]: unknown;
}

interface DatabaseLogDetails {
  [key: string]: unknown;
}

interface AuthLogDetails {
  [key: string]: unknown;
}

export const logError = (error: Error, context: LogContext = {}): void => {
  logger.error(`${error.message}`, {
    metadata: {
      ...context,
      stack: error.stack,
      name: error.name,
      code: (error as Error & { code?: unknown }).code,
    },
  });
};

export const logDatabase = (
  operation: string,
  entity: string,
  details: DatabaseLogDetails = {},
): void => {
  logger.debug(`DB ${operation.toUpperCase()} en ${entity}`, {
    metadata: {
      operation,
      entity,
      ...details,
    },
  });
};

export const logAuth = (
  idUser: string | null,
  action: string,
  details: AuthLogDetails = {},
): void => {
  logger.info(`AUTH ${action}`, {
    metadata: {
      idUser,
      action,
      ...details,
    },
  });
};
