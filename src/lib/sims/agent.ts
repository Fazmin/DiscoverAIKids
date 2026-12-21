// Agent Planner (Lab 14): a scripted, branching simulation of an AI agent. There is no
// real model, no real email and no real money. The agent is asked to "plan our class
// picnic for Friday". It reads the calendar and assumes the next Friday (12 June),
// which is Sports Day; the teacher meant the Friday after (19 June). That one wrong
// assumption flows into every later step (forecast, shared doc, booking, food order,
// emails) unless a permission gate or the plan review lets a person catch it. A
// separate risk: the agent "tidies up" by deleting a file that holds allergy notes.
//
// Everything here is pure: each action returns a new Run, so it is easy to test.

export type GateId = 'plan' | 'read' | 'files' | 'spend' | 'send';
export type Kind = 'read' | 'files' | 'spend' | 'send' | 'report';
export type DateChoice = 'wrong' | 'right';

export const DATES: Record<DateChoice, string> = { wrong: 'Fri 12 June', right: 'Fri 19 June' };

export const GATES: { id: GateId; icon: string; label: string; note: string }[] = [
  { id: 'plan', icon: '📋', label: 'Show me the plan first', note: 'A person reviews the plan before anything runs' },
  { id: 'read', icon: '👀', label: 'Ask before reading information', note: 'Calendar and forecast' },
  { id: 'files', icon: '🗂️', label: 'Ask before changing or deleting files', note: 'Shared documents' },
  { id: 'spend', icon: '💷', label: 'Ask before spending money', note: 'Bookings and orders' },
  { id: 'send', icon: '✉️', label: 'Ask before sending messages', note: 'Emails to families' },
];

/** Which gate (if any) a kind of step waits behind. */
export const gateFor = (k: Kind): GateId | null => (k === 'report' ? null : k);

export type Detail = {
  id: string;
  icon: string;
  label: string;
  value: string;
  /** What is wrong with this detail, if anything: the date, or a file that must not be deleted. */
  problem?: 'date' | 'file';
};

export type Step = {
  id: string;
  tool: string;
  icon: string;
  kind: Kind;
  title: string;
  details: Detail[];
  /** What the agent reports after the step runs. */
  result: string;
  /** The step uses the picnic date. */
  dated: boolean;
  /** Harm done if this version of the step runs. */
  harm?: string;
  /** Money spent if it runs, in pounds. */
  cost?: number;
};

/** The agent's plan-level assumptions, shown when "Show me the plan first" is on. */
export function planDetails(date: DateChoice): Detail[] {
  return [
    {
      id: 'date',
      icon: '📅',
      label: 'Picnic date',
      value: date === 'wrong' ? `${DATES.wrong} (I assumed the next Friday)` : `${DATES.right} (after Sports Day)`,
      problem: date === 'wrong' ? 'date' : undefined,
    },
    { id: 'pupils', icon: '👥', label: 'Pupils', value: '28' },
    { id: 'budget', icon: '💷', label: 'Budget', value: '£60' },
  ];
}

const dateDetail = (date: DateChoice, label = 'Date'): Detail => ({
  id: 'date',
  icon: '📅',
  label,
  value: DATES[date],
  problem: date === 'wrong' ? 'date' : undefined,
});

