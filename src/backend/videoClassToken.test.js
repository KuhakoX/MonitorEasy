import assert from "node:assert/strict";
import test from "node:test";
import { AccessToken, TrackSource } from "livekit-server-sdk";

test("serializes allowed video class sources in the LiveKit token", async () => {
  const token = new AccessToken("test-api-key", "test-api-secret", {
    identity: "test-user",
  });
  token.addGrant({
    roomJoin: true,
    room: "test-room",
    canPublish: true,
    canPublishSources: [
      TrackSource.CAMERA,
      TrackSource.MICROPHONE,
      TrackSource.SCREEN_SHARE,
    ],
    canPublishData: true,
    canSubscribe: true,
  });

  const jwt = await token.toJwt();
  const [, encodedPayload] = jwt.split(".");
  const payload = JSON.parse(
    Buffer.from(encodedPayload, "base64url").toString("utf8"),
  );

  assert.deepEqual(payload.video.canPublishSources, [
    "camera",
    "microphone",
    "screen_share",
  ]);
});
