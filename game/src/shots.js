// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real match
// forward with both teams on autopilot (botMode) from a fresh world for a fixed number
// of steps, so the frame is what a real game looks like and the same seed always gives
// the same frame: kick-off for start, open play with a goal already scored for play,
// the moment just after a goal for goal, and the full-time screen for end.
import { STEP } from './config.js';
import { EVENT_GOAL } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const MAX_STEPS = 60 * 220;

function runUntil(world, predicate, cap) {
  let steps = 0;
  while (!predicate() && steps < cap) {
    world.step(STEP, null);
    steps += 1;
  }
  return steps;
}

export function stageShot(name, world) {
  world.reset();
  world.state.botMode = true;
  const state = world.state;

  if (name === 'play') {
    // Play until a goal has gone in and open play has resumed, so the frame shows a
    // live match with a scoreline, not a kick-off.
    runUntil(world, () => state.score[0] + state.score[1] >= 1 && state.phase === 'play' && state.time > 8, MAX_STEPS);
    runUntil(world, () => state.phase === 'play' && state.ball.owner !== null, 60 * 20);
    for (let i = 0; i < 60; i += 1) world.step(STEP, null);
    if (state.phase === 'over') {
      // The whole match ran out without a pause in play: fall back to a fresh start.
      world.reset();
      world.state.botMode = true;
      for (let i = 0; i < 60 * 18; i += 1) world.step(STEP, null);
    }
    return { screen: SCREEN_PLAY, now: 3.1 };
  }

  if (name === 'goal') {
    let sawGoal = false;
    for (let i = 0; i < MAX_STEPS && !sawGoal; i += 1) {
      sawGoal = (world.step(STEP, null) & EVENT_GOAL) !== 0;
    }
    // A beat into the celebration: banner up, crowd bouncing, players around the scorer.
    for (let i = 0; i < 42; i += 1) world.step(STEP, null);
    return { screen: SCREEN_GOAL, now: 2.2 };
  }

  if (name === 'end') {
    runUntil(world, () => state.phase === 'over', MAX_STEPS);
    return { screen: SCREEN_OVER, now: 4.0 };
  }

  // start: the teams lined up at kick-off under the title.
  return { screen: SCREEN_TITLE, now: 1.2 };
}
