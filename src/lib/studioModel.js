import { buildHouseModel, resolveStyleHex } from './houseModel.js';

/**
 * Pure-JS 3D Studio state, full-house converter, collision/setback validator,
 * and action executor. Used identically by Studio buttons AND AI prompt edits.
 */

export const STUDIO_ITEM_TEMPLATES = [
  { kind: 'room', label: 'Room', w: 10, d: 10, h: 9, color: '#EEF4FB' },
  { kind: 'door', label: 'Door', w: 3.5, d: 0.6, h: 7, color: '#1B4B8F' },
  { kind: 'window', label: 'Window', w: 4, d: 0.5, h: 4, color: '#38BDF8' },
  { kind: 'stairs', label: 'Stairs', w: 4, d: 10, h: 9, color: '#CBD5E1' },
  { kind: 'parking', label: 'Parking', w: 10, d: 14, h: 0.25, color: '#CBD5E1' },
  { kind: 'compound', label: 'Compound Wall', w: 28, d: 0.7, h: 5, color: '#E2E8F0' },
  { kind: 'furniture', subtype: 'sofa', label: 'Sofa', w: 6, d: 2.8, h: 2.6, color: '#C27848' },
  { kind: 'furniture', subtype: 'bed', label: 'Bed', w: 6, d: 6.5, h: 2.4, color: '#64748B' },
  { kind: 'furniture', subtype: 'dining', label: 'Dining Table', w: 5.5, d: 3.5, h: 2.6, color: '#92400E' },
  { kind: 'furniture', subtype: 'counter', label: 'Kitchen Counter', w: 6, d: 2.2, h: 3, color: '#475569' },
  { kind: 'furniture', subtype: 'toilet', label: 'Toilet', w: 1.8, d: 2.4, h: 2.6, color: '#FFFFFF' },
  { kind: 'furniture', subtype: 'bike', label: 'Bike', w: 2.4, d: 6, h: 3.4, color: '#1E293B' },
];

export const STUDIO_COLORS = [
  { label: 'Warm White', hex: '#F5F2EB' },
  { label: 'Soft Cream', hex: '#EDE3CF' },
  { label: 'Living Blue', hex: '#DCE8F7' },
  { label: 'Kitchen Warm', hex: '#FDECD2' },
  { label: 'Bedroom Sage', hex: '#DCE9DC' },
  { label: 'Bath Aqua', hex: '#D6F0EC' },
  { label: 'Terracotta', hex: '#D9A189' },
  { label: 'Slate', hex: '#475569' },
];

const ROOM_COLORS_BY_TYPE = {
  living: '#DCE8F7',
  kitchen: '#FDECD2',
  bedroom: '#DCE9DC',
  bath: '#D6F0EC',
  passage: '#EEF2F6',
  stairs: '#EAE4F5',
  other: '#F1F5F9',
};

function round1(v) {
  return Math.round(Number(v) * 10) / 10;
}

/**
 * Converts a houseModel.js object (single source of truth) into editable 3D Studio items,
 * complete with doors, windows, stairs, parking, and recognizable room furniture.
 */
