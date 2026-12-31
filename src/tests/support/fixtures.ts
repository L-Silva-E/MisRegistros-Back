import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import request from "supertest";
import { Role, User } from "@prisma/client";
import { createApp } from "../../app";
import environment from "../../shared/environment";
import { prisma } from "./database";

const { app } = createApp();

export const PASSWORD = "test-password";
export const PNG = Buffer.from("fake png content");

// Una sola ronda: aquí interesa la velocidad, no la resistencia del hash
const passwordHash = bcrypt.hashSync(PASSWORD, 1);

export const createUser = (
  username: string,
  data: Partial<Pick<User, "role" | "isActive" | "avatar">> = {},
): Promise<User> =>
  prisma.user.create({
    data: { username, email: `${username}@example.com`, passwordHash, ...data },
  });

export const createSession = async (
  username: string,
  role: Role = Role.USER,
) => {
  const user = await createUser(username, { role });
  const token = jwt.sign(
    { id: user.id, email: user.email, username, role },
    environment.JWT_SECRET,
    { expiresIn: "1h" },
  );

  return { user, token };
};

type Method = "get" | "post" | "patch" | "delete";

export const api = (method: Method, path: string, token?: string) => {
  const call = request(app)[method](`/v1${path}`).set(
    "api-key",
    environment.API_KEY,
  );

  return token ? call.set("Authorization", `Bearer ${token}`) : call;
};

export const apiWithoutKey = (method: Method, path: string) =>
  request(app)[method](`/v1${path}`);

export const createCatalog = async () => {
  const category = await prisma.category.create({ data: { name: "Pastas" } });
  const origin = await prisma.origin.create({ data: { name: "Italia" } });
  const flour = await prisma.ingredient.create({
    data: { name: "Harina", unit: "g" },
  });
  const egg = await prisma.ingredient.create({
    data: { name: "Huevo", unit: "u" },
  });

  return { category, origin, flour, egg };
};

export type Catalog = Awaited<ReturnType<typeof createCatalog>>;

export const recipeBody = ({ category, origin, flour, egg }: Catalog) => ({
  idCategory: category.id,
  idOrigin: origin.id,
  name: "Tallarines",
  description: "Pasta fresca",
  score: 4,
  time: 40,
  servings: 2,
  ingredients: [
    { id: flour.id, quantity: 200 },
    { id: egg.id, quantity: 2 },
  ],
  steps: [{ instruction: "Amasar" }, { instruction: "Cocer" }],
});

export const createRecipe = async (
  catalog: Catalog,
  idUser: number,
  data: { name?: string; thumbnail?: string } = {},
) => {
  const { ingredients, steps, ...fields } = recipeBody(catalog);

  return prisma.recipe.create({
    data: {
      ...fields,
      ...data,
      idUser,
      steps: { create: steps.map((step, i) => ({ ...step, number: i + 1 })) },
      ingredients: {
        create: ingredients.map(({ id, quantity }) => ({
          quantity,
          idIngredient: id,
        })),
      },
    },
  });
};
