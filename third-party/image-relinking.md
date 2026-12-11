# 画像ライブラリのソースと差し替え

対象は ConvertBox 1.6.0 の Windows x64 ビルドです。`image-sources.json` に入手元、コミット、SHA-256 を記載しています。インストール済みパッケージのバージョンと整合性情報は `package-lock.json`、libvips に組み込まれた依存のバージョン一覧は `@img/sharp-win32-x64/versions.json` で確認できます。

## 検証するファイル

- `libvips-42.dll` は `libvips/build-win64-mxe` の公式 Windows x64 web static アーカイブ内のファイルと SHA-256 が一致します。
- `libvips-cpp-8.18.8.dll` は Sharp の `src/binding.gyp` が生成する Windows C++ DLL です。同じバージョンの `libvips` ソース、Sharp の Windows ビルド手順、および上流 x64 web static アーカイブのヘッダーとインポートライブラリを使って、同じ C++ ABI の DLL とネイティブアドオンをビルドします。
- `third-party/heic-wasm/` のデコーダーは libheif 1.23.7 と libde265 1.1.3 を Emscripten 3.1.61 でビルドしたものです。SDKの入手先とSHA-256は `image-sources.json` に記載しています。

## アプリのコピーでライブラリを差し替える

Windows x64 ポータブルZIPの展開先、または開発用の `win-unpacked` をコピーします。アプリを終了し、コピー内の `resources/app.asar.unpacked` で作業します。

1. libvips の変更を反映するときは、互換性のある `libvips-42.dll` を `node_modules/@img/sharp-win32-x64/lib/` で差し替えます。C++側を変更するときは Sharp の `src/binding.gyp` の Windows ターゲットから作成した対応する `libvips-cpp-8.18.8.dll` と `sharp-win32-x64-0.35.6.node` を使用します。
2. HEICの変更を反映するときは、作業フォルダーに `libheif` と `libde265` のソースを展開します。Python 3、CMake、Ninja、Node.js を使用できる状態で `python third-party/build-heic-wasm.py <作業フォルダー> <Emscriptenのinstallフォルダー>` を実行します。出力の `wasm/libheif.js` と `wasm/libheif.wasm` をアプリのコピー内の `third-party/heic-wasm/` で差し替えます。
3. `ConvertBox.exe` をコピーから起動し、画像を開いて変換します。Store版と同じアプリソースから `npm run prepackage:msix` で差し替え対象のディレクトリを作成できます。

配布に使用する ASAR 外の配置で、公式アーカイブの libvips C DLL への差し替え後に PNG 変換を確認しました。

## 配布前の確認

`Image-libraries-1.6.0-source.zip` には、照合済みのソースアーカイブ、MXEの依存レシピ・パッチ、librsvg の `Cargo.lock` に対応する crates のソースを収録します。使用した対応ソースとそのハッシュはアーカイブ内の一覧に記載しています。利用条件は [Third-Party Notices](../THIRD_PARTY_NOTICES.md) を参照してください。