export function studioStateFromHouseModel(model, roomColors = {}) {
  const items = [];
  const wallColor = resolveStyleHex('wallColor', model.style?.wallColor);
  const roofColor = resolveStyleHex('roofColor', model.style?.roofColor);

  for (const floor of model.floors) {
    const fIdx = floor.index;

    for (const room of floor.rooms) {
      const color =
        roomColors?.[room.type] ||
        ROOM_COLORS_BY_TYPE[room.type] ||
        '#F1F5F9';

      if (room.type === 'stairs') {
        items.push({
          id: room.id,
          kind: 'stairs',
          label: fIdx === 0 ? 'Stairs' : `Stairs (F${fIdx + 1})`,
          floor: fIdx,
          x: room.x,
          z: room.y,
          w: room.w,
          d: room.h,
          h: 9.2,
          rot: 0,
          color: ROOM_COLORS_BY_TYPE.stairs,
        });
        continue;
      }

      items.push({
        id: room.id,
        kind: 'room',
        roomType: room.type,
        label: fIdx === 0 ? room.name : `${room.name} (F${fIdx + 1})`,
        floor: fIdx,
        x: room.x,
        z: room.y,
        w: room.w,
        d: room.h,
        h: 9,
        rot: 0,
        color,
      });

      // Place recognizable starter furniture inside rooms if space allows.
      if (room.type === 'living' && room.w >= 9 && room.h >= 8) {
        items.push({
          id: `${room.id}-sofa`,
          kind: 'furniture',
          subtype: 'sofa',
          label: fIdx === 0 ? 'Sofa' : 'Lounge Sofa',
          floor: fIdx,
          x: round1(room.x + 1.2),
          z: round1(room.y + room.h * 0.45),
          w: Math.min(6, round1(room.w * 0.45)),
          d: 2.6,
          h: 2.6,
          rot: 0,
          color: '#C27848',
        });
        if (room.w >= 11 && room.h >= 9) {
          items.push({
            id: `${room.id}-dining`,
            kind: 'furniture',
            subtype: 'dining',
            label: 'Dining Table',
            floor: fIdx,
            x: round1(room.x + room.w - 6.2),
            z: round1(room.y + 1.4),
            w: 4.8,
            d: 3.2,
            h: 2.6,
            rot: 0,
            color: '#92400E',
          });
        }
      } else if (room.type === 'bedroom' && room.w >= 7 && room.h >= 7) {
        items.push({
          id: `${room.id}-bed`,
          kind: 'furniture',
          subtype: 'bed',
          label: `Bed (${room.name})`,
          floor: fIdx,
          x: round1(room.x + Math.max(0.8, (room.w - 5.2) / 2)),
          z: round1(room.y + 1.2),
          w: Math.min(5.2, round1(room.w - 1.6)),
          d: Math.min(6, round1(room.h - 2.6)),
          h: 2.4,
          rot: 0,
          color: '#64748B',
        });
      } else if (room.type === 'kitchen' && room.w >= 5 && room.h >= 5) {
        items.push({
          id: `${room.id}-counter`,
          kind: 'furniture',
          subtype: 'counter',
          label: 'Kitchen Counter',
          floor: fIdx,
          x: round1(room.x + 0.6),
          z: round1(room.y + 0.6),
          w: Math.min(6, round1(room.w - 1.2)),
          d: 2.1,
          h: 3,
          rot: 0,
          color: '#475569',
        });
      } else if (room.type === 'bath' && room.w >= 3.5 && room.h >= 4) {
        items.push({
          id: `${room.id}-toilet`,
          kind: 'furniture',
          subtype: 'toilet',
          label: 'Toilet',
          floor: fIdx,
          x: round1(room.x + 0.9),
          z: round1(room.y + 0.9),
          w: 1.8,
          d: 2.4,
          h: 2.6,
          rot: 0,
          color: '#FFFFFF',
        });
      }
    }

    // Doors
    for (const d of floor.doors) {
      const isH = d.orientation === 'h';
      const dw = isH ? d.w : 0.7;
      const dd = isH ? 0.7 : d.w;
      items.push({
        id: d.id,
        kind: 'door',
        label: d.label ? `${d.label} Door` : 'Door',
        floor: fIdx,
        x: round1(d.x - dw / 2),
        z: round1(d.y - dd / 2),
        w: dw,
        d: dd,
        h: 7,
        rot: 0,
        color: '#1B4B8F',
      });
    }

    // Windows
    for (const win of floor.windows) {
      const isH = win.orientation === 'h';
      const ww = isH ? win.w : 0.6;
      const wd = isH ? 0.6 : win.w;
      items.push({
        id: win.id,
        kind: 'window',
        label: 'Window',
        floor: fIdx,
        x: round1(win.x - ww / 2),
        z: round1(win.y - wd / 2),
        w: ww,
        d: wd,
        h: 4,
        rot: 0,
        color: '#38BDF8',
      });
    }
  }

  // Parking & bike on Ground Floor
  if (model.parking) {
    items.push({
      id: 'parking-main',
      kind: 'parking',
      label: model.parking.label || 'Parking',
      floor: 0,
      x: model.parking.x,
      z: model.parking.y,
      w: model.parking.w,
      d: model.parking.h,
      h: 0.25,
      rot: 0,
      color: '#CBD5E1',
    });

    if (model.parking.label.toLowerCase().includes('bike')) {
      items.push({
        id: 'parking-bike-1',
        kind: 'furniture',
        subtype: 'bike',
        label: 'Bike',
        floor: 0,
        x: round1(model.parking.x + Math.max(0.5, (model.parking.w - 2.2) / 2)),
        z: round1(model.parking.y + 0.4),
        w: 2.2,
        d: Math.min(5.2, Math.max(2.2, model.parking.h - 0.6)),
        h: 3.2,
        rot: 0,
        color: '#1E293B',
      });
    }
  }

  return {
    plotW: model.plot.widthFt,
    plotL: model.plot.lengthFt,
    setback: Math.min(
      model.setbacks.north,
      model.setbacks.south,
      model.setbacks.east,
      model.setbacks.west
    ),
    roadSide: model.plot.roadSide,
    wallColor,
    roofOn: false, // Roof OFF by default so rooms & furniture are clearly visible!
    roofColor,
    items,
  };
}

