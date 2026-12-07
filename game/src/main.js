// Browser boot: either a deterministic screenshot scene (?shot=...) or the
// live game — human on Azure Athletic, AI on Ember Rovers, synthesized
// sound, fixed-step simulation with a rendered interpolation-free loop.
import { createAudio } from "./audio.js";
import { createInput } from "./input.js";
import { renderWorld } from "./render.js";
import { runShotScene } from "./shots.js";
import { createWorld, drainEvents, stepWorld } from "./sim.js";

const canvas = document.getElementById("pitch");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);

if (params.has("shot")) {
  runShotScene(ctx, params);
} else {
  startLiveGame();
}

function pickControlled(world) {
  // The human plays whichever Azure outfielder is closest to the ball.
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== 0 || p.isKeeper) continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function startLiveGame() {
  const seed = (Date.now() % 100000) + 1;
  const world = createWorld(seed);
  const input = createInput();
  const audio = createAudio();
  let controlled = pickControlled(world);
  let charge = 0;
  let wasShoot = false;
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;

  window.addEventListener("pointerdown", () => audio.unlock(), { once: true });
  window.addEventListener("keydown", () => audio.unlock(), { once: true });

  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      controlled = pickControlled(world);
      const move = input.moveVector();
      const intent = {
        moveX: move.x, moveY: move.y,
        sprint: input.sprint(), action: null,
      };
      const owner = world.ball.owner;
      if (input.consumePress("KeyZ") && owner === controlled) {
        // Pass to the team-mate nearest the aim direction (or straight ahead).
        let target = null;
        let bestScore = -Infinity;
        for (const q of world.players) {
          if (q.team !== 0 || q === controlled || q.isKeeper) continue;
          const dx = q.x - controlled.x;
          const dy = q.y - controlled.y;
          const d = Math.hypot(dx, dy) || 1;
          const aimX = move.active ? move.x : controlled.faceX;
          const aimY = move.active ? move.y : controlled.faceY;
          const score = (dx / d) * aimX + (dy / d) * aimY - d * 0.001;
          if (score > bestScore) { bestScore = score; target = q; }
        }
        if (target) intent.action = { type: "pass", target, through: input.sprint() };
      }
      if (input.shootHeld() && owner === controlled) {
        charge = Math.min(1, charge + STEP / 0.85);
        wasShoot = true;
      } else if (wasShoot) {
        if (owner === controlled) {
          intent.action = { type: "shoot", power: 0.3 + charge * 0.7 };
        }
        charge = 0;
        wasShoot = false;
      }
      if (input.consumePress("KeyC") && owner !== controlled) {
        intent.action = { type: "tackle" };
      }
      world.human = { player: controlled, intent };
      stepWorld(world, STEP);
      for (const ev of drainEvents(world)) {
        if (ev.type === "goal") audio.goalCheer();
        else if (ev.type === "shoot") audio.kick(ev.power ?? 0.7);
        else if (ev.type === "pass") audio.pass();
        else if (ev.type === "tackle") audio.tackle();
        else if (ev.type === "post") audio.post();
        else if (ev.type === "save") audio.save();
        else if (ev.type === "fulltime") audio.whistle(3);
        else if (ev.type === "distribute") audio.kick(0.5);
      }
      acc -= STEP;
    }
    renderWorld(ctx, world, now / 1000, controlled);
    if (charge > 0 && world.ball.owner === controlled) {
      // Shot-charge ring around the controlled player.
      const s = { x: controlled.x, y: controlled.y };
      ctx.strokeStyle = "#ffd23e";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(
        640 + s.x, 86 + 295 + s.y, 22,
        -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2,
      );
      ctx.stroke();
    }
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
