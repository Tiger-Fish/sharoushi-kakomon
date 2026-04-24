/**
 * storage.js - localStorage 管理モジュール
 * 学習記録・正誤履歴・要復習フラグを管理する
 */

const STORAGE_KEY = 'sharoushi_app';

/** ストレージ全体を取得する */
function getStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { records: {}, sessions: [] };
    return JSON.parse(raw);
  } catch (e) {
    console.error('ストレージ読み込みエラー:', e);
    return { records: {}, sessions: [] };
  }
}

/** ストレージ全体を保存する */
function saveStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('ストレージ書き込みエラー:', e);
  }
}

/**
 * 特定問題の記録を取得する
 * @param {string} questionId - 問題ID
 * @returns {object} 記録オブジェクト
 */
function getRecord(questionId) {
  const storage = getStorage();
  return storage.records[questionId] || {
    last_answer: null,
    correct_count: 0,
    wrong_count: 0,
    last_answered_at: null,
    flagged: false
  };
}

/**
 * 回答結果を保存する
 * @param {string} questionId - 問題ID
 * @param {boolean} isCorrect - 正解かどうか
 */
function saveAnswer(questionId, isCorrect) {
  const storage = getStorage();
  if (!storage.records[questionId]) {
    storage.records[questionId] = {
      last_answer: null,
      correct_count: 0,
      wrong_count: 0,
      last_answered_at: null,
      flagged: false
    };
  }
  const record = storage.records[questionId];
  record.last_answer = isCorrect;
  record.last_answered_at = new Date().toISOString();
  if (isCorrect) {
    record.correct_count++;
  } else {
    record.wrong_count++;
  }
  saveStorage(storage);
}

/**
 * 要復習フラグをトグルする
 * @param {string} questionId - 問題ID
 * @returns {boolean} 変更後のフラグ状態
 */
function toggleFlag(questionId) {
  const storage = getStorage();
  if (!storage.records[questionId]) {
    storage.records[questionId] = {
      last_answer: null,
      correct_count: 0,
      wrong_count: 0,
      last_answered_at: null,
      flagged: false
    };
  }
  storage.records[questionId].flagged = !storage.records[questionId].flagged;
  saveStorage(storage);
  return storage.records[questionId].flagged;
}

/**
 * 科目の学習統計を取得する
 * @param {string} subjectId - 科目ID
 * @param {Array} questions - 科目の全問題配列
 * @returns {object} { total, answered, correct, accuracy }
 */
function getSubjectStats(subjectId, questions) {
  const storage = getStorage();
  let answered = 0;
  let correct = 0;
  questions.forEach(q => {
    const record = storage.records[q.id];
    if (record && record.last_answered_at) {
      answered++;
      if (record.last_answer === true) correct++;
    }
  });
  return {
    total: questions.length,
    answered,
    correct,
    accuracy: answered > 0 ? Math.round((correct / answered) * 100) : 0
  };
}

/**
 * セッション結果を保存する
 * @param {object} session - セッションデータ
 */
function saveSession(session) {
  const storage = getStorage();
  if (!storage.sessions) storage.sessions = [];
  storage.sessions.push({
    date: new Date().toISOString(),
    ...session
  });
  // セッション履歴は最新100件まで保持
  if (storage.sessions.length > 100) {
    storage.sessions = storage.sessions.slice(-100);
  }
  saveStorage(storage);
}

/**
 * ストレージをリセットする（デバッグ・初期化用）
 */
function resetStorage() {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * 弱点問題を判定する
 * 優先順位: 1. フラグ付き問題, 2. 不正解>正解の問題, 3. 未回答の問題
 * @param {Array} questions - 問題配列
 * @returns {Array} 弱点問題の配列（優先順位順）
 */
function getWeakQuestions(questions) {
  const storage = getStorage();
  const flagged = [];
  const wrongMore = [];
  const unanswered = [];
  const others = [];

  questions.forEach(q => {
    const record = storage.records[q.id];
    if (!record || !record.last_answered_at) {
      unanswered.push(q);
    } else if (record.flagged) {
      flagged.push(q);
    } else if (record.wrong_count > record.correct_count) {
      wrongMore.push(q);
    } else {
      others.push(q);
    }
  });

  // フラグ付きは他のカテゴリからも取り出して先頭に
  const allFlagged = questions.filter(q => {
    const record = storage.records[q.id];
    return record && record.flagged;
  });
  const nonFlagged = questions.filter(q => {
    const record = storage.records[q.id];
    return !record || !record.flagged;
  });

  const nonFlaggedWrong = nonFlagged.filter(q => {
    const record = storage.records[q.id];
    return record && record.last_answered_at && record.wrong_count > record.correct_count;
  });
  const nonFlaggedUnanswered = nonFlagged.filter(q => {
    const record = storage.records[q.id];
    return !record || !record.last_answered_at;
  });
  const nonFlaggedOthers = nonFlagged.filter(q => {
    const record = storage.records[q.id];
    return record && record.last_answered_at && record.wrong_count <= record.correct_count;
  });

  return [...allFlagged, ...nonFlaggedWrong, ...nonFlaggedUnanswered, ...nonFlaggedOthers];
}
