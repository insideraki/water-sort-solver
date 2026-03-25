# Water Sort Solver

Water Sort Puzzle のスクショをアップロードするだけで最短解法を自動生成するツール。

## ファイル構成

```
water-sort-solver/
├── index.html        # フロントエンド
├── api/
│   └── analyze.js    # Vercel Functions（APIキープロキシ + レート制限）
├── vercel.json       # Vercel設定
└── README.md
```

## デプロイ手順

### 1. GitHub Desktop
1. このフォルダを新しいリポジトリとして作成
2. コミット＆ GitHubにPush

### 2. Vercel
1. https://vercel.com でログイン
2. 「Add New Project」→ GitHubリポジトリを選択
3. フレームワーク：**Other**（ビルド設定不要）
4. 「Environment Variables」に以下を追加：
   - キー：`ANTHROPIC_API_KEY`
   - 値：Anthropic APIキー（sk-ant-...）
5. 「Deploy」

### 3. Google AdSense
1. https://adsense.google.com で申請
2. 審査通過後、`index.html` の AdSense コメント部分を実際のコードに差し替え

## レート制限

デフォルト：1IPあたり **1時間に20回** まで  
`api/analyze.js` の以下の定数で調整可能：
```js
const RATE_LIMIT_MAX    = 20;
const RATE_LIMIT_WINDOW = 60 * 60 * 1000; // 1時間
```
