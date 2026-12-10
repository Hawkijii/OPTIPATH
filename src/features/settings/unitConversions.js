const KILOGRAMS_PER_POUND = 0.45359237;
const CENTIMETERS_PER_INCH = 2.54;
const KILOJOULES_PER_KILOCALORIE = 4.184;

function numericValue(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatInteger(value) {
  return Math.round(numericValue(value)).toLocaleString('en-US');
}

function formatDecimal(value) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(numericValue(value));
}

export function energyToDisplay(kcal, unit = 'kcal') {
  return unit === 'kJ' ? numericValue(kcal) * KILOJOULES_PER_KILOCALORIE : numericValue(kcal);
}

export function energyToKcal(value, unit = 'kcal') {
  const kcal = unit === 'kJ' ? numericValue(value) / KILOJOULES_PER_KILOCALORIE : numericValue(value);
  return Number(kcal.toFixed(6));
}

export function formatEnergy(kcal, unit = 'kcal') {
  return `${formatInteger(energyToDisplay(kcal, unit))} ${unit === 'kJ' ? 'kJ' : 'kcal'}`;
}

export function weightToDisplay(kg, unit = 'kg') {
  return unit === 'lb' ? numericValue(kg) / KILOGRAMS_PER_POUND : numericValue(kg);
}

export function weightToKg(value, unit = 'kg') {
  return unit === 'lb' ? numericValue(value) * KILOGRAMS_PER_POUND : numericValue(value);
}

export function formatWeight(kg, unit = 'kg') {
  return `${formatDecimal(weightToDisplay(kg, unit))} ${unit === 'lb' ? 'lb' : 'kg'}`;
}

export function weightToInput(kg, unit = 'kg') {
  if (kg === '' || kg == null) return '';
  return formatDecimal(weightToDisplay(kg, unit));
}

export function heightToDisplay(cm, unit = 'cm') {
  const centimeters = numericValue(cm);
  if (unit !== 'ft/in') return formatDecimal(centimeters);
  const totalInches = Math.round(centimeters / CENTIMETERS_PER_INCH);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet} ft ${inches} in`;
}

export function formatHeight(cm, unit = 'cm') {
  return unit === 'ft/in' ? heightToDisplay(cm, unit) : `${heightToDisplay(cm, unit)} cm`;
}

export function heightToCm(value, unit = 'cm') {
  if (unit !== 'ft/in') {
    const centimeters = Number(value);
    return Number.isFinite(centimeters) ? centimeters : null;
  }
  const match = String(value).match(/^\s*(\d+)\s*(?:ft|')\s*(\d+(?:\.\d+)?)?\s*(?:in|")?\s*$/i);
  if (!match) return null;
  const feet = Number(match[1]);
  const inches = Number(match[2] || 0);
  if (!Number.isFinite(feet) || !Number.isFinite(inches) || inches >= 12) return null;
  return (feet * 12 + inches) * CENTIMETERS_PER_INCH;
}

export function heightToInput(cm, unit = 'cm') {
  if (cm === '' || cm == null) return '';
  return unit === 'ft/in' ? heightToDisplay(cm, unit) : formatDecimal(cm);
}
