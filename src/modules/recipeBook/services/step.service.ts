import { Prisma, PrismaClient } from "@prisma/client";
import { Context } from "../../../shared/jest/context";
import { QueryParams } from "../../../shared/prisma/interfaces/query.types";
import { getQueryOptions } from "../../../shared/prisma/utils/prisma.utils";
import { StepModel, StepCountModel } from "../models/step.model";

const prismaClient = new PrismaClient();

const assertRecipeOwner = async (
  tx: Prisma.TransactionClient,
  idRecipe: number,
  idUser: number,
): Promise<void> => {
  const recipe = await tx.recipe.findUnique({
    where: { id: idRecipe },
    select: { idUser: true },
  });
  if (!recipe) throw new Error("RECIPE_NOT_FOUND");
  if (recipe.idUser !== idUser) throw new Error("RECIPE_FORBIDDEN");
};

const assertStepOwner = async (
  tx: Prisma.TransactionClient,
  id: number,
  idUser: number,
): Promise<void> => {
  const step = await tx.step.findUnique({
    where: { id },
    select: { idRecipe: true },
  });
  if (!step) throw new Error("STEP_NOT_FOUND");
  await assertRecipeOwner(tx, step.idRecipe, idUser);
};

// Si se recibe idUser, la receta debe ser suya; sin él no se comprueba el dueño (ADMIN)
export default class StepService {
  public async create(
    step: StepModel,
    ctx?: Context,
    idUser?: number,
  ): Promise<StepModel> {
    const prisma = ctx?.prisma || prismaClient;

    if (idUser !== undefined) {
      return prisma.$transaction(async (tx) => {
        await assertRecipeOwner(tx, step.idRecipe, idUser);
        return tx.step.create({ data: step });
      });
    }

    try {
      const stepCreated = await prisma.step.create({
        data: step,
      });

      return stepCreated;
    } catch (error) {
      throw error;
    }
  }

  public async get(query: QueryParams, ctx?: Context): Promise<StepCountModel> {
    const prisma = ctx?.prisma || prismaClient;

    try {
      const insensitiveFields = ["instruction"];
      const queryOptions = getQueryOptions(query, insensitiveFields);

      const [steps, count] = await prisma.$transaction([
        prisma.step.findMany(queryOptions),
        prisma.step.count(),
      ]);

      return { count, steps: steps };
    } catch (error) {
      throw error;
    }
  }

  public async patch(
    id: number,
    step: Partial<StepModel>,
    ctx?: Context,
    idUser?: number,
  ): Promise<StepModel> {
    const prisma = ctx?.prisma || prismaClient;

    if (idUser !== undefined) {
      return prisma.$transaction(async (tx) => {
        await assertStepOwner(tx, id, idUser);
        // Impide mover el paso a una receta ajena
        if (step.idRecipe !== undefined) {
          await assertRecipeOwner(tx, step.idRecipe, idUser);
        }
        return tx.step.update({ where: { id }, data: step });
      });
    }

    try {
      const stepUpdated = await prisma.step.update({
        where: { id },
        data: step,
      });

      return stepUpdated;
    } catch (error) {
      throw error;
    }
  }

  public async delete(
    id: number,
    ctx?: Context,
    idUser?: number,
  ): Promise<StepModel> {
    const prisma = ctx?.prisma || prismaClient;

    if (idUser !== undefined) {
      return prisma.$transaction(async (tx) => {
        await assertStepOwner(tx, id, idUser);
        return tx.step.delete({ where: { id } });
      });
    }

    try {
      const stepDeleted = await prisma.step.delete({
        where: { id },
      });

      return stepDeleted;
    } catch (error) {
      throw error;
    }
  }
}
