const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const { normalizePreferences, readPreferences, writePreferences } = require("../src/main/preferences");

test("settings persist, can replace the saved snapshot, and recover from damaged files", (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "convertbox-preferences-test-"));
  const file = path.join(folder, "preferences.json");
  t.after(() => {
    fs.rmSync(file, { force: true });
    fs.rmdirSync(folder);
  });
  assert.equal(readPreferences(file).category, "video");
  const values = {
    ...normalizePreferences({
      category: "image",
      formats: { image: "WebP", audio: "WAV" },
      options: { preset: "compact", image: { width: 800, rotation: 90, autoOrient: false } }
    }),
    outputDirectory: path.join(folder, "removable-drive")
  };
  writePreferences(file, values);
  assert.deepEqual(readPreferences(file), values);
  writePreferences(file, { ...values, outputDirectory: null });
  assert.equal(readPreferences(file).outputDirectory, null);
  assert.deepEqual(fs.readdirSync(folder), ["preferences.json"]);
  fs.writeFileSync(file, "{broken", "utf8");
  assert.deepEqual(readPreferences(file), { ...normalizePreferences(), outputDirectory: null });
});

test("an installed Store app stores data outside its read-only application directory", () => {
  const source = path.resolve(__dirname, "../src/main/portablePaths.js");
  const appData = path.join(os.tmpdir(), "user-app-data");
  const resources = path.resolve("packaged-resources");
  const testModule = { exports: {} };
  vm.runInNewContext(fs.readFileSync(source, "utf8"), {
    require: (name) => name === "electron" ? { app: {
      isPackaged: true, getPath: (key) => { assert.equal(key, "appData"); return appData; }
    } } : require(name),
    process: { windowsStore: true, env: {}, resourcesPath: resources },
    module: testModule,
    __dirname: path.dirname(source)
  });
  assert.equal(testModule.exports.getPortableDataPaths().settings,
    path.join(appData, "ConvertBox", "ConvertBox-PortableData", "settings"));
  assert.equal(testModule.exports.getBundledRuntimePath(), path.join(resources, "portable", "bin"));
});
