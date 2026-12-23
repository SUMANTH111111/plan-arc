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
  const fw = round1(Math.max(10, W - setbacks.west - setbacks.east));
  const fl = round1(Math.max(12, L - setbacks.north - setbacks.south));

  const unfitWarnings = [];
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

  function layoutFloor(floorIndex, bedCount) {
    const rooms = [];
    const doors = [];
    const windows = [];
    const walls = buildWallsForRect(fx, fy, fw, fl, `f${floorIndex}-ext`, 0.75);

    const hasStairs = effectiveFloors === 2 || variant === 'future-duplex';
    // Living zone fraction varies slightly by layout variant
    const livingShare = variant === 'open-living' ? 0.42 : 0.36;
    const livingH = round1(fl * livingShare);
    const passageH = round1(Math.max(3, Math.min(4, fl * 0.1)));
    const rearH = round1(Math.max(6, fl - livingH - passageH));

    // Front/Living zone spans the road-adjacent side for visual clarity, or top band
    const roadAtBottom = validRoad === 'south';
    const livingY = roadAtBottom ? round1(fy + rearH + passageH) : fy;
    const passageY = roadAtBottom ? round1(fy + rearH) : round1(fy + livingH);
    const rearY = roadAtBottom ? fy : round1(fy + livingH + passageH);

    // Split Living zone into Living + (Stairs?) + Kitchen
    const stairsW = hasStairs ? round1(Math.max(3.5, fw * 0.16)) : 0;
    const kitchenW = round1(Math.max(5.5, fw * 0.28));
    const livingW = round1(Math.max(6, fw - kitchenW - stairsW));

    const living = {
      id: `f${floorIndex}-living`,
      name: floorIndex === 0 ? 'Living & Dining' : 'Family Lounge',
      type: 'living',
      x: fx,
      y: livingY,
      w: livingW,
      h: livingH,
      fill: roomFill('living'),
      access: 'Main Entrance',
    };
    rooms.push(living);

    // MAIN DOOR always faces the road side!
    let mainDoor;
    if (floorIndex === 0) {
      if (validRoad === 'south') {
        mainDoor = { id: `f0-main-door`, x: round1(living.x + living.w * 0.5), y: round1(fy + fl), w: 3.5, orientation: 'h', label: 'Main' };
      } else if (validRoad === 'north') {
        mainDoor = { id: `f0-main-door`, x: round1(living.x + living.w * 0.5), y: fy, w: 3.5, orientation: 'h', label: 'Main' };
      } else if (validRoad === 'west') {
        mainDoor = { id: `f0-main-door`, x: fx, y: round1(living.y + living.h * 0.5), w: 3.5, orientation: 'v', label: 'Main' };
      } else {
        mainDoor = { id: `f0-main-door`, x: round1(fx + fw), y: round1(living.y + living.h * 0.5), w: 3.5, orientation: 'v', label: 'Main' };
      }
    } else {
      mainDoor = { id: `f${floorIndex}-main-door`, x: round1(living.x + living.w * 0.5), y: roadAtBottom ? round1(fy + fl) : fy, w: 3.2, orientation: 'h', label: 'Balcony' };
    }
    doors.push(mainDoor);

    // Window in Living room on exterior wall
    windows.push({
      id: `f${floorIndex}-win-living`,
      x: validRoad === 'west' ? round1(fx + fw) : fx,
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
        h: livingH,
        fill: roomFill('stairs'),
        access: 'From Living',
      });
      walls.push({
        id: `f${floorIndex}-div-stairs`,
        x1: round1(fx + livingW),
        y1: livingY,
        x2: round1(fx + livingW),
        y2: round1(livingY + livingH),
        thickness: 0.35,
      });
    }

    const kitchenX = round1(fx + livingW + stairsW);
    const kitchen = {
      id: `f${floorIndex}-kitchen`,
      name: floorIndex === 0 ? 'Kitchen' : 'Study / Utility',
      type: floorIndex === 0 ? 'kitchen' : 'other',
      x: kitchenX,
      y: livingY,
      w: kitchenW,
      h: livingH,
      fill: roomFill(floorIndex === 0 ? 'kitchen' : 'other'),
      access: 'From Passage',
    };
    rooms.push(kitchen);
    if (floorIndex === 0 && kitchen.w * kitchen.h < 50) {
      unfitWarnings.push(
        `Kitchen (${round1(kitchen.w * kitchen.h)} sq ft) is smaller than 50 sq ft.`
      );
    }

    // Kitchen wall + door opening onto the PASSAGE (never onto a bedroom)
    walls.push({
      id: `f${floorIndex}-div-kit`,
      x1: kitchenX,
      y1: livingY,
      x2: kitchenX,
      y2: round1(livingY + livingH),
      thickness: 0.35,
    });
    doors.push({
      id: `f${floorIndex}-door-kitchen`,
      x: round1(kitchen.x + kitchen.w * 0.5),
      y: roadAtBottom ? livingY : round1(livingY + livingH),
      w: 3,
      orientation: 'h',
      label: 'Kitchen',
    });
    windows.push({
      id: `f${floorIndex}-win-kitchen`,
      x: round1(fx + fw),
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
      { id: `f${floorIndex}-p-top`, x1: fx, y1: passageY, x2: round1(fx + fw), y2: passageY, thickness: 0.35 },
      { id: `f${floorIndex}-p-bot`, x1: fx, y1: round1(passageY + passageH), x2: round1(fx + fw), y2: round1(passageY + passageH), thickness: 0.35 }
    );

    // Opening from Living directly into Passage
    doors.push({
      id: `f${floorIndex}-door-living-passage`,
      x: round1(living.x + living.w * 0.5),
      y: roadAtBottom ? round1(passageY + passageH) : passageY,
      w: 3.5,
      orientation: 'h',
      label: 'Hall',
    });

    // Rear band: Bathroom + Bedrooms (ALL directly along the passage!)
    const bathW = round1(Math.max(4.5, Math.min(7, fw * 0.22)));
    const bath = {
      id: `f${floorIndex}-bath`,
      name: 'Bathroom',
      type: 'bath',
      x: fx,
      y: rearY,
      w: bathW,
      h: rearH,
      fill: roomFill('bath'),
      access: 'From Passage',
    };
    rooms.push(bath);
    walls.push({
      id: `f${floorIndex}-div-bath`,
      x1: round1(fx + bathW),
      y1: rearY,
      x2: round1(fx + bathW),
      y2: round1(rearY + rearH),
      thickness: 0.35,
    });
    // Bathroom ALWAYS has a door opening to the Passage
    doors.push({
      id: `f${floorIndex}-door-bath`,
      x: round1(bath.x + bath.w * 0.5),
      y: roadAtBottom ? round1(rearY + rearH) : rearY,
      w: 2.5,
      orientation: 'h',
      label: 'Bath',
    });

    const bedsSpaceW = round1(fw - bathW);
    if (bedCount > 0) {
      const cellW = round1(bedsSpaceW / bedCount);
      for (let i = 0; i < bedCount; i += 1) {
        const bx = round1(fx + bathW + i * cellW);
        const bed = {
          id: `f${floorIndex}-bed-${i + 1}`,
          name: i === 0 && floorIndex === 0 ? 'Master Bedroom' : `Bedroom ${i + 1}`,
          type: 'bedroom',
          x: bx,
          y: rearY,
          w: cellW,
          h: rearH,
          fill: roomFill('bedroom'),
          access: 'From Passage',
        };
        rooms.push(bed);

        const bedArea = round1(bed.w * bed.h);
        if (bedArea < 80) {
          unfitWarnings.push(
            `${bed.name} on Floor ${floorIndex + 1} (${bedArea} sq ft) is below 80 sq ft. Consider adding a floor or reducing bedrooms.`
          );
        }

        // Every bedroom door opens directly onto the PASSAGE (never through another bedroom/kitchen)
        doors.push({
          id: `f${floorIndex}-door-bed-${i + 1}`,
          x: round1(bx + cellW * 0.5),
          y: roadAtBottom ? round1(rearY + rearH) : rearY,
          w: 3,
          orientation: 'h',
        });

        windows.push({
          id: `f${floorIndex}-win-bed-${i + 1}`,
          x: round1(bx + cellW * 0.5),
          y: roadAtBottom ? fy : round1(fy + fl),
          w: 3.5,
          orientation: 'h',
        });

        if (i > 0) {
          walls.push({
            id: `f${floorIndex}-bed-v-${i}`,
            x1: bx,
            y1: rearY,
            x2: bx,
            y2: round1(rearY + rearH),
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
      stairs: hasStairs ? { x: round1(fx + livingW), y: livingY, w: stairsW, h: livingH } : null,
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
