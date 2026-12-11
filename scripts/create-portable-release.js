const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const { createReadStream, createWriteStream } = require("node:fs");
const path = require("node:path");
const { ZipArchive } = require("archiver");
const { version } = require("../package.json");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist", version);
const artifact = "ConvertBox-Portable-" + version;
const executable = path.join(dist, artifact + ".exe");
const archivePath = path.join(dist, artifact + ".zip");
const unpacked = path.join(dist, "win-unpacked");
const documents = ["EULA.txt", "LICENSE", "PRIVACY.md", "THIRD_PARTY_NOTICES.md"];
const instructions = [
  "ConvertBox ポータブル版",
  "",
  "1. ZIPを展開し、書き込み可能な場所へフォルダごと移動してください。",
  "2. ConvertBox.exeをダブルクリックして起動してください。",
  "3. アプリの設定、ログ、キャッシュ、一時ファイルは、このフォルダ内のConvertBox-PortableDataフォルダに保存されます。",
  "4. アプリを移動する場合は、このフォルダごと移動してください。",
  "5. アンインストールは、このフォルダを削除するだけです。必要な変換結果は先に別の場所へ保存してください。",
  ""
].join("\r\n");

async function writeChecksum(file) {
  const hash = crypto.createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  await fs.writeFile(file + ".sha256", hash.digest("hex") + "  " + path.basename(file) + "\n", "ascii");
}

function writeZip(file) {
  return new Promise((resolve, reject) => {
    const output = createWriteStream(file, { flags: "wx" });
    const archive = new ZipArchive({ zlib: { level: 6 } });
    output.on("close", resolve);
    output.on("error", reject);
    archive.on("warning", reject);
    archive.on("error", reject);
    archive.pipe(output);
    archive.directory(unpacked, artifact);
    archive.append(instructions, { name: artifact + "/README.txt" });
    for (const document of documents) {
      archive.file(path.join(root, document), { name: artifact + "/" + document });
    }
    archive.directory(path.join(root, "third-party"), artifact + "/third-party");
    archive.finalize().catch(reject);
  });
}

async function main() {
  await fs.access(executable);
  await fs.access(path.join(unpacked, "ConvertBox.exe"));
  const staged = archivePath + "." + crypto.randomUUID() + ".tmp";
  try {
    await writeZip(staged);
    await fs.rename(staged, archivePath);
  } finally {
    await fs.rm(staged, { force: true });
  }
  await Promise.all([writeChecksum(executable), writeChecksum(archivePath)]);
  console.log("Portable release created: " + dist);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
