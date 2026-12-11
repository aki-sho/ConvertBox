# Third-Party Notices

ConvertBox includes and uses third-party software.

## FFmpeg / FFprobe

`portable/bin/ffmpeg.exe` and `portable/bin/ffprobe.exe` are included so the app can convert video and audio without requiring a system-wide FFmpeg installation.

The Windows x64 executables are built from FFmpeg source commit `74e4393595cf2b5857f0da925c4e0dd74ea306e5` and report version `9.1-convertbox.1`. They include x264 (GPL), libvpx and Opus (BSD terms and patent notices), and LAME (LGPL). The FFmpeg executables are licensed under GPLv3 or later.

- FFmpeg and linked-library license texts: `portable/bin/FFMPEG-LICENSE.txt` and `portable/bin/FFMPEG-THIRD-PARTY.txt`
- Per-binary SHA-256: `portable/bin/ffmpeg-runtime.json`
- Corresponding source and build scripts: `FFmpeg-9.1-convertbox.1-corresponding-source.zip`. See `third-party/ffmpeg-source.json`, `third-party/ffmpeg-build-inputs.json`, and `third-party/ffmpeg-build-info.txt`.
- Projects: [FFmpeg](https://ffmpeg.org/), [x264](https://www.videolan.org/developers/x264.html), [libvpx](https://www.webmproject.org/code/), [Opus](https://opus-codec.org/), and [LAME](https://lame.sourceforge.io/).

The FFmpeg executables are separate programs started by ConvertBox. FFmpeg remains licensed by its respective copyright holders.

Make the matching source archive available alongside each public ConvertBox distribution containing this FFmpeg build.

## Sharp

Image conversion uses the `sharp` npm package and its native image processing dependencies. These are installed inside this project and packaged with the app. They are not installed globally on the PC.

- Project: https://sharp.pixelplumbing.com/
- Package: `sharp@0.35.6` (Apache-2.0)
- Windows native package: `@img/sharp-win32-x64@0.35.6` (Apache-2.0 AND LGPL-3.0-or-later)
- Native libraries: `libvips 8.18.8`, `libheif 1.23.7`, `librsvg 2.63.4`
- Build project: https://github.com/lovell/sharp-libvips
- Exact installed package integrity and source-package names are recorded in `package-lock.json`; the native package includes `versions.json` and its license notices.
- Upstream attribution: `third-party/sharp-libvips-NOTICES.md`.
- Source locations, build inputs, and library replacement: `third-party/image-sources.json` and `third-party/image-relinking.md`.

The complete npm dependency versions and integrity hashes are recorded in `package-lock.json`. License files included with installed npm packages are packaged with the application where required.

## HEIC decoding

HEIC / HEIF input uses an offline WebAssembly build of libheif 1.23.7 with
libde265 1.1.3. Both are licensed under the GNU LGPL version 3 or later.
The JavaScript adapter retains code adapted from heic-decode (ISC).

- heic-decode 2.1.0: https://github.com/catdad-experiments/heic-decode
- ISC notice: `third-party/heic-decode-ISC.txt`
- libheif 1.23.7: https://github.com/strukturag/libheif/releases/tag/v1.23.7
- libde265 1.1.3: https://github.com/strukturag/libde265/releases/tag/v1.1.3
- License texts: `third-party/heic-wasm/COPYING.GPL` and `third-party/heic-wasm/COPYING.LGPL`.
- Emscripten runtime notice: `third-party/heic-wasm/COPYING.EMSCRIPTEN`.

Provide the corresponding source and build script when distributing the decoder.
See `third-party/image-sources.json` and `third-party/image-relinking.md`.

## Electron

ConvertBox is built with Electron.

- Project: https://www.electronjs.org/
- License: MIT
- Packaged notices: `LICENSE.electron.txt` and `LICENSES.chromium.html`. Source for the Electron version pinned in `package-lock.json` is available from the matching tag at https://github.com/electron/electron.

## ConvertBox source code

The ConvertBox application is provided under `EULA.txt`. The application EULA does not restrict rights granted by the third-party licenses.
