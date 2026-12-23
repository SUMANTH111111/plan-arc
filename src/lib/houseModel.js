/**
 * Single source of truth for Table, 2D SVG, 3D Three.js, PDF, and 3D Studio.
 *
 * Coordinate convention (feet):
 *   x = 0 (West / left)  -> widthFt (East / right)
 *   y = 0 (North / top)  -> lengthFt (South / bottom)
 *
 * Circulation rules enforced in code:
 * - Main door ALWAYS sits on the exterior wall facing `roadSide`.
 * - Every bedroom, kitchen, and bathroom opens directly from Living or Passage
 *   (never through a kitchen or another bedroom).
 * - Bathroom ALWAYS has a door opening to the passage.
 */

export const STYLE_OPTIONS = {
  wallColor: [
    { id: 'warm-white', label: 'Warm White', hex: '#F5F2EB' },
    { id: 'soft-cream', label: 'Soft Cream', hex: '#EDE3CF' },
    { id: 'mist-grey', label: 'Mist Grey', hex: '#D8DDE3' },
    { id: 'terracotta', label: 'Soft Terracotta', hex: '#D9A189' },
    { id: 'sage', label: 'Sage Tint', hex: '#C8D3C5' },
  ],
  roofType: [
    { id: 'flat', label: 'Flat Slab' },
    { id: 'sloped', label: 'Sloped Gable' },
    { id: 'parapet', label: 'Modern Parapet' },
  ],
  roofColor: [
    { id: 'slate', label: 'Slate Grey', hex: '#475569' },
    { id: 'clay', label: 'Clay Tile', hex: '#9A4A38' },
    { id: 'charcoal', label: 'Charcoal', hex: '#272E38' },
    { id: 'sand', label: 'Sandstone', hex: '#B9A589' },
  ],
  windowStyle: [
    { id: 'modern-slim', label: 'Modern Slim' },
    { id: 'classic-frame', label: 'Classic Framed' },
    { id: 'shaded-louver', label: 'Sun-Shaded' },
  ],
  material: [
    { id: 'plaster', label: 'Smooth Plaster' },
    { id: 'exposed-brick', label: 'Brick Accent' },
    { id: 'stone-cladding', label: 'Stone Base' },
  ],
};

export const DEFAULT_HOUSE_STYLE = {
  wallColor: 'warm-white',
  roofType: 'parapet',
  roofColor: 'slate',
  windowStyle: 'modern-slim',
  material: 'plaster',
};

export const LAYOUT_VARIANTS = [
  { id: 'standard', label: 'Standard Passage', desc: 'Classic hall + central passage for full privacy.' },
  { id: 'open-living', label: 'Open Living', desc: 'Wider living hall with compact passage.' },
  { id: 'compact-sb', label: 'Extra Setback', desc: 'Leaves extra open space around the house for airflow.' },
  { id: 'future-duplex', label: 'Future Duplex', desc: 'Includes stair core ready for an upper floor.' },
];

export const COST_PER_SQFT = {
  basic: 1650,
  standard: 2050,
};

export function resolveStyleHex(category, id) {
  const list = STYLE_OPTIONS[category] || [];
  const found = list.find((item) => item.id === id) || list[0];
  return found?.hex || '#CCCCCC';
}

function round1(val) {
  return Math.round(val * 10) / 10;
}

function buildWallsForRect(x, y, w, h, prefix, thickness = 0.75) {
  return [
    { id: `${prefix}-n`, x1: x, y1: y, x2: x + w, y2: y, thickness },
    { id: `${prefix}-s`, x1: x, y1: y + h, x2: x + w, y2: y + h, thickness },
    { id: `${prefix}-w`, x1: x, y1: y, x2: x, y2: y + h, thickness },
    { id: `${prefix}-e`, x1: x + w, y1: y, x2: x + w, y2: y + h, thickness },
  ];
}

function roomFill(type) {
  switch (type) {
    case 'living':
      return '#EEF4FB';
    case 'kitchen':
      return '#FEF5E7';
    case 'bedroom':
      return '#F1F5F9';
    case 'bath':
      return '#E8F7F5';
    case 'passage':
      return '#F8FAFC';
    case 'stairs':
      return '#F5EEF8';
    default:
      return '#F8FAFC';
  }
}

