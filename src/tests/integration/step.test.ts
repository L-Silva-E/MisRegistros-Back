import { prisma } from "../support/database";
import {
  api,
  Catalog,
  createCatalog,
  createRecipe,
  createSession,
} from "../support/fixtures";

describe("/step", () => {
  let catalog: Catalog;
  let token: string;
  let idUser: number;
  let idRecipe: number;

  beforeEach(async () => {
    const session = await createSession("admin", "ADMIN");
    token = session.token;
    idUser = session.user.id;
    catalog = await createCatalog();
    idRecipe = (await createRecipe(catalog, idUser)).id;
  });

  it("should create, update, list and delete the steps of a recipe", async () => {
    const other = await createRecipe(catalog, idUser);
    const created = await api("post", "/step", token).send({
      idRecipe,
      number: 3,
      instruction: "Servir",
    });
    expect(created.status).toBe(201);

    const { id } = created.body.data;
    const updated = await api("patch", `/step/${id}`, token).send({
      instruction: "Servir caliente",
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ idRecipe, number: 3 });

    const instructions = async (recipe: number) => {
      const { body } = await api("get", "/step").query({ idRecipe: recipe });
      return body.data.map((step: { instruction: string }) => step.instruction);
    };
    expect(await instructions(idRecipe)).toEqual([
      "Amasar",
      "Cocer",
      "Servir caliente",
    ]);

    const deleted = await api("delete", `/step/${id}`, token);
    expect(deleted.body).toEqual({ deleted: true, id });
    expect(await instructions(idRecipe)).toEqual(["Amasar", "Cocer"]);
    expect(await instructions(other.id)).toEqual(["Amasar", "Cocer"]);
  });

  it("should reject invalid data and missing records", async () => {
    const empty = await api("post", "/step", token).send({
      idRecipe,
      number: 3,
      instruction: "",
    });
    const updated = await api("patch", "/step/999", token).send({ number: 1 });
    const deleted = await api("delete", "/step/999", token);

    expect(empty.status).toBe(400);
    expect(updated.status).toBe(404);
    expect(deleted.status).toBe(404);
  });

  describe("permissions", () => {
    const step = { number: 3, instruction: "Servir" };
    const stepsOf = (recipe: number) =>
      prisma.step.findMany({
        where: { idRecipe: recipe },
        orderBy: { id: "asc" },
      });

    it("should let the owner write the steps of their recipes", async () => {
      const owner = await createSession("ana");
      const own = await createRecipe(catalog, owner.user.id);
      const second = await createRecipe(catalog, owner.user.id);

      const created = await api("post", "/step", owner.token).send({
        ...step,
        idRecipe: own.id,
      });
      expect(created.status).toBe(201);

      const path = `/step/${created.body.data.id}`;
      const moved = await api("patch", path, owner.token).send({
        idRecipe: second.id,
      });
      expect(moved.status).toBe(200);
      expect(moved.body.data.idRecipe).toBe(second.id);
      expect((await api("delete", path, owner.token)).status).toBe(200);
    });

    it("should reject writes on the recipe of another user", async () => {
      const other = await createSession("ana");
      const own = await createRecipe(catalog, other.user.id);
      const [ownStep] = await stepsOf(own.id);
      const before = await stepsOf(idRecipe);
      const path = `/step/${before[0].id}`;

      const responses = [
        await api("post", "/step", other.token).send({ ...step, idRecipe }),
        await api("patch", path, other.token).send({ instruction: "Otro" }),
        await api("patch", path, other.token).send({ idRecipe: own.id }),
        await api("patch", `/step/${ownStep.id}`, other.token).send({ idRecipe }),
        await api("delete", path, other.token),
      ];

      expect(responses.map(({ status }) => status)).toEqual(Array(5).fill(403));
      expect(await stepsOf(idRecipe)).toEqual(before);
      expect(await stepsOf(own.id)).toHaveLength(2);
    });

    it("should let an ADMIN write the steps of any recipe", async () => {
      const { user } = await createSession("ana");
      const recipe = await createRecipe(catalog, user.id);
      const [first] = await stepsOf(recipe.id);

      const created = await api("post", "/step", token).send({
        ...step,
        idRecipe: recipe.id,
      });
      const deleted = await api("delete", `/step/${first.id}`, token);

      expect(created.status).toBe(201);
      expect(deleted.status).toBe(200);
    });

    it("should answer 404 to missing records and 400 without a recipe", async () => {
      const { token: userToken } = await createSession("ana");

      const responses = [
        await api("post", "/step", userToken).send({ ...step, idRecipe: 999 }),
        await api("patch", "/step/999", userToken).send({ number: 1 }),
        await api("delete", "/step/999", userToken),
        await api("post", "/step", userToken).send(step),
      ];

      expect(responses.map(({ status }) => status)).toEqual([404, 404, 404, 400]);
    });
  });
});
