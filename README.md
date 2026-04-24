# 社労士過去問 一問一答アプリ

社会保険労務士試験の過去問を一問一答形式で学習できるWebアプリです。
令和3年〜令和7年の過去5年分を対象とし、GitHub Pages で動作する静的Webアプリとして実装されています。

## 機能一覧

- **10科目対応**: 労働基準法〜国民年金法の全10科目
- **年度・章フィルター**: 学習したい年度・章を自由に絞り込み
- **3種類の出題順**: 範囲順 / 出題順（年度順）/ ランダム
- **弱点出題モード**: 間違えた問題・未回答問題を優先出題
- **出題数指定**: 10問 / 20問 / 50問 / 全問
- **解説表示**: 回答後に解説文と根拠条文を表示
- **要復習フラグ**: 付箋アイコンで問題にフラグを立てられる
- **学習記録の保存**: localStorage に正誤・フラグ情報を自動保存
- **正答率グラフ**: 科目カードに学習済み問題数・正答率を表示
- **結果画面**: セッション終了後に章別正答率・間違い一覧を表示
- **レスポンシブ対応**: スマートフォン・タブレット・PC で快適に使用可能

---

## GitHub Pages へのデプロイ手順

### 方法1: リポジトリを直接公開する

1. GitHub に新しいリポジトリを作成する（例: `sharoushi-kakomon`）
2. このプロジェクトフォルダの内容をリポジトリにプッシュする

```bash
cd sharoushi-kakomon
git init
git add .
git commit -m "初回コミット"
git remote add origin https://github.com/<ユーザー名>/sharoushi-kakomon.git
git push -u origin main
```

3. GitHubリポジトリの **Settings → Pages** を開く
4. **Source** を `Deploy from a branch` に設定し、ブランチ `main`、フォルダ `/ (root)` を選択して **Save**
5. しばらくすると `https://<ユーザー名>.github.io/sharoushi-kakomon/` でアクセス可能になる

---

## 問題データの追加・差し替え方法

### JSON ファイルの場所

問題データは `data/` フォルダ内の JSON ファイルで管理されています。

| ファイル名 | 科目 |
|---|---|
| `rodo_kijun.json` | 労働基準法 |
| `anzen_eisei.json` | 労働安全衛生法 |
| `rosai.json` | 労働者災害補償保険法 |
| `koyo.json` | 雇用保険法 |
| `choshu.json` | 労働保険徴収法 |
| `rodo_ippan.json` | 労務管理その他労働に関する一般常識 |
| `shakai_ippan.json` | 社会保険に関する一般常識 |
| `kenpo.json` | 健康保険法 |
| `kosei_nenkin.json` | 厚生年金保険法 |
| `kokumin_nenkin.json` | 国民年金法 |

### JSON の構造

```json
{
  "subject": "科目名",
  "subject_id": "科目ID",
  "chapters": [
    {
      "chapter_id": "c01",
      "chapter_name": "章名",
      "questions": [
        {
          "id": "一意のID（例: rk_r07_001）",
          "year": "令和7年",
          "year_num": 7,
          "chapter_id": "c01",
          "statement": "問題文",
          "answer": true,
          "explanation": "解説文",
          "law_reference": "根拠条文",
          "difficulty": 1
        }
      ]
    }
  ]
}
```

### フィールド説明

| フィールド | 説明 |
|---|---|
| `id` | 問題の一意ID。`科目略称_年度_連番` の形式を推奨（例: `rk_r07_001`）|
| `year` | 表示用の年度文字列（例: `"令和7年"`）|
| `year_num` | フィルター用の年度数値（例: `7`）|
| `answer` | `true` = 正しい（○）、`false` = 誤り（×）|
| `explanation` | 回答後に表示される解説文 |
| `law_reference` | 根拠条文（例: `"労基法第1条第2項"`）|
| `difficulty` | 難易度（`1`=易、`2`=普、`3`=難）将来拡張用 |

### 問題を追加する手順

1. 対象科目の JSON ファイルを開く
2. 該当する章の `questions` 配列に問題オブジェクトを追加する
3. `id` は既存のものと重複しないようにする
4. ファイルを保存してリポジトリにプッシュするだけで反映される

---

## localStorage のデータリセット方法

### ブラウザの開発者ツールから操作する

1. アプリを開いた状態でブラウザの **開発者ツール**（F12）を開く
2. **Application タブ**（または Storage タブ）→ **Local Storage** を選択
3. `sharoushi_app` というキーを右クリックして削除する

または、コンソールから以下を実行する:

```javascript
localStorage.removeItem('sharoushi_app');
```

### リセット後

- 全科目の学習履歴・正誤記録・フラグがすべて消去されます
- 科目カードの「学習済み」「正答率」表示が初期化され、「NEW」バッジが表示されます

---

## ローカルでの動作確認

GitHub Pages ではなくローカルで確認する場合は、CORS 制限のため直接 `index.html` をブラウザで開いても JSON が読み込めません。
簡易 HTTP サーバーを使用してください。

```bash
# Python 3 の場合
cd sharoushi-kakomon
python3 -m http.server 8000
# → http://localhost:8000 でアクセス

# Node.js の npx の場合
npx serve .
```

---

## ファイル構成

```
sharoushi-kakomon/
├── index.html          # トップ・科目選択画面
├── quiz.html           # 出題画面
├── result.html         # セッション結果画面
├── css/
│   └── style.css       # 全画面共通スタイル
├── js/
│   ├── app.js          # 各ページの初期化・UI制御
│   ├── storage.js      # localStorage 管理
│   └── quiz.js         # 出題・採点ロジック
├── data/
│   ├── rodo_kijun.json
│   ├── ... （全10科目）
│   └── kokumin_nenkin.json
└── README.md
```
