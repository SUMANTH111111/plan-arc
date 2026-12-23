/**
 * Pure-JS 3D Studio state, collision/setback validator, and action executor.
 * Used identically by the Studio buttons AND Phase 4 Groq prompt actions.
 */

export const STUDIO_ITEM_TEMPLATES = [
  { kind: 'room', label: 'Room', w: 10, d: 10, h: 10, color: '#EEF4FB' },
  { kind: 'door', label: 'Door', w: 3.5, d: 0.6, h: 7, color: '#1B4B8F' },
  { kind: 'window', label: 'Window', w: 4, d: 0.5, h: 4, color: '#38BDF8' },
  { kind: 'stairs', label: 'Stairs', w: 4, d: 10, h: 10, color: '#CBD5E1' },
  { kind: 'parking', label: 'Parking', w: 10, d: 14, h: 0.4, color: '#94A3B8' },
  { kind: 'compound', label: 'Compound Wall', w: 28, d: 0.8, h: 5, color: '#E2E8F0' },
  { kind: 'furniture', label: 'Sofa / Bed', w: 6, d: 3.5, h: 2.5, color: '#D97706' },
];

export const STUDIO_COLORS = [
  { label: 'Warm White', hex: '#F5F2EB' },
  { label: 'Soft Cream', hex: '#EDE3CF' },
  { label: 'Mist Grey', hex: '#D8DDE3' },
  { label: 'Blueprint Blue', hex: '#1B4B8F' },
  { label: 'Sage', hex: '#C8D3C5' },
  { label: 'Terracotta', hex: '#D9A189' },
  { label: 'Wood Amber', hex: '#D97706' },
  { label: 'Slate', hex: '#475569' },
];

export function createInitialStudioState() {
  return {
    plotW: 30,
    plotL: 40,
    setback: 2,
    roofOn: true,
    roofColor: '#475569',
    items: [
      { id: 'r-living', kind: 'room', label: 'Living Room', floor: 0, x: 4, z: 22, w: 14, d: 12, h: 10, rot: 0, color: '#EEF4FB' },
      { id: 'r-bed1', kind: 'room', label: 'Bedroom 1', floor: 0, x: 4, z: 6, w: 12, d: 12, h: 10, rot: 0, color: '#F1F5F9' },
      { id: 'r-kit', kind: 'room', label: 'Kitchen', floor: 0, x: 18, z: 22, w: 8, d: 10, h: 10, rot: 0, color: '#FEF5E7' },
      { id: 'f-sofa', kind: 'furniture', label: 'Sofa', floor: 0, x: 6, z: 26, w: 6, d: 3, h: 2.5, rot: 0, color: '#D97706' },
      { id: 'd-main', kind: 'door', label: 'Main Door', floor: 0, x: 9, z: 34, w: 3.5, d: 0.6, h: 7, rot: 0, color: '#1B4B8F' },
    ],
  };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w - 0.05 && a.x + a.w > b.x + 0.05 && a.z < b.z + b.d - 0.05 && a.z + a.d > b.z + 0.05;
}

/**
 * Validates whether a candidate item fits inside plot setbacks and does not
 * overlap another solid room on the same floor.
 */
export function validateStudioItem(state, item, ignoreId = null) {
  const sb = item.kind === 'compound' || item.kind === 'parking' ? 0 : state.setback;
  if (item.x < sb || item.z < sb || item.x + item.w > state.plotW - sb || item.z + item.d > state.plotL - sb) {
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

/**
 * Applies a single action (used by UI buttons and AI JSON actions).
 * Returns { state, error }.
 */
export function applyStudioAction(state, action) {
  if (!action || typeof action !== 'object') {
    return { state, error: 'Invalid action.' };
  }

  if (action.type === 'toggleRoof') {
    return { state: { ...state, roofOn: typeof action.value === 'boolean' ? action.value : !state.roofOn }, error: null };
  }

  if (action.type === 'setRoofColor' && typeof action.color === 'string') {
    return { state: { ...state, roofColor: action.color }, error: null };
  }

  if (action.type === 'add') {
    const tpl = STUDIO_ITEM_TEMPLATES.find((t) => t.kind === action.kind) || STUDIO_ITEM_TEMPLATES[0];
    const id = `${tpl.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextItem = {
      id,
      kind: tpl.kind,
      label: typeof action.label === 'string' && action.label.trim() ? action.label.trim().slice(0, 32) : tpl.label,
      floor: Number(action.floor) === 1 ? 1 : 0,
      x: Math.round(Number(action.x ?? state.setback + 1)),
      z: Math.round(Number(action.z ?? state.setback + 1)),
      w: Math.max(0.5, Number(action.w ?? tpl.w)),
      d: Math.max(0.5, Number(action.d ?? tpl.d)),
      h: Math.max(0.4, Number(action.h ?? tpl.h)),
      rot: Number(action.rot) || 0,
      color: typeof action.color === 'string' ? action.color : tpl.color,
    };
    const err = validateStudioItem(state, nextItem);
    if (err) return { state, error: err };
    return { state: { ...state, items: [...state.items, nextItem] }, error: null, addedId: id };
  }

  if (action.type === 'delete') {
    const nextItems = state.items.filter((i) => i.id !== action.id && i.label.toLowerCase() !== String(action.label || '').toLowerCase());
    if (nextItems.length === state.items.length) {
      return { state, error: 'Item not found to delete.' };
    }
    return { state: { ...state, items: nextItems }, error: null };
  }

  if (action.type === 'update') {
    const idx = state.items.findIndex(
      (i) => i.id === action.id || (action.label && i.label.toLowerCase() === String(action.label).toLowerCase())
    );
    if (idx === -1) return { state, error: 'Target item not found.' };
    const current = state.items[idx];
    const updated = {
      ...current,
      x: action.x !== undefined ? Number(action.x) : current.x,
      z: action.z !== undefined ? Number(action.z) : current.z,
      w: action.w !== undefined ? Math.max(0.5, Number(action.w)) : current.w,
      d: action.d !== undefined ? Math.max(0.5, Number(action.d)) : current.d,
      rot: action.rot !== undefined ? Number(action.rot) : current.rot,
      floor: action.floor !== undefined ? (Number(action.floor) === 1 ? 1 : 0) : current.floor,
      color: typeof action.color === 'string' ? action.color : current.color,
      label: typeof action.newLabel === 'string' && action.newLabel.trim() ? action.newLabel.trim().slice(0, 32) : current.label,
    };
    const err = validateStudioItem(state, updated, current.id);
    if (err) return { state, error: err };
    const nextItems = [...state.items];
    nextItems[idx] = updated;
    return { state: { ...state, items: nextItems }, error: null };
  }

  return { state, error: 'Unknown action type.' };
}
