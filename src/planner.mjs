// Bento Macro & 5-Day Meal-Prep Planner Engine (MIT)
// Powered by 100 structured 3-compartment bento recipes from https://github.com/codeaustral-oss/bento-macros-100

export function filterRecipes(recipes, { q = '', minProtein = 0, maxCalories = 9999, maxMinutes = 999, collection = '' } = {}) {
  const needle = String(q || '').trim().toLowerCase();
  return recipes.filter(r => {
    const totalMin = (Number(r.prepMinutes) || 0) + (Number(r.cookMinutes) || 0);
    if (Number(r.protein) < Number(minProtein || 0)) return false;
    if (Number(r.calories) > Number(maxCalories || 9999)) return false;
    if (totalMin > Number(maxMinutes || 999)) return false;
    if (collection && r.collection !== collection) return false;
    if (needle) {
      const hay = `${r.title} ${r.cuisine} ${r.collection} ${(r.tags || []).join(' ')} ${(r.ingredients || []).join(' ')}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
}

export function buildWeeklyPlan(selectedRecipes = []) {
  const count = selectedRecipes.length;
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  const groceryMap = new Map();

  for (const r of selectedRecipes) {
    totals.calories += Number(r.calories) || 0;
    totals.protein += Number(r.protein) || 0;
    totals.carbs += Number(r.carbs) || 0;
    totals.fat += Number(r.fat) || 0;
    totals.fiber += Number(r.fiber) || 0;
    for (const rawIng of r.ingredients || []) {
      const label = typeof rawIng === 'string' ? rawIng.trim() : `${rawIng.amount || ''} ${rawIng.item || rawIng.name || ''}`.trim();
      if (!label) continue;
      const key = label.toLowerCase();
      groceryMap.set(key, { label, count: (groceryMap.get(key)?.count || 0) + 1 });
    }
  }

  const avg = count > 0
    ? {
        calories: Math.round(totals.calories / count),
        protein: Math.round(totals.protein / count),
        carbs: Math.round(totals.carbs / count),
        fat: Math.round(totals.fat / count),
        fiber: Math.round(totals.fiber / count),
      }
    : { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

  const groceries = [...groceryMap.values()].sort((a, b) => a.label.localeCompare(b.label));
  return { count, totals, dailyAvg: avg, groceries };
}
