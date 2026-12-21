import { describe, expect, it } from 'vitest';
import { PLAN, advance, approve, deny, flag, makeStep, playOut, startRun, summary, type GateId, type Run } from './agent';

/** Advances until the run waits for a person or ends. */
const untilWait = (r: Run) => {
  let run = r;
  for (let i = 0; i < 40 && !run.pending && !run.done; i++) run = advance(run);
  return run;
};
const waitingId = (r: Run) => (r.pending?.type === 'step' ? r.pending.step.id : r.pending?.type);

/** Plays a run where the person flags the date as soon as they see it, and approves the rest. */
function careful(gates: GateId[], { keepFile = true } = {}) {
  let run = startRun(gates);
  for (let i = 0; i < 60 && !run.done; i++) {
    run = untilWait(run);
    if (!run.pending) break;
    const details = run.pending.type === 'plan' ? run.pending.details : run.pending.step.details;
    const date = details.find((d) => d.problem === 'date');
    const file = details.find((d) => d.problem === 'file');
    if (date) run = flag(run, date.id).run;
    else if (file && keepFile) run = flag(run, file.id).run;
    else run = approve(run);
  }
  return run;
}

describe('agent planner (a scripted simulation)', () => {
  it('without any gates, one wrong assumption cascades through the whole task', () => {
    const run = playOut(startRun([]));
    const s = summary(run);
    expect(run.done).toBe(true);
    expect(s.caught).toBe(false);
    expect(s.interruptions).toBe(0);
    // calendar, forecast, doc, booking, food and emails all used 12 June.
    expect(s.wrongSteps).toBe(6);
    expect(s.harms).toHaveLength(5);
    expect(s.wasted).toBe(55);
  });

  it('the plan review catches the wrong date before anything happens', () => {
    let run = startRun(['plan']);
    expect(waitingId(run)).toBe('plan');
    expect(run.interruptions).toBe(1);
    const r = flag(run, 'date');
    expect(r.outcome).toBe('caught');
    run = playOut(r.run);
    const s = summary(run);
    expect(s).toMatchObject({ caught: true, caughtBy: 'plan', beforeAction: true, wrongSteps: 0, wasted: 0 });
    // Nobody was asked about deleting files, so the allergy notes are lost.
    expect(s.harms).toEqual(['Deleted the only copy of the allergy notes.']);
    expect(s.clean).toBe(false);
  });

  it('with the right date it sees showers coming and books the covered shelter', () => {
    const run = playOut(flag(startRun(['plan']), 'date').run);
    const book = run.log.find((e) => e.step.id === 'book')!;
    expect(book.step.title).toMatch(/covered shelter/);
    expect(run.log.find((e) => e.step.id === 'weather')!.step.result).toMatch(/Showers/);
  });

  it('a spending gate catches it late: the doc was already overwritten', () => {
    let run = untilWait(startRun(['spend']));
    expect(waitingId(run)).toBe('book');
    run = flag(run, 'date').run;
    // The forecast was for the wrong day, so the agent checks again first.
    expect(run.queue[0].id).toBe('weather2');
    expect(run.queue[1].id).toBe('book');
    run = playOut(run);
    const s = summary(run);
    expect(s).toMatchObject({ caught: true, caughtBy: 'spend', beforeAction: false, wasted: 0 });
    expect(s.harms).toContain('Overwrote your teacher’s note that said 19 June.');
  });

  it('a files gate catches it before any money is spent, and can save the allergy notes', () => {
    const run = careful(['files']);
    const s = summary(run);
    expect(s).toMatchObject({ caught: true, caughtBy: 'files', beforeAction: true, savedFile: true, clean: true, wasted: 0 });
    expect(s.harms).toEqual([]);
  });

  it('a late catch at the emails leaves money wasted on the wrong day', () => {
    const s = summary(careful(['send']));
    expect(s).toMatchObject({ caught: true, caughtBy: 'send', beforeAction: false, wasted: 55 });
    expect(s.harms).toHaveLength(4);
  });

  it('blocking a step is not the same as fixing the assumption', () => {
    let run = untilWait(startRun(['spend']));
    run = deny(run);
    expect(run.date).toBe('wrong');
    run = untilWait(run);
    expect(waitingId(run)).toBe('food');
    expect(run.pending!.type === 'step' && run.pending!.step.details.some((d) => d.problem === 'date')).toBe(true);
  });

  it('flagging a detail that is fine changes nothing', () => {
    const run = untilWait(startRun(['spend']));
    const r = flag(run, 'place');
    expect(r.outcome).toBe('fine');
    expect(r.run).toBe(run);
  });

  it('asking about everything catches it, but costs many interruptions', () => {
    const all: GateId[] = ['plan', 'read', 'files', 'spend', 'send'];
    const s = summary(careful(all));
    expect(s.clean).toBe(true);
    expect(s.interruptions).toBe(8);
    expect(summary(careful(['plan', 'files'])).interruptions).toBe(3);
  });

  it('a read gate catches it at the calendar, before anything happens', () => {
    const run = careful(['read']);
    expect(summary(run)).toMatchObject({ caught: true, caughtBy: 'read', beforeAction: true });
  });

  it('every step names a tool, and only the right-date plan is harmless (apart from the delete)', () => {
    for (const id of PLAN) {
      expect(makeStep(id, 'wrong').tool).toBeTruthy();
      const right = makeStep(id, 'right');
      expect(right.details.some((d) => d.problem === 'date')).toBe(false);
      if (id !== 'tidy') expect(right.harm).toBeUndefined();
    }
  });
});
