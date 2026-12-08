/**
 * Informational administrative capacity formulas (SRS v2.0).
 * Estimates only — not safety-certified loading or transport calculations.
 */

export function calculateCargoVolume(lengthCm, widthCm, heightCm, quantity) {
  const l = Number(lengthCm);
  const w = Number(widthCm);
  const h = Number(heightCm);
  const q = Number(quantity);

  if (!Number.isFinite(l) || l <= 0 || !Number.isFinite(w) || w <= 0 || !Number.isFinite(h) || h <= 0) {
    return { valid: false, error: 'Length, width, and height must be positive numbers in centimetres.' };
  }
  if (!Number.isInteger(q) || q <= 0) {
    return { valid: false, error: 'Quantity must be a positive whole number.' };
  }

  const packageVolumeM3 = (l * w * h) / 1_000_000;
  const totalVolumeM3 = packageVolumeM3 * q;

  return {
    valid: true,
    packageVolumeM3: Number(packageVolumeM3.toFixed(6)),
    totalVolumeM3: Number(totalVolumeM3.toFixed(4)),
  };
}

export function calculateCapacitySummary(declaredCapacityM3, aggregateVolumeM3, warningThresholdPct = 85) {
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
      warning: 'Declared administrative capacity must be greater than 0 m³.',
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
      warning: 'Aggregate recorded volume cannot be negative or missing.',
    };
  }

  const remainingCapacityM3 = Number((declared - aggregate).toFixed(4));
  const utilizationPct = Number(((aggregate / declared) * 100).toFixed(2));

  let status = 'Normal';
  let warning = null;

  if (utilizationPct > 100) {
    status = 'Exceeded';
    warning = `Aggregate recorded volume (${aggregate.toFixed(2)} m³) exceeds declared capacity (${declared.toFixed(2)} m³).`;
  } else if (utilizationPct >= warningThresholdPct) {
    status = 'High';
    warning = `Informational utilization is at or above ${warningThresholdPct}% of declared capacity.`;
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
