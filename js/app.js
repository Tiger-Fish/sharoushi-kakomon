/**
 * app.js - メインロジック
 * 各ページの初期化・UI制御を担当する
 */

// ============================================================
// 科目定義
// ============================================================
const SUBJECTS = [
  { id: 'rodo_kijun',    name: '労働基準法' },
  { id: 'anzen_eisei',   name: '労働安全衛生法' },
  { id: 'rosai',         name: '労働者災害補償保険法' },
  { id: 'koyo',          name: '雇用保険法' },
  { id: 'choshu',        name: '労働保険徴収法' },
  { id: 'rodo_ippan',    name: '労務管理その他労働に関する一般常識' },
  { id: 'shakai_ippan',  name: '社会保険に関する一般常識' },
  { id: 'kenpo',         name: '健康保険法' },
  { id: 'kosei_nenkin',  name: '厚生年金保険法' },
  { id: 'kokumin_nenkin','name': '国民年金法' }
];

// ============================================================
// ページ判定と初期化
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  const path = window.location.pathname;
  if (path.endsWith('index.html') || path.endsWith('/') || path === '') {
    initIndexPage();
  } else if (path.endsWith('quiz.html')) {
    initQuizPage();
  } else if (path.endsWith('result.html')) {
    initResultPage();
  }
});

// ============================================================
// トップ画面 (index.html)
// ============================================================

/** キャッシュ済みの科目データ */
const subjectDataCache = {};
/** 現在選択中の科目ID */
let selectedSubjectId = null;

async function initIndexPage() {
  await renderSubjectCards();
  document.getElementById('btn-start').addEventListener('click', onStartQuiz);
}

/**
 * 科目カードを描画する（学習統計付き）
 */
async function renderSubjectCards() {
  const grid = document.getElementById('subject-grid');
  grid.innerHTML = '';

  for (const subject of SUBJECTS) {
    const card = document.createElement('div');
    card.className = 'subject-card';
    card.dataset.subjectId = subject.id;

    // まずプレースホルダーを表示
    card.innerHTML = `
      <div class="card-header">
        <span class="subject-name">${subject.name}</span>
        <span class="badge-new" style="display:none">NEW</span>
      </div>
      <div class="card-stats">
        <span class="stat-loading">読み込み中…</span>
      </div>
    `;
    grid.appendChild(card);

    // 非同期でデータを読み込んでカードを更新
    loadSubjectData(subject.id).then(data => {
      subjectDataCache[subject.id] = data;
      const allQs = flattenQuestions(data);
      const stats = getSubjectStats(subject.id, allQs);
      const isNew = stats.answered === 0;

      card.querySelector('.badge-new').style.display = isNew ? 'inline-block' : 'none';
      card.querySelector('.card-stats').innerHTML = `
        <div class="stat-row">
          <span>総問題数</span><strong>${stats.total}問</strong>
        </div>
        <div class="stat-row">
          <span>学習済み</span><strong>${stats.answered}問</strong>
        </div>
        <div class="stat-row">
          <span>正答率</span><strong>${stats.answered > 0 ? stats.accuracy + '%' : '—'}</strong>
        </div>
      `;
    }).catch(() => {
      card.querySelector('.card-stats').innerHTML = '<span class="stat-error">読み込み失敗</span>';
    });

    card.addEventListener('click', () => onSelectSubject(subject.id, card));
  }
}

/**
 * 科目カードをクリックしたときの処理
 */
async function onSelectSubject(subjectId, card) {
  // 選択状態の切り替え
  document.querySelectorAll('.subject-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');
  selectedSubjectId = subjectId;

  // 設定パネルを表示
  const panel = document.getElementById('settings-panel');
  panel.style.display = 'block';
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // データが未ロードなら読み込む
  if (!subjectDataCache[subjectId]) {
    try {
      subjectDataCache[subjectId] = await loadSubjectData(subjectId);
    } catch (e) {
      showError('データの読み込みに失敗しました: ' + e.message);
      return;
    }
  }

  // 章チェックボックスを生成
  renderChapterCheckboxes(subjectDataCache[subjectId]);
}

