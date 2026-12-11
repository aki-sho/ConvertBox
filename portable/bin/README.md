# ポータブル実行用バイナリ

このフォルダには、ConvertBoxが使用する外部バイナリを配置します。PC本体にインストールせず、アプリ内から参照することでポータブル動作を実現します。

現在は、Video / Audio の解析と変換、および動画からの音声抽出に使用する `ffmpeg.exe` と `ffprobe.exe` を同梱しています。

両方とも `9.1-convertbox.1` のWindows x64ビルドです。
ソースと使用ツールは [入力一覧](../../third-party/ffmpeg-build-inputs.json)、実行ファイルのSHA-256は `ffmpeg-runtime.json` に記録しています。
Windows開発環境では、`npm ci` の後にルートで `pwsh -File scripts/build-ffmpeg.ps1 -Install` を実行します。ソースアーカイブのコピーがある場合は `-SourceDirectory` で指定できます。ビルド前の `npm run check:runtime` でバージョンとハッシュの一致を確認します。

これらはこのフォルダ内からのみ実行され、PC本体へのインストールや環境変数の変更は行いません。

Image変換はプロジェクト内の画像処理ライブラリを使用し、同様にPC本体へのグローバルインストールは行いません。

同梱バイナリを再配布する前に、必ずルートの `THIRD_PARTY_NOTICES.md` を確認してください。
