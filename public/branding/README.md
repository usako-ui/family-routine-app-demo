# 実運用向けブランド画像（自作アイコン）

## 元画像から一括生成

**1 枚のマスター画像** `icon.png`（このフォルダ直下）を用意したうえで、ルートで次を実行すると、用途別サイズの PNG が上書き生成されます。

```bash
npm run branding:icons
```

- リサイズは **正方形**になるよう **cover（中央トリミング）** です（長方形の元画像でもはみ出しを切り落とします）。
- `public/branding/icon.png` が無いときだけ、後方互換として **`public/icon .png`**（ファイル名にスペースあり）を入力に使い、同時に `public/branding/icon.png` にコピーします。

## 生成されるファイル

| ファイル名 | 用途 | 出力サイズ |
|------------|------|------------|
| `icon.png` | マスター（自分で置く） | 任意 |
| `icon-32.png` | デスクトップ・モバイルのブラウザタブ（ファビコン） | 32×32 px |
| `apple-touch-icon.png` | iOS など「ホーム画面に追加」 | 180×180 px |
| `icon-192.png` | PWA（Android 等） | 192×192 px |
| `icon-512.png` | PWA スプラッシュ等 | 512×512 px |

**実運用デプロイ**（`NEXT_PUBLIC_MODE=demo` を付けない環境）でのみ、`icon-32.png` / `apple-touch-icon.png` が存在するとアプリがそれを優先して使います。無い場合はコード内のプレースホルダ画像です。

**デモ用デプロイ**（`NEXT_PUBLIC_MODE=demo`）では、このフォルダの PNG は参照しません。

Vercel の実運用ビルドに含めるには、生成した PNG を **Git にコミット**するか、CI で `npm run branding:icons` を実行してください。
