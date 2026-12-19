import type {
  StudyBuddyGradeRequest,
  StudyBuddyPaper,
  StudyBuddyTheory,
  StudyBuddyTheoryAiResult,
} from "./types";

export function answeredTheoryCount(
  theory: StudyBuddyTheory[],
  answers: Record<string, string>,
): number {
  return theory.reduce(
    (count, question) =>
      count + ((answers[question.id] ?? "").trim() ? 1 : 0),
    0,
  );
}

export function buildTheoryGradeRequest(
  paper: StudyBuddyPaper,
  answers: Record<string, string>,
): StudyBuddyGradeRequest {
  const answerList = paper.theory.map((question) => ({
    question_id: question.id,
    answer: answers[question.id] ?? "",
  }));
  if (paper.paper_id) {
    return { paper_id: paper.paper_id, answers: answerList };
  }
  return {
    card_ids: paper.theory
      .map((question) => question.card_id)
      .filter((cardId) => cardId > 0),
    answers: answerList,
  };
}

export function applyTheoryGradeResults(
  results: StudyBuddyTheoryAiResult[],
  previous: Record<string, number>,
): Record<string, number> {
  const next = { ...previous };
  for (const result of results) {
    if (result.graded) next[result.id] = result.score;
  }
  return next;
}

export function theoryFeedbackMap(
  results: StudyBuddyTheoryAiResult[],
): Record<string, string> {
  const feedback: Record<string, string> = {};
  for (const result of results) {
    const text = result.feedback.trim();
    if (result.graded && text) feedback[result.id] = text;
  }
  return feedback;
}
