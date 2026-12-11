const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const SOFTWARE_NAME = "ConvertBox";
const FEEDBACK_URL = "https://v2.pretty-cute.info/feedback.php";
const RELEASE_API = "https://api.github.com/repos/aki-sho/ConvertBox/releases/latest";
const RELEASE_URL = "https://github.com/aki-sho/ConvertBox/releases/latest";
const SUPPORT_URL = "https://github.com/aki-sho/ConvertBox/issues";
const MESSAGE_LIMIT = 4000;
const REQUEST_LIMIT = 32 * 1024;
const CATEGORIES = {
  bug: [
    "起動・終了時の不具合", "機能・処理の不具合", "画面表示の不具合", "操作時の不具合",
    "動作遅延・フリーズ", "強制終了・クラッシュ", "インストール・アップデート", "その他"
  ],
  feedback: [
    "新機能の追加", "既存機能の改善", "画面デザインの改善", "操作性の改善",
    "処理速度・性能の改善", "対応環境の拡充", "操作マニュアルの改善", "その他"
  ]
};

function getHelpInfo(version) {
  return {
    softwareName: SOFTWARE_NAME,
    version,
    environment: `${os.version()} (${os.release()}; ${os.machine()})`,
    categories: CATEGORIES,
    messageLimit: MESSAGE_LIMIT
  };
}

async function sendFeedback(request, version, fetchRequest = fetch) {
  const { type, category, message: rawMessage } = request ?? {};
  if (typeof type !== "string" || !Object.hasOwn(CATEGORIES, type) || !CATEGORIES[type].includes(category)
    || typeof rawMessage !== "string" || rawMessage.length > MESSAGE_LIMIT) return { status: "invalid" };
  const message = rawMessage.trim();
  if (!message || message.includes("\0")) return { status: "invalid" };

  const { softwareName, environment } = getHelpInfo(version);
  const body = JSON.stringify({ softwareName, type, category, version, environment, message });
  if (Buffer.byteLength(body, "utf8") > REQUEST_LIMIT) return { status: "invalid" };

  try {
    const response = await fetchRequest(FEEDBACK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(15000)
    });
    await response.body?.cancel().catch(() => {});
    if (response.status === 204) return { status: "sent" };
    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After")?.trim();
      return {
        status: "limited",
        retrySeconds: /^[1-9]\d{0,3}$/.test(retryAfter ?? "") ? Number(retryAfter) : null
      };
    }
    if (response.status === 400 || response.status === 413) return { status: "invalid" };
    return { status: "unavailable" };
  } catch {
    return { status: "network" };
  }
}

function parseVersion(version) {
  const match = typeof version === "string" && /^v?(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/.exec(version);
  return match ? match.slice(1).map(Number) : null;
}

async function checkRelease(version, fetchRequest = fetch) {
  try {
    const response = await fetchRequest(RELEASE_API, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": SOFTWARE_NAME },
      redirect: "error",
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      return { status: "unavailable" };
    }
    const release = await response.json();
    const latest = parseVersion(release.tag_name);
    const current = parseVersion(version);
    if (!latest || !current || release.draft || release.prerelease) return { status: "unavailable" };
    const difference = latest.findIndex((part, index) => part !== current[index]);
    return {
      status: (difference >= 0 && latest[difference] > current[difference]) ? "update" : "current",
      version: latest.join(".")
    };
  } catch {
    return { status: "unavailable" };
  }
}

async function readNotices() {
  const files = ["EULA.txt", "THIRD_PARTY_NOTICES.md", "third-party/heic-decode-ISC.txt"];
  const sections = await Promise.all(files.map((file) => fs.readFile(path.join(__dirname, "../..", file), "utf8")));
  return sections.join("\n\n");
}

module.exports = { getHelpInfo, sendFeedback, checkRelease, readNotices, RELEASE_URL, SUPPORT_URL };