export function getVastuNote(roadSide, vastuPref = 'none') {
  const facing = roadSide.charAt(0).toUpperCase() + roadSide.slice(1);
  if (vastuPref === 'none') {
    return `${facing}-facing entrance (matches road side). Plan windows for cross-ventilation.`;
  }
  if (vastuPref === roadSide) {
    return vastuPref === 'east'
      ? `Matches your East-facing Vastu preference: main door faces East road; keep NE open and kitchen toward SE.`
      : `Matches your North-facing Vastu preference: main door faces North road; keep NE corner light & open.`;
  }
  return `Road is on the ${facing} side, so the main door faces ${facing} (differs from your ${vastuPref} Vastu preference). Ask an architect about entry orientation.`;
}

export function buildHouseModel({
  widthFt = 30,
  lengthFt = 40,
  floors = 1,
  bedrooms = 2,
  parking = 'bike',
  roadSide = 'south',
  vastu = 'none',
  northDeg = 0,
  budgetLakhs = 25,
  variant = 'standard',
  style = DEFAULT_HOUSE_STYLE,
} = {}) {
  const W = Math.max(15, Math.min(200, Math.round(Number(widthFt) || 30)));
  const L = Math.max(15, Math.min(200, Math.round(Number(lengthFt) || 40)));
  const effectiveFloors = variant === 'future-duplex' ? 2 : Number(floors) === 2 ? 2 : 1;
  const numBedrooms = Math.max(1, Math.min(4, Math.round(Number(bedrooms) || 2)));
  const validRoad = ['north', 'south', 'east', 'west'].includes(roadSide) ? roadSide : 'south';
  const cleanBudgetLakhs = Math.max(5, Math.min(500, Number(budgetLakhs) || 25));
  const floorHeightFt = 10;

  // Setbacks based on plot size & variant
  const minDim = Math.min(W, L);
  const extraSb = variant === 'compact-sb' ? 1.5 : 0;
  const frontSb = (minDim <= 22 ? 3 : minDim <= 32 ? 5 : 7) + extraSb;
  const otherSb = (minDim <= 22 ? 1.5 : minDim <= 32 ? 2.5 : 3.5) + extraSb * 0.5;

  const setbacks = {
    north: round1(validRoad === 'north' ? frontSb : otherSb),
    south: round1(validRoad === 'south' ? frontSb : otherSb),
    east: round1(validRoad === 'east' ? frontSb : otherSb),
    west: round1(validRoad === 'west' ? frontSb : otherSb),
  };

  const fx = round1(setbacks.west);
  const fy = round1(setbacks.north);
  const rightEdge = round1(W - setbacks.east);
  const bottomEdge = round1(L - setbacks.south);
  const fw = round1(Math.max(10, rightEdge - fx));
  const fl = round1(Math.max(12, bottomEdge - fy));

  const unfitWarnings = [];
  const adjustments = [];
  const cannotFit = [];
  const plotAreaSqFt = round1(W * L);
  const footprintAreaSqFt = round1(fw * fl);

  if (fw < 14 || fl < 18) {
    unfitWarnings.push(
      `Buildable area (${fw}×${fl} ft) is tight after setbacks. Verify local setbacks with an architect.`
    );
  }

  let parkingRect = null;
  if (parking === 'car') {
    if (fw >= 10 && W >= 24 && L >= 35 && setbacks[validRoad] >= 5) {
      parkingRect = {
        x: fx,
        y: validRoad === 'north' ? 0.5 : validRoad === 'south' ? round1(L - Math.max(4.5, setbacks.south - 0.5)) : fy,
        w: round1(Math.min(10, fw * 0.42)),
        h: round1(validRoad === 'east' || validRoad === 'west' ? 10 : Math.max(4, setbacks[validRoad] - 1)),
        label: 'Car Parking',
      };
    } else {
      unfitWarnings.push(
        `A full car parking bay (10×14 ft) does not comfortably fit on a ${W}×${L} ft plot with setbacks.`
      );
    }
  } else if (parking === 'bike') {
    parkingRect = {
      x: fx,
      y: validRoad === 'north' ? 0.5 : round1(L - setbacks.south + 0.5),
      w: round1(Math.min(8, fw * 0.35)),
      h: round1(Math.max(2.5, setbacks.south - 1)),
      label: 'Bike Parking',
    };
  }

  const groundBeds = effectiveFloors === 2 ? Math.min(1, numBedrooms) : numBedrooms;
  const upperBeds = effectiveFloors === 2 ? Math.max(0, numBedrooms - groundBeds) : 0;

  // Shared stair width so stairs stay strictly aligned on both floors.
  const hasStairsAll = effectiveFloors === 2 || variant === 'future-duplex';
  const minKitW = 4.5;
  const minLivingW = 6;
  const minStairsW = 3;
  let sharedStairsW = 0;
  if (hasStairsAll) {
    const idealStairs = round1(Math.max(3.5, fw * 0.16));
    const maxStairsForFit = round1(fw - minLivingW - minKitW);
    sharedStairsW = round1(Math.max(minStairsW, Math.min(idealStairs, maxStairsForFit)));
    if (sharedStairsW < idealStairs) {
      adjustments.push(
        `Reduced stairs width from ${idealStairs} ft to ${sharedStairsW} ft to fit Living and Kitchen.`
      );
    }
  }

  function layoutFloor(floorIndex, bedCount) {
    const rooms = [];
    const doors = [];
    const windows = [];
    const walls = buildWallsForRect(fx, fy, fw, fl, `f${floorIndex}-ext`, 0.75);

    const hasStairs = hasStairsAll;
    // Living zone fraction varies slightly by layout variant
    const livingShare = variant === 'open-living' ? 0.42 : 0.36;
    const minLivingH = 6;
    const minPassageH = 3;
    const minRearH = 6;

    let livingH = round1(Math.max(minLivingH, fl * livingShare));
    let passageH = round1(Math.max(minPassageH, Math.min(4, fl * 0.1)));
    let rearH = round1(fl - livingH - passageH);

    // If rear band is too short, shrink living & passage down to minimums first.
    if (rearH < minRearH) {
      const deficit = minRearH - rearH;
      const takeFromLiving = Math.min(deficit, Math.max(0, livingH - minLivingH));
      livingH = round1(livingH - takeFromLiving);
      const takeFromPassage = Math.min(deficit - takeFromLiving, Math.max(0, passageH - minPassageH));
      passageH = round1(passageH - takeFromPassage);
      rearH = round1(fl - livingH - passageH);
      adjustments.push(
        `Floor ${floorIndex + 1}: adjusted Living depth to ${livingH} ft and Passage to ${passageH} ft so rear rooms fit.`
      );
    }

    // Front/Living zone sits against the road side when road is South.
    const roadAtBottom = validRoad === 'south';
    const rearY = roadAtBottom ? fy : round1(fy + livingH + passageH);
    const passageY = roadAtBottom ? round1(fy + rearH) : round1(fy + livingH);
    const livingY = roadAtBottom ? round1(passageY + passageH) : fy;
    // Exact final heights absorb any 0.1 ft rounding so every edge stays inside [fy, fy + fl].
    const actualRearH = roadAtBottom ? round1(passageY - rearY) : round1(bottomEdge - rearY);
    const actualLivingH = roadAtBottom ? round1(bottomEdge - livingY) : livingH;

    // Split Living zone horizontally: Living + (Stairs?) + Kitchen
    const stairsW = hasStairs ? sharedStairsW : 0;
    const idealKitW = round1(Math.max(5.5, fw * 0.28));
    let kitchenW = idealKitW;
    let livingW = round1(fw - kitchenW - stairsW);

    if (livingW < minLivingW) {
      kitchenW = round1(Math.max(minKitW, fw - minLivingW - stairsW));
      livingW = round1(fw - kitchenW - stairsW);
      if (kitchenW < idealKitW) {
        adjustments.push(
          `Floor ${floorIndex + 1}: reduced Kitchen width from ${idealKitW} ft to ${kitchenW} ft to fit all front rooms inside ${fw} ft.`
        );
      }
    }

    if (livingW < 5 || kitchenW < 4 || actualLivingH < 5) {
      cannotFit.push(
        `Floor ${floorIndex + 1}: Living (${livingW}×${actualLivingH} ft) or Kitchen (${kitchenW}×${actualLivingH} ft) cannot fit inside ${fw}×${fl} ft. Try adding a floor or reducing bedrooms.`
      );
    }

    const living = {
      id: `f${floorIndex}-living`,
      name: floorIndex === 0 ? 'Living & Dining' : 'Family Lounge',
      type: 'living',
      x: fx,
      y: livingY,
      w: livingW,
      h: actualLivingH,
      fill: roomFill('living'),
      access: 'Main Entrance',
    };
    rooms.push(living);

    // MAIN DOOR always faces the road side!
    let mainDoor;
    if (floorIndex === 0) {
      if (validRoad === 'south') {
        mainDoor = { id: `f0-main-door`, x: round1(living.x + living.w * 0.5), y: bottomEdge, w: 3.5, orientation: 'h', label: 'Main' };
      } else if (validRoad === 'north') {
        mainDoor = { id: `f0-main-door`, x: round1(living.x + living.w * 0.5), y: fy, w: 3.5, orientation: 'h', label: 'Main' };
      } else if (validRoad === 'west') {
        mainDoor = { id: `f0-main-door`, x: fx, y: round1(living.y + living.h * 0.5), w: 3.5, orientation: 'v', label: 'Main' };
      } else {
        mainDoor = { id: `f0-main-door`, x: rightEdge, y: round1(living.y + living.h * 0.5), w: 3.5, orientation: 'v', label: 'Main' };
      }
    } else {
      mainDoor = { id: `f${floorIndex}-main-door`, x: round1(living.x + living.w * 0.5), y: roadAtBottom ? bottomEdge : fy, w: 3.2, orientation: 'h', label: 'Balcony' };
    }
    doors.push(mainDoor);

    // Window in Living room on exterior wall
    windows.push({
      id: `f${floorIndex}-win-living`,
      x: validRoad === 'west' ? rightEdge : fx,
      y: round1(living.y + living.h * 0.5),
      w: 4,
      orientation: 'v',
    });

    if (hasStairs) {
      rooms.push({
        id: `f${floorIndex}-stairs`,
        name: 'Stairs',
        type: 'stairs',
        x: round1(fx + livingW),
        y: livingY,
        w: stairsW,
        h: actualLivingH,
        fill: roomFill('stairs'),
        access: 'From Living',
      });
      walls.push({
        id: `f${floorIndex}-div-stairs`,
        x1: round1(fx + livingW),
        y1: livingY,
        x2: round1(fx + livingW),
        y2: round1(livingY + actualLivingH),
        thickness: 0.35,
      });
    }

    const kitchenX = round1(fx + livingW + stairsW);
    // Absorb any rounding drift so Kitchen right edge === rightEdge exactly.
    const actualKitchenW = round1(rightEdge - kitchenX);
    const kitchen = {
      id: `f${floorIndex}-kitchen`,
      name: floorIndex === 0 ? 'Kitchen' : 'Study / Utility',
      type: floorIndex === 0 ? 'kitchen' : 'other',
      x: kitchenX,
      y: livingY,
      w: actualKitchenW,
      h: actualLivingH,
      fill: roomFill(floorIndex === 0 ? 'kitchen' : 'other'),
      access: 'From Passage',
    };
    rooms.push(kitchen);
    if (floorIndex === 0 && kitchen.w * kitchen.h < 45) {
      unfitWarnings.push(
        `Kitchen (${round1(kitchen.w * kitchen.h)} sq ft) is very compact (below 45 sq ft).`
      );
    }

    // Kitchen wall + door opening onto the PASSAGE (never onto a bedroom)
    walls.push({
      id: `f${floorIndex}-div-kit`,
      x1: kitchenX,
      y1: livingY,
      x2: kitchenX,
      y2: round1(livingY + actualLivingH),
      thickness: 0.35,
    });
    doors.push({
      id: `f${floorIndex}-door-kitchen`,
      x: round1(kitchen.x + kitchen.w * 0.5),
      y: roadAtBottom ? livingY : round1(livingY + actualLivingH),
      w: Math.min(3, round1(kitchen.w * 0.65)),
      orientation: 'h',
      label: 'Kitchen',
    });
    windows.push({
      id: `f${floorIndex}-win-kitchen`,
      x: rightEdge,
      y: round1(kitchen.y + kitchen.h * 0.5),
      w: 3.5,
      orientation: 'v',
    });

    // Central PASSAGE connecting Living, Kitchen, Bathroom & ALL Bedrooms
    const passage = {
      id: `f${floorIndex}-passage`,
      name: 'Passage',
      type: 'passage',
      x: fx,
      y: passageY,
      w: fw,
      h: passageH,
      fill: roomFill('passage'),
      access: 'From Living',
    };
    rooms.push(passage);

    // Horizontal walls along passage borders
    walls.push(
      { id: `f${floorIndex}-p-top`, x1: fx, y1: passageY, x2: rightEdge, y2: passageY, thickness: 0.35 },
      { id: `f${floorIndex}-p-bot`, x1: fx, y1: round1(passageY + passageH), x2: rightEdge, y2: round1(passageY + passageH), thickness: 0.35 }
    );

    // Opening from Living directly into Passage
    doors.push({
      id: `f${floorIndex}-door-living-passage`,
      x: round1(living.x + living.w * 0.5),
      y: roadAtBottom ? round1(passageY + passageH) : passageY,
      w: Math.min(3.5, round1(living.w * 0.55)),
      orientation: 'h',
      label: 'Hall',
    });

    // Rear band: Bathroom + Bedrooms (ALL directly along the passage!)
    const idealBathW = round1(Math.max(4.5, Math.min(7, fw * 0.22)));
    const minBedW = 6;
    let bathW = idealBathW;
    if (bedCount > 0 && fw - bathW < bedCount * minBedW) {
      bathW = round1(Math.max(3.5, fw - bedCount * minBedW));
      if (bathW < idealBathW) {
        adjustments.push(
          `Floor ${floorIndex + 1}: reduced Bathroom width from ${idealBathW} ft to ${bathW} ft so all ${bedCount} bedroom(s) fit.`
        );
      }
    }

    const bath = {
      id: `f${floorIndex}-bath`,
      name: 'Bathroom',
      type: 'bath',
      x: fx,
      y: rearY,
      w: bathW,
      h: actualRearH,
      fill: roomFill('bath'),
      access: 'From Passage',
    };
    rooms.push(bath);
    walls.push({
      id: `f${floorIndex}-div-bath`,
      x1: round1(fx + bathW),
      y1: rearY,
      x2: round1(fx + bathW),
      y2: round1(rearY + actualRearH),
      thickness: 0.35,
    });
    // Bathroom ALWAYS has a door opening to the Passage
    doors.push({
      id: `f${floorIndex}-door-bath`,
      x: round1(bath.x + bath.w * 0.5),
      y: roadAtBottom ? round1(rearY + actualRearH) : rearY,
      w: Math.min(2.5, round1(bath.w * 0.6)),
      orientation: 'h',
      label: 'Bath',
    });

    const bedsStartX = round1(fx + bathW);
    const bedsSpaceW = round1(rightEdge - bedsStartX);
    if (bedCount > 0) {
      const cellW = round1(bedsSpaceW / bedCount);
      for (let i = 0; i < bedCount; i += 1) {
        const bx = round1(bedsStartX + i * cellW);
        // Last bedroom absorbs any 0.1 ft rounding so right edge === rightEdge exactly!
        const bw = i === bedCount - 1 ? round1(rightEdge - bx) : cellW;
        const bed = {
          id: `f${floorIndex}-bed-${i + 1}`,
          name: i === 0 && floorIndex === 0 ? 'Master Bedroom' : `Bedroom ${i + 1}`,
          type: 'bedroom',
          x: bx,
          y: rearY,
          w: bw,
          h: actualRearH,
          fill: roomFill('bedroom'),
          access: 'From Passage',
        };
        rooms.push(bed);

        const bedArea = round1(bed.w * bed.h);
        if (bed.w < 5.5) {
          cannotFit.push(
            `${bed.name} on Floor ${floorIndex + 1} is only ${bed.w} ft wide. Add another floor or reduce bedrooms.`
          );
        } else if (bedArea < 80) {
          unfitWarnings.push(
            `${bed.name} on Floor ${floorIndex + 1} (${bedArea} sq ft) is below 80 sq ft. Consider adding a floor or reducing bedrooms.`
          );
        }

        // Every bedroom door opens directly onto the PASSAGE (never through another bedroom/kitchen)
        doors.push({
          id: `f${floorIndex}-door-bed-${i + 1}`,
          x: round1(bx + bw * 0.5),
          y: roadAtBottom ? round1(rearY + actualRearH) : rearY,
          w: Math.min(3, round1(bw * 0.55)),
          orientation: 'h',
        });

        windows.push({
          id: `f${floorIndex}-win-bed-${i + 1}`,
          x: round1(bx + bw * 0.5),
          y: roadAtBottom ? fy : bottomEdge,
          w: Math.min(3.5, round1(bw * 0.55)),
          orientation: 'h',
        });

        if (i > 0) {
          walls.push({
            id: `f${floorIndex}-bed-v-${i}`,
            x1: bx,
            y1: rearY,
            x2: bx,
            y2: round1(rearY + actualRearH),
            thickness: 0.35,
          });
        }
      }
    }

    return {
      index: floorIndex,
      label: floorIndex === 0 ? 'Ground Floor' : 'First Floor',
      elevationFt: floorIndex * floorHeightFt,
      heightFt: floorHeightFt,
      rooms,
      walls,
      doors,
      windows,
      stairs: hasStairs ? { x: round1(fx + livingW), y: livingY, w: stairsW, h: actualLivingH } : null,
    };
  }

  const floorModels = [layoutFloor(0, groundBeds)];
  if (effectiveFloors === 2) {
    floorModels.push(layoutFloor(1, upperBeds));
  }

  const totalBuiltUpSqFt = round1(footprintAreaSqFt * effectiveFloors);
  const openAreaSqFt = round1(Math.max(0, plotAreaSqFt - footprintAreaSqFt));
  const rate = variant === 'compact-sb' ? COST_PER_SQFT.basic : COST_PER_SQFT.standard;
  const approxLakhs = round1((totalBuiltUpSqFt * rate) / 100000);

  return {
    variant,
    plot: {
      widthFt: W,
      lengthFt: L,
      areaSqFt: plotAreaSqFt,
      roadSide: validRoad,
      northDeg: Number(northDeg) || 0,
    },
    budgetLakhs: cleanBudgetLakhs,
    approxLakhs,
    fitsBudget: totalBuiltUpSqFt * rate <= cleanBudgetLakhs * 100000,
    vastuNote: getVastuNote(validRoad, vastu),
    setbacks,
    footprint: {
      x: fx,
      y: fy,
      widthFt: fw,
      lengthFt: fl,
      areaSqFt: footprintAreaSqFt,
    },
    openAreaSqFt,
    totalBuiltUpSqFt,
    floorHeightFt,
    parking: parkingRect,
    floors: floorModels,
    unfitWarnings: [...new Set(unfitWarnings)],
    adjustments: [...new Set(adjustments)],
    cannotFit: [...new Set(cannotFit)],
    style: {
      ...DEFAULT_HOUSE_STYLE,
      ...(style || {}),
    },
  };
}

/**
 * Exact table rows derived directly from houseModel so Table, 2D, 3D, and PDF
 * always show identical measurements (fixes the old "216 sq ft each" mismatch).
 */
export function summarizeHouseModel(model) {
  const rows = [];
  for (const floor of model.floors) {
    for (const room of floor.rooms) {
      const area = round1(room.w * room.h);
      rows.push({
        key: room.id,
        floorLabel: floor.label,
        name: room.name,
        dimensions: `${room.w}×${room.h} ft`,
        areaSqFt: area,
        access: room.access || '',
      });
    }
  }
  return {
    plotAreaSqFt: model.plot.areaSqFt,
    groundBuiltUpSqFt: model.footprint.areaSqFt,
    openAreaSqFt: model.openAreaSqFt,
    totalBuiltUpSqFt: model.totalBuiltUpSqFt,
    rows,
  };
}
