const fs = require("fs");
const path = require("path");
const packageJson = require("../package.json");
const lock = require("../package-lock.json");
const { FORMATS, CONVERSION_FORMATS, getExtension, inferCategory } = require("../src/shared/formats");
const { VIDEO_FORMATS, AUDIO_FORMATS, extractAudio } = require("../src/converter/converterService");
const { IMAGE_FORMATS } = require("../src/converter/imageConverterService");

const requiredFiles = [
  "src/shared/conversionOptions.js",
  "src/main/conversionQueue.js",
  "src/main/outputFiles.js",
  "scripts/check-features.js",
  "scripts/check-feature-desktop.js",
  "src/main/main.js",
  "src/main/help.js",
  "src/main/preload.js",
  "src/renderer/index.html",
  "src/renderer/app.js",
  "src/renderer/help.js",
  "src/renderer/style.css",
  "src/renderer/icon.png",
  "src/shared/formats.js",
  "src/converter/converterService.js",
  "src/converter/imageConverterService.js",
  "src/converter/heicDecoder.js",
  "src/converter/imageWorker.js",
  "src/converter/processRunner.js",
  "src/converter/resourceLimits.js",
  "src/main/security.js",
  "portable/bin/ffmpeg-runtime.json",
  "portable/bin/FFMPEG-LICENSE.txt",
  "scripts/fixtures/rainbow.heic",
  "build/icon-source.png",
  "build/icon.png",
  "build/icon.ico",
  "portable/bin/README.md",
  "scripts/prepare-portable-release.js",
  "scripts/create-portable-release.js",
  "scripts/check-video-to-audio.js"
];

for (const file of requiredFiles) {
  if (!fs.existsSync(path.join(__dirname, "..", file))) {
    throw new Error(`必要なファイルがありません: ${file}`);
  }
}

if (packageJson.version !== lock.version || packageJson.version !== lock.packages[""].version) {
  throw new Error(`本番バージョンが正しくありません: ${packageJson.version}`);
}

if (
  packageJson.name !== "convertbox"
  || packageJson.build?.productName !== "ConvertBox"
  || packageJson.build?.appId !== "com.convertbox.desktop"
  || packageJson.build?.artifactName !== "ConvertBox-Portable-${version}.${ext}"
) {
  throw new Error("ConvertBoxのパッケージまたはビルド設定が正しくありません");
}

if (
  packageJson.scripts?.["release:portable"]
  !== "node scripts/prepare-portable-release.js && npm run package:portable && node scripts/create-portable-release.js"
) {
  throw new Error("ポータブル版のリリース生成コマンドが正しくありません");
}

if (!packageJson.devDependencies?.archiver) {
  throw new Error("ZIP生成用のarchiverが開発依存関係にありません");
}

const releaseScriptSource = fs.readFileSync(
  path.join(__dirname, "..", "scripts/create-portable-release.js"),
  "utf8"
);
for (const requiredText of [
  "ConvertBox ポータブル版",
  "ConvertBox-PortableDataフォルダに保存されます。",
  "アンインストールは、このフォルダを削除するだけです。"
]) {
  if (!releaseScriptSource.includes(requiredText)) {
    throw new Error(`ZIP版の生成設定が不足しています: ${requiredText}`);
  }
}

const preloadSource = fs.readFileSync(path.join(__dirname, "..", "src/main/preload.js"), "utf8");
const portablePathsSource = fs.readFileSync(path.join(__dirname, "..", "src/main/portablePaths.js"), "utf8");
const iconScriptSource = fs.readFileSync(path.join(__dirname, "..", "scripts/create-app-icon.js"), "utf8");
const mainSource = fs.readFileSync(path.join(__dirname, "..", "src/main/main.js"), "utf8");

if (mainSource.includes("CONVERTBOX_TEST_")) throw new Error("製品コードにテスト用のファイル指定が残っています");

if (!preloadSource.includes('exposeInMainWorld("convertBox"')) {
  throw new Error("ConvertBoxのrenderer API名が正しくありません");
}

if (!portablePathsSource.includes('"ConvertBox-PortableData"')) {
  throw new Error("ConvertBoxのポータブルデータフォルダ名が正しくありません");
}

if (!iconScriptSource.includes('"icon-source.png"') || !iconScriptSource.includes("rendererPngPath")) {
  throw new Error("正式アイコンの生成設定が正しくありません");
}

if (FORMATS.video.length !== 4 || FORMATS.audio.length !== 5 || FORMATS.image.length !== 8) {
  throw new Error("対応形式の定義が正しくありません");
}

if (CONVERSION_FORMATS.videoToAudio !== FORMATS.audio || typeof extractAudio !== "function") {
  throw new Error("動画から音声への変換設定が正しくありません");
}

if (VIDEO_FORMATS.join(",") !== "MP4,MOV,WebM,AVI") {
  throw new Error("Video変換形式の定義が正しくありません");
}

if (AUDIO_FORMATS.join(",") !== "MP3,WAV,M4A,AAC,WebM") {
  throw new Error("Audio変換形式の定義が正しくありません");
}

if (IMAGE_FORMATS.join(",") !== "JPG,PNG,JPEG,GIF,WebP,SVG") {
  throw new Error("Image変換形式の定義が正しくありません");
}

if (CONVERSION_FORMATS.image.join(",") !== IMAGE_FORMATS.join(",")) {
  throw new Error("Imageの入力専用形式が変換先に含まれています");
}

for (const unpackedPath of [
  "src/converter/heicDecoder.js",
  "third-party/heic-wasm/**/*"
]) {
  if (!packageJson.build.asarUnpack.includes(unpackedPath)) {
    throw new Error(`HEICデコーダーの同梱設定が不足しています: ${unpackedPath}`);
  }
}

for (const binary of ["portable/bin/ffmpeg.exe", "portable/bin/ffprobe.exe"]) {
  if (!fs.existsSync(path.join(__dirname, "..", binary))) {
    throw new Error(`変換用バイナリがありません: ${binary}`);
  }
}

if (getExtension("sample.photo.jpeg") !== "JPEG" || inferCategory("png") !== "image") {
  throw new Error("拡張子またはカテゴリの推定が正しくありません");
}

for (const [extension, preferred, expected] of [
  ["webm", "audio", "audio"],
  ["WEBM", "video", "video"],
  ["WebM", undefined, "video"],
  ["mp3", "video", "audio"],
  ["png", "audio", "image"],
  ["heic", undefined, "image"],
  ["HEIC", "video", "image"],
  ["heif", "image", "image"]
]) {
  if (inferCategory(extension, preferred) !== expected) {
    throw new Error(`カテゴリ判定に失敗しました: ${extension} / ${preferred}`);
  }
}

console.log("Project check passed.");
