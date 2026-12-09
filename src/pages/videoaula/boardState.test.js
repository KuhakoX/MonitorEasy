import assert from "node:assert/strict";
import test from "node:test";
import {
  applyBoardOperation,
  createEmptyBoardState,
  mergeBoardSnapshot,
  MAX_IMAGE_BYTES,
  validarArquivoImagem,
} from "./boardState.js";

test("applies and merges shared strokes and notes without duplicates", () => {
  let state = createEmptyBoardState();
  state = applyBoardOperation(state, {
    type: "stroke:add",
    stroke: {
      id: "stroke-1",
      points: [{ x: 10, y: 20 }],
      color: "#123abc",
    },
  });
  state = applyBoardOperation(state, {
    type: "note:upsert",
    note: {
      id: "note-1",
      x: 30,
      y: 40,
      text: "Revisar a questão",
      updatedAt: 1,
    },
  });

  const merged = mergeBoardSnapshot(state, {
    strokes: [{ id: "stroke-1", points: [{ x: 10, y: 20 }], color: "#123abc" }],
    notes: [
      {
        id: "note-1",
        x: 30,
        y: 40,
        text: "Versão antiga",
        updatedAt: 0,
      },
    ],
  });

  assert.equal(merged.strokes.length, 1);
  assert.equal(merged.notes[0].text, "Revisar a questão");
});

test("deletions remain effective when an older snapshot arrives later", () => {
  const stroke = {
    id: "stroke-1",
    points: [{ x: 1, y: 2 }],
    color: "#123abc",
  };
  const withStroke = applyBoardOperation(createEmptyBoardState(), {
    type: "stroke:add",
    stroke,
  });
  const deleted = applyBoardOperation(withStroke, {
    type: "element:delete",
    id: stroke.id,
  });

  const merged = mergeBoardSnapshot(deleted, { strokes: [stroke] });

  assert.deepEqual(merged.strokes, []);
  assert.deepEqual(merged.deletedIds, [stroke.id]);
});

test("ignores malformed board data", () => {
  const state = createEmptyBoardState();
  const unchanged = applyBoardOperation(state, {
    type: "stroke:add",
    stroke: {
      id: "invalid",
      points: [{ x: Infinity, y: 0 }],
      color: "red",
    },
  });

  assert.equal(unchanged, state);
  assert.deepEqual(mergeBoardSnapshot(state, null), state);
});

test("moves notes and edits free text without mutating earlier state", () => {
  const note = {
    id: "note-1",
    x: 10,
    y: 20,
    text: "Nota",
    updatedAt: 1,
  };
  let state = applyBoardOperation(createEmptyBoardState(), {
    type: "note:upsert",
    note,
  });
  state = applyBoardOperation(state, {
    type: "note:move",
    id: note.id,
    x: 80,
    y: 90,
    updatedAt: 2,
  });
  state = applyBoardOperation(state, {
    type: "text:upsert",
    text: {
      id: "text-1",
      x: 100,
      y: 120,
      text: "Texto independente",
      color: "#f3f6fb",
      updatedAt: 1,
    },
  });
  const movedText = applyBoardOperation(state, {
    type: "text:move",
    id: "text-1",
    x: 150,
    y: 170,
    updatedAt: 2,
  });

  assert.deepEqual(state.notes[0], { ...note, x: 80, y: 90, updatedAt: 2 });
  assert.equal(state.texts[0].x, 100);
  assert.equal(movedText.texts[0].x, 150);
});

test("adds, moves, and resizes image metadata and rejects stale updates", () => {
  const image = {
    id: "image-1",
    x: 10,
    y: 20,
    width: 320,
    height: 180,
    mimeType: "image/png",
    size: 1024,
    updatedAt: 1,
  };
  let state = applyBoardOperation(createEmptyBoardState(), {
    type: "image:upsert",
    image,
  });
  state = applyBoardOperation(state, {
    type: "image:move",
    id: image.id,
    x: 40,
    y: 50,
    updatedAt: 2,
  });
  state = applyBoardOperation(state, {
    type: "image:resize",
    id: image.id,
    width: 640,
    height: 360,
    updatedAt: 3,
  });
  const stale = applyBoardOperation(state, {
    type: "image:resize",
    id: image.id,
    width: 100,
    height: 60,
    updatedAt: 2,
  });

  assert.deepEqual(state.images[0], {
    ...image,
    x: 40,
    y: 50,
    width: 640,
    height: 360,
    updatedAt: 3,
  });
  assert.equal(stale.images[0].width, 640);
});

test("validates clipboard image format and the 10 MB limit", () => {
  assert.equal(validarArquivoImagem({ type: "image/png", size: 100 }), "");
  assert.equal(
    validarArquivoImagem({ type: "image/png", size: MAX_IMAGE_BYTES }),
    "",
  );
  assert.match(
    validarArquivoImagem({ type: "image/svg+xml", size: 100 }),
    /Formato de imagem/,
  );
  assert.match(
    validarArquivoImagem({ type: "image/png", size: MAX_IMAGE_BYTES + 1 }),
    /10 MB/,
  );
});

test("rejects image metadata with an unsupported type or oversized payload", () => {
  const state = createEmptyBoardState();
  const baseImage = {
    id: "image-1",
    x: 10,
    y: 20,
    width: 320,
    height: 180,
    mimeType: "image/png",
    size: 100,
    updatedAt: 1,
  };
  const unsupportedType = applyBoardOperation(state, {
    type: "image:upsert",
    image: { ...baseImage, mimeType: "image/svg+xml" },
  });
  const oversized = applyBoardOperation(state, {
    type: "image:upsert",
    image: { ...baseImage, size: MAX_IMAGE_BYTES + 1 },
  });

  assert.deepEqual(unsupportedType.images, []);
  assert.deepEqual(oversized.images, []);
});
