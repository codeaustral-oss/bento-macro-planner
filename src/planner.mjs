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

const UNIT_ALIASES = {
  cloves: 'clove',
};

function normalizeUnit(unit) {
  const raw = String(unit || '').trim().toLowerCase();
  return UNIT_ALIASES[raw] || raw;
}

function roundQty(value) {
  return Number(value.toFixed(3));
}

function formatUnit(unit, qty) {
  if (!unit) return '';
  if (unit === 'clove' && qty > 1) return 'cloves';
  return unit;
}

function mergeUnitTotals(unitTotals) {
  if (!(unitTotals.has('tsp') && unitTotals.has('tbsp'))) {
    return unitTotals;
  }
  const merged = new Map();
  for (const [unit, qty] of unitTotals.entries()) {
    if (unit === 'tbsp') {
      merged.set('tsp', roundQty((merged.get('tsp') || 0) + qty * 3));
    } else {
      merged.set(unit, roundQty((merged.get(unit) || 0) + qty));
    }
  }
  return merged;
}

function parseIngredient(rawIng) {
  if (typeof rawIng === 'string') {
    const label = rawIng.trim();
    return label ? { label, quantity: null, unit: '' } : null;
  }
  if (!rawIng || typeof rawIng !== 'object') return null;
  const hasStructuredQty =
    rawIng.quantity !== undefined &&
    rawIng.quantity !== null &&
    rawIng.quantity !== '' &&
    Number.isFinite(Number(rawIng.quantity)) &&
    Number(rawIng.quantity) > 0;
  if (hasStructuredQty) {
    const label = String(rawIng.name || rawIng.item || '').trim();
    if (!label) return null;
    return {
      label,
      quantity: Number(rawIng.quantity),
      unit: normalizeUnit(rawIng.unit),
    };
  }
  const label = `${rawIng.amount || ''} ${rawIng.item || rawIng.name || ''}`.trim();
  return label ? { label, quantity: null, unit: '' } : null;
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
      const parsed = parseIngredient(rawIng);
      if (!parsed) continue;
      const key = parsed.label.toLowerCase();
      let entry = groceryMap.get(key);
      if (!entry) {
        entry = { label: parsed.label, count: 0, unitTotals: new Map() };
        groceryMap.set(key, entry);
      }
      entry.count += 1;
      if (parsed.quantity !== null) {
        entry.unitTotals.set(
          parsed.unit,
          roundQty((entry.unitTotals.get(parsed.unit) || 0) + parsed.quantity),
        );
      }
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

  const groceries = [...groceryMap.values()]
    .map(({ label, count: itemCount, unitTotals }) => {
      const merged = mergeUnitTotals(unitTotals);
      const parts = [...merged.entries()].map(([rawUnit, rawQty]) => {
        const rounded = roundQty(rawQty);
        const unit = formatUnit(rawUnit, rounded);
        return { quantity: rounded, unit, text: unit ? `${rounded} ${unit}` : `${rounded}` };
      });
      const single = parts.length === 1 ? parts[0] : null;
      return {
        label,
        count: itemCount,
        quantity: single ? single.quantity : null,
        unit: single ? single.unit : '',
        quantityLabel: parts.map(p => p.text).join(' + '),
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));

  return { count, totals, dailyAvg: avg, groceries };
}
