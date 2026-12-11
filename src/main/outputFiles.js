const fs = require("node:fs");
const path = require("node:path");
const { pipeline } = require("node:stream/promises");

async function saveNewOutput(source, destination, signal) {
  signal?.throwIfAborted();
  // Reserve before writing so even a concurrently created file stays intact.
  const handle = await fs.promises.open(destination, "wx");
  let saved = false;
  try {
    await pipeline(fs.createReadStream(source), handle.createWriteStream(), { signal });
    signal?.throwIfAborted();
    saved = true;
    return destination;
  } finally {
    await handle.close().catch(() => {});
    if (!saved) await fs.promises.unlink(destination).catch(() => {});
  }
}

async function saveUniqueOutput(source, directory, suggestedFileName, signal) {
  const name = path.basename(suggestedFileName);
  if (name !== suggestedFileName) throw new Error("保存ファイル名が不正です");
  const extension = path.extname(name);
  const stem = path.basename(name, extension);
  for (let number = 0; number < 10000; number++) {
    const destination = path.join(directory, number ? `${stem} (${number})${extension}` : name);
    try { return await saveNewOutput(source, destination, signal); }
    catch (error) { if (error.code !== "EEXIST") throw error; }
  }
  throw new Error("同じ名前の出力が多すぎます。別の保存先を選択してください");
}

module.exports = { saveNewOutput, saveUniqueOutput };
