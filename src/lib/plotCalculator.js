/**
 * Deterministic plot area and room size calculator (works without AI).
 * All measurements are in feet / square feet.
 */
export function calculatePlotPlan({ widthFt, lengthFt, floors = 1, bedrooms = 2 }) {
  const width = Math.max(15, Math.min(200, Math.round(Number(widthFt) || 0)));
  const length = Math.max(15, Math.min(200, Math.round(Number(lengthFt) || 0)));
  const numFloors = floors === 2 ? 2 : 1;
  const numBedrooms = Math.max(1, Math.min(4, Math.round(Number(bedrooms) || 2)));

  const plotAreaSqFt = width * length;
  // Reserve ~25% for setbacks, ventilation, and open space.
  const groundBuiltUpSqFt = Math.round(plotAreaSqFt * 0.75);
  const openAreaSqFt = plotAreaSqFt - groundBuiltUpSqFt;
  const totalBuiltUpSqFt = groundBuiltUpSqFt * numFloors;

  const bathCount = numBedrooms >= 3 ? 2 : 1;
  const kitchenSqFt = Math.round(groundBuiltUpSqFt * 0.12);
  const bathTotalSqFt = bathCount * Math.round(groundBuiltUpSqFt * 0.06);
  const circulationSqFt = Math.round(groundBuiltUpSqFt * (numFloors === 2 ? 0.14 : 0.1));
  const livingSqFt = Math.round(groundBuiltUpSqFt * 0.24);
  const remainingForBedrooms = Math.max(
    60 * numBedrooms,
    groundBuiltUpSqFt - kitchenSqFt - bathTotalSqFt - circulationSqFt - livingSqFt
  );
  const eachBedroomSqFt = Math.round(remainingForBedrooms / numBedrooms);

  const rooms = [
    { name: 'Living & Dining', areaSqFt: livingSqFt },
    { name: 'Kitchen', areaSqFt: kitchenSqFt },
    { name: `${numBedrooms} Bedroom${numBedrooms > 1 ? 's' : ''}`, areaSqFt: eachBedroomSqFt, note: `~${eachBedroomSqFt} sq ft each` },
    { name: `${bathCount} Bathroom${bathCount > 1 ? 's' : ''}`, areaSqFt: Math.round(bathTotalSqFt / bathCount), note: bathCount > 1 ? 'each' : '' },
    { name: numFloors === 2 ? 'Stairs & Passage' : 'Passage & Utility', areaSqFt: circulationSqFt },
  ];

  return {
    widthFt: width,
    lengthFt: length,
    floors: numFloors,
    bedrooms: numBedrooms,
    plotAreaSqFt,
    groundBuiltUpSqFt,
    openAreaSqFt,
    totalBuiltUpSqFt,
    rooms,
  };
}