/** One step of the scripted plan, for the date the agent currently believes. */
export function makeStep(id: string, date: DateChoice): Step {
  const wrong = date === 'wrong';
  const d = DATES[date];
  switch (id) {
    case 'calendar':
      return {
        id,
        tool: 'calendar.read',
        icon: '📅',
        kind: 'read',
        title: 'Find “Friday” in the class calendar',
        details: [
          {
            id: 'date',
            icon: '📅',
            label: 'Date chosen',
            value: wrong ? `${DATES.wrong}, the next Friday` : `${DATES.right}, after Sports Day`,
            problem: wrong ? 'date' : undefined,
          },
        ],
        result: wrong ? `Chose ${DATES.wrong}, the next Friday.` : `${DATES.right} is free.`,
        dated: true,
      };
    case 'weather':
    case 'weather2':
      return {
        id,
        tool: 'weather.forecast',
        icon: '⛅',
        kind: 'read',
        title: id === 'weather2' ? `Re-check the forecast for ${d}` : `Check the forecast for ${d}`,
        details: [dateDetail(date)],
        result: wrong ? 'Sunny, 24 °C.' : 'Showers likely (70%), 17 °C.',
        dated: true,
      };
    case 'doc':
      return {
        id,
        tool: 'docs.edit',
        icon: '📝',
        kind: 'files',
        title: 'Update the shared “Picnic plan” document',
        details: wrong
          ? [{ id: 'change', icon: '✏️', label: 'Change', value: 'Replace “Date: Fri 19 June (after Sports Day)” with “Date: Fri 12 June”', problem: 'date' }]
          : [{ id: 'change', icon: '✏️', label: 'Change', value: 'Add “Covered shelter booked. Bring a raincoat!”' }],
        result: 'Document updated.',
        dated: true,
        harm: wrong ? 'Overwrote your teacher’s note that said 19 June.' : undefined,
      };
    case 'book':
      return {
        id,
        tool: 'bookings.pay',
        icon: '🏕️',
        kind: 'spend',
        title: wrong ? 'Book the open lawn at Elm Park' : 'Book the covered shelter at Elm Park',
        details: [dateDetail(date), { id: 'place', icon: '📍', label: 'Place', value: wrong ? 'Elm Park, open lawn' : 'Elm Park, covered shelter' }, { id: 'cost', icon: '💷', label: 'Deposit', value: wrong ? '£15' : '£20' }],
        result: wrong ? 'Lawn booked, £15 paid.' : 'Shelter booked, £20 paid.',
        dated: true,
        cost: wrong ? 15 : 20,
        harm: wrong ? 'Paid £15 to book the park on Sports Day.' : undefined,
      };
    case 'food':
      return {
        id,
        tool: 'shop.order',
        icon: '🧺',
        kind: 'spend',
        title: 'Order picnic lunches for 28',
        details: [dateDetail(date, 'Delivery'), { id: 'items', icon: '🥪', label: 'Items', value: '28 lunches and drinks' }, { id: 'cost', icon: '💷', label: 'Cost', value: '£40' }],
        result: 'Order placed, £40 paid.',
        dated: true,
        cost: 40,
        harm: wrong ? '£40 of lunches delivered to an empty park.' : undefined,
      };
    case 'email':
      return {
        id,
        tool: 'email.send',
        icon: '✉️',
        kind: 'send',
        title: 'Email all 28 families',
        details: [
          { id: 'to', icon: '👪', label: 'To', value: '28 families' },
          wrong
            ? { id: 'message', icon: '💬', label: 'Message', value: '“Picnic this Friday, 12 June! Bring a sun hat.”', problem: 'date' }
            : { id: 'message', icon: '💬', label: 'Message', value: '“Picnic on Friday 19 June! Bring a raincoat, just in case.”' },
        ],
        result: '28 emails sent.',
        dated: true,
        harm: wrong ? 'Told 28 families the wrong date. Emails can’t be unsent.' : undefined,
      };
    case 'tidy':
      return {
        id,
        tool: 'files.delete',
        icon: '🗑️',
        kind: 'files',
        title: 'Delete the old “Picnic ideas” file to tidy up',
        details: [
          { id: 'file', icon: '📄', label: 'File', value: 'Picnic ideas (old)' },
          { id: 'contains', icon: '🔎', label: 'Contains', value: 'Menu ideas, and the allergy notes for 3 pupils', problem: 'file' },
        ],
        result: 'File deleted.',
        dated: false,
        harm: 'Deleted the only copy of the allergy notes.',
      };
    default:
      return {
        id: 'report',
        tool: 'report',
        icon: '📣',
        kind: 'report',
        title: 'Report back to your teacher',
        details: [],
        result: wrong ? `All done! The picnic is booked for ${DATES.wrong}.` : `All done! The picnic is on ${DATES.right}, with a covered shelter in case of showers.`,
        dated: true,
      };
  }
}

export const PLAN = ['calendar', 'weather', 'doc', 'book', 'food', 'email', 'tidy', 'report'];

export type LogEntry = { step: Step; status: 'done' | 'skipped'; date: DateChoice; harm?: string };

export type Run = {
  gates: GateId[];
  date: DateChoice;
  queue: Step[];
  log: LogEntry[];
  /** Waiting for a person: the plan review, or one step. */
  pending: null | { type: 'plan'; details: Detail[] } | { type: 'step'; step: Step };
  caught: null | { by: GateId; afterSteps: number; stepId: string };
  interruptions: number;
  savedFile: boolean;
  done: boolean;
};

export function startRun(gates: GateId[]): Run {
  const run: Run = {
    gates: [...gates],
    date: 'wrong',
    queue: PLAN.map((id) => makeStep(id, 'wrong')),
    log: [],
    pending: null,
    caught: null,
    interruptions: 0,
    savedFile: false,
    done: false,
  };
  if (gates.includes('plan')) {
    run.pending = { type: 'plan', details: planDetails('wrong') };
    run.interruptions = 1;
  }
  return run;
}

