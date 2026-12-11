#!/bin/sh
# Run inside the build directory with the five source trees already extracted.
set -eu

target=x86_64-w64-mingw32
prefix="$(pwd -W 2>/dev/null || pwd)/prefix"
jobs="${JOBS:-4}"
export SOURCE_DATE_EPOCH=1795132800
export LC_ALL=C
export ZERO_AR_DATE=1
export CC=gcc
export CFLAGS="-O2 -g0"
export LDFLAGS="-Wl,--no-insert-timestamp"
export SHELL="${SHELL:-sh}"

if [ "$(gcc -dumpmachine)" != "$target" ]; then
    echo "Use the x64 MinGW-w64 compiler." >&2
    exit 1
fi

part="${1:-all}"
if [ "$part" = all ] || [ "$part" = x264 ]; then
    (
        cd x264
        sh ./configure --host="$target" --prefix="$prefix" --enable-static \
            --disable-cli --disable-opencl
        make -j "$jobs" SHELL="$SHELL"
        make SHELL="$SHELL" install
    )
fi
if [ "$part" = all ] || [ "$part" = vpx ]; then
    (
        cd vpx
        sh ./configure --target=x86_64-win64-gcc --prefix="$prefix" --as=nasm \
            --disable-examples --disable-tools --disable-docs \
            --disable-unit-tests --disable-webm-io --disable-shared --enable-static
        make -j "$jobs" SHELL="$SHELL" SRC_PATH=. SRC_PATH_BARE=.
        make SHELL="$SHELL" install SRC_PATH=. SRC_PATH_BARE=. target=libs
    )
fi
if [ "$part" = all ] || [ "$part" = opus ]; then
    (
        cd opus
        sh ./configure --build="$target" --host="$target" --prefix="$prefix" --disable-shared \
            --enable-static --disable-doc --disable-extra-programs
        make -j "$jobs" SHELL="$SHELL"
        make SHELL="$SHELL" install
    )
fi
if [ "$part" = all ] || [ "$part" = lame ]; then
    (
        cd lame
        CFLAGS="$CFLAGS -std=gnu11" sh ./configure --build="$target" --host="$target" --prefix="$prefix" \
            --disable-shared --enable-static --disable-frontend --disable-decoder
        make -j "$jobs" SHELL="$SHELL"
        make SHELL="$SHELL" install
    )
fi
if [ "$part" = all ] || [ "$part" = ffmpeg ]; then
    export PKG_CONFIG_PATH="$prefix/lib/pkgconfig"
    (
        cd ffmpeg
        # Prefer the archive's release number even inside the application's Git checkout.
        release="$(tr -d '\r\n' < RELEASE)"
        printf '%s\n' "$release" > FF_VERSION
        sh ./configure --target-os=mingw32 --arch=x86_64 --enable-static \
            --disable-shared --disable-autodetect --disable-network \
            --disable-doc --disable-debug --disable-ffplay --disable-indevs \
            --enable-indev=lavfi --disable-outdevs --disable-hwaccels \
            --disable-encoders \
            --enable-encoder=aac,libmp3lame,libopus,libvpx_vp9,libx264,mov_text,mpeg4,pcm_s16le,rawvideo \
            --enable-gpl --enable-version3 --enable-libx264 \
            --enable-libvpx --enable-libopus --enable-libmp3lame \
            --pkg-config-flags=--static --extra-cflags=-I../prefix/include \
            --extra-ldflags=-L../prefix/lib --extra-version=convertbox.1
        make -j "$jobs" SHELL="$SHELL" V=1 ffmpeg.exe ffprobe.exe
    )
fi
