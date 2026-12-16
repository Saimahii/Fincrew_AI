import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FEATURE_TOUR_ORDER,
  FEATURE_TOURS,
  createTourState,
  getCurrentTourStep,
  tourNext,
  tourBack,
  tourRepeat,
  tourPause,
  tourResume,
  tourExit,
  matchTourTrigger,
} from '../src/utils/guidedTour.js';

test('every feature tour definition includes code-grounded explanations, formulas, limits, and how-to-try', () => {
  assert.equal(FEATURE_TOUR_ORDER.length, 7);
  for (const id of FEATURE_TOUR_ORDER) {
    const def = FEATURE_TOURS[id];
    assert.ok(def, `Missing feature definition for ${id}`);
    assert.ok(def.title && def.title.length > 3);
    assert.ok(def.view && def.view.length > 0);
    assert.ok(def.highlightTarget && def.highlightTarget.length > 0);
    assert.ok(def.whatItDoes && def.whatItDoes.length > 20);
    assert.ok(def.whyUseful && def.whyUseful.length > 20);
    assert.ok(def.howCalculated && def.howCalculated.length > 20);
    assert.ok(def.limits && def.limits.length > 20);
    assert.ok(def.howToTry && def.howToTry.length > 15);
    assert.ok(def.spokenScript && def.spokenScript.length > 20);
  }
  // Verify paper trading tour explicitly guarantees read-only safety
  assert.match(FEATURE_TOURS.paper_trading.limits, /never execute trades/i);
  assert.match(FEATURE_TOURS.analytics.howCalculated, /exp\(\(mu/i);
  assert.match(FEATURE_TOURS.watcher.howCalculated, /priceThreshold/i);
});

test('full tour transitions cleanly through next, back, repeat, pause, resume, and exit', () => {
  let state = createTourState('all');
  assert.equal(state.steps.length, 7);
  assert.equal(state.stepIndex, 0);
  assert.equal(getCurrentTourStep(state).id, 'stage');

  // Back at start stays at index 0
  const backAtStart = tourBack(state);
  assert.equal(backAtStart.atStart, true);
  assert.equal(backAtStart.state.stepIndex, 0);

  // Next advances to step 1 (verification)
  const step2 = tourNext(state);
  assert.equal(step2.completed, false);
  state = step2.state;
  assert.equal(state.stepIndex, 1);
  assert.equal(getCurrentTourStep(state).id, 'verification');

  // Repeat increments repeat counter without advancing
  state = tourRepeat(state);
  assert.equal(state.stepIndex, 1);
  assert.equal(state.repeatCounter, 1);

  // Pause & resume for mid-tour question
  state = tourPause(state, 'question');
  assert.equal(state.paused, true);
  assert.equal(state.pauseReason, 'question');
  state = tourResume(state);
  assert.equal(state.paused, false);
  assert.equal(state.pauseReason, null);
  assert.equal(state.stepIndex, 1);

  // Back returns to step 0
  const backTo0 = tourBack(state);
  assert.equal(backTo0.atStart, false);
  state = backTo0.state;
  assert.equal(state.stepIndex, 0);

  // Exit clears tour state cleanly
  const exited = tourExit();
  assert.equal(exited, null);
  assert.equal(getCurrentTourStep(exited), null);
});

test('single-feature tour runs only the requested feature and completes on next', () => {
  const watcherTour = createTourState('watcher');
  assert.equal(watcherTour.scope, 'watcher');
  assert.equal(watcherTour.steps.length, 1);
  assert.equal(getCurrentTourStep(watcherTour).id, 'watcher');
  assert.equal(getCurrentTourStep(watcherTour).view, 'phase3');

  const done = tourNext(watcherTour);
  assert.equal(done.completed, true);
  assert.equal(done.state, null);

  const tradeTour = createTourState('paper_trading');
  assert.equal(tradeTour.steps.length, 1);
  assert.equal(getCurrentTourStep(tradeTour).view, 'trade');
});

test('trigger matcher handles full-app, single-feature, active tour controls, and never hijacks normal analytical questions', () => {
  assert.deepEqual(matchTourTrigger('show me how to use this app', false), { type: 'start', scope: 'all' });
  assert.deepEqual(matchTourTrigger('I am new, show me the whole app', false), { type: 'start', scope: 'all' });
  assert.deepEqual(matchTourTrigger('teach me paper trading', false), { type: 'start', scope: 'paper_trading' });
  assert.deepEqual(matchTourTrigger('Only teach me the watcher', false), { type: 'start', scope: 'watcher' });

  // Active tour controls
  assert.deepEqual(matchTourTrigger('next', true), { type: 'control', control: 'next' });
  assert.deepEqual(matchTourTrigger('back', true), { type: 'control', control: 'back' });
  assert.deepEqual(matchTourTrigger('repeat', true), { type: 'control', control: 'repeat' });
  assert.deepEqual(matchTourTrigger('pause', true), { type: 'control', control: 'pause' });
  assert.deepEqual(matchTourTrigger('resume tour', true), { type: 'control', control: 'resume' });
  assert.deepEqual(matchTourTrigger('exit', true), { type: 'control', control: 'exit' });

  // Normal analytical questions MUST NOT trigger the tour!
  assert.equal(matchTourTrigger('Explain Bear risk', false), null);
  assert.equal(matchTourTrigger('Explain NVDA valuation and RSI', false), null);
  assert.equal(matchTourTrigger('What do you think, can I invest in NVDA?', false), null);
  assert.equal(matchTourTrigger('What about its P/E?', true), null);
});
