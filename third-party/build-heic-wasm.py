"""Build the offline HEIC decoder from the sources listed in image-sources.json."""

import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys


def run(*args, env, **kwargs):
    return subprocess.run(args, env=env, check=True, **kwargs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path, help="Contains the extracted libheif and libde265 sources")
    parser.add_argument("sdk", type=Path, help="Emscripten release's install directory")
    args = parser.parse_args()
    work, sdk = args.work.resolve(), args.sdk.resolve()
    emscripten = sdk / "emscripten"
    node = shutil.which("node")
    if not node:
        parser.error("Node.js must be on PATH")

    config = work / ".emscripten"
    config.write_text(
        f"LLVM_ROOT = {str(sdk / 'bin')!r}\n"
        f"BINARYEN_ROOT = {str(sdk)!r}\n"
        f"EMSCRIPTEN_ROOT = {str(emscripten)!r}\n"
        f"NODE_JS = {[node]!r}\n",
        encoding="utf-8",
    )
    env = {
        **os.environ,
        "EM_CONFIG": str(config),
        "EM_CACHE": str(work / "emcache"),
        "EMSDK_PYTHON": sys.executable,
    }
    build_options = [
        "-G", "Ninja",
        f"-DCMAKE_TOOLCHAIN_FILE={emscripten / 'cmake/Modules/Platform/Emscripten.cmake'}",
        "-DCMAKE_BUILD_TYPE=Release",
        "-DBUILD_SHARED_LIBS=OFF",
    ]
    de265_build = work / "build-de265"
    prefix = work / "de265-prefix"
    run(
        "cmake", "-S", str(work / "libde265"), "-B", str(de265_build),
        *build_options, f"-DCMAKE_INSTALL_PREFIX={prefix}",
        "-DENABLE_SIMD=OFF", "-DENABLE_SDL=OFF", "-DENABLE_DECODER=OFF",
        env=env,
    )
    run("cmake", "--build", str(de265_build), "--target", "install", "--parallel", env=env)
    de265 = prefix / "lib/libde265.a"
    heif_source, heif_build = work / "libheif", work / "build-heif"
    run(
        "cmake", "-S", str(heif_source), "-B", str(heif_build),
        *build_options, "-DENABLE_MULTITHREADING_SUPPORT=OFF",
        "-DWITH_GDK_PIXBUF=OFF", "-DWITH_EXAMPLES=OFF", "-DENABLE_PLUGIN_LOADING=OFF",
        "-DBUILD_TESTING=OFF", "-DWITH_LIBDE265=ON", "-DWITH_LIBDE265_PLUGIN=OFF",
        f"-DLIBDE265_INCLUDE_DIR={prefix / 'include'}", f"-DLIBDE265_LIBRARY={de265}",
        "-DWITH_AOM_DECODER=OFF", "-DWITH_AOM_ENCODER=OFF", "-DWITH_DAV1D=OFF",
        "-DWITH_X265=OFF", "-DWITH_EXPERIMENTAL_FEATURES=OFF",
        env=env,
    )
    run("cmake", "--build", str(heif_build), "--target", "heif", "--parallel", env=env)
    heif = heif_build / "libheif/libheif.a"
    nm = sdk / "bin" / ("llvm-nm.exe" if os.name == "nt" else "llvm-nm")
    symbols = run(
        str(nm), str(heif), "--format=just-symbols", env=env,
        capture_output=True, text=True,
    ).stdout.splitlines()
    exported = sorted({f"_{s}" for s in symbols if re.fullmatch(r"(?:heif|de265|aom)_[A-Za-z0-9_]+", s)})
    output = work / "wasm"
    output.mkdir(exist_ok=True)
    run(
        sys.executable, str(emscripten / "emcc.py"),
        "-Wl,--whole-archive", str(heif), "-Wl,--no-whole-archive", str(de265),
        "-sEXPORTED_FUNCTIONS=" + ",".join([*exported, "_free", "_malloc", "_memcpy"]),
        "-sMODULARIZE", "-sEXPORT_NAME=libheif", "-sWASM_ASYNC_COMPILATION=0",
        "-sALLOW_MEMORY_GROWTH", "-sDYNAMIC_EXECUTION=0", "-lembind",
        "--post-js", str(heif_source / "post.js"), "-O3", "-o", str(output / "libheif.js"),
        env=env,
    )


if __name__ == "__main__":
    main()