/**
 * 章チェックボックスを生成する
 */
function renderChapterCheckboxes(subjectData) {
  const container = document.getElementById('chapter-checkboxes');
  container.innerHTML = '';
  subjectData.chapters.forEach(ch => {
    const label = document.createElement('label');
    label.className = 'checkbox-label';
    label.innerHTML = `
      <input type="checkbox" name="chapter" value="${ch.chapter_id}" checked>
      ${ch.chapter_name}（${ch.questions.length}問）
    `;
    container.appendChild(label);
  });
}

/** 章の全選択・全解除 */
function toggleAllChapters(checked) {
  document.querySelectorAll('input[name="chapter"]').forEach(cb => {
    cb.checked = checked;
  });
}

/** 年度の全選択・全解除 */
function toggleAllYears(checked) {
  document.querySelectorAll('input[name="year"]').forEach(cb => {
    cb.checked = checked;
  });
}

/**
 * 「学習スタート」ボタン処理
 */
function onStartQuiz() {
  if (!selectedSubjectId) {
    alert('科目を選択してください');
    return;
  }

  // 年度フィルター取得
  const yearChecked = [...document.querySelectorAll('input[name="year"]:checked')].map(cb => parseInt(cb.value, 10));
  if (yearChecked.length === 0) {
    alert('年度を1つ以上選択してください');
    return;
  }

  // 章フィルター取得
  const chapterChecked = [...document.querySelectorAll('input[name="chapter"]:checked')].map(cb => cb.value);
  if (chapterChecked.length === 0) {
    alert('章を1つ以上選択してください');
    return;
  }

  // 出題設定を取得
  const order = document.querySelector('input[name="order"]:checked').value;
  const mode  = document.querySelector('input[name="mode"]:checked').value;
  const count = document.getElementById('count-select').value;

  const settings = {
    subjectId: selectedSubjectId,
    years: yearChecked,
    chapters: chapterChecked,
    order,
    mode,
    count
  };

  // sessionStorageに設定を保存してクイズ画面へ遷移
  sessionStorage.setItem('quiz_settings', JSON.stringify(settings));
  window.location.href = 'quiz.html';
}

// ============================================================
// 出題画面 (quiz.html)
// ============================================================

async function initQuizPage() {
  // 設定を読み込む
  const settingsRaw = sessionStorage.getItem('quiz_settings');
  if (!settingsRaw) {
    showError('出題設定が見つかりません。トップへ戻ってください。');
    return;
  }
  const settings = JSON.parse(settingsRaw);

  // 科目データを読み込む
  let subjectData;
  try {
    subjectData = await loadSubjectData(settings.subjectId);
  } catch (e) {
    showError('問題データの読み込みに失敗しました: ' + e.message);
    return;
  }

  // セッション初期化
  const session = initSession(subjectData, settings);

  if (session.questions.length === 0) {
    showError('選択された条件に一致する問題がありません。設定を変更してください。');
    return;
  }

  // ヘッダーに科目名を表示
  document.getElementById('quiz-subject-name').textContent = subjectData.subject;

  // 中断ボタン
  document.getElementById('btn-quit').addEventListener('click', () => {
    if (confirm('学習を中断してトップへ戻りますか？\n（ここまでの回答は保存されています）')) {
      window.location.href = 'index.html';
    }
  });

  // 最初の問題を表示
  showQuestion();
}

/**
 * 現在の問題を画面に表示する
 */