export function createInitialStudioState() {
  const model = buildHouseModel({
    widthFt: 30,
    lengthFt: 40,
    floors: 1,
    bedrooms: 2,
    parking: 'bike',
    roadSide: 'south',
    vastu: 'none',
    variant: 'standard',
  });
  return studioStateFromHouseModel(model);
}

/**
 * Full-house AI prompt mode: AI returns only requirements,
 * and houseModel.js lays out valid rooms, doors, windows, stairs & furniture.
 */
export function buildFullHouseFromRequirements(reqs = {}) {
  const widthFt = Math.max(15, Math.min(120, Math.round(Number(reqs.widthFt) || 30)));
  const lengthFt = Math.max(15, Math.min(120, Math.round(Number(reqs.lengthFt) || 40)));
  const floors = Number(reqs.floors) === 2 ? 2 : 1;
  const bedrooms = Math.max(1, Math.min(4, Math.round(Number(reqs.bedrooms) || 2)));
  const parking = ['none', 'bike', 'car'].includes(reqs.parking) ? reqs.parking : 'bike';
  const roadSide = ['north', 'south', 'east', 'west'].includes(reqs.roadSide) ? reqs.roadSide : 'south';
  const vastu = ['none', 'east', 'north'].includes(reqs.vastu) ? reqs.vastu : 'none';
  const variant = ['standard', 'open-living', 'compact-sb', 'future-duplex'].includes(reqs.variant)
    ? reqs.variant
    : 'standard';

  const model = buildHouseModel({
    widthFt,
    lengthFt,
    floors,
    bedrooms,
    parking,
    roadSide,
    vastu,
    variant,
  });

  const nextState = studioStateFromHouseModel(model, reqs.roomColors || {});
  if (typeof reqs.wallColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(reqs.wallColor)) {
    nextState.wallColor = reqs.wallColor;
  }
  if (typeof reqs.roofColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(reqs.roofColor)) {
    nextState.roofColor = reqs.roofColor;
  }

  // Verify every room & stair against strict setback/overlap checks (never weaken checks!).
  const layoutErrors = [];
  for (const item of nextState.items) {
    if (item.kind === 'room' || item.kind === 'stairs') {
      const err = validateStudioItem(nextState, item);
      if (err) layoutErrors.push(err);
    }
  }

  return {
    state: nextState,
    warnings: model.unfitWarnings || [],
    adjustments: model.adjustments || [],
    cannotFit: [...(model.cannotFit || []), ...layoutErrors],
    summary: `${widthFt}×${lengthFt} ft, ${floors} floor(s), ${bedrooms} BHK (${nextState.items.length} items)`,
  };
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w - 0.08 &&
    a.x + a.w > b.x + 0.08 &&
    a.z < b.z + b.d - 0.08 &&
    a.z + a.d > b.z + 0.08
  );
}