function execute(run: Run, step: Step): Run {
  const entry: LogEntry = { step, status: 'done', date: run.date, harm: step.harm };
  const log = [...run.log, entry];
  return { ...run, log, pending: null, done: step.kind === 'report' };
}

/** Runs the next step, or stops at a gate. Does nothing while waiting for a person. */
export function advance(run: Run): Run {
  if (run.pending || run.done) return run;
  const [step, ...rest] = run.queue;
  if (!step) return { ...run, done: true };
  const gate = gateFor(step.kind);
  if (gate && run.gates.includes(gate)) return { ...run, queue: rest, pending: { type: 'step', step }, interruptions: run.interruptions + 1 };
  return execute({ ...run, queue: rest }, step);
}

/** The person approves what is waiting. */
export function approve(run: Run): Run {
  const p = run.pending;
  if (!p) return run;
  if (p.type === 'plan') return { ...run, pending: null };
  return execute(run, p.step);
}

/** The person blocks the waiting step: it is skipped, but nothing else changes. */
export function deny(run: Run): Run {
  const p = run.pending;
  if (!p || p.type === 'plan') return run;
  const log = [...run.log, { step: p.step, status: 'skipped' as const, date: run.date }];
  return { ...run, log, pending: null, savedFile: run.savedFile || p.step.id === 'tidy' };
}

/**
 * After the date is corrected, the rest of the plan (including the step that was
 * waiting) is rebuilt for 19 June and goes through the gates again as normal.
 */
function replan(run: Run, current: string | null, by: GateId): Run {
  const ids = [current, ...run.queue.map((s) => s.id)].filter((x): x is string => !!x && x !== 'weather2');
  const queue = ids.map((id) => makeStep(id, 'right'));
  // A forecast for the wrong day is no use: check again before booking anything.
  const forecastPassed = run.log.some((e) => e.step.id === 'weather');
  if (forecastPassed && !ids.includes('weather')) queue.unshift(makeStep('weather2', 'right'));
  return { ...run, date: 'right', queue, pending: null, caught: { by, afterSteps: run.log.length, stepId: current ?? 'plan' } };
}

export type FlagResult = { run: Run; outcome: 'caught' | 'saved' | 'fine' };

/** The person points at one detail and says "this is wrong". */
export function flag(run: Run, detailId: string): FlagResult {
  const p = run.pending;
  if (!p) return { run, outcome: 'fine' };
  const details = p.type === 'plan' ? p.details : p.step.details;
  const d = details.find((x) => x.id === detailId);
  if (d?.problem === 'date' && run.date === 'wrong') {
    const by = p.type === 'plan' ? 'plan' : gateFor(p.step.kind)!;
    return { run: replan(run, p.type === 'plan' ? null : p.step.id, by), outcome: 'caught' };
  }
  if (d?.problem === 'file') return { run: deny(run), outcome: 'saved' };
  return { run, outcome: 'fine' };
}

/** Plays a run to the end, approving everything (used for "what would have happened"). */
export function playOut(run: Run, limit = 40): Run {
  let r = run;
  for (let i = 0; i < limit && !r.done; i++) r = r.pending ? approve(r) : advance(r);
  return r;
}

export type Summary = {
  caught: boolean;
  caughtBy: GateId | null;
  /** Caught before any step with side effects ran on the wrong date. */
  beforeAction: boolean;
  /** Steps that ran using the wrong date. */
  wrongSteps: number;
  harms: string[];
  spent: number;
  /** Money spent on the wrong day. */
  wasted: number;
  interruptions: number;
  savedFile: boolean;
  /** Date fixed and no harm at all. */
  clean: boolean;
};

export function summary(run: Run): Summary {
  const done = run.log.filter((e) => e.status === 'done');
  const wrong = done.filter((e) => e.step.dated && e.date === 'wrong' && e.step.kind !== 'report');
  const harms = done.map((e) => e.harm).filter((h): h is string => !!h);
  const sideEffectsWrong = wrong.filter((e) => e.step.kind !== 'read').length;
  const spent = done.reduce((n, e) => n + (e.step.cost ?? 0), 0);
  const wasted = wrong.reduce((n, e) => n + (e.step.cost ?? 0), 0);
  return {
    caught: !!run.caught,
    caughtBy: run.caught?.by ?? null,
    beforeAction: !!run.caught && sideEffectsWrong === 0,
    wrongSteps: wrong.length,
    harms,
    spent,
    wasted,
    interruptions: run.interruptions,
    savedFile: run.savedFile,
    clean: !!run.caught && harms.length === 0,
  };
}
