(function (root) {
  'use strict';

  const copy = (pet, patch) => Object.assign({}, pet, patch);
  const initial = { index: 0, correct: 0, attempts: 0, done: false };

  function state(pet, cityId) {
    return Object.assign({}, initial, pet.quiz?.[cityId] ?? {});
  }

  function completed(pet, cityId, story) {
    return Boolean(story.quizzes?.[cityId]?.length && state(pet, cityId).done);
  }

  function answer(pet, cityId, optionIndex, story, now = Date.now()) {
    const questions = story.quizzes?.[cityId] ?? [];
    const current = state(pet, cityId);
    const question = questions[current.index];
    if (current.done || !question) return { pet, changed: false, ok: current.done, done: current.done, question: null };

    const attempts = current.attempts + 1;
    const ok = optionIndex === question.correct;
    if (!ok) {
      return {
        pet: copy(pet, { quiz: Object.assign({}, pet.quiz, { [cityId]: Object.assign({}, current, { attempts }) }) }),
        changed: true, ok: false, done: false, question,
      };
    }

    const index = current.index + 1;
    const done = index === questions.length;
    const next = Object.assign({}, current, { index, correct: current.correct + 1, attempts, done });
    let badges = pet.badges ?? [];
    if (done && !badges.some((badge) => badge.cityId === cityId)) {
      badges = [{ id: `city-expert-${cityId}`, cityId, at: now }].concat(badges);
    }
    return {
      pet: copy(pet, { quiz: Object.assign({}, pet.quiz, { [cityId]: next }), badges }),
      changed: true, ok: true, done, question,
    };
  }

  const api = { state, completed, answer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HVQuiz = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