export function validateStudioItem(state, item, ignoreId = null) {
  const sb =
    item.kind === 'compound' ||
    item.kind === 'parking' ||
    item.kind === 'door' ||
    item.kind === 'window' ||
    item.kind === 'furniture'
      ? 0
      : state.setback;

  if (
    item.x < sb - 0.05 ||
    item.z < sb - 0.05 ||
    item.x + item.w > state.plotW - sb + 0.05 ||
    item.z + item.d > state.plotL - sb + 0.05
  ) {
    return `"${item.label}" breaks the ${sb} ft setback inside the ${state.plotW}×${state.plotL} ft plot.`;
  }

  if (item.kind === 'room') {
    for (const other of state.items) {
      if (other.id === ignoreId || other.id === item.id) continue;
      if (other.kind !== 'room' || other.floor !== item.floor) continue;
      if (rectsOverlap(item, other)) {
        return `"${item.label}" overlaps with "${other.label}" on Floor ${item.floor + 1}.`;
      }
    }
  }
  return null;
}

const MIN_ROOM_SIZES = {
  living: { w: 6, d: 6 },
  kitchen: { w: 4.5, d: 5 },
  bedroom: { w: 6, d: 6 },
  bath: { w: 3.5, d: 4 },
  passage: { w: 3, d: 3 },
  stairs: { w: 3, d: 5 },
  other: { w: 4, d: 4 },
};

function getMinRoomSize(item) {
  if (item.kind === 'stairs') return MIN_ROOM_SIZES.stairs;
  return MIN_ROOM_SIZES[item.roomType] || MIN_ROOM_SIZES.other;
}

/**
 * Resizes a room by moving a shared wall with its neighbour(s) on the same floor.
 * - Keeps plot setbacks intact (never weakens validateStudioItem).
 * - Never leaves gaps or overlaps.
 * - Keeps every neighbour above its minimum size.
 * - Moves doors, windows, and furniture along with the shifted wall.
 * - Returns { state, error, changed, changes: [{ label, oldW, oldD, newW, newD }] }.
 */
