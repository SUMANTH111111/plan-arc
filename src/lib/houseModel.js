/**
 * Single source of truth for both 2D SVG floor plan and 3D Three.js view.
 *
 * Coordinate convention (in feet):
 *   x = 0 (West / left)  -> widthFt (East / right)
 *   y = 0 (North / top)  -> lengthFt (South / bottom)
 *
 * Every room, wall, door, window, and stair uses these exact coordinates so
 * 2D and 3D dimensions always match.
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
    case 'stairs':
      return '#F5EEF8';
    default:
      return '#F8FAFC';
  }
}

export function buildHouseModel({
  widthFt = 30,
  lengthFt = 40,
  floors = 1,
  bedrooms = 2,
  parking = 'bike',
  roadSide = 'south',
  northDeg = 0,
  style = DEFAULT_HOUSE_STYLE,
} = {}) {
  const W = Math.max(15, Math.min(200, Math.round(Number(widthFt) || 30)));
  const L = Math.max(15, Math.min(200, Math.round(Number(lengthFt) || 40)));
  const numFloors = Number(floors) === 2 ? 2 : 1;
  const numBedrooms = Math.max(1, Math.min(4, Math.round(Number(bedrooms) || 2)));
  const validRoad = ['north', 'south', 'east', 'west'].includes(roadSide) ? roadSide : 'south';
  const floorHeightFt = 10;

  // Setbacks based on plot size (front on road side gets extra space).
  const minDim = Math.min(W, L);
  const frontSb = minDim <= 22 ? 3 : minDim <= 32 ? 5 : 7;
  const otherSb = minDim <= 22 ? 1.5 : minDim <= 32 ? 2.5 : 3.5;

  const setbacks = {
    north: validRoad === 'north' ? frontSb : otherSb,
    south: validRoad === 'south' ? frontSb : otherSb,
    east: validRoad === 'east' ? frontSb : otherSb,
    west: validRoad === 'west' ? frontSb : otherSb,
  };

  // Buildable footprint rectangle inside setbacks
  const fx = round1(setbacks.west);
  const fy = round1(setbacks.north);
  const fw = round1(Math.max(8, W - setbacks.west - setbacks.east));
  const fl = round1(Math.max(8, L - setbacks.north - setbacks.south));

  const unfitWarnings = [];
  const plotAreaSqFt = W * L;
  const footprintAreaSqFt = round1(fw * fl);

  if (fw < 14 || fl < 18) {
    unfitWarnings.push(
      `Buildable area (${fw}×${fl} ft) is very tight after setbacks. Consider reducing setbacks locally with an architect.`
    );
  }

  // Check parking fit
  let parkingRect = null;
  if (parking === 'car') {
    if (fw >= 10 && setbacks[validRoad] >= 5 && W >= 24 && L >= 35) {
      parkingRect = {
        x: fx,
        y: validRoad === 'north' ? 0.5 : round1(L - Math.max(12, setbacks.south)),
        w: round1(Math.min(10, fw * 0.4)),
        h: round1(Math.min(14, validRoad === 'north' || validRoad === 'south' ? Math.max(10, setbacks[validRoad]) : 12)),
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
      h: round1(Math.max(2.5, setbacks[validRoad] - 0.5)),
      label: 'Bike Parking',
    };
  }

  // Distribute bedrooms across floors
  const groundBeds = numFloors === 2 ? Math.min(1, numBedrooms) : numBedrooms;
  const upperBeds = numFloors === 2 ? Math.max(0, numBedrooms - groundBeds) : 0;

  function layoutFloor(floorIndex, bedCount) {
    const rooms = [];
    const doors = [];
    const windows = [];
    const walls = buildWallsForRect(fx, fy, fw, fl, `f${floorIndex}-ext`, 0.75);

    const hasStairs = numFloors === 2;
    const band1H = round1(fl * 0.42); // Front/top living + kitchen zone
    const band2H = round1(fl - band1H); // Bedroom + bath zone

    // Living & Kitchen split across front band
    const livingW = round1(fw * (hasStairs ? 0.54 : 0.62));
    const stairsW = hasStairs ? round1(fw * 0.18) : 0;
    const kitchenW = round1(fw - livingW - stairsW);

    const living = {
      id: `f${floorIndex}-living`,
      name: floorIndex === 0 ? 'Living & Dining' : 'Family Lounge',
      type: 'living',
      x: fx,
      y: fy,
      w: livingW,
      h: band1H,
      fill: roomFill('living'),
    };
    rooms.push(living);

    // Main entry door on the exterior edge of living room
    doors.push({
      id: `f${floorIndex}-main-door`,
      x: round1(living.x + living.w * 0.45),
      y: living.y,
      w: 3.5,
      orientation: 'h',
      label: floorIndex === 0 ? 'Main' : 'Balcony',
    });

    // Living exterior window
    windows.push({
      id: `f${floorIndex}-win-living`,
      x: fx,
      y: round1(living.y + living.h * 0.45),
      w: 4,
      orientation: 'v',
    });

    if (hasStairs) {
      const stairs = {
        id: `f${floorIndex}-stairs`,
        name: 'Stairs',
        type: 'stairs',
        x: round1(fx + livingW),
        y: fy,
        w: stairsW,
        h: band1H,
        fill: roomFill('stairs'),
      };
      rooms.push(stairs);
    }

    const kitchenX = round1(fx + livingW + stairsW);
    const kitchen = {
      id: `f${floorIndex}-kitchen`,
      name: floorIndex === 0 ? 'Kitchen' : 'Study / Utility',
      type: floorIndex === 0 ? 'kitchen' : 'other',
      x: kitchenX,
      y: fy,
      w: kitchenW,
      h: band1H,
      fill: roomFill(floorIndex === 0 ? 'kitchen' : 'other'),
    };
    rooms.push(kitchen);
    if (floorIndex === 0 && kitchen.w * kitchen.h < 60) {
      unfitWarnings.push(
        `Kitchen area (${round1(kitchen.w * kitchen.h)} sq ft) is below the comfortable 60 sq ft minimum.`
      );
    }
    windows.push({
      id: `f${floorIndex}-win-kitchen`,
      x: round1(fx + fw),
      y: round1(kitchen.y + kitchen.h * 0.45),
      w: 3.5,
      orientation: 'v',
    });

    // Interior divider between front band and rear band
    walls.push({
      id: `f${floorIndex}-div-h`,
      x1: fx,
      y1: round1(fy + band1H),
      x2: round1(fx + fw),
      y2: round1(fy + band1H),
      thickness: 0.4,
    });
    // Vertical dividers in front band
    walls.push({
      id: `f${floorIndex}-div-v1`,
      x1: round1(fx + livingW),
      y1: fy,
      x2: round1(fx + livingW),
      y2: round1(fy + band1H),
      thickness: 0.4,
    });
    if (hasStairs) {
      walls.push({
        id: `f${floorIndex}-div-v2`,
        x1: kitchenX,
        y1: fy,
        x2: kitchenX,
        y2: round1(fy + band1H),
        thickness: 0.4,
      });
    }

    // Rear band: Bathroom + bedrooms
    const bathW = round1(Math.max(4.5, Math.min(7, fw * 0.22)));
    const bathH = round1(Math.min(band2H, 8));
    const rearY = round1(fy + band1H);

    const bath = {
      id: `f${floorIndex}-bath`,
      name: 'Bathroom',
      type: 'bath',
      x: fx,
      y: rearY,
      w: bathW,
      h: band2H,
      fill: roomFill('bath'),
    };
    rooms.push(bath);
    if (bath.w * bathH < 24) {
      unfitWarnings.push(`Bathroom (${bath.w}×${bathH} ft) is too narrow.`);
    }

    walls.push({
      id: `f${floorIndex}-div-bath`,
      x1: round1(fx + bathW),
      y1: rearY,
      x2: round1(fx + bathW),
      y2: round1(rearY + band2H),
      thickness: 0.4,
    });

    const bedsSpaceW = round1(fw - bathW);
    if (bedCount > 0) {
      const cols = bedCount <= 2 ? bedCount : 2;
      const rows = Math.ceil(bedCount / cols);
      const cellW = round1(bedsSpaceW / cols);
      const cellH = round1(band2H / rows);

      for (let i = 0; i < bedCount; i += 1) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const bx = round1(fx + bathW + col * cellW);
        const by = round1(rearY + row * cellH);
        const bed = {
          id: `f${floorIndex}-bed-${i + 1}`,
          name: i === 0 && floorIndex === 0 ? 'Master Bedroom' : `Bedroom ${i + 1}`,
          type: 'bedroom',
          x: bx,
          y: by,
          w: cellW,
          h: cellH,
          fill: roomFill('bedroom'),
        };
        rooms.push(bed);

        const bedArea = round1(bed.w * bed.h);
        if (bedArea < 80) {
          unfitWarnings.push(
            `${bed.name} on Floor ${floorIndex + 1} (${bedArea} sq ft) is smaller than 80 sq ft. Consider adding a floor or reducing bedrooms.`
          );
        }

        // Door to bedroom from front/passage side
        doors.push({
          id: `f${floorIndex}-door-bed-${i + 1}`,
          x: round1(bx + cellW * 0.5),
          y: by,
          w: 3,
          orientation: 'h',
        });

        // Window on outer edge
        windows.push({
          id: `f${floorIndex}-win-bed-${i + 1}`,
          x: round1(bx + cellW * 0.5),
          y: round1(fy + fl),
          w: 3.5,
          orientation: 'h',
        });

        if (col > 0) {
          walls.push({
            id: `f${floorIndex}-bed-v-${i}`,
            x1: bx,
            y1: by,
            x2: bx,
            y2: round1(by + cellH),
            thickness: 0.4,
          });
        }
        if (row > 0) {
          walls.push({
            id: `f${floorIndex}-bed-h-${i}`,
            x1: bx,
            y1: by,
            x2: round1(bx + cellW),
            y2: by,
            thickness: 0.4,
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
      stairs: hasStairs
        ? {
            x: round1(fx + livingW),
            y: fy,
            w: stairsW,
            h: band1H,
          }
        : null,
    };
  }

  const floorModels = [layoutFloor(0, groundBeds)];
  if (numFloors === 2) {
    floorModels.push(layoutFloor(1, upperBeds));
  }

  return {
    plot: {
      widthFt: W,
      lengthFt: L,
      areaSqFt: plotAreaSqFt,
      roadSide: validRoad,
      northDeg: Number(northDeg) || 0,
    },
    setbacks,
    footprint: {
      x: fx,
      y: fy,
      widthFt: fw,
      lengthFt: fl,
      areaSqFt: footprintAreaSqFt,
    },
    totalBuiltUpSqFt: round1(footprintAreaSqFt * numFloors),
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
