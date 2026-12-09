import { readFileSync } from 'node:fs';
export const jobCategories = JSON.parse(
  readFileSync(new URL('../shared/job-categories.json', import.meta.url), 'utf8'),
);
export const categoryIds = jobCategories.map((c) => c.id);
