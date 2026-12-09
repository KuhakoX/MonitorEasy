import assert from "node:assert/strict";
import test from "node:test";
import { isVisibleTrackPublication } from "./videoaulaTracks.js";

test("hides a muted camera publication but keeps an active screen share visible", () => {
  const mutedCamera = {
    isMuted: true,
    source: "camera",
    track: { kind: "video" },
  };
  const activeScreenShare = {
    isMuted: false,
    source: "screen_share",
    track: { kind: "video" },
  };

  assert.equal(isVisibleTrackPublication(mutedCamera, "video"), false);
  assert.equal(isVisibleTrackPublication(activeScreenShare, "video"), true);
});

test("omits unmuted publications whose media track is not attached", () => {
  assert.equal(
    isVisibleTrackPublication({ isMuted: false, track: null }, "video"),
    false,
  );
});
