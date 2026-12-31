import App from "./shared/app";
import environment from "./shared/environment";

//* Routers
//~ User Model
import UserRouter from "./modules/user/routes/user.routes";

//~ RecipeBook Model
import CategoryRouter from "./modules/recipeBook/routes/category.routes";
import IngredientRouter from "./modules/recipeBook/routes/ingredient.routes";
import MetadataRouter from "./modules/recipeBook/routes/metadata.routes";
import OriginRouter from "./modules/recipeBook/routes/origin.routes";
import RecipeRouter from "./modules/recipeBook/routes/recipe.routes";
import StepRouter from "./modules/recipeBook/routes/step.routes";

//~ Feature Model
import FeatureRouter from "./modules/feature/routes/feature.routes";

export const createApp = (): App => {
  const version = environment.API_VERSION;

  return new App(
    [
      new UserRouter(version),
      new CategoryRouter(version),
      new IngredientRouter(version),
      new MetadataRouter(version),
      new OriginRouter(version),
      new RecipeRouter(version),
      new StepRouter(version),
      new FeatureRouter(version),
    ],
    environment.API_PORT,
  );
};
