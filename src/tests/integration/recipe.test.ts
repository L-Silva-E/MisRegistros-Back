import { prisma } from "../support/database";
import {
  destroyImage,
  failNextUpload,
  imageUrl,
  uploadImage,
} from "../support/external-services";
import {
  api,
  Catalog,
  createCatalog,
  createRecipe,
  createSession,
  PNG,
  recipeBody,
} from "../support/fixtures";

const FOLDER = "mis-registros/recipes";
const OLD_IMAGE = `${FOLDER}/old`;
const image = { filename: "recipe.png", contentType: "image/png" };

type Session = Awaited<ReturnType<typeof createSession>>;

describe("/recipe", () => {
  let catalog: Catalog;
  let owner: Session;
  let other: Session;
  let admin: Session;

  beforeEach(async () => {
    catalog = await createCatalog();
    owner = await createSession("owner");
    other = await createSession("other");
    admin = await createSession("admin", "ADMIN");
  });

  const findRecipe = (id: number) =>
    prisma.recipe.findUniqueOrThrow({
      where: { id },
      include: { steps: { orderBy: { number: "asc" } }, ingredients: true },
    });

  // El formulario del frontend envía las listas como texto JSON
  const createWithImage = () => {
    const { ingredients, steps, ...fields } = recipeBody(catalog);
    const call = api("post", "/recipe", owner.token);

    Object.entries(fields).forEach(([key, value]) =>
      call.field(key, String(value)),
    );
    return call
      .field("ingredients", JSON.stringify(ingredients))
      .field("steps", JSON.stringify(steps))
      .attach("thumbnail", PNG, image);
  };

  describe("create", () => {
    it("should create a recipe with its image, ingredients and steps", async () => {
      const { status, body } = await createWithImage();

      expect(status).toBe(201);
      expect(body.data).toMatchObject({
        name: "Tallarines",
        idUser: owner.user.id,
        thumbnail: imageUrl(`${FOLDER}/image-1`),
        category: { name: "Pastas" },
        origin: { name: "Italia" },
      });
      expect(body.data.ingredients).toHaveLength(2);
      expect(body.data.steps).toEqual([
        { number: 1, instruction: "Amasar" },
        { number: 2, instruction: "Cocer" },
      ]);
    });

    it("should use the default image when none is sent", async () => {
      const { status, body } = await api("post", "/recipe", owner.token).send(
        recipeBody(catalog),
      );

      expect(status).toBe(201);
      expect(body.data.thumbnail).toContain("placehold.co");
      expect(uploadImage).not.toHaveBeenCalled();
    });

    it("should reject invalid data and an image sent as text", async () => {
      const send = (change: object) =>
        api("post", "/recipe", owner.token).send({
          ...recipeBody(catalog),
          ...change,
        });

      expect((await send({ ingredients: [] })).status).toBe(400);
      expect((await send({ score: 6 })).status).toBe(400);
      expect((await send({ idUser: other.user.id })).status).toBe(400);
      expect((await send({ thumbnail: imageUrl("any") })).status).toBe(400);
      expect(await prisma.recipe.count()).toBe(0);
    });

    it("should delete the uploaded image when the recipe cannot be saved", async () => {
      await prisma.ingredient.delete({ where: { id: catalog.egg.id } });

      const { status } = await createWithImage();

      expect(status).toBe(404);
      expect(destroyImage).toHaveBeenCalledWith(`${FOLDER}/image-1`);
      expect(await prisma.recipe.count()).toBe(0);
    });

    it("should not save the recipe when the upload fails", async () => {
      failNextUpload();

      expect((await createWithImage()).status).toBe(500);
      expect(await prisma.recipe.count()).toBe(0);
    });
  });

  describe("list", () => {
    beforeEach(async () => {
      await createRecipe(catalog, owner.user.id, { name: "Lasaña" });
      await createRecipe(catalog, owner.user.id, { name: "Ravioles" });
      await createRecipe(catalog, other.user.id, { name: "Ñoquis" });
    });

    const list = async (query: object, token?: string) => {
      const { status, body } = await api("get", "/recipe", token).query(query);
      expect(status).toBe(200);
      return {
        count: body.count,
        names: body.data.map(({ name }: { name: string }) => name),
      };
    };

    it("should list every recipe without a session", async () => {
      expect(await list({})).toEqual({
        count: 3,
        names: ["Lasaña", "Ravioles", "Ñoquis"],
      });
    });

    it("should filter by name, owner and date", async () => {
      expect(await list({ name: "RAVI" })).toEqual({
        count: 1,
        names: ["Ravioles"],
      });
      expect(await list({ idUser: other.user.id })).toEqual({
        count: 1,
        names: ["Ñoquis"],
      });
      expect((await list({ from: "2000-01-01", to: "2000-01-02" })).count).toBe(0);
      expect((await list({ from: "2000-01-01" })).count).toBe(3);
    });

    it("should count every match while paginating", async () => {
      const query = { limit: 2, page: 1, orderByField: "id", orderBy: "desc" };

      expect(await list(query)).toEqual({ count: 3, names: ["Lasaña"] });
    });

    it("should list the recipes of the session with idUser=me", async () => {
      const anonymous = await api("get", "/recipe").query({ idUser: "me" });
      const invalid = await api("get", "/recipe", "invalid").query({
        idUser: "me",
      });

      expect(await list({ idUser: "me" }, owner.token)).toEqual({
        count: 2,
        names: ["Lasaña", "Ravioles"],
      });
      expect(anonymous.status).toBe(401);
      expect(invalid.status).toBe(401);
    });
  });

  describe("update", () => {
    let id: number;

    beforeEach(async () => {
      const recipe = await createRecipe(catalog, owner.user.id, {
        thumbnail: imageUrl(OLD_IMAGE),
      });
      id = recipe.id;
    });

    it("should change only the fields sent", async () => {
      const before = await findRecipe(id);

      const { status } = await api("patch", `/recipe/${id}`, owner.token).send({
        name: "Fettuccine",
      });
      const after = await findRecipe(id);

      expect(status).toBe(200);
      expect(after).toEqual({
        ...before,
        name: "Fettuccine",
        updatedAt: after.updatedAt,
      });
    });

    it("should replace the lists sent, only in that recipe", async () => {
      const untouched = await createRecipe(catalog, owner.user.id);

      const { status } = await api("patch", `/recipe/${id}`, owner.token).send({
        ingredients: [{ id: catalog.egg.id, quantity: 5 }],
        steps: [{ instruction: "Mezclar" }],
      });
      const recipe = await findRecipe(id);

      expect(status).toBe(200);
      expect(recipe.ingredients).toHaveLength(1);
      expect(recipe.ingredients[0].quantity).toBe(5);
      expect(recipe.steps.map((step) => step.instruction)).toEqual(["Mezclar"]);
      expect((await findRecipe(untouched.id)).steps).toHaveLength(2);
      expect((await findRecipe(untouched.id)).ingredients).toHaveLength(2);
    });

    it("should keep the previous data when an ingredient does not exist", async () => {
      const before = await findRecipe(id);

      const { status } = await api("patch", `/recipe/${id}`, owner.token).send({
        name: "Fettuccine",
        ingredients: [{ id: 999, quantity: 1 }],
      });

      expect(status).toBe(404);
      expect(await findRecipe(id)).toEqual(before);
    });

    it("should replace the image and delete the previous one", async () => {
      const { status, body } = await api(
        "patch",
        `/recipe/${id}`,
        owner.token,
      ).attach("thumbnail", PNG, image);

      expect(status).toBe(200);
      expect(body.data.thumbnail).toBe(imageUrl(`${FOLDER}/image-1`));
      expect(destroyImage.mock.calls).toEqual([[OLD_IMAGE]]);
    });

    it("should only allow the owner or an admin", async () => {
      const send = (token: string) =>
        api("patch", `/recipe/${id}`, token).send({ name: "Fettuccine" });

      expect((await send(other.token)).status).toBe(403);
      expect((await findRecipe(id)).name).toBe("Tallarines");
      expect((await send(admin.token)).status).toBe(200);
      expect((await findRecipe(id)).idUser).toBe(owner.user.id);
    });

    it("should keep the image when another user tries to replace it", async () => {
      const { status } = await api(
        "patch",
        `/recipe/${id}`,
        other.token,
      ).attach("thumbnail", PNG, image);

      expect(status).toBe(403);
      expect(destroyImage.mock.calls).toEqual([[`${FOLDER}/image-1`]]);
      expect((await findRecipe(id)).thumbnail).toBe(imageUrl(OLD_IMAGE));
    });

    it("should answer 404 when the recipe does not exist", async () => {
      const send = (token: string) =>
        api("patch", "/recipe/999", token).send({ name: "Fettuccine" });
      const withImage = await api("patch", "/recipe/999", owner.token).attach(
        "thumbnail",
        PNG,
        image,
      );

      expect((await send(owner.token)).status).toBe(404);
      expect((await send(admin.token)).status).toBe(404);
      expect(withImage.status).toBe(404);
      expect(uploadImage).not.toHaveBeenCalled();
    });
  });

  describe("delete", () => {
    let id: number;

    beforeEach(async () => {
      const recipe = await createRecipe(catalog, owner.user.id, {
        thumbnail: imageUrl(OLD_IMAGE),
      });
      id = recipe.id;
    });

    it("should delete the recipe with its steps and image, but not its ingredients", async () => {
      const { status, body } = await api("delete", `/recipe/${id}`, owner.token);

      expect(status).toBe(200);
      expect(body).toEqual({ deleted: true, id });
      expect(destroyImage.mock.calls).toEqual([[OLD_IMAGE]]);
      expect(await prisma.recipe.count()).toBe(0);
      expect(await prisma.step.count()).toBe(0);
      expect(await prisma.recipeIngredient.count()).toBe(0);
      expect(await prisma.ingredient.count()).toBe(2);
    });

    it("should only allow the owner or an admin", async () => {
      const forbidden = await api("delete", `/recipe/${id}`, other.token);

      expect(forbidden.status).toBe(403);
      expect(destroyImage).not.toHaveBeenCalled();
      expect(await prisma.recipe.count()).toBe(1);

      const allowed = await api("delete", `/recipe/${id}`, admin.token);
      expect(allowed.status).toBe(200);
    });

    it("should delete the recipe even if its image cannot be deleted", async () => {
      destroyImage.mockRejectedValueOnce(new Error("Cloudinary is down"));

      const { status } = await api("delete", `/recipe/${id}`, owner.token);

      expect(status).toBe(200);
      expect(await prisma.recipe.count()).toBe(0);
    });

    it("should answer 404 when the recipe does not exist", async () => {
      const response = await api("delete", "/recipe/999", owner.token);

      expect(response.status).toBe(404);
    });
  });
});
