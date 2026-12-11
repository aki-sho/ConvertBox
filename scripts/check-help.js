const assert = require("node:assert/strict");
const { test } = require("node:test");
const version = require("../package.json").version;
const { getHelpInfo, sendFeedback, checkRelease, readNotices } = require("../src/main/help");

const bug = { type: "bug", category: "機能・処理の不具合", message: "\n変換の動作確認\n2行目  " };
const feedback = { type: "feedback", category: "操作性の改善", message: "操作性について" };

test("posts validated fields and application metadata to the shared HTTPS endpoint", async () => {
  for (const report of [bug, feedback]) {
    const result = await sendFeedback({ ...report, softwareName: "other", version: "0", environment: "other", to: "ignored" },
      version, async (url, request) => {
        assert.equal(url, "https://v2.pretty-cute.info/feedback.php");
        assert.equal(request.method, "POST");
        assert.equal(request.headers["Content-Type"], "application/json");
        assert.equal(request.redirect, "error");
        assert.ok(request.signal instanceof AbortSignal);
        assert.deepEqual(JSON.parse(request.body), {
          softwareName: "ConvertBox", type: report.type, category: report.category, version,
          environment: getHelpInfo(version).environment, message: report.message.trim()
        });
        return new Response(null, { status: 204 });
      });
    assert.deepEqual(result, { status: "sent" });
  }
});

test("rejects missing details, other report types and categories, and messages over 4000 UTF-16 units", async () => {
  const invalidReports = [
    null, { ...bug, type: "toString" }, { ...bug, type: {} }, { ...bug, category: "" },
    { ...bug, category: feedback.category }, { ...bug, message: " \r\n　" },
    { ...bug, message: "zero\0byte" }, { ...bug, message: "🎞".repeat(2001) }
  ];
  let requests = 0;
  for (const report of invalidReports) {
    const result = await sendFeedback(report, version, async () => { requests++; });
    assert.deepEqual(result, { status: "invalid" });
  }
  assert.equal(requests, 0);
  const result = await sendFeedback({ ...bug, message: "🎞".repeat(2000) }, version,
    async () => new Response(null, { status: 204 }));
  assert.deepEqual(result, { status: "sent" });
});

test("recognizes only 204 as success and handles rate limiting, request, service and network failures", async () => {
  for (const [code, status] of [[200, "unavailable"], [400, "invalid"], [403, "unavailable"], [405, "unavailable"],
    [413, "invalid"], [415, "unavailable"], [503, "unavailable"]]) {
    assert.deepEqual(await sendFeedback(bug, version, async () => new Response("discard", { status: code })), { status });
  }
  for (const [header, retrySeconds] of [["42", 42], ["invalid", null]]) {
    const result = await sendFeedback(bug, version,
      async () => new Response(null, { status: 429, headers: { "Retry-After": header } }));
    assert.deepEqual(result, { status: "limited", retrySeconds });
  }
  assert.deepEqual(await sendFeedback(bug, version, async () => { throw Error("connection error"); }), { status: "network" });
});

test("checks only the ConvertBox latest release and compares version components numerically", async () => {
  for (const [tag, status] of [["v1.10.0", "update"], ["v1.5.0", "current"], ["v1.4.99", "current"],
    ["v2.0.0-beta.1", "unavailable"]]) {
    const result = await checkRelease("1.5.0", async (url, request) => {
      assert.equal(url, "https://api.github.com/repos/aki-sho/ConvertBox/releases/latest");
      assert.equal(request.redirect, "error");
      return Response.json({ tag_name: tag, draft: false, prerelease: false });
    });
    assert.equal(result.status, status);
  }
  assert.deepEqual(await checkRelease(version, async () => new Response(null, { status: 403 })), { status: "unavailable" });
  assert.match(await readNotices(), /Third-Party Notices[\s\S]*FFmpeg[\s\S]*Electron/);
});
