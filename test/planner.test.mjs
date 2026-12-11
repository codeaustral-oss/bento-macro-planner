import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { filterRecipes, buildWeeklyPlan } from '../src/planner.mjs';

const raw = JSON.parse(fs.readFileSync(new URL('../data/recipes.json', import.meta.url), 'utf8'));
const recipes = Array.isArray(raw) ? raw : raw.recipes;

test('loads all 100 structured bento recipes', () => {
  assert.equal(recipes.length, 100);
});

test('filters high-protein low-cal recipes and builds weekly grocery list', () => {
  const highP = filterRecipes(recipes, { minProtein: 35, maxCalories: 600 });
  assert.ok(highP.length > 5);
  const plan = buildWeeklyPlan(highP.slice(0, 5));
  assert.equal(plan.count, 5);
  assert.ok(plan.dailyAvg.protein >= 35);
  assert.ok(plan.groceries.length > 5);
});
