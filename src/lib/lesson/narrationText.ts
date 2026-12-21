import type { QuestionView, Step } from '$lib/api/types';

/** What "Read to me" says for a step. */
export function narrationText(step: Step, questions: QuestionView[]): string {
  switch (step.type) {
    case 'story':
      return step.lines.join(' ');
    case 'concept':
      return [step.title, step.text].filter(Boolean).join('. ');
    case 'activity':
      return [step.title, step.instructions].filter(Boolean).join('. ');
    case 'checkpoint':
      return questions.find((q) => q.id === step.questionId)?.prompt ?? '';
    case 'didYouKnow':
      return '';
    case 'reflect':
      return step.prompt;
    case 'celebrate':
      return step.text ?? 'Lesson complete!';
  }
}
