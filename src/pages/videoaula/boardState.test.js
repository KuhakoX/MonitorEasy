import assert from "node:assert/strict";
import test from "node:test";
import {
  applyBoardOperation,
  createEmptyBoardState,
  mergeBoardSnapshot,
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
