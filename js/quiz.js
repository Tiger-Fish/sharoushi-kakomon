/**
 * quiz.js - 出題・採点ロジック
 * 問題の読み込み・フィルタリング・並び替えを担当する
 */

// 現在のクイズセッション状態
let currentSession = {
  questions: [],
  currentIndex: 0,
  results: [],
  settings: null,
  subjectData: null
};

/**
 * 全科目の設定（ファイル名マッピング）
 * data/フォルダのJSONファイル名に対応
 */
const SUBJECT_FILES = {
  rodo_kijun:    'rodo_kijun.json',
  anzen_eisei:   'anzen_eisei.json',
  rosai:         'rosai.json',
  koyo:          'koyo.json',
  choshu:        'choshu.json',
  rodo_ippan:    'rodo_ippan.json',
  shakai_ippan:  'shakai_ippan.json',
  kenpo:         'kenpo.json',
  kosei_nenkin:  'kosei_nenkin.json',
  kokumin_nenkin:'kokumin_nenkin.json'
};

/**
 * JSONファイルから科目データを読み込む
 * @param {string} subjectId - 科目ID
 * @returns {Promise<object>} 科目データ
 */
async function loadSubjectData(subjectId) {
  const filename = SUBJECT_FILES[subjectId];
  if (!filename) throw new Error(`科目ID "${subjectId}" が見つかりません`);

  // fetchのURLは現在のページ（HTML）からの相対パスで解決される
  // index.html / quiz.html / result.html はすべてルートにあるので data/ で統一
  const url = `data/${filename}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`データの読み込みに失敗しました: ${url} (${res.status})`);
  return await res.json();
}

/**
 * 科目データからフラットな問題配列を取得する
 * @param {object} subjectData
 * @returns {Array}
 */
function flattenQuestions(subjectData) {
  const questions = [];
  subjectData.chapters.forEach(ch => {
    ch.questions.forEach(q => {
      questions.push({
        ...q,
        chapter_name: ch.chapter_name
      });
    });
  });
  return questions;
}

/**
 * 年度・章フィルターを適用する
 * @param {Array} questions - 全問題
 * @param {object} settings - フィルター設定
 * @returns {Array} フィルター後の問題
 */
function filterQuestions(questions, settings) {
  let filtered = questions;

  // 年度フィルター
  if (settings.years && settings.years.length > 0) {
    filtered = filtered.filter(q => settings.years.includes(q.year_num));
  }

  // 章フィルター
  if (settings.chapters && settings.chapters.length > 0) {
    filtered = filtered.filter(q => settings.chapters.includes(q.chapter_id));
  }

  return filtered;
}

/**
 * 出題順に並び替える
 * @param {Array} questions
 * @param {string} order - 'range'(範囲順) | 'year'(出題順) | 'random'
 * @returns {Array}
 */
function sortQuestions(questions, order) {
  const arr = [...questions];
  if (order === 'range') {
    // 章順 → 年度順
    arr.sort((a, b) => {
      if (a.chapter_id !== b.chapter_id) return a.chapter_id.localeCompare(b.chapter_id);
      return a.year_num - b.year_num;
    });
  } else if (order === 'year') {
    // 年度順 → IDの番号順
    arr.sort((a, b) => {
      if (a.year_num !== b.year_num) return a.year_num - b.year_num;
      return a.id.localeCompare(b.id);
    });
  } else if (order === 'random') {
    // Fisher-Yates シャッフル
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
  return arr;
}

/**
 * 出題数を制限する
 * @param {Array} questions
 * @param {number|string} count - 数値 or 'all'
 * @returns {Array}
 */
function limitQuestions(questions, count) {
  if (count === 'all' || !count) return questions;
  const n = parseInt(count, 10);
  return questions.slice(0, n);
}

/**
 * クイズセッションを初期化する
 * @param {object} subjectData - 科目データ
 * @param {object} settings - 出題設定
 */
function initSession(subjectData, settings) {
  let questions = flattenQuestions(subjectData);

  // フィルター適用
  questions = filterQuestions(questions, settings);

  // 弱点モードの場合は優先順位付け
  if (settings.mode === 'weak') {
    questions = getWeakQuestions(questions);
  } else {
    // 通常モード: 並び替え
    questions = sortQuestions(questions, settings.order);
  }

  // 出題数制限
  questions = limitQuestions(questions, settings.count);

  currentSession = {
    questions,
    currentIndex: 0,
    results: [],
    settings,
    subjectData
  };

  return currentSession;
}

/**
 * 現在の問題を取得する
 * @returns {object|null} 問題データ or null（終了時）
 */
function getCurrentQuestion() {
  if (currentSession.currentIndex >= currentSession.questions.length) return null;
  return currentSession.questions[currentSession.currentIndex];
}

/**
 * 回答を記録して次の問題へ進む
 * @param {boolean} userAnswer - ユーザーの回答（true=○, false=×）
 * @returns {object} 採点結果 { isCorrect, question }
 */
function answerQuestion(userAnswer) {
  const question = getCurrentQuestion();
  if (!question) return null;

  const isCorrect = userAnswer === question.answer;

  // 結果を記録
  currentSession.results.push({
    question,
    userAnswer,
    isCorrect
  });

  // localStorageに保存
  saveAnswer(question.id, isCorrect);

  return { isCorrect, question };
}

/**
 * 次の問題へ進む
 */
function nextQuestion() {
  currentSession.currentIndex++;
}

/**
 * セッションが完了したか確認する
 * @returns {boolean}
 */
function isSessionComplete() {
  return currentSession.currentIndex >= currentSession.questions.length;
}

/**
 * セッション結果のサマリーを取得する
 * @returns {object}
 */
function getSessionSummary() {
  const results = currentSession.results;
  const correct = results.filter(r => r.isCorrect).length;
  const total = results.length;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

  // 章別集計
  const chapterStats = {};
  results.forEach(r => {
    const chId = r.question.chapter_id;
    const chName = r.question.chapter_name;
    if (!chapterStats[chId]) {
      chapterStats[chId] = { name: chName, correct: 0, total: 0 };
    }
    chapterStats[chId].total++;
    if (r.isCorrect) chapterStats[chId].correct++;
  });

  return {
    correct,
    total,
    accuracy,
    chapterStats,
    results,
    subject: currentSession.subjectData ? currentSession.subjectData.subject : '',
    subjectId: currentSession.settings ? currentSession.settings.subjectId : ''
  };
}

/**
 * セッションデータをsessionStorageに保存する（result.htmlへの受け渡し用）
 * @param {object} summary
 */
function saveSessionToTemp(summary) {
  sessionStorage.setItem('quiz_result', JSON.stringify(summary));
}

/**
 * sessionStorageからセッション結果を取得する
 * @returns {object|null}
 */
function loadSessionFromTemp() {
  try {
    const raw = sessionStorage.getItem('quiz_result');
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
