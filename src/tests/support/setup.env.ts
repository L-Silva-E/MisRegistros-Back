import { getTestDatabaseUrl } from "./database-url";

// dotenv no reemplaza variables ya definidas: así un .env local no influye en los tests
Object.assign(process.env, {
  DATABASE_URL: getTestDatabaseUrl(),
  API_ENV: "test",
  API_VERSION: "v1",
  JWT_EXPIRES_IN: "1h",
  FRONT_URL: "http://front.test",
  SENDGRID_API_KEY: "SG.test",
  SENDGRID_EMAIL_FROM: "noreply@example.com",
  SENDGRID_TEMPLATE_ID_RESET_PASSWORD: "test-template",
  CLOUDINARY_CLOUD_NAME: "test",
  CLOUDINARY_API_KEY: "test",
  CLOUDINARY_API_SECRET: "test",
});
