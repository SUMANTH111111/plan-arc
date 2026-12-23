/**
 * Deterministic plot area, room size, and build-option calculator (works without AI).
 * All measurements are in feet / square feet. Costs are rough planning assumptions in INR.
 */
export const COST_PER_SQFT = {
  basic: 1650,
  standard: 2050,
  premium: 2600,
};

export function calculatePlotPlan({
  widthFt,
  lengthFt,
  floors = 1,
  bedrooms = 2,
  budgetLakhs = 25,
  parking = 'none',
  vastu = 'none',
}) {
  const width = Math.max(15, Math.min(200, Math.round(Number(widthFt) || 0)));
  const length = Math.max(15, Math.min(200, Math.round(Number(lengthFt) || 0)));
  const numFloors = floors === 2 ? 2 : 1;
  const numBedrooms = Math.max(1, Math.min(4, Math.round(Number(bedrooms) || 2)));
  const cleanBudgetLakhs = Math.max(5, Math.min(500, Number(budgetLakhs) || 25));

  const plotAreaSqFt = width * length;
  const parkingSqFt = parking === 'car' ? 180 : parking === 'bike' ? 50 : 0;
  // Reserve ~25% for setbacks, ventilation, and open space.
  const groundBuiltUpSqFt = Math.max(
    250,
    Math.round(plotAreaSqFt * 0.75) - (parking === 'car' ? 60 : 0)
  );
  const openAreaSqFt = Math.max(0, plotAreaSqFt - groundBuiltUpSqFt);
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
    {
      name: `${numBedrooms} Bedroom${numBedrooms > 1 ? 's' : ''}`,
      areaSqFt: eachBedroomSqFt,
      note: `~${eachBedroomSqFt} sq ft each`,
    },
    {
      name: `${bathCount} Bathroom${bathCount > 1 ? 's' : ''}`,
      areaSqFt: Math.round(bathTotalSqFt / bathCount),
      note: bathCount > 1 ? 'each' : '',
    },
    {
      name: numFloors === 2 ? 'Stairs & Passage' : 'Passage & Utility',
      areaSqFt: circulationSqFt,
    },
  ];
  if (parkingSqFt > 0) {
    rooms.push({
      name: parking === 'car' ? 'Car Parking' : 'Two-wheeler Parking',
      areaSqFt: parkingSqFt,
      note: 'included in setback/stilt',
    });
  }

  return {
    widthFt: width,
    lengthFt: length,
    floors: numFloors,
    bedrooms: numBedrooms,
    budgetLakhs: cleanBudgetLakhs,
    parking,
    vastu,
    plotAreaSqFt,
    groundBuiltUpSqFt,
    openAreaSqFt,
    totalBuiltUpSqFt,
    rooms,
  };
}

/**
 * Generates 3 deterministic build options strictly from code calculations.
 */
export function generateBuildOptions(plan) {
  const budgetRupees = plan.budgetLakhs * 100000;
  const vastuNote =
    plan.vastu === 'east'
      ? 'East entrance preferred — place kitchen in SE corner.'
      : plan.vastu === 'north'
        ? 'North entrance preferred — keep NE corner open & bright.'
        : 'Flexible orientation based on road side and daylight.';

  const makeOption = (id, title, builtSqFt, floorsLabel, finishKey, highlight) => {
    const rate = COST_PER_SQFT[finishKey];
    const approxLakhs = Math.round(((builtSqFt * rate) / 100000) * 10) / 10;
    const fitsBudget = builtSqFt * rate <= budgetRupees;
    return {
      id,
      title,
      floorsLabel,
      builtSqFt,
      ratePerSqFt: rate,
      approxLakhs,
      fitsBudget,
      highlight,
      vastuNote,
    };
  };

  return [
    makeOption(
      'opt-compact',
      'Value Single-Floor',
      plan.groundBuiltUpSqFt,
      'Ground floor only',
      'basic',
      'Lowest upfront cost and faster construction. Easy to add a floor later.'
    ),
    makeOption(
      'opt-balanced',
      'Balanced Family Plan',
      plan.totalBuiltUpSqFt,
      `${plan.floors} floor${plan.floors > 1 ? 's' : ''}`,
      'standard',
      'Matches your chosen floor count with standard durable finishes.'
    ),
    makeOption(
      'opt-future',
      'Future-Ready Duplex',
      Math.round(plan.groundBuiltUpSqFt * 1.85),
      'Ground + upper floor',
      'standard',
      'Maximizes living space or rental potential on the same land.'
    ),
  ];
}
