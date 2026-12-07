// Deterministic screenshot scenes. The page is opened with
// ?shot=<scene>&seed=<n>; the scene is built from the seeded simulation
// alone, rendered once, and flagged ready on window.__sceneReady so the
// capture script can grab a real frame of the game's own code.
import { createWorld, stepWorld } from "./sim.js";
import { renderWorld } from "./render.js";

const STEP = 1 / 30;

function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps && world.phase !== "fulltime"; i += 1) {
    stepWorld(world, STEP);
  }
}

export function buildScene(name, seed) {
  const world = createWorld(seed);
  if (name === "kickoff") {
    return { world, t: 0 };
  }
  if (name === "play") {
    simulate(world, 34);
    if (world.phase === "goal") stepWorld(world, STEP);
    return { world, t: 1.2 };
  }
  if (name === "goal") {
    // Play until a goal happens (deterministic for a given seed), then
    // freeze inside the celebration window.
    let guard = 0;
    while (world.phase !== "goal" && world.phase !== "fulltime" && guard < 20000) {
      stepWorld(world, STEP);
      guard += 1;
    }
    if (world.phase !== "goal") {
      // Fallback for a goalless seed: stage the banner state directly.
      world.score[0] = 1;
      world.lastGoalTeam = 0;
      world.goalScorer = "AZU #5";
      world.phase = "goal";
      world.phaseT = 0;
    }
    world.phaseT = 0.9;
    return { world, t: 2.4 };
  }
  // "end": run the whole compressed match and show the full-time screen.
  simulate(world, 400);
  world.phase = "fulltime";
  return { world, t: 0 };
}

export function runShotScene(ctx, params) {
  const name = params.get("shot") || "kickoff";
  const seed = Number(params.get("seed") || "1") || 1;
  const { world, t } = buildScene(name, seed);
  renderWorld(ctx, world, t, null);
  window.__sceneReady = true;
  window.__sceneName = name;
  return world;
}
