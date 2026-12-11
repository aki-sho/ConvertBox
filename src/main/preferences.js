const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { CONVERSION_FORMATS } = require("../shared/formats");
const { normalizeOptions } = require("../shared/conversionOptions");

function normalizePreferences(value = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("保存する設定が不正です");
  const category = typeof value.category === "string" && Object.hasOwn(CONVERSION_FORMATS, value.category) ? value.category : "video";
  const formats = Object.fromEntries(Object.entries(CONVERSION_FORMATS).map(([name, allowed]) => {
    const selected = value.formats?.[name];
    return [name, allowed.includes(selected) ? selected : allowed[0]];
  }));
  return { category, formats, options: normalizeOptions(value.options) };
}

function readPreferences(filePath) {
  try {
    const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const selected = data.outputDirectory;
    // An unavailable network/removable drive should not block application startup.
    const outputDirectory = typeof selected === "string" && path.isAbsolute(selected) ? selected : null;
    return { ...normalizePreferences(data), outputDirectory };
  } catch {
    return { ...normalizePreferences(), outputDirectory: null };
  }
}

function writePreferences(filePath, preferences) {
  const staged = `${filePath}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(staged, JSON.stringify(preferences), { encoding: "utf8", flag: "wx", mode: 0o600 });
    fs.renameSync(staged, filePath);
  } finally {
    fs.rmSync(staged, { force: true });
  }
}

module.exports = { normalizePreferences, readPreferences, writePreferences };