export function resizeRoomWithSharedWall(state, action) {
  const targetLabel = String(action.label || '').toLowerCase();
  const targetIdx = state.items.findIndex(
    (i) =>
      (i.kind === 'room' || i.kind === 'stairs') &&
      (i.id === action.id || (targetLabel && i.label.toLowerCase().includes(targetLabel)))
  );
  if (targetIdx === -1) {
    return { state, error: `Room "${action.label || action.id || 'unknown'}" not found.` };
  }

  const target = state.items[targetIdx];
  const sameFloorSolids = state.items.filter(
    (i) => (i.kind === 'room' || i.kind === 'stairs') && i.floor === target.floor && i.id !== target.id
  );

  // Desired growth: explicit w/d if provided, otherwise ~15% larger width (default factor = 1.15).
  const factor = Number(action.factor) > 0 ? Number(action.factor) : 1.15;
  let desiredGrow = 0;
  if (action.w !== undefined && Number(action.w) !== target.w) {
    desiredGrow = round1(Number(action.w) - target.w);
  } else if (action.d !== undefined && Number(action.d) !== target.d) {
    desiredGrow = round1(Number(action.d) - target.d);
  } else {
    desiredGrow = round1(Math.max(0.5, target.w * (factor - 1)));
  }

  if (Math.abs(desiredGrow) < 0.1) {
    return { state, error: null, changed: false, changes: [] };
  }

  // Helper: check if two items share a full vertical edge (x coordinate matches, z overlaps fully).
  function findVerticalNeighbour(item, side) {
    const edgeX = side === 'west' ? item.x : item.x + item.w;
    return sameFloorSolids.find((other) => {
      const otherEdgeX = side === 'west' ? other.x + other.w : other.x;
      if (Math.abs(otherEdgeX - edgeX) > 0.25) return false;
      const overlapZ = Math.min(item.z + item.d, other.z + other.d) - Math.max(item.z, other.z);
      return overlapZ >= Math.min(item.d, other.d) - 0.5 && other.id !== item.id;
    });
  }

  // Try growing along the X-axis (west or east shared wall).
  // Supports shifting an intermediate stair core into the room beyond it!
  const candidates = [];
  for (const side of ['west', 'east']) {
    const immediate = findVerticalNeighbour(target, side);
    if (!immediate) continue;

    // Never shrink a bathroom below minimum or eat a passage.
    if (immediate.roomType === 'passage') continue;

    // Chain: [immediate] or [stairs, nextRoom] when stairs sits between target and nextRoom.
    const shiftChain = [];
    let donor = immediate;
    if (immediate.kind === 'stairs') {
      const beyond = findVerticalNeighbour(immediate, side);
      if (beyond && beyond.kind === 'room' && beyond.roomType !== 'passage' && beyond.roomType !== 'bath') {
        shiftChain.push(immediate);
        donor = beyond;
      }
    }

    const donorMinW = getMinRoomSize(donor).w;
    const maxShrink = round1(donor.w - donorMinW);
    const targetMinW = getMinRoomSize(target).w;

    if (desiredGrow > 0 && maxShrink >= 0.4) {
      candidates.push({ side, donor, shiftChain, delta: round1(Math.min(desiredGrow, maxShrink)) });
    } else if (desiredGrow < 0 && target.w - targetMinW >= 0.4) {
      const shrink = round1(Math.min(Math.abs(desiredGrow), target.w - targetMinW));
      candidates.push({ side, donor, shiftChain, delta: -shrink });
    }
  }

  if (candidates.length === 0) {
    return {
      state,
      error: `Cannot resize "${target.label}": every adjacent room is already at its minimum width or no shared wall is available inside the ${state.plotW}×${state.plotL} ft setback.`,
    };
  }

  // Prefer donor with the largest spare width (keeps small rooms comfortable).
  candidates.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const chosen = candidates[0];
  const { side, donor, shiftChain, delta } = chosen;
  // Signed shift of the moving wall(s): west side moves left (-delta) when growing; east side moves right (+delta).
  const dir = side === 'west' ? -delta : delta;

  const oldWallXs = [];
  const wallMoveMap = []; // { oldX, newX }
  if (side === 'west') {
    oldWallXs.push(target.x);
    wallMoveMap.push({ oldX: target.x, newX: round1(target.x + dir) });
    for (const mid of shiftChain) {
      wallMoveMap.push({ oldX: mid.x, newX: round1(mid.x + dir) });
    }
  } else {
    oldWallXs.push(round1(target.x + target.w));
    wallMoveMap.push({ oldX: round1(target.x + target.w), newX: round1(target.x + target.w + dir) });
    for (const mid of shiftChain) {
      wallMoveMap.push({ oldX: round1(mid.x + mid.w), newX: round1(mid.x + mid.w + dir) });
    }
  }

  // Build updated items array
  const movedRoomIds = new Set([target.id, donor.id, ...shiftChain.map((m) => m.id)]);
  const nextItems = state.items.map((item) => {
    if (item.id === target.id) {
      return side === 'west'
        ? { ...item, x: round1(item.x + dir), w: round1(item.w + delta) }
        : { ...item, w: round1(item.w + delta) };
    }
    if (shiftChain.some((m) => m.id === item.id)) {
      return { ...item, x: round1(item.x + dir) };
    }
    if (item.id === donor.id) {
      return side === 'west'
        ? { ...item, w: round1(item.w - delta) }
        : { ...item, x: round1(item.x + dir), w: round1(item.w - delta) };
    }
    return item;
  });

  // Move any doors, windows, and furniture along with the shifted walls or clamp inside shrunk donor.
  const updatedDonor = nextItems.find((i) => i.id === donor.id);
  const updatedTarget = nextItems.find((i) => i.id === target.id);

  const finalItems = nextItems.map((item) => {
    if (item.floor !== target.floor || movedRoomIds.has(item.id)) return item;

    if (item.kind === 'door' || item.kind === 'window') {
      const cx = item.x + item.w / 2;
      // Vertical door/window sitting on one of the shifted walls
      for (const m of wallMoveMap) {
        if (Math.abs(cx - m.oldX) < 0.75) {
          return { ...item, x: round1(item.x + dir) };
        }
      }
      // Horizontal door/window opening into the donor or target room: re-center if now near edge.
      if (item.z + item.d >= target.z - 0.8 && item.z <= target.z + target.d + 0.8) {
        if (cx >= donor.x && cx <= donor.x + donor.w) {
          const clampedX = Math.max(updatedDonor.x + 0.2, Math.min(updatedDonor.x + updatedDonor.w - item.w - 0.2, item.x));
          return { ...item, x: round1(clampedX) };
        }
        if (cx >= target.x && cx <= target.x + target.w) {
          const clampedX = Math.max(updatedTarget.x + 0.2, Math.min(updatedTarget.x + updatedTarget.w - item.w - 0.2, item.x));
          return { ...item, x: round1(clampedX) };
        }
      }
      return item;
    }

    if (item.kind === 'furniture') {
      const fcx = item.x + item.w / 2;
      const fcz = item.z + item.d / 2;
      // Inside donor? Keep clamped inside updated donor.
      if (fcx >= donor.x && fcx <= donor.x + donor.w && fcz >= donor.z && fcz <= donor.z + donor.d) {
        const maxW = Math.max(0.5, updatedDonor.w - 0.4);
        const w = Math.min(item.w, maxW);
        const x = Math.max(updatedDonor.x + 0.2, Math.min(updatedDonor.x + updatedDonor.w - w - 0.2, item.x));
        return { ...item, x: round1(x), w: round1(w) };
      }
      // Inside target? Keep cleanly inside updated target.
      if (fcx >= target.x && fcx <= target.x + target.w && fcz >= target.z && fcz <= target.z + target.d) {
        const x = Math.max(updatedTarget.x + 0.2, Math.min(updatedTarget.x + updatedTarget.w - item.w - 0.2, item.x));
        return { ...item, x: round1(x) };
      }
    }

    return item;
  });

  const nextState = { ...state, items: finalItems };

  // Strict setback & overlap validation on every moved room/stair (never weakened!).
  for (const id of movedRoomIds) {
    const moved = finalItems.find((i) => i.id === id);
    if (!moved) continue;
    const err = validateStudioItem(nextState, moved, id);
    if (err) {
      return { state, error: `Cannot resize "${target.label}": ${err}` };
    }
  }

  const changes = [
    {
      label: target.label,
      oldW: target.w,
      oldD: target.d,
      newW: updatedTarget.w,
      newD: updatedTarget.d,
    },
    {
      label: donor.label,
      oldW: donor.w,
      oldD: donor.d,
      newW: updatedDonor.w,
      newD: updatedDonor.d,
    },
  ];
  for (const mid of shiftChain) {
    const um = finalItems.find((i) => i.id === mid.id);
    if (um) {
      changes.push({
        label: `${mid.label} (shifted)`,
        oldW: mid.w,
        oldD: mid.d,
        newW: um.w,
        newD: um.d,
      });
    }
  }

  return { state: nextState, error: null, changed: true, changes };
}

