/**
 * Informational administrative capacity calculation utilities.
 * Note: These are administrative estimates only, not safety-certified loading calculations.
 */

export function parsePositiveNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

export function parseNonNegativeInteger(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || !Number.isInteger(num)) return null;
  return num;
}

/**
 * Volume in cm^3: Length * Width * Height
 * Volume in m^3 (dimensions in cm): (Length * Width * Height) / 1,000,000
 */
export function calculatePackageVolumeM3(lengthCm, widthCm, heightCm) {
  const l = parsePositiveNumber(lengthCm);
  const w = parsePositiveNumber(widthCm);
  const h = parsePositiveNumber(heightCm);
  if (l === null || w === null || h === null) {
    return { valid: false, volumeCm3: 0, volumeM3: 0, error: 'Length, width, and height must be positive numbers in cm.' };
  }
  const volumeCm3 = l * w * h;
  const volumeM3 = volumeCm3 / 1_000_000;
  return { valid: true, volumeCm3, volumeM3, error: null };
}

/**
 * Total recorded volume = Volume per package * Quantity
 */
export function calculateTotalRecordedVolumeM3(lengthCm, widthCm, heightCm, quantity) {
  const pkg = calculatePackageVolumeM3(lengthCm, widthCm, heightCm);
  const qty = parsePositiveNumber(quantity);
  if (!pkg.valid) {
    return { valid: false, packageVolumeM3: 0, totalVolumeM3: 0, error: pkg.error };
  }
  if (qty === null || !Number.isInteger(qty)) {
    return { valid: false, packageVolumeM3: pkg.volumeM3, totalVolumeM3: 0, error: 'Quantity must be a positive whole number.' };
  }
  return {
    valid: true,
    packageVolumeM3: pkg.volumeM3,
    totalVolumeM3: pkg.volumeM3 * qty,
    error: null,
  };
}

/**
 * Reported remaining capacity = Declared capacity - Aggregate recorded volume
 * Reported utilization percentage = (Aggregate recorded volume / Declared capacity) * 100
 */
export function calculateCapacitySummary(declaredCapacityM3, aggregateVolumeM3) {
  const declared = Number(declaredCapacityM3);
  const aggregate = Number(aggregateVolumeM3);

  if (!Number.isFinite(declared) || declared <= 0) {
    return {
      valid: false,
      declaredCapacityM3: Number.isFinite(declared) ? declared : 0,
      aggregateVolumeM3: Number.isFinite(aggregate) && aggregate >= 0 ? aggregate : 0,
      remainingCapacityM3: null,
      utilizationPct: null,
      status: 'Invalid',
      warning: 'Declared administrative capacity is missing or zero; utilization cannot be calculated.',
    };
  }

  if (!Number.isFinite(aggregate) || aggregate < 0) {
    return {
      valid: false,
      declaredCapacityM3: declared,
      aggregateVolumeM3: 0,
      remainingCapacityM3: declared,
      utilizationPct: 0,
      status: 'Invalid',
      warning: 'Aggregate recorded volume contains invalid negative or missing values.',
    };
  }

  const remainingCapacityM3 = declared - aggregate;
  const utilizationPct = (aggregate / declared) * 100;

  let status = 'Normal';
  let warning = null;

  if (utilizationPct > 100) {
    status = 'Exceeded';
    warning = `Aggregate recorded volume (${aggregate.toFixed(2)} m³) exceeds declared administrative capacity (${declared.toFixed(2)} m³). Verify cargo or vehicle/branch records.`;
  } else if (utilizationPct >= 85) {
    status = 'High';
    warning = 'Informational utilization is at or above 85% of declared administrative capacity.';
  }

  return {
    valid: true,
    declaredCapacityM3: declared,
    aggregateVolumeM3: aggregate,
    remainingCapacityM3,
    utilizationPct,
    status,
    warning,
  };
}

export function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
