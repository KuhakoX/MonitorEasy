const MAX_STROKES = 500;
const MAX_NOTES = 200;
const MAX_DELETED = 1000;
const MAX_POINTS_PER_STROKE = 180;
const MAX_NOTE_LENGTH = 500;

export function createEmptyBoardState() {
  return { strokes: [], notes: [], deletedIds: [] };
}

function isValidId(id) {
  return typeof id === "string" && id.length > 0 && id.length <= 160;
}

function isFiniteCoordinate(value) {
  return Number.isFinite(value) && Math.abs(value) <= 1_000_000;
}

function isValidStroke(stroke) {
  return (
    stroke &&
    isValidId(stroke.id) &&
    Array.isArray(stroke.points) &&
    stroke.points.length > 0 &&
    stroke.points.length <= MAX_POINTS_PER_STROKE &&
    stroke.points.every(
      (point) =>
        point &&
        isFiniteCoordinate(point.x) &&
        isFiniteCoordinate(point.y),
    ) &&
    typeof stroke.color === "string" &&
    /^#[0-9a-f]{6}$/i.test(stroke.color)
  );
}

function isValidNote(note) {
  return (
    note &&
    isValidId(note.id) &&
    isFiniteCoordinate(note.x) &&
    isFiniteCoordinate(note.y) &&
    typeof note.text === "string" &&
    note.text.length <= MAX_NOTE_LENGTH &&
    Number.isFinite(note.updatedAt)
  );
}

function mergeItems(current, incoming, isValid) {
  const items = new Map(current.map((item) => [item.id, item]));

  for (const item of incoming) {
    if (!isValid(item)) {
      continue;
    }

    const previous = items.get(item.id);
    if (!previous || (item.updatedAt || 0) >= (previous.updatedAt || 0)) {
      items.set(item.id, item);
    }
  }

  return [...items.values()];
}

function removeDeletedItems(state) {
  const deleted = new Set(state.deletedIds);
  return {
    ...state,
    strokes: state.strokes.filter((stroke) => !deleted.has(stroke.id)),
    notes: state.notes.filter((note) => !deleted.has(note.id)),
  };
}

export function applyBoardOperation(state, operation) {
  if (!operation || typeof operation !== "object") {
    return state;
  }

  if (operation.type === "stroke:add" && isValidStroke(operation.stroke)) {
    return removeDeletedItems({
      ...state,
      strokes: mergeItems(state.strokes, [operation.stroke], isValidStroke).slice(
        -MAX_STROKES,
      ),
    });
  }

  if (operation.type === "note:upsert" && isValidNote(operation.note)) {
    return removeDeletedItems({
      ...state,
      notes: mergeItems(state.notes, [operation.note], isValidNote).slice(
        -MAX_NOTES,
      ),
    });
  }

  if (operation.type === "element:delete" && isValidId(operation.id)) {
    return removeDeletedItems({
      ...state,
      deletedIds: [...new Set([...state.deletedIds, operation.id])].slice(
        -MAX_DELETED,
      ),
    });
  }

  return state;
}

export function mergeBoardSnapshot(state, snapshot) {
  if (!snapshot || typeof snapshot !== "object") {
    return state;
  }

  const deletedIds = Array.isArray(snapshot.deletedIds)
    ? snapshot.deletedIds.filter(isValidId).slice(-MAX_DELETED)
    : [];
  const merged = {
    strokes: mergeItems(
      state.strokes,
      Array.isArray(snapshot.strokes) ? snapshot.strokes : [],
      isValidStroke,
    ).slice(-MAX_STROKES),
    notes: mergeItems(
      state.notes,
      Array.isArray(snapshot.notes) ? snapshot.notes : [],
      isValidNote,
    ).slice(-MAX_NOTES),
    deletedIds: [...new Set([...state.deletedIds, ...deletedIds])].slice(
      -MAX_DELETED,
    ),
  };

  return removeDeletedItems(merged);
}
