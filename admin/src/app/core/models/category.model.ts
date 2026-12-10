import { Category } from '@contracts/Category';

export type CategoryInput = Omit<Category, 'id'>;