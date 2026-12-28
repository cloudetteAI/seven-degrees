(function (root) {
  "use strict";

  var LENGTHS = [25, 50];
  var DOMAIN_ORDER = ["d1", "d2", "d3", "d4"];
  var SAMPLE_25 = { d1: 7, d2: 9, d3: 5, d4: 4 };

  function isValidLength(value) {
    return value === 25 || value === 50;
  }

  function shuffle(list, randomFn) {
    var items = (list || []).slice();
    var rand = typeof randomFn === "function" ? randomFn : Math.random;
    for (var i = items.length - 1; i > 0; i -= 1) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return items;
  }

  function byDomain(bank) {
    var groups = { d1: [], d2: [], d3: [], d4: [] };
    (bank || []).forEach(function (question) {
      if (groups[question.domain]) groups[question.domain].push(question);
    });
    return groups;
  }

  function sampleQuestions(bank, length, randomFn) {
    var questions = bank || [];
    if (length === 50 || length >= questions.length) return shuffle(questions, randomFn);
    var groups = byDomain(questions);
    var picked = [];
    DOMAIN_ORDER.forEach(function (domain) {
      var need = SAMPLE_25[domain] || 0;
      picked = picked.concat(shuffle(groups[domain], randomFn).slice(0, need));
    });
    if (picked.length < 25) {
      var used = {};
      picked.forEach(function (question) { used[question.id] = true; });
      shuffle(questions, randomFn).forEach(function (question) {
        if (picked.length >= 25 || used[question.id]) return;
        picked.push(question);
        used[question.id] = true;
      });
    }
    return shuffle(picked, randomFn);
  }

  function questionsFromIds(bank, ids) {
    var map = {};
    (bank || []).forEach(function (question) { map[question.id] = question; });
    return (ids || []).map(function (id) { return map[id]; }).filter(Boolean);
  }

  function domainFeedback(questions, answers, domains) {
    var labels = {};
    (domains || []).forEach(function (domain) {
      labels[domain.id] = domain.short || domain.title || domain.id;
    });
    var rows = DOMAIN_ORDER.map(function (domain) {
      return { id: domain, label: labels[domain] || domain, correct: 0, total: 0 };
    });
    var index = {};
    rows.forEach(function (row) { index[row.id] = row; });
    (questions || []).forEach(function (question) {
      var row = index[question.domain];
      if (!row) return;
      row.total += 1;
      if (answers && answers[question.id] === question.answer) row.correct += 1;
    });
    return rows.filter(function (row) { return row.total > 0; });
  }

  function inspectBank(bank) {
    var questions = bank || [];
    var ids = {};
    var prompts = {};
    var domains = { d1: 0, d2: 0, d3: 0, d4: 0 };
    var errors = [];
    questions.forEach(function (question, index) {
      if (!question || typeof question !== "object") {
        errors.push("Question " + index + " is missing.");
        return;
      }
      if (!question.id || ids[question.id]) errors.push("Duplicate or missing id at " + index);
      ids[question.id] = true;
      var prompt = String(question.prompt || "").trim();
      if (!prompt || prompts[prompt]) errors.push("Duplicate or missing prompt for " + question.id);
      prompts[prompt] = true;
      if (!Array.isArray(question.choices) || question.choices.length < 2) {
        errors.push("Question " + question.id + " needs choices.");
      }
      if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= (question.choices || []).length) {
        errors.push("Question " + question.id + " has an invalid answer index.");
      }
      if (!String(question.explanation || "").trim()) {
        errors.push("Question " + question.id + " is missing an explanation.");
      }
      if (!domains.hasOwnProperty(question.domain)) {
        errors.push("Question " + question.id + " has an unknown domain.");
      } else {
        domains[question.domain] += 1;
      }
    });
    return {
      ok: errors.length === 0 && questions.length === 50,
      count: questions.length,
      domains: domains,
      errors: errors
    };
  }

  root.StudyPretest = {
    LENGTHS: LENGTHS,
    SAMPLE_25: SAMPLE_25,
    isValidLength: isValidLength,
    sampleQuestions: sampleQuestions,
    questionsFromIds: questionsFromIds,
    domainFeedback: domainFeedback,
    inspectBank: inspectBank
  };
})(typeof window !== "undefined" ? window : globalThis);
