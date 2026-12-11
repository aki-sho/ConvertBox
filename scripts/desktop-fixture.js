const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { version, name } = require("../package.json");

function launchDesktop(directory, args, env) {
  const appDir = path.join(directory, "test-app");
  fs.mkdirSync(appDir);
  fs.writeFileSync(path.join(appDir, "package.json"), JSON.stringify({ name, version, main: "index.js" }));
  fs.writeFileSync(path.join(appDir, "index.js"),
    `require(${JSON.stringify(path.join(__dirname, "fixtures", "desktop-dialogs.js"))});`);
  return spawn(require("electron"), [appDir, ...args], {
    windowsHide: true,
    stdio: ["ignore", "ignore", "pipe"],
    env: { ...env, PORTABLE_EXECUTABLE_DIR: directory }
  });
}

module.exports = { launchDesktop };
