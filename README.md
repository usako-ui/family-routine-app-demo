# FamilyRoutine（家族向けルーティン管理）

子どもが毎日のルーティン（朝の支度・帰宅後など）をタブレットで確認し、完了チェックできる Web アプリです。家族の予定や行事は Google スプレッドシートと連携して共有できます。

## できること

| 画面 | 内容 |
|------|------|
| **今日**（ホーム） | カテゴリ別の固定ルーティン表示、完了チェック、メンバー切替 |
| **週間** | 週間予定の確認 |
| **月** | 月の行事の確認 |
| **大人** | 大人向けルーティン表示 |
| **設定** | メンバー・ルーティンなどの調整（本番モード時はスプレッドシート連携） |

スマホでは下部ナビ、大きめのタップ領域で操作しやすい UI です。

## 技術スタック

- **Next.js**（App Router）・**TypeScript**・**Tailwind CSS**・**Lucide React**
- **Google Apps Script（GAS）** → **Google スプレッドシート**（家族共有データ）

データの流れ（本番モード）:

```text
ブラウザ → Next.js（Route Handler /api/*）→ GAS Web アプリ → スプレッドシート
```

## ディレクトリ構成（このアプリ）

```text
routine-app/
├── gas/Code.gs    ← GAS にコピーしてデプロイするスクリプト
├── src/           … ページ・コンポーネント・API
└── package.json
```

## 前提条件

- **Node.js**（LTS 推奨）
- スプレッドシート連携で動かす場合: Google アカウント、スプレッドシート、GAS の Web アプリデプロイ権限

## セットアップ

### 1. 依存関係のインストール

このディレクトリをカレントにして実行します。

```bash
npm install
```

### 2. 環境変数

このディレクトリ直下に `.env.local` を作成します（秘密情報は Git に含めないでください）。

| 変数名 | 必須 | 説明 |
|--------|------|------|
| `NEXT_PUBLIC_MODE` | いいえ | `demo` のとき **デモモード**（モックデータ。GAS 不要） |
| `GAS_API_URL` | 本番で必須 | GAS Web アプリの URL |
| `GAS_SECRET` | 本番で必須 | GAS 側のスクリプトプロパティ `GAS_SECRET` と同じ文字列 |

**デモのみ**の例:

```env
NEXT_PUBLIC_MODE=demo
```

**スプレッドシート連携**の例（`NEXT_PUBLIC_MODE=demo` は付けないか、`demo` 以外にする）:

```env
GAS_API_URL=https://script.google.com/macros/s/.../exec
GAS_SECRET=（GAS のスクリプトプロパティと同じ値）
```

### 3. 開発サーバー

```bash
npm run dev
```

ブラウザで `http://localhost:3000` を開きます。

### 4. Google スプレッドシートと GAS（本番用）

1. 新しいスプレッドシートを作成する。
2. **拡張機能** → **Apps Script** でプロジェクトを開き、`gas/Code.gs` の内容をエディタに反映する。
3. GAS の **プロジェクトの設定** → **スクリプトのプロパティ** に次を追加する。  
   - `SPREADSHEET_ID` … スプレッドシート URL の `d/` と `/edit` の間の ID  
   - `GAS_SECRET` … 任意の英数字（`.env.local` の `GAS_SECRET` と一致させる）
4. GAS エディタで **`setup` を手動実行**し、シートと初期データを作成する。
5. **デプロイ** → **新しいデプロイ** → 種類 **ウェブアプリ**、実行ユーザー **自分**、アクセス **全員** でデプロイし、URL を `GAS_API_URL` に設定する。

詳細は `gas/Code.gs` 先頭のコメントも参照してください。

## よく使うコマンド

| コマンド | 説明 |
|----------|------|
| `npm run dev` | 開発サーバー |
| `npm run build` | 本番ビルド |
| `npm run start` | 本番ビルド後の起動 |
| `npm run lint` | ESLint |

## デモモードと本番モード

- **デモモード**（`NEXT_PUBLIC_MODE=demo`）… スプレッドシートなしで UI を確認できます。
- **本番モード**（`demo` を使わない）… `GAS_API_URL` と `GAS_SECRET` が必要です。

## デプロイ（例: Vercel）

1. リポジトリを Vercel に接続する。
2. このフォルダだけが Git のルートなら **Root Directory は `.` のまま**。リポジトリのルートが親フォルダのときは **Root Directory に `routine-app`** を指定する。
3. 環境変数に `GAS_API_URL` と `GAS_SECRET` を登録する（デモなら `NEXT_PUBLIC_MODE=demo` のみでも可）。

### デモ用と実運用で Vercel プロジェクトを分ける場合

同じ GitHub リポジトリから **Vercel のプロジェクトを 2 つ**作り、環境変数だけ変えます（コードは共通のまま）。

| 用途 | 環境変数の例 |
|------|----------------|
| **デモ** | `NEXT_PUBLIC_MODE=demo`（GAS は未設定でも可） |
| **実運用** | `NEXT_PUBLIC_MODE` を**設定しない**（または `demo` 以外）。`GAS_API_URL` / `GAS_SECRET` を設定 |

**アプリ名**は **FamilyRoutine** です（タブ名・PWA・サイドバー表示）。

**アプリアイコン**

- **デモ**（`NEXT_PUBLIC_MODE=demo`）: 生成画像（「D」「Demo」）。`public/branding/` は使いません。
- **実運用**: `public/branding/icon.png` をマスターに **`npm run branding:icons`** で各サイズを生成するか、手で [`public/branding/README.md`](./public/branding/README.md) のファイル名どおりに置きます。

プレースホルダの見た目を変える場合のみ `src/app/icon.tsx` と `src/app/apple-icon.tsx` を編集してください。

**PWA（ホーム画面に追加・スタンドアローン表示）**は **実運用デプロイのみ** 向けです。`manifest.ts` でデモは `display: "browser"`（通常サイト）、実運用は `display: "standalone"` と `icons` を付与しています。実運用の `layout.tsx` では `appleWebApp.capable` も有効にしています（デモ URL では付けません）。オフライン対応の Service Worker は入れていません。

## ライセンス

利用条件はリポジトリ内の [`LICENSE`](./LICENSE) を参照してください。
