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

test('consolidates ingredient quantities for repeated lunches and updates totals when removing one portion', () => {
  const salmon = recipes.find(r => r.id === 'bento-001-sesame-ginger-glazed-salmon-edamame-rice');
  assert.ok(salmon, 'expected sample salmon bento recipe');

  const twoPortions = buildWeeklyPlan([salmon, salmon]);
  assert.equal(twoPortions.count, 2);
  assert.deepEqual(twoPortions.totals, {
    calories: salmon.calories * 2,
    protein: salmon.protein * 2,
    carbs: salmon.carbs * 2,
    fat: salmon.fat * 2,
    fiber: salmon.fiber * 2,
  });

  const byName2 = new Map(twoPortions.groceries.map(g => [g.label.toLowerCase(), g]));
  assert.equal(byName2.get('skinless atlantic salmon fillet').quantity, 230);
  assert.equal(byName2.get('skinless atlantic salmon fillet').unit, 'g');
  assert.equal(byName2.get('skinless atlantic salmon fillet').quantityLabel, '230 g');
  assert.equal(byName2.get('skinless atlantic salmon fillet').count, 2);
  assert.equal(byName2.get('low-sodium tamari or soy sauce').quantityLabel, '2 tbsp');
  assert.equal(byName2.get('pure honey').quantityLabel, '3 tsp');
  assert.equal(byName2.get('cooked jasmine rice (pouch or day-old)').quantityLabel, '260 g');

  const onePortion = buildWeeklyPlan([salmon]);
  assert.equal(onePortion.count, 1);
  assert.deepEqual(onePortion.totals, {
    calories: salmon.calories,
    protein: salmon.protein,
    carbs: salmon.carbs,
    fat: salmon.fat,
    fiber: salmon.fiber,
  });

  const byName1 = new Map(onePortion.groceries.map(g => [g.label.toLowerCase(), g]));
  assert.equal(byName1.get('skinless atlantic salmon fillet').quantity, 115);
  assert.equal(byName1.get('skinless atlantic salmon fillet').quantityLabel, '115 g');
  assert.equal(byName1.get('skinless atlantic salmon fillet').count, 1);
  assert.equal(byName1.get('low-sodium tamari or soy sauce').quantityLabel, '1 tbsp');
  assert.equal(byName1.get('pure honey').quantityLabel, '1.5 tsp');
  assert.equal(byName1.get('cooked jasmine rice (pouch or day-old)').quantityLabel, '130 g');
});

test('normalizes tbsp/tsp and clove/cloves without faking incompatible unit conversions', () => {
  const plan = buildWeeklyPlan([
    {
      calories: 400, protein: 30, carbs: 40, fat: 12, fiber: 5,
      ingredients: [
        { name: 'extra-virgin olive oil', quantity: 1, unit: 'tbsp' },
        { name: 'garlic clove, minced', quantity: 1, unit: 'clove' },
        { name: 'plain 2% Greek yogurt', quantity: 2.5, unit: 'tbsp' },
        { name: 'sea salt to taste', quantity: 0, unit: '' },
      ],
    },
    {
      calories: 450, protein: 35, carbs: 42, fat: 15, fiber: 6,
      ingredients: [
        { name: 'Extra-virgin olive oil', quantity: 2.5, unit: 'tsp' },
        { name: 'Garlic clove, minced', quantity: 2, unit: 'cloves' },
        { name: 'plain 2% Greek yogurt', quantity: 30, unit: 'g' },
        { amount: '1 pinch', item: 'black pepper' },
        'fresh herbs',
      ],
    },
  ]);

  const byName = new Map(plan.groceries.map(g => [g.label.toLowerCase(), g]));
  assert.equal(byName.get('extra-virgin olive oil').quantity, 5.5);
  assert.equal(byName.get('extra-virgin olive oil').unit, 'tsp');
  assert.equal(byName.get('extra-virgin olive oil').quantityLabel, '5.5 tsp');
  assert.equal(byName.get('extra-virgin olive oil').count, 2);

  assert.equal(byName.get('garlic clove, minced').quantity, 3);
  assert.equal(byName.get('garlic clove, minced').unit, 'cloves');
  assert.equal(byName.get('garlic clove, minced').quantityLabel, '3 cloves');

  assert.equal(byName.get('plain 2% greek yogurt').quantity, null);
  assert.equal(byName.get('plain 2% greek yogurt').unit, '');
  assert.equal(byName.get('plain 2% greek yogurt').quantityLabel, '2.5 tbsp + 30 g');

  assert.equal(byName.get('1 pinch black pepper').quantityLabel, '');
  assert.equal(byName.get('fresh herbs').quantityLabel, '');
});

test('consolidates shared oil across default 5-day high-protein selection', () => {
  const pool = filterRecipes(recipes, { minProtein: 30, maxCalories: 650, maxMinutes: 30 }).slice(0, 5);
  const plan = buildWeeklyPlan(pool);
  const byName = new Map(plan.groceries.map(g => [g.label.toLowerCase(), g]));
  assert.equal(byName.get('extra-virgin olive oil').quantity, 6);
  assert.equal(byName.get('extra-virgin olive oil').unit, 'tsp');
  assert.equal(byName.get('extra-virgin olive oil').quantityLabel, '6 tsp');
  assert.equal(byName.get('extra-virgin olive oil').count, 3);
  assert.equal(byName.get('toasted sesame oil').quantityLabel, '3 tsp');
  assert.equal(byName.get('toasted sesame oil').count, 2);

  const afterRemove = buildWeeklyPlan(pool.slice(1));
  assert.equal(afterRemove.totals.calories, plan.totals.calories - pool[0].calories);
  assert.equal(afterRemove.totals.protein, plan.totals.protein - pool[0].protein);
  const byNameAfter = new Map(afterRemove.groceries.map(g => [g.label.toLowerCase(), g]));
  assert.equal(byNameAfter.get('toasted sesame oil').quantityLabel, '1.5 tsp');
  assert.equal(byNameAfter.get('toasted sesame oil').count, 1);
});
