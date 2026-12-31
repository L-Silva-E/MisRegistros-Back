import { prisma } from "../support/database";
import {
  api,
  createCatalog,
  createRecipe,
  createSession,
} from "../support/fixtures";

const resources = [
  {
    path: "/category",
    first: { name: "Postres" },
    second: { name: "Sopas" },
    change: { name: "Dulces" },
  },
  {
    path: "/origin",
    first: { name: "Chile" },
    second: { name: "Perú" },
    change: { name: "Chile central" },
  },
  {
    path: "/ingredient",
    first: { name: "Azúcar", unit: "g" },
    second: { name: "Leche", unit: "ml" },
    change: { unit: "kg" },
  },
  {
    path: "/feature",
    first: { name: "Recetario", description: "Recetas", isActive: false },
    second: { name: "Gastos", description: "Finanzas", isActive: true },
    change: { description: "Libro de recetas", isActive: true },
  },
];

describe.each(resources)("$path", ({ path, first, second, change }) => {
  let token: string;

  beforeEach(async () => {
    ({ token } = await createSession("admin", "ADMIN"));
  });

  it("should create, update, list and delete", async () => {
    const created = await api("post", path, token).send(first);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject(first);

    const { id } = created.body.data;

    const updated = await api("patch", `${path}/${id}`, token).send(change);
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ ...first, ...change });

    const listed = await api("get", path);
    expect(listed.status).toBe(200);
    expect(listed.body.count).toBe(1);
    expect(listed.body.data).toEqual([updated.body.data]);

    const deleted = await api("delete", `${path}/${id}`, token);
    expect(deleted.status).toBe(200);
    expect(deleted.body).toEqual({ deleted: true, id });
    expect((await api("get", path)).body.data).toEqual([]);
  });

  it("should filter by name, sort and paginate", async () => {
    await api("post", path, token).send(first);
    await api("post", path, token).send(second);
    const names = async (query: Record<string, string | number>) => {
      const response = await api("get", path).query(query);
      expect(response.status).toBe(200);
      return response.body.data.map(({ name }: { name: string }) => name);
    };

    expect(await names({ name: second.name.slice(0, 3).toUpperCase() })).toEqual([
      second.name,
    ]);
    expect(await names({ orderByField: "id", orderBy: "desc" })).toEqual([
      second.name,
      first.name,
    ]);
    expect(await names({ limit: 1, page: 1 })).toEqual([second.name]);
  });

  it("should reject invalid data", async () => {
    const empty = await api("post", path, token).send({ ...first, name: "" });
    const unknown = await api("post", path, token).send({ ...first, other: 1 });
    const filter = await api("get", path).query({ other: 1 });
    const id = await api("delete", `${path}/abc`, token);

    for (const response of [empty, unknown, filter, id]) {
      expect(response.status).toBe(400);
      expect(response.body.details).toBe("Validation failed");
    }
    expect((await api("get", path)).body.count).toBe(0);
  });

  it("should answer 404 when the record does not exist", async () => {
    const updated = await api("patch", `${path}/999`, token).send(change);
    const deleted = await api("delete", `${path}/999`, token);

    expect(updated.status).toBe(404);
    expect(deleted.status).toBe(404);
  });
});

describe("Records used by a recipe", () => {
  it("should not be deleted", async () => {
    const { user, token } = await createSession("admin", "ADMIN");
    const catalog = await createCatalog();
    await createRecipe(catalog, user.id);

    for (const path of [
      `/category/${catalog.category.id}`,
      `/origin/${catalog.origin.id}`,
      `/ingredient/${catalog.flour.id}`,
    ]) {
      expect((await api("delete", path, token)).status).toBe(409);
    }
    expect(await prisma.ingredient.count()).toBe(2);
  });
});

describe("/metadata/usage-count", () => {
  it("should count the recipes that use each record, sorted by name", async () => {
    const { user } = await createSession("ana");
    const catalog = await createCatalog();
    await createRecipe(catalog, user.id);
    await createRecipe(catalog, user.id);
    await prisma.ingredient.create({ data: { name: "Aceite", unit: "ml" } });

    const { status, body } = await api("get", "/metadata/usage-count");
    const usage = (items: { name: string; usageCount: number }[]) =>
      items.map(({ name, usageCount }) => [name, usageCount]);

    expect(status).toBe(200);
    expect(usage(body.data.ingredients)).toEqual([
      ["Aceite", 0],
      ["Harina", 2],
      ["Huevo", 2],
    ]);
    expect(usage(body.data.categories)).toEqual([["Pastas", 2]]);
    expect(usage(body.data.origins)).toEqual([["Italia", 2]]);
  });
});