function showQuestion() {
  const question = getCurrentQuestion();
  if (!question) {
    // 全問完了
    finishSession();
    return;
  }

  const total = currentSession.questions.length;
  const current = currentSession.currentIndex + 1;

  // 進捗バー更新
  const pct = Math.round(((current - 1) / total) * 100);
  document.getElementById('progress-text').textContent = `${current} / ${total}問`;
  document.getElementById('progress-percent').textContent = `${pct}%`;
  const bar = document.getElementById('progress-bar');
  bar.style.width = `${pct}%`;
  bar.parentElement.setAttribute('aria-valuenow', pct);

  // 問題ヘッダー
  document.getElementById('question-number').textContent = `問${current}`;
  document.getElementById('question-year').textContent = question.year;
  document.getElementById('question-chapter').textContent = question.chapter_name;

  // 問題文
  document.getElementById('question-text').textContent = question.statement;

  // 要復習フラグ
  const record = getRecord(question.id);
  const flagBtn = document.getElementById('btn-flag');
  flagBtn.classList.toggle('flagged', record.flagged);
  flagBtn.onclick = () => {
    const newState = toggleFlag(question.id);
    flagBtn.classList.toggle('flagged', newState);
  };

  // 解説エリアを非表示に戻す
  document.getElementById('answer-area').style.display = 'flex';
  document.getElementById('explanation-area').style.display = 'none';
  document.getElementById('quiz-card').className = 'quiz-card';

  // フラッシュアニメーション解除
  document.getElementById('answer-feedback').className = 'answer-feedback';
  document.getElementById('answer-feedback').textContent = '';

  // ○×ボタンのイベント設定
  document.getElementById('btn-circle').onclick = () => onAnswer(true);
  document.getElementById('btn-cross').onclick  = () => onAnswer(false);
}

/**
 * 回答ボタンが押されたときの処理
 * @param {boolean} userAnswer - true=○, false=×
 */
function onAnswer(userAnswer) {
  const result = answerQuestion(userAnswer);
  if (!result) return;

  const { isCorrect, question } = result;

  // 回答ボタンを無効化
  document.getElementById('btn-circle').onclick = null;
  document.getElementById('btn-cross').onclick  = null;

  // フラッシュアニメーション
  const feedback = document.getElementById('answer-feedback');
  if (isCorrect) {
    feedback.textContent = '正解！';
    feedback.className = 'answer-feedback correct flash';
    document.getElementById('quiz-card').classList.add('correct-flash');
  } else {
    feedback.textContent = '不正解…';
    feedback.className = 'answer-feedback wrong flash';
    document.getElementById('quiz-card').classList.add('wrong-flash');
  }

  // 解説エリアを表示
  document.getElementById('answer-area').style.display = 'none';
  const expArea = document.getElementById('explanation-area');
  expArea.style.display = 'block';

  const correctLabel = document.getElementById('correct-answer-label');
  correctLabel.textContent = question.answer ? '正解：○（正しい）' : '正解：×（誤り）';
  correctLabel.className = 'correct-answer-label';

  document.getElementById('explanation-text').textContent = question.explanation;
  document.getElementById('law-reference').textContent = '根拠条文：' + question.law_reference;

  // 「次の問題へ」ボタン
  const nextBtn = document.getElementById('btn-next');
  nextBtn.style.display = 'block';
  nextBtn.onclick = () => {
    nextQuestion();
    showQuestion();
  };

  // 最終問題なら「結果を見る」に変更
  if (currentSession.currentIndex + 1 >= currentSession.questions.length) {
    nextBtn.textContent = '結果を見る';
  } else {
    nextBtn.textContent = '次の問題へ →';
  }
}

/**
 * セッション完了処理
 */
function finishSession() {
  const summary = getSessionSummary();
  saveSession({
    subject: summary.subjectId,
    correct: summary.correct,
    total: summary.total
  });
  saveSessionToTemp(summary);
  window.location.href = 'result.html';
}

// ============================================================
// 結果画面 (result.html)
// ============================================================

