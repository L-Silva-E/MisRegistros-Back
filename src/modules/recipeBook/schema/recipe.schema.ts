import { z } from "zod";
import {
  PrimaryKeySchema,
  GetZodSchema,
} from "../../../shared/zod/schema/base.schema";

import { StepBaseZodSchema } from "./step.schema";

//~ Base Zod Squema
export const RecipeBaseZodSchema = z.object({
  idCategory: z.coerce
    .number({ invalid_type_error: "Ingrese una 'id' válida" })
    .positive("Ingrese una 'id' válida"),
  idOrigin: z.coerce
    .number({ invalid_type_error: "Ingrese una 'id' válida" })
    .positive("Ingrese una 'id' válida"),
  name: z
    .string({ invalid_type_error: "El campo 'nombre' debe ser un texto" })
    .min(1, "El campo 'nombre' no puede estar vacío")
    .max(100, "El campo 'nombre' no puede superar los 100 caracteres"),
  description: z
    .string({ invalid_type_error: "El campo 'descripción' debe ser un texto" })
    .min(1, "El campo 'descripción' no puede estar vacío")
    .max(500, "El campo 'descripción' no puede superar los 500 caracteres"),
  thumbnail: z
    .string()
    .url("El campo 'thumbnail' debe ser una URL válida")
    .refine((url) => {
      try {
        const urlObj = new URL(url);
        const pathname = urlObj.pathname;
        return /\.(jpg|jpeg|png|gif|webp|svg|avif)$/i.test(pathname);
      } catch {
        return false;
      }
    }, "El campo 'thumbnail' debe ser una URL de imagen válida (jpg, png, gif, webp, svg, avif)")
    .optional(),
  score: z.coerce
    .number()
    .int()
    .gte(0, "El campo 'puntuación' debe ser mayor o igual a 0")
    .lte(5, "El campo 'puntuación' debe ser menor o igual a 5"),
  time: z.coerce
    .number({
      invalid_type_error: "El campo 'tiempo' debe ser un número válido",
    })
    .int()
    .positive("El campo 'tiempo' debe ser mayor a 0"),
  servings: z.coerce
    .number({
      invalid_type_error: "El campo 'porciones' debe ser un número válido",
    })
    .int()
    .positive("El campo 'porciones' debe ser mayor a 0"),
  ingredients: z
    .array(
      z.object({
        quantity: z.number().gte(0, "La 'cantidad' debe ser mayor o igual a 0"),
        id: z.coerce
          .number({ invalid_type_error: "Ingrese una 'id' válida" })
          .positive("Ingrese una 'id' válida"),
      }),
    )
    .nonempty("Debe tener al menos un 'Ingrediente'"),
  steps: z
    .array(StepBaseZodSchema)
    .nonempty("Debe tener al menos un 'Paso'")
    .optional(),
});

const parseJsonString = (val: unknown) => {
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
};

//~ CRUD Zod Schemas
export const RecipeCreateZodSchema = z.object({
  body: RecipeBaseZodSchema.omit({ thumbnail: true })
    .extend({
      ingredients: z.preprocess(
        parseJsonString,
        RecipeBaseZodSchema.shape.ingredients,
      ),
      steps: z.preprocess(parseJsonString, RecipeBaseZodSchema.shape.steps),
    })
    .strict(),
});

export const RecipeGetZodSchema = z.object({
  query: GetZodSchema.merge(RecipeBaseZodSchema.partial())
    .extend({
      idUser: z
        .union([
          z.literal("me"),
          z.coerce
            .number({ invalid_type_error: "Ingrese una 'id' válida" })
            .positive("Ingrese una 'id' válida"),
        ])
        .optional(),
    })
    .strict(),
});

export const RecipeUpdateZodSchema = z.object({
  params: PrimaryKeySchema.strict(),
  body: RecipeBaseZodSchema.omit({ thumbnail: true })
    .partial()
    .extend({
      ingredients: z.preprocess(
        parseJsonString,
        RecipeBaseZodSchema.shape.ingredients.optional(),
      ),
      steps: z.preprocess(parseJsonString, RecipeBaseZodSchema.shape.steps),
    })
    .strict(),
});

export const RecipeDeleteZodSchema = z.object({
  params: PrimaryKeySchema.strict(),
});
