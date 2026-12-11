const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { createReadStream } = require("node:fs");
const { execFileSync } = require("node:child_process");
const sharp = require("sharp");
const { version } = require("../package.json");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist", version);
const preview = process.argv.includes("--preview");

function packageIdentity() {
  if (preview) return { name: "ConvertBox.LocalPreview", publisher: "CN=ConvertBox Local Preview", displayName: "ConvertBox Preview" };
  const name = process.env.CONVERTBOX_STORE_NAME?.trim();
  const publisher = process.env.CONVERTBOX_STORE_PUBLISHER?.trim();
  const displayName = process.env.CONVERTBOX_STORE_PUBLISHER_DISPLAY_NAME?.trim();
  if (!name || !/^[A-Za-z0-9.-]{3,50}$/.test(name) || !publisher || !displayName) {
    throw new Error("Storeの Name、Publisher、Publisher Display Name を設定してください。検証版には --preview を使用できます。");
  }
  return { name, publisher, displayName };
}

async function sdkTool() {
  if (process.env.CONVERTBOX_MAKEAPPX) return process.env.CONVERTBOX_MAKEAPPX;
  const kit = path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Windows Kits", "10", "bin");
  const versions = (await fs.readdir(kit)).filter((entry) => /^\d+(?:\.\d+){3}$/.test(entry));
  versions.sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
  for (const version of versions) {
    const tool = path.join(kit, version, "x64", "makeappx.exe");
    try { await fs.access(tool); return tool; } catch { /* Look for another installed SDK. */ }
  }
  throw new Error("Windows SDKのMakeAppx.exeを用意してください");
}

function escapeXml(value) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character]);
}

function manifest(identity) {
  const name = escapeXml(identity.name);
  const publisher = escapeXml(identity.publisher);
  const displayName = escapeXml(identity.displayName);
  const title = preview ? "ConvertBox Preview" : "ConvertBox";
  return `<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap rescap">
  <Identity Name="${name}" Publisher="${publisher}" Version="${version}.0" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>${title}</DisplayName><PublisherDisplayName>${displayName}</PublisherDisplayName>
    <Logo>Assets\\StoreLogo.png</Logo>
  </Properties>
  <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19045.0" MaxVersionTested="10.0.19045.0" /></Dependencies>
  <Resources><Resource Language="ja-jp" /></Resources>
  <Applications>
    <Application Id="ConvertBox" Executable="ConvertBox.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="${title}" Description="ローカルファイル変換ツール" BackgroundColor="transparent"
        Square150x150Logo="Assets\\Square150x150Logo.png" Square44x44Logo="Assets\\Square44x44Logo.png" />
    </Application>
  </Applications>
  <Capabilities><rescap:Capability Name="runFullTrust" /></Capabilities>
</Package>`;
}

async function main() {
  const identity = packageIdentity();
  const tool = await sdkTool();
  const stageRoot = await fs.realpath(os.tmpdir());
  const stage = await fs.realpath(await fs.mkdtemp(path.join(stageRoot, "ConvertBox-msix-")));
  try {
    await fs.cp(path.join(dist, "win-unpacked"), stage, { recursive: true });
    const assets = path.join(stage, "Assets");
    await fs.mkdir(assets, { recursive: true });
    const icon = path.join(root, "build/icon-source.png");
    for (const [file, size] of [["StoreLogo.png", 50], ["Square150x150Logo.png", 150], ["Square44x44Logo.png", 44]]) {
      await sharp(icon).resize(size, size).png().toFile(path.join(assets, file));
    }
    await fs.writeFile(path.join(stage, "AppxManifest.xml"), manifest(identity), "utf8");
    const output = path.join(dist, `ConvertBox-${version}${preview ? "-preview" : ""}-x64.msix`);
    try {
      execFileSync(tool, ["pack", "/d", stage, "/p", output, "/o"], { encoding: "utf8", windowsHide: true });
    } catch (error) {
      const details = [error.stdout, error.stderr].filter(Boolean).join("\n");
      throw new Error(details.split(/\r?\n/).slice(-12).join("\n").trim() || error.message);
    }
    const digest = createHash("sha256");
    for await (const part of createReadStream(output)) digest.update(part);
    await fs.writeFile(output + ".sha256", digest.digest("hex") + "  " + path.basename(output) + "\n", "ascii");
    console.log(output);
  } finally {
    if (path.dirname(stage) === stageRoot && path.basename(stage).startsWith("ConvertBox-msix-")) {
      await fs.rm(stage, { recursive: true, force: true });
    }
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
