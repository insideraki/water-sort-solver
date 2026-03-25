// api/analyze.js
// Vercel Serverless Function
// - Anthropic APIキーをサーバー側に隠す
// - IPベースのレート制限（1時間に20回まで）

const rateLimit = new Map(); // メモリ内（インスタンス再起動でリセット）

const RATE_LIMIT_MAX    = 20;   // 1IPあたり最大リクエスト数
const RATE_LIMIT_WINDOW = 60 * 60 * 1000; // 1時間（ms）

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = rateLimit.get(ip);

  if (!entry || now - entry.start > RATE_LIMIT_WINDOW) {
    // 新規 or ウィンドウリセット
    rateLimit.set(ip, { start: now, count: 1 });
    return true;
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    return false; // 制限超過
  }

  entry.count++;
  return true;
}

export default async function handler(req, res) {
  // CORSヘッダー
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // IPアドレス取得
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim()
    || req.socket?.remoteAddress
    || 'unknown';

  // レート制限チェック
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      error: '利用制限に達しました。1時間後に再度お試しください。'
    });
  }

  // リクエストボディ検証
  const { imageBase64, imageMime } = req.body || {};
  if (!imageBase64 || !imageMime) {
    return res.status(400).json({ error: 'imageBase64 と imageMime が必要です' });
  }

  // base64サイズ制限（約5MB）
  if (imageBase64.length > 7_000_000) {
    return res.status(400).json({ error: '画像が大きすぎます（5MB以下にしてください）' });
  }

  const prompt = `この画像はWater Sort Puzzle（液体ソートパズル）のスクリーンショットです。

以下のルールで試験管の色情報をJSONで返してください：
- 試験管を左から番号付け（1始まり）
- 各試験管の液体を上から順に配列で記述
- 空の試験管は空配列 []
- 色は短い英単語キー（例: red, orange, pink, green, brown, crimson, purple, yellow, blue など）で統一
  - 同じ色には必ず同じキーを使うこと
  - 似た色でも明確に違う場合は別キーにすること
- 空のスロットは "" (空文字)

出力はJSONのみ。説明不要。

形式：
{
  "tubes": [
    ["color1", "color2", "color3", "color4"],
    ...
  ],
  "colorNames": {
    "red": "赤",
    "orange": "橙"
  }
}`;

  try {
    const apiRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: imageMime, data: imageBase64 } },
            { type: 'text', text: prompt }
          ]
        }]
      })
    });

    if (!apiRes.ok) {
      const err = await apiRes.json().catch(() => ({}));
      return res.status(502).json({ error: err?.error?.message || `Anthropic API エラー: ${apiRes.status}` });
    }

    const data = await apiRes.json();
    const raw  = data.content.map(b => b.text || '').join('');

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return res.status(502).json({ error: 'APIレスポンスのJSON解析に失敗しました' });
    }

    const parsed = JSON.parse(jsonMatch[0]);
    return res.status(200).json(parsed);

  } catch (e) {
    console.error('analyze error:', e);
    return res.status(500).json({ error: 'サーバーエラーが発生しました' });
  }
}
