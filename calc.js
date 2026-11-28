export const WATER_TABLE = Object.freeze({
  strong: Object.freeze({1: 365, 2: 300, 3: 250, 4: 225}),
  standard: Object.freeze({1: 510, 2: 450, 3: 390, 4: 340})
});

export function recipe(mass, gypsum, percent) {
  const waterPerKg = WATER_TABLE[gypsum]?.[percent];
  if (!Number.isFinite(mass) || mass < 0 || waterPerKg === undefined) throw new RangeError('Недопустимые параметры расчёта');
  return { gypsum: mass, additive: mass * percent / 100, water: mass * waterPerKg / 1000, pigment: mass * 0.05, waterPerKg };
}

export function massFromMixingWater(water, gypsum, percent) {
  const waterPerKg = WATER_TABLE[gypsum]?.[percent];
  if (!Number.isFinite(water) || water < 0 || waterPerKg === undefined) throw new RangeError('Недопустимые параметры расчёта');
  return water * 1000 / waterPerKg;
}

export function massFromMoldVolume(volume, factor, reservePercent = 0) {
  if (![volume, factor, reservePercent].every(Number.isFinite) || volume < 0 || factor <= 0 || reservePercent < 0 || reservePercent > 100) throw new RangeError('Недопустимые параметры расчёта');
  return volume * factor * (1 + reservePercent / 100);
}

export function splitRecipe(mass, gypsum, percent, colors) {
  if (!Array.isArray(colors) || colors.length === 0 || colors.some(c => !Number.isFinite(c.share) || c.share < 0)) throw new RangeError('Недопустимые доли цветов');
  const shareTotal = colors.reduce((sum, c) => sum + c.share, 0);
  if (Math.abs(shareTotal - 100) > 0.000001) throw new RangeError('Сумма долей должна быть 100%');
  return colors.map(c => recipe(mass * c.share / 100, gypsum, percent));
}

export function rebalanceShares(shares, changedIndex, nextShare) {
  if (!Array.isArray(shares) || shares.length < 2 || shares.some(share => !Number.isFinite(share) || share < 0) || !Number.isInteger(changedIndex) || changedIndex < 0 || changedIndex >= shares.length || !Number.isFinite(nextShare) || nextShare < 0 || nextShare > 100) throw new RangeError('Недопустимые доли цветов');
  const remaining = 100 - nextShare;
  const otherTotal = shares.reduce((sum, share, index) => index === changedIndex ? sum : sum + share, 0);
  const lastOtherIndex = changedIndex === shares.length - 1 ? shares.length - 2 : shares.length - 1;
  let allocated = 0;
  return shares.map((share, index) => {
    if (index === changedIndex) return nextShare;
    if (index === lastOtherIndex) return Number((remaining - allocated).toFixed(4));
    const next = Number((remaining * (otherTotal === 0 ? 1 / (shares.length - 1) : share / otherTotal)).toFixed(4));
    allocated += next;
    return next;
  });
}
