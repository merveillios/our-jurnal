import test from "node:test";
import assert from "node:assert/strict";
import { drive, days, resize } from "../app/model.ts";
test("Drive only embeds a trusted file endpoint", () => {
  const id = "1foo_Bar-123";
  assert.equal(
    drive("https://drive.google.com/open?id=" + id),
    "https://drive.google.com/file/d/" + id + "/preview",
  );
  assert.equal(
    drive(
      "https://drive.google.com/file/d/" +
        id +
        "/view?usp=sharing&resourcekey=key",
    ),
    "https://drive.google.com/file/d/" + id + "/preview?resourcekey=key",
  );
  for (const url of [
    "https://drive.google.com.evil.com/file/d/" + id,
    "javascript:alert(1)",
    "https://drive.google.com/drive/folders/" + id,
  ])
    assert.equal(drive(url), "");
});
test("calendar starts Monday and includes leap day", () => {
  assert.equal(days("2024-02")[3], "2024-02-01");
  assert.equal(days("2024-02").filter(Boolean).length, 29);
  assert.equal(days("2026-03").length, 42);
});
test("keep print resolution and aspect ratio", () => {
  assert.deepEqual(resize(4000, 6000), [2000, 3000]);
  assert.deepEqual(resize(960, 720), [960, 720]);
});
