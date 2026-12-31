import { RecipeUpdateZodSchema } from "../schema/recipe.schema";

describe("RecipeUpdateZodSchema", () => {
  const parseBody = (body: Record<string, unknown>) =>
    RecipeUpdateZodSchema.safeParse({ params: { id: "1" }, body });

  it("should accept a single field without adding the missing ones", () => {
    const result = parseBody({ name: "New name" });

    expect(result.success).toBe(true);
    expect(result.data?.body).toEqual({ name: "New name" });
  });

  it("should accept steps and ingredients sent as JSON strings", () => {
    const result = parseBody({
      ingredients: JSON.stringify([{ id: 1, quantity: 100 }]),
      steps: JSON.stringify([{ number: 1, instruction: "Mezclar" }]),
    });

    expect(result.success).toBe(true);
    expect(result.data?.body).toEqual({
      ingredients: [{ id: 1, quantity: 100 }],
      steps: [{ number: 1, instruction: "Mezclar" }],
    });
  });

  it("should reject a thumbnail sent as text", () => {
    const result = parseBody({ thumbnail: "https://example.com/image.jpg" });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      code: "unrecognized_keys",
      keys: ["thumbnail"],
    });
  });

  it.each(["steps", "ingredients"])("should reject an empty %s list", (field) => {
    expect(parseBody({ [field]: [] }).success).toBe(false);
  });
});