function initResultPage() {
  const summary = loadSessionFromTemp();
  if (!summary) {
    showError('結果データが見つかりません。トップへ戻ってください。');
    return;
  }

  // 正答率・スコア表示
  document.getElementById('result-correct').textContent = summary.correct;
  document.getElementById('result-total').textContent = summary.total;
  document.getElementById('result-accuracy').textContent = summary.accuracy + '%';

  // 円グラフ風のプログレスリング
  const circle = document.getElementById('accuracy-ring-circle');
  if (circle) {
    const circumference = 2 * Math.PI * 54;
    const offset = circumference * (1 - summary.accuracy / 100);
    circle.style.strokeDasharray = circumference;
    circle.style.strokeDashoffset = offset;
  }

  // 科目名
  document.getElementById('result-subject').textContent = summary.subject;

  // 章別正答率
  renderChapterStats(summary.chapterStats);

  // 間違えた問題の一覧
  renderWrongList(summary.results.filter(r => !r.isCorrect));

  // ボタン設定
  document.getElementById('btn-retry-weak').addEventListener('click', () => {
    // 弱点モードで再挑戦
    const settings = JSON.parse(sessionStorage.getItem('quiz_settings') || '{}');
    settings.mode = 'weak';
    settings.count = 'all';
    sessionStorage.setItem('quiz_settings', JSON.stringify(settings));
    window.location.href = 'quiz.html';
  });

  document.getElementById('btn-back-top').addEventListener('click', () => {
    window.location.href = 'index.html';
  });
}

/**
 * 章別正答率テーブルを描画する
 */
function renderChapterStats(chapterStats) {
  const container = document.getElementById('chapter-stats-container');
  container.innerHTML = '';

  Object.values(chapterStats).forEach(ch => {
    const acc = ch.total > 0 ? Math.round((ch.correct / ch.total) * 100) : 0;
    const row = document.createElement('div');
    row.className = 'chapter-stat-row';
    row.innerHTML = `
      <div class="chapter-stat-name">${ch.name}</div>
      <div class="chapter-stat-bar-wrap">
        <div class="chapter-stat-bar" style="width:${acc}%"></div>
      </div>
      <div class="chapter-stat-value">${ch.correct}/${ch.total}問 (${acc}%)</div>
    `;
    container.appendChild(row);
  });
}

/**
 * 間違えた問題の一覧を描画する（折りたたみ式）
 */
function renderWrongList(wrongResults) {
  const container = document.getElementById('wrong-list');
  container.innerHTML = '';

  if (wrongResults.length === 0) {
    container.innerHTML = '<p class="no-wrong">間違えた問題はありませんでした！</p>';
    return;
  }

  wrongResults.forEach((r, i) => {
    const item = document.createElement('div');
    item.className = 'wrong-item';
    const isCorrectStr = r.question.answer ? '○（正しい）' : '×（誤り）';
    item.innerHTML = `
      <div class="wrong-header" onclick="this.parentElement.classList.toggle('open')">
        <span class="wrong-num">問${i + 1}（${r.question.year}）</span>
        <span class="wrong-toggle">▼</span>
      </div>
      <div class="wrong-body">
        <p class="wrong-statement">${r.question.statement}</p>
        <p class="wrong-answer">正解：<strong>${isCorrectStr}</strong></p>
        <p class="wrong-explanation">${r.question.explanation}</p>
        <p class="wrong-law">根拠条文：${r.question.law_reference}</p>
      </div>
    `;
    container.appendChild(item);
  });
}

// ============================================================
// ユーティリティ
// ============================================================

/**
 * エラーメッセージを全画面に表示する
 * @param {string} message
 */
function showError(message) {
  const el = document.getElementById('error-message');
  if (el) {
    el.textContent = message;
    el.style.display = 'block';
  } else {
    // フォールバック
    document.body.innerHTML = `
      <div style="padding:2rem;text-align:center;font-family:sans-serif;">
        <h2>エラー</h2>
        <p>${message}</p>
        <a href="index.html">トップへ戻る</a>
      </div>
    `;
  }
}
