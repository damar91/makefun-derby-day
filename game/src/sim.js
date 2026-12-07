// Derby Day simulation core. Pure and deterministic: no DOM, no timers, no
// Math.random — the same seed and the same inputs always replay the same
// match, in the browser and in the headless balance harness alike.
import { FORMATION, MATCH, PITCH, TEAMS, TUNING } from "./config.js";
import { createRng, randRange } from "./rng.js";
import { decideIntent } from "./ai.js";

export function createWorld(seed) {
  const world = {
    rng: createRng(seed),
    seed,
    time: 0,
    phase: "play", // play | goal | fulltime
    phaseT: 0,
    players: [],
    ball: null,
    score: [0, 0],
    stats: {
      shots: [0, 0],
      passes: [0, 0],
      tackles: [0, 0],
      possession: [0, 0],
    },
    events: [],
    lastGoalTeam: -1,
    goalScorer: "",
    kickoffTeam: 0,
    tackleCd: [0, 0], // one shared tackle cooldown per team
    human: null, // { team, intent } set by the browser shell
  };
  for (let team = 0; team < 2; team += 1) {
    for (let i = 0; i < MATCH.playersPerTeam; i += 1) {
      const slot = FORMATION[i];
      const dir = TEAMS[team].attackDir;
      const home = {
        x: -dir * PITCH.w * 0.5 + dir * slot.x * PITCH.w,
        y: (slot.y - 0.5) * PITCH.h,
      };
      world.players.push({
        team,
        index: i,
        number: i === 0 ? 1 : i + 1,
        role: slot.role,
        isKeeper: i === 0,
        home,
        x: home.x,
        y: home.y,
        vx: 0,
        vy: 0,
        faceX: dir,
        faceY: 0,
        stamina: 1,
        thinkT: randRange(world.rng, 0, TUNING.aiThinkSeconds),
        intent: { moveX: 0, moveY: 0, sprint: false, action: null },
        actionCd: 0,
        keeperHoldT: 0,
      });
    }
  }
  world.ball = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    owner: null, looseT: 0, lastTouchTeam: 0,
  };
  resetKickoff(world, 0);
  return world;
}

export function clockMinutes(world) {
  return Math.min(MATCH.minutes, (world.time / MATCH.seconds) * MATCH.minutes);
}

export function resetKickoff(world, teamToKickOff) {
  world.kickoffTeam = teamToKickOff;
  for (const p of world.players) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.min(1, p.stamina + 0.25);
    p.keeperHoldT = 0;
  }
  const ball = world.ball;
  ball.x = 0; ball.y = 0; ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.looseT = 0;
  // The kick-off side's midfielder starts on the ball.
  ball.owner = world.players.find(
    (p) => p.team === teamToKickOff && p.role === "MF",
  );
  ball.lastTouchTeam = teamToKickOff;
}

function goalMouthY() {
  return PITCH.goalH / 2;
}

function emit(world, type, data) {
  world.events.push({ type, ...data });
}

export function drainEvents(world) {
  const out = world.events;
  world.events = [];
  return out;
}

function movePlayer(world, p, dt) {
  const intent = p.intent;
  const staminaFactor =
    TUNING.staminaFloorSpeed + (1 - TUNING.staminaFloorSpeed) * p.stamina;
  let speed = TUNING.baseSpeed * staminaFactor;
  if (intent.sprint) speed *= TUNING.sprintMultiplier;
  if (world.ball.owner === p) speed *= TUNING.dribbleSpeedFactor;
  const wantX = intent.moveX * speed;
  const wantY = intent.moveY * speed;
  const blend = Math.min(1, (TUNING.accel / TUNING.baseSpeed) * dt * 3);
  p.vx += (wantX - p.vx) * blend;
  p.vy += (wantY - p.vy) * blend;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const moving = Math.hypot(intent.moveX, intent.moveY);
  if (moving > 0.05) {
    p.faceX = intent.moveX / (moving || 1);
    p.faceY = intent.moveY / (moving || 1);
  }
  // Stamina: sprinting and chasing drain, standing about regains a little.
  const drain = intent.sprint
    ? TUNING.staminaSprintDrain
    : moving > 0.05
      ? TUNING.staminaDrainPerSecond
      : -TUNING.staminaRegenPerSecond;
  p.stamina = Math.max(0.15, Math.min(1, p.stamina - drain * dt));
  // Keep everyone on the pitch.
  const hx = PITCH.w / 2 - 6;
  const hy = PITCH.h / 2 - 6;
  p.x = Math.max(-hx, Math.min(hx, p.x));
  p.y = Math.max(-hy, Math.min(hy, p.y));
}

function kickBall(world, from, targetX, targetY, speed, lift) {
  const ball = world.ball;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.looseT = 0;
  ball.lastTouchTeam = from.team;
}

