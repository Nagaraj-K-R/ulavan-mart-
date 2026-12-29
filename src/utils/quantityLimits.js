const UNIT_ALIASES = {
  kg: 'kg',
  kgs: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  g: 'gram (g)',
  gm: 'gram (g)',
  gms: 'gram (g)',
  gram: 'gram (g)',
  grams: 'gram (g)',
  'gram (g)': 'gram (g)',
  quintal: 'quintal',
  quintals: 'quintal',
  qtl: 'quintal',
  tonne: 'tonne',
  tonnes: 'tonne',
  ton: 'tonne',
  tons: 'tonne',
  mt: 'tonne',
  litre: 'litre',
  litres: 'litre',
  liter: 'litre',
  liters: 'litre',
  l: 'litre',
  ltr: 'litre',
  ltrs: 'litre',
  ml: 'ml',
  millilitre: 'ml',
  millilitres: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  gallon: 'gallon',
  gallons: 'gallon',
  'bag (10kg)': 'bag (10kg)',
  'bag (25kg)': 'bag (25kg)',
  'bag(25kg)': 'bag (25kg)',
  'bag (50kg)': 'bag (50kg)',
  'bag(50kg)': 'bag (50kg)',
  bag: 'bag',
  bags: 'bag',
  sack: 'sack',
  sacks: 'sack',
  piece: 'piece',
  pieces: 'piece',
  pc: 'piece',
  pcs: 'piece',
  dozen: 'dozen',
  dozens: 'dozen',
  doz: 'dozen',
  pack: 'pack',
  packs: 'pack',
  box: 'box',
  boxes: 'box',
  crate: 'crate',
  crates: 'crate',
  bunch: 'bunch',
  bunches: 'bunch',
  bundle: 'bundle',
  bundles: 'bundle',
  bottle: 'bottle',
  bottles: 'bottle',
  jar: 'jar',
  jars: 'jar',
  pouch: 'pouch',
  pouches: 'pouch',
  'tin / can': 'tin / can',
  tin: 'tin / can',
  can: 'tin / can',
  drum: 'drum',
  drums: 'drum',
};

export const normalizeUnitKey = (rawUnit, fallback = 'kg') => {
  const cleaned = String(rawUnit || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!cleaned) return fallback;
  if (cleaned === 'max') return 'max';
  return UNIT_ALIASES[cleaned] || cleaned;
};

export const extractCategoryLimitValue = (category = {}, rawUnit = 'kg') => {
  if (!category || typeof category !== 'object') return null;
  let limits = category.quantityLimits ?? category.quantity_limits;
  if (typeof limits === 'string') {
    try {
      limits = JSON.parse(limits);
    } catch {
      limits = {};
    }
  }
  const u = normalizeUnitKey(rawUnit, 'kg');
  if (limits && typeof limits === 'object' && !Array.isArray(limits)) {
    const unitVal = Number(limits[u]);
    if (Number.isFinite(unitVal) && unitVal > 0) return unitVal;
    const maxVal = Number(limits.max ?? limits.default ?? limits.all);
    if (Number.isFinite(maxVal) && maxVal > 0) return maxVal;
    const kgVal = Number(limits.kg);
    if (Number.isFinite(kgVal) && kgVal > 0) return kgVal;
  }
  const legacyMaxKg = Number(category.maxKg ?? category.max_kg);
  if (Number.isFinite(legacyMaxKg) && legacyMaxKg > 0) return legacyMaxKg;
  return null;
};

export const normalizeQuantityLimits = (rawLimits, fallbackMaxKg) => {
  let parsed = rawLimits;
  if (typeof rawLimits === 'string') {
    try {
      parsed = JSON.parse(rawLimits);
    } catch {
      parsed = {};
    }
  }
  const hasExplicitLimitsObj =
    parsed !== undefined && parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);

  const limits = {};
  let unifiedMax = null;

  if (hasExplicitLimitsObj) {
    for (const [rawKey, rawVal] of Object.entries(parsed)) {
      if (rawKey === 'appliesToAllUnits') continue;
      const num = Number(rawVal);
      if (!Number.isFinite(num) || num <= 0) continue;
      const rounded = Math.round(num * 1000) / 1000;
      if (rawKey === 'max' || rawKey === 'default' || rawKey === 'all') {
        unifiedMax = rounded;
      } else {
        const unit = normalizeUnitKey(rawKey, '');
        if (unit) limits[unit] = rounded;
      }
    }
  }

  const fbNum =
    fallbackMaxKg !== undefined && fallbackMaxKg !== null && Number(fallbackMaxKg) > 0
      ? Math.round(Number(fallbackMaxKg))
      : null;

  const resolvedMax =
    unifiedMax !== null
      ? Math.round(unifiedMax)
      : fbNum !== null
        ? fbNum
        : limits.kg !== undefined
          ? Math.round(limits.kg)
          : null;

  const finalLimits =
    resolvedMax !== null
      ? { max: resolvedMax, appliesToAllUnits: true, ...limits }
      : { ...limits };

  return {
    quantityLimits: finalLimits,
    maxKg: resolvedMax,
  };
};

export const buildQuantityDetailsPayload = (payload = {}, productMoq = null) => {
  const moqObj =
    productMoq && typeof productMoq === 'object' ? productMoq : {};
  const existingDetails =
    payload.quantityDetails && typeof payload.quantityDetails === 'object'
      ? payload.quantityDetails
      : {};

  const detectedProductUnit = moqObj.unit ? normalizeUnitKey(moqObj.unit, '') : '';
  const requestedUnit = normalizeUnitKey(
    payload.requestedUnit ||
      payload.unit ||
      existingDetails?.requested?.unit ||
      existingDetails?.unit ||
      detectedProductUnit ||
      'kg'
  );
  const fromMaxUnit = normalizeUnitKey(
    payload.fromMaxUnit ||
      existingDetails?.fromMax?.unit ||
      requestedUnit
  );

  const requestedVal =
    payload.requestedValue ??
    payload.requestedQty ??
    existingDetails?.requested?.value ??
    payload.requestedKg ??
    (moqObj.quantity !== undefined ? moqObj.quantity : null);
  const fromMaxVal =
    payload.fromMaxValue ??
    existingDetails?.fromMax?.value ??
    payload.fromMaxKg ??
    null;

  const numRequested =
    requestedVal != null && Number.isFinite(Number(requestedVal))
      ? Number(requestedVal)
      : null;
  const numFromMax =
    fromMaxVal != null && Number.isFinite(Number(fromMaxVal)) && Number(fromMaxVal) > 0
      ? Number(fromMaxVal)
      : null;

  return {
    unit: requestedUnit,
    ...(detectedProductUnit ? { productUnit: detectedProductUnit } : {}),
    fromMax:
      numFromMax !== null
        ? { value: numFromMax, unit: fromMaxUnit }
        : null,
    requested:
      numRequested !== null
        ? { value: numRequested, unit: requestedUnit }
        : null,
    ...(moqObj.quantity != null || detectedProductUnit
      ? {
          productMoq: {
            ...(moqObj.quantity != null && Number.isFinite(Number(moqObj.quantity))
              ? { value: Number(moqObj.quantity) }
              : {}),
            unit: detectedProductUnit || requestedUnit,
          },
        }
      : {}),
  };
};
