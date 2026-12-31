import logger from "../../config/logger";
import { disconnectDatabase, resetDatabase } from "./database";
import { resetExternalServices } from "./external-services";

jest.mock("@sendgrid/mail", () => ({
  __esModule: true,
  default: { setApiKey: jest.fn(), send: jest.fn() },
}));

jest.mock("cloudinary", () => ({
  v2: {
    config: jest.fn(),
    uploader: { upload_stream: jest.fn(), destroy: jest.fn() },
  },
}));

// Cada service crea su propio PrismaClient; se registran para cerrar todas las conexiones
jest.mock("@prisma/client", () => {
  const actual = jest.requireActual("@prisma/client");
  const clients: unknown[] = [];

  class TrackedPrismaClient extends actual.PrismaClient {
    constructor(...args: unknown[]) {
      super(...args);
      clients.push(this);
    }
  }

  return { ...actual, PrismaClient: TrackedPrismaClient, clients };
});

logger.silent = true;

beforeEach(async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  resetExternalServices();
  await resetDatabase();
});

afterAll(disconnectDatabase);
