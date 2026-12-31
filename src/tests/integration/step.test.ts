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
});
