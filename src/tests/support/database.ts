import * as prismaModule from "@prisma/client";
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export const resetDatabase = async (): Promise<void> => {
  const [{ name }] = await prisma.$queryRaw<
    { name: string }[]
  >`SELECT current_database() AS name`;

  if (!name.endsWith("_test")) {
    throw new Error("Refusing to clean a database that is not for tests");
  }

  await prisma.$executeRaw`
    TRUNCATE "User", "Recipe", "RecipeIngredient", "Ingredient", "Step",
      "Category", "Origin", "Feature" RESTART IDENTITY CASCADE`;
};

export const disconnectDatabase = async (): Promise<void> => {
  const { clients } = prismaModule as unknown as { clients: PrismaClient[] };

  await Promise.all(clients.map((client) => client.$disconnect()));
};
