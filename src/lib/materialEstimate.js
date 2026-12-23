/**
 * Deterministic thumb-rule material estimator for Indian RCC residential builds.
 * Clearly marked approximate — always verify exact BOQ with a civil engineer.
 */
export const MATERIAL_ASSUMPTIONS = [
  'Cement: ~0.4 bags (50 kg) per sq ft built-up area',
  'Steel (TMT): ~3.5 kg per sq ft built-up area',
  'Sand: ~1.8 cu ft per sq ft built-up area',
  'Coarse Aggregate (20mm/12mm): ~1.35 cu ft per sq ft',
  'Red Bricks / Blocks: ~8 bricks per sq ft (equivalent walling)',
  'Interior + Exterior Paint: ~0.18 litres per sq ft',
];

export function estimateMaterials(builtUpSqFt) {
  const area = Math.max(100, Math.min(20000, Math.round(Number(builtUpSqFt) || 1000)));
  return {
    area,
    items: [
      { label: 'Cement (50 kg bags)', value: `${Math.round(area * 0.4).toLocaleString('en-IN')} bags` },
      { label: 'TMT Steel', value: `${Math.round(area * 3.5).toLocaleString('en-IN')} kg` },
      { label: 'River / M-Sand', value: `${Math.round(area * 1.8).toLocaleString('en-IN')} cu ft` },
      { label: 'Coarse Aggregate', value: `${Math.round(area * 1.35).toLocaleString('en-IN')} cu ft` },
      { label: 'Bricks (approx.)', value: `${Math.round(area * 8).toLocaleString('en-IN')} nos` },
      { label: 'Paint (approx.)', value: `${Math.round(area * 0.18).toLocaleString('en-IN')} L` },
    ],
  };
}
