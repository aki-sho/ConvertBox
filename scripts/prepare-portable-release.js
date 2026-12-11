const fs = require("fs");
const path = require("path");

const { version } = require("../package.json");
const distPath = path.resolve(__dirname, "../dist", version);
fs.mkdirSync(distPath, { recursive: true });
console.log(`Release directory prepared: ${distPath}`);