export function executeAction(world, p, action) {
  const ball = world.ball;
  if (!action) return;
  if (action.type === "tackle") {
    if (world.tackleCd[p.team] > 0) return;
    world.tackleCd[p.team] = TUNING.tackleCooldownSeconds;
    const carrier = ball.owner;
    emit(world, "tackle", { team: p.team });
    if (carrier && carrier.team !== p.team) {
      const d = Math.hypot(carrier.x - p.x, carrier.y - p.y);
      if (d < TUNING.tackleRange + TUNING.playerRadius) {
        world.stats.tackles[p.team] += 1;
        if (world.rng() < TUNING.tackleWinChance) {
          ball.owner = p;
          ball.x = p.x + p.faceX * 14;
          ball.y = p.y + p.faceY * 14;
          ball.lastTouchTeam = p.team;
        } else {
          // A failed lunge spills the ball loose.
          ball.owner = null;
          ball.vx = carrier.faceX * 120;
          ball.vy = carrier.faceY * 120;
        }
      }
    }
    return;
  }
  if (ball.owner !== p) return;
  if (action.type === "pass" && action.target) {
    const t = action.target;
    const lead = action.through ? TUNING.throughBallLead : 0.12;
    kickBall(world, p, t.x + t.vx * lead, t.y + t.vy * lead, TUNING.passSpeed, 0);
    world.stats.passes[p.team] += 1;
    emit(world, "pass", { team: p.team });
  } else if (action.type === "shoot") {
    const dir = TEAMS[p.team].attackDir;
    const goalX = dir * (PITCH.w / 2 + 6);
    const aimY = randRange(world.rng, -goalMouthY() * 0.72, goalMouthY() * 0.72);
    const power = action.power ?? 0.75;
    const speed = TUNING.shotMinPower +
      (TUNING.shotMaxPower - TUNING.shotMinPower) * power;
    kickBall(world, p, goalX, aimY, speed, TUNING.shotLift * power);
    world.stats.shots[p.team] += 1;
    emit(world, "shoot", { team: p.team, power });
  }
}

function updateKeeper(world, keeper, dt) {
  const ball = world.ball;
  const dir = TEAMS[keeper.team].attackDir;
  const lineX = -dir * (PITCH.w / 2 - 16);
  if (ball.owner === keeper) {
    keeper.intent = { moveX: 0, moveY: 0, sprint: false, action: null };
    keeper.keeperHoldT += dt;
    keeper.x = lineX;
    if (keeper.keeperHoldT > 0.9) {
      // Distribution: pick the furthest free team-mate and launch it long.
      const mates = world.players.filter(
        (q) => q.team === keeper.team && q !== keeper,
      );
      const target = mates.reduce((a, b) =>
        Math.abs(b.x - lineX) > Math.abs(a.x - lineX) ? b : a,
      );
      kickBall(world, keeper, target.x, target.y, 520, 150);
      keeper.keeperHoldT = 0;
      emit(world, "distribute", { team: keeper.team });
    }
    return;
  }
  // Track the ball's line, staying inside the goalmouth span.
  const targetY = Math.max(-goalMouthY(), Math.min(goalMouthY(), ball.y));
  const dy = targetY - keeper.y;
  keeper.y += Math.max(-TUNING.keeperDiveSpeed * dt,
    Math.min(TUNING.keeperDiveSpeed * dt, dy));
  keeper.x = lineX;
  keeper.faceX = dir;
  keeper.faceY = 0;

  // A loose or opponent-struck ball arriving in reach: catch, parry or spill.
  const incoming = ball.owner === null &&
    Math.sign(ball.vx) === -dir && Math.abs(ball.vx) > 60;
  const d = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  if (incoming && d < TUNING.keeperReach && ball.z < 46) {
    const roll = world.rng();
    if (roll < TUNING.keeperCatchChance) {
      ball.owner = keeper;
      ball.vx = 0; ball.vy = 0; ball.vz = 0;
      keeper.keeperHoldT = 0;
      emit(world, "save", { team: keeper.team, kind: "catch" });
    } else if (roll < TUNING.keeperCatchChance + TUNING.keeperParryChance) {
      ball.vx = -ball.vx * 0.35;
      ball.vy = (ball.y < keeper.y ? -1 : 1) * 260;
      ball.vz = 120;
      emit(world, "save", { team: keeper.team, kind: "parry" });
    } else {
      ball.vx = -ball.vx * 0.18;
      ball.vy = randRange(world.rng, -140, 140);
      ball.vz = 60;
      emit(world, "save", { team: keeper.team, kind: "spill" });
    }
  }
}

function updateBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.faceX * (TUNING.playerRadius + 5);
    ball.y = o.y + o.faceY * (TUNING.playerRadius + 5);
    ball.z = 0;
    ball.vx = o.vx; ball.vy = o.vy; ball.vz = 0;
    world.stats.possession[o.team] += dt;
    return;
  }
  ball.looseT += dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= TUNING.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 60 ? -ball.vz * TUNING.ballBounce : 0;
    }
  }
  const friction = ball.z > 0 ? TUNING.ballAirFriction : TUNING.ballFriction;
  const keep = Math.pow(friction, dt);
  ball.vx *= keep;
  ball.vy *= keep;

  const hx = PITCH.w / 2;
  const hy = PITCH.h / 2;
  // Goal check before the walls: inside the mouth the ball crosses the line.
  if (Math.abs(ball.x) > hx + PITCH.goalW && Math.abs(ball.y) < goalMouthY()) {
    const scoringTeam = ball.x > 0 ? 0 : 1;
    world.score[scoringTeam] += 1;
    world.lastGoalTeam = scoringTeam;
    const scorer = world.players
      .filter((p) => p.team === ball.lastTouchTeam)
      .reduce((a, b) =>
        Math.hypot(b.x - ball.x, b.y - ball.y) <
          Math.hypot(a.x - ball.x, a.y - ball.y) ? b : a,
      );
    world.goalScorer = `${TEAMS[scorer.team].short} #${scorer.number}`;
    world.phase = "goal";
    world.phaseT = 0;
    emit(world, "goal", { team: scoringTeam });
    return;
  }
  // Posts: bounce off the mouth edges.
  if (Math.abs(Math.abs(ball.x) - hx) < 9 &&
      Math.abs(Math.abs(ball.y) - goalMouthY()) < 9 && ball.z < 60) {
    ball.vx = -ball.vx * 0.7;
    ball.x = Math.sign(ball.x) * (hx - 10);
    emit(world, "post", {});
  }
  // Touchlines bounce back into play, and so do bylines — but only outside
  // the goalmouth: inside the mouth the ball must be free to cross the line
  // and hit the net, otherwise no shot can ever score.
  if (Math.abs(ball.x) > hx && Math.abs(ball.y) >= goalMouthY()) {
    ball.x = Math.sign(ball.x) * hx;
    ball.vx = -ball.vx * 0.6;
  }
  if (Math.abs(ball.y) > hy) {
    ball.y = Math.sign(ball.y) * hy;
    ball.vy = -ball.vy * 0.6;
  }
  // A free ball rolling to a player is collected.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.looseT > 0.18 && speed < 380 && ball.z < 30) {
    for (const p of world.players) {
      if (p.isKeeper) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < TUNING.playerRadius + TUNING.ballRadius + 2) {
        ball.owner = p;
        ball.lastTouchTeam = p.team;
        break;
      }
    }
  }
}

export function stepWorld(world, dt) {
  if (world.phase === "fulltime") return;
  if (world.phase === "goal") {
    world.phaseT += dt;
    if (world.phaseT > 2.6) {
      world.phase = "play";
      world.phaseT = 0;
      resetKickoff(world, 1 - world.lastGoalTeam);
    }
    return;
  }
  world.time += dt;
  if (world.time >= MATCH.seconds) {
    world.time = MATCH.seconds;
    world.phase = "fulltime";
    emit(world, "fulltime", {});
    return;
  }
  world.tackleCd[0] = Math.max(0, world.tackleCd[0] - dt);
  world.tackleCd[1] = Math.max(0, world.tackleCd[1] - dt);

  for (const p of world.players) {
    p.actionCd = Math.max(0, p.actionCd - dt);
    if (p.isKeeper) continue;
    const humanDriven = world.human && world.human.player === p;
    if (humanDriven) {
      p.intent = world.human.intent;
    } else {
      p.thinkT -= dt;
      if (p.thinkT <= 0) {
        p.thinkT = TUNING.aiThinkSeconds;
        p.intent = decideIntent(world, p);
      }
    }
    if (p.intent.action && p.actionCd <= 0) {
      executeAction(world, p, p.intent.action);
      p.actionCd = TUNING.aiPassCooldown;
      p.intent.action = null;
    }
    movePlayer(world, p, dt);
  }
  for (const p of world.players) {
    if (p.isKeeper) updateKeeper(world, p, dt);
  }
  // Simple separation so players do not stack into one blob.
  for (let i = 0; i < world.players.length; i += 1) {
    for (let j = i + 1; j < world.players.length; j += 1) {
      const a = world.players[i];
      const b = world.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = TUNING.playerRadius * 2;
      if (d > 0 && d < min) {
        const push = ((min - d) / 2) * 0.8;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
  updateBall(world, dt);
}
