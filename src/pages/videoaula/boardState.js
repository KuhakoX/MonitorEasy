const MAX_STROKES = 500;
const MAX_NOTES = 200;
const MAX_DELETED = 1000;
const MAX_POINTS_PER_STROKE = 180;
const MAX_NOTE_LENGTH = 500;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 20_000;
const IMAGE_MIME_TYPES = new Set([
  "image/avif",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function createEmptyBoardState() {
  return { strokes: [], notes: [], texts: [], images: [], deletedIds: [] };
}

export { IMAGE_MIME_TYPES, MAX_IMAGE_BYTES };

export function validarArquivoImagem(file) {
  if (!file || !IMAGE_MIME_TYPES.has(file.type)) {
    return "Formato de imagem não suportado. Use PNG, JPEG, GIF, WebP ou AVIF.";
  }
  if (!Number.isInteger(file.size) || file.size <= 0) {
    return "A imagem está vazia ou inválida.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Cada imagem pode ter no máximo 10 MB.";
  }
  return "";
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

function isValidText(text) {
  return (
    text &&
    isValidId(text.id) &&
    isFiniteCoordinate(text.x) &&
    isFiniteCoordinate(text.y) &&
    typeof text.text === "string" &&
    text.text.length > 0 &&
    text.text.length <= MAX_NOTE_LENGTH &&
    typeof text.color === "string" &&
    /^#[0-9a-f]{6}$/i.test(text.color) &&
    Number.isFinite(text.updatedAt)
  );
}

function isValidImage(image) {
  return (
    image &&
    isValidId(image.id) &&
    isFiniteCoordinate(image.x) &&
    isFiniteCoordinate(image.y) &&
    Number.isFinite(image.width) &&
    image.width > 0 &&
    image.width <= MAX_IMAGE_DIMENSION &&
    Number.isFinite(image.height) &&
    image.height > 0 &&
    image.height <= MAX_IMAGE_DIMENSION &&
    IMAGE_MIME_TYPES.has(image.mimeType) &&
    Number.isInteger(image.size) &&
    image.size > 0 &&
    image.size <= MAX_IMAGE_BYTES &&
    Number.isFinite(image.updatedAt)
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
    texts: state.texts.filter((text) => !deleted.has(text.id)),
    images: state.images.filter((image) => !deleted.has(image.id)),
  };
}

function updateItemPosition(items, id, operation, isValid) {
  if (
    !isValidId(id) ||
    !isFiniteCoordinate(operation.x) ||
    !isFiniteCoordinate(operation.y) ||
    !Number.isFinite(operation.updatedAt)
  ) {
    return items;
  }

  const index = items.findIndex((item) => item.id === id);
  if (index < 0 || operation.updatedAt < items[index].updatedAt) {
    return items;
  }

  const updated = [...items];
  updated[index] = {
    ...updated[index],
    x: operation.x,
    y: operation.y,
    updatedAt: operation.updatedAt,
  };
  return updated.filter(isValid);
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

  if (operation.type === "note:move") {
    return {
      ...state,
      notes: updateItemPosition(
        state.notes,
        operation.id,
        operation,
        isValidNote,
      ),
    };
  }

  if (operation.type === "text:upsert" && isValidText(operation.text)) {
    return removeDeletedItems({
      ...state,
      texts: mergeItems(state.texts, [operation.text], isValidText).slice(
        -MAX_NOTES,
      ),
    });
  }

  if (operation.type === "text:move") {
    return {
      ...state,
      texts: updateItemPosition(
        state.texts,
        operation.id,
        operation,
        isValidText,
      ),
    };
  }

  if (operation.type === "image:upsert" && isValidImage(operation.image)) {
    return removeDeletedItems({
      ...state,
      images: mergeItems(state.images, [operation.image], isValidImage).slice(
        -MAX_NOTES,
      ),
    });
  }

  if (operation.type === "image:move") {
    return {
      ...state,
      images: updateItemPosition(
        state.images,
        operation.id,
        operation,
        isValidImage,
      ),
    };
  }

  if (
    operation.type === "image:resize" &&
    isValidId(operation.id) &&
    Number.isFinite(operation.width) &&
    operation.width > 0 &&
    operation.width <= MAX_IMAGE_DIMENSION &&
    Number.isFinite(operation.height) &&
    operation.height > 0 &&
    operation.height <= MAX_IMAGE_DIMENSION &&
    Number.isFinite(operation.updatedAt)
  ) {
    return {
      ...state,
      images: state.images.map((image) =>
        image.id === operation.id && operation.updatedAt >= image.updatedAt
          ? {
              ...image,
              width: operation.width,
              height: operation.height,
              updatedAt: operation.updatedAt,
            }
          : image,
      ),
    };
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
    texts: mergeItems(
      state.texts,
      Array.isArray(snapshot.texts) ? snapshot.texts : [],
      isValidText,
    ).slice(-MAX_NOTES),
    images: mergeItems(
      state.images,
      Array.isArray(snapshot.images) ? snapshot.images : [],
      isValidImage,
    ).slice(-MAX_NOTES),
    deletedIds: [...new Set([...state.deletedIds, ...deletedIds])].slice(
      -MAX_DELETED,
    ),
  };

  return removeDeletedItems(merged);
}
