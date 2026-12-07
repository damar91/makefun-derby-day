// Team AI: two-man pressing without the ball, shape-keeping off the ball,
// and simple build-up play with the ball — ground passes, through balls into
// space, and shots once inside range.
import { PITCH, TEAMS, TUNING } from "./config.js";

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestOpponent(world, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of world.players) {
    if (q.team === p.team) continue;
    const d = dist(p, q);
    if (d < bestD) { bestD = d; best = q; }
  }
  return best;
}

function moveToward(p, tx, ty, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy) || 1;
  return {
    moveX: d > 4 ? dx / d : 0,
    moveY: d > 4 ? dy / d : 0,
    sprint: Boolean(sprint),
    action: null,
  };
}

// Rank of this player among his team's chasers of the ball carrier:
// only the closest TUNING.pressersPerTeam players press, the rest hold shape.
function pressRank(world, p) {
  const carrier = world.ball.owner;
  if (!carrier) return 99;
  const mates = world.players
    .filter((q) => q.team === p.team && !q.isKeeper)
    .sort((a, b) => dist(a, carrier) - dist(b, carrier));
  return mates.indexOf(p);
}

export function decideIntent(world, p) {
  const ball = world.ball;
  const dir = TEAMS[p.team].attackDir;
  const goalX = dir * (PITCH.w / 2);
  const rng = world.rng;

  if (ball.owner === p) {
    const distGoal = Math.abs(goalX - p.x);
    const marked = nearestOpponent(world, p);
    const underPressure = marked && dist(p, marked) < 70;
    if (distGoal < TUNING.aiShootRange && rng() < 0.9) {
      return { moveX: dir, moveY: 0, sprint: false,
        action: { type: "shoot", power: 0.55 + rng() * 0.45 } };
    }
    // Pick a team-mate: prefer forward options, love a through ball when a
    // runner has space ahead of him.
    const mates = world.players.filter((q) => q.team === p.team && q !== p && !q.isKeeper);
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const forwardGain = (m.x - p.x) * dir;
      const d = dist(p, m);
      if (d < 40 || d > 430) continue;
      const lane = nearestOpponent(world, m);
      const space = lane ? Math.min(120, dist(m, lane)) : 120;
      const score = forwardGain * 1.4 + space - d * 0.25 + rng() * 30;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (best && (underPressure || rng() < 0.72)) {
      const through = (best.x - p.x) * dir > 90 && rng() < 0.55;
      return { moveX: dir * 0.4, moveY: 0, sprint: false,
        action: { type: "pass", target: best, through } };
    }
    // Otherwise carry the ball toward goal, veering away from the marker.
    const veer = marked ? Math.sign(p.y - marked.y) * 0.45 : 0;
    return { moveX: dir, moveY: veer, sprint: distGoal > 320, action: null };
  }

  if (ball.owner && ball.owner.team === p.team) {
    // Support: drift ahead of the carrier into space, keep formation width.
    const tx = ball.owner.x + dir * 110 + (p.home.x - ball.owner.home.x) * 0.3;
    const ty = p.home.y * 0.8 + ball.y * 0.2;
    return moveToward(p, tx, ty, false);
  }

  if (ball.owner && ball.owner.team !== p.team) {
    const rank = pressRank(world, p);
    if (rank < TUNING.pressersPerTeam) {
      const carrier = ball.owner;
      const intent = moveToward(p, carrier.x, carrier.y, dist(p, carrier) > 60);
      if (dist(p, carrier) < TUNING.tackleRange + 8 && world.tackleCd[p.team] <= 0) {
        intent.action = { type: "tackle" };
      }
      return intent;
    }
    // Everyone else falls back toward their slot, shifted toward the ball.
    return moveToward(p, p.home.x + ball.x * 0.12, p.home.y + ball.y * 0.18, false);
  }

  // Loose ball: the closest two race to it, the rest take shape positions.
  const chasers = world.players
    .filter((q) => q.team === p.team && !q.isKeeper)
    .sort((a, b) => dist(a, ball) - dist(b, ball));
  if (chasers.indexOf(p) < 2) {
    return moveToward(p, ball.x, ball.y, dist(p, ball) > 90);
  }
  return moveToward(p, p.home.x + ball.x * 0.15, p.home.y + ball.y * 0.2, false);
}
