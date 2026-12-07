// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. Screens: title at kick-off, play, paused, and the full-time screen; Enter
// starts and restarts, P pauses, and the whistle and crowd sound on their events.
//
// ?seed=N fixes the match's random source. ?shot=start|play|goal|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_SAVE, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { now: scene.now });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    announce('Kick-off. Azure Athletic against Ember Rovers.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const viewNow = now / 1000;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }

    if (screen === SCREEN_PLAY) {
      const intent = {
        move: input.move(),
        sprint: input.sprint(),
        pass: input.takePass(),
        shoot: input.takeShoot(),
        clickShot: input.takeClickShot(),
        aim: input.aim(),
      };
      let first = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const events = world.step(STEP, first ? intent : { ...intent, pass: false, shoot: false, clickShot: null });
        first = false;
        accumulator -= STEP;
        if (events & EVENT_KICK) sound.kick();
        if (events & EVENT_SAVE) sound.kick();
        if (events & EVENT_WHISTLE && world.state.phase === 'play') sound.whistle();
        if (events & EVENT_GOAL) {
          sound.cheer();
          sound.whistle();
          announce(`Goal! Azure ${world.state.score[0]}, Ember ${world.state.score[1]}.`);
        }
        if (world.state.phase === 'over') {
          screen = SCREEN_OVER;
          sound.whistle(true);
          announce(`Full time. Azure ${world.state.score[0]}, Ember ${world.state.score[1]}.`);
        }
      }
    } else {
      accumulator = 0;
      input.takePass();
      input.takeShoot();
      input.takeClickShot();
    }
    renderer.draw(world.state, screen, { now: viewNow });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Derby Day. Press Enter to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
