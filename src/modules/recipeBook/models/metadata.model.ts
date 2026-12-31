export interface MetadataItemWithUsage {
  id: number;
  name: string;
  usageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IngredientWithUsage extends MetadataItemWithUsage {
  unit: string;
}

export type CategoryWithUsage = MetadataItemWithUsage;

export type OriginWithUsage = MetadataItemWithUsage;

export interface MetadataWithUsageResponse {
  ingredients: IngredientWithUsage[];
  categories: CategoryWithUsage[];
  origins: OriginWithUsage[];
}