export function applyStudioAction(state, action) {
  if (!action || typeof action !== 'object') {
    return { state, error: 'Invalid action.' };
  }

  if (action.type === 'resizeRoom') {
    return resizeRoomWithSharedWall(state, action);
  }

  if (action.type === 'toggleRoof') {
    const nextVal = typeof action.value === 'boolean' ? action.value : !state.roofOn;
    if (nextVal === state.roofOn) return { state, error: null, changed: false };
    return { state: { ...state, roofOn: nextVal }, error: null, changed: true };
  }

  if (action.type === 'setRoofColor' && typeof action.color === 'string') {
    if (action.color === state.roofColor) return { state, error: null, changed: false };
    return { state: { ...state, roofColor: action.color }, error: null, changed: true };
  }

  if (action.type === 'setWallColor' && typeof action.color === 'string') {
    if (action.color === state.wallColor) return { state, error: null, changed: false };
    return { state: { ...state, wallColor: action.color }, error: null, changed: true };
  }

  if (action.type === 'add') {
    const tpl =
      STUDIO_ITEM_TEMPLATES.find(
        (t) =>
          (action.subtype && t.subtype === action.subtype) ||
          (t.kind === action.kind && !t.subtype)
      ) ||
      STUDIO_ITEM_TEMPLATES.find((t) => t.kind === action.kind) ||
      STUDIO_ITEM_TEMPLATES[0];

    const id = `${tpl.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextItem = {
      id,
      kind: tpl.kind,
      subtype: action.subtype || tpl.subtype || undefined,
      roomType: tpl.kind === 'room' ? action.roomType || 'other' : undefined,
      label:
        typeof action.label === 'string' && action.label.trim()
          ? action.label.trim().slice(0, 32)
          : tpl.label,
      floor: Number(action.floor) === 1 ? 1 : 0,
      x: round1(Number(action.x ?? state.setback + 1)),
      z: round1(Number(action.z ?? state.setback + 1)),
      w: Math.max(0.5, round1(Number(action.w ?? tpl.w))),
      d: Math.max(0.5, round1(Number(action.d ?? tpl.d))),
      h: Math.max(0.25, round1(Number(action.h ?? tpl.h))),
      rot: Number(action.rot) || 0,
      color: typeof action.color === 'string' ? action.color : tpl.color,
    };

    const err = validateStudioItem(state, nextItem);
    if (err) return { state, error: err };
    return { state: { ...state, items: [...state.items, nextItem] }, error: null, changed: true, addedId: id };
  }

  if (action.type === 'delete') {
    const targetLabel = String(action.label || '').toLowerCase();
    const nextItems = state.items.filter(
      (i) => i.id !== action.id && (!targetLabel || i.label.toLowerCase() !== targetLabel)
    );
    if (nextItems.length === state.items.length) {
      return { state, error: `Item "${action.label || action.id || 'unknown'}" not found.` };
    }
    return { state: { ...state, items: nextItems }, error: null, changed: true };
  }

  if (action.type === 'update') {
    const targetLabel = String(action.label || '').toLowerCase();
    const idx = state.items.findIndex(
      (i) => i.id === action.id || (targetLabel && i.label.toLowerCase().includes(targetLabel))
    );
    if (idx === -1) return { state, error: `Target item "${action.label || action.id || 'unknown'}" not found.` };
    const current = state.items[idx];
    const updated = {
      ...current,
      x: action.x !== undefined ? round1(Number(action.x)) : current.x,
      z: action.z !== undefined ? round1(Number(action.z)) : current.z,
      w: action.w !== undefined ? Math.max(0.5, round1(Number(action.w))) : current.w,
      d: action.d !== undefined ? Math.max(0.5, round1(Number(action.d))) : current.d,
      rot: action.rot !== undefined ? Number(action.rot) : current.rot,
      floor: action.floor !== undefined ? (Number(action.floor) === 1 ? 1 : 0) : current.floor,
      color: typeof action.color === 'string' ? action.color : current.color,
      label:
        typeof action.newLabel === 'string' && action.newLabel.trim()
          ? action.newLabel.trim().slice(0, 32)
          : current.label,
    };
    const err = validateStudioItem(state, updated, current.id);
    if (err) return { state, error: err };
    const nextItems = [...state.items];
    nextItems[idx] = updated;
    return { state: { ...state, items: nextItems }, error: null, changed: true };
  }

  return { state, error: `Unknown action type "${action.type}".` };
}
