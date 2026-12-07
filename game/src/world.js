// The match simulation: players, the ball, and every rule that moves them. Fixed-step
// and driven only by the seeded random source, so a seed always plays the same match.
// Possession is explicit (ball.owner), loose balls are won by whoever reaches them
// under control, keepers catch or parry what they can reach, and goals switch the
// state to a short celebration before the next kick-off.
import { BALL, GOAL_CELEBRATION, GOAL_HALF, KICKOFF_PAUSE, MATCH_SECONDS, PITCH, PLAYER, STAMINA, TEAMS } from './config.js';
import { decidePlayer, goalX, homeSpot, passAim, shotAim } from './ai.js';

export const EVENT_GOAL = 1;
export const EVENT_KICK = 2;
export const EVENT_WHISTLE = 4;
export const EVENT_SAVE = 8;

const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;

function makePlayer(team, slot) {
  return {
    team, slot,
    x: 0, y: 0, vx: 0, vy: 0,
    facing: TEAMS[team].attack === 1 ? 0 : Math.PI,
    stamina: 100,
    think: 0.1 * slot,
    tackleCd: 0, kickCd: 0, controlCd: 0, holdTime: 0,
  };
}

export function createWorld(random) {
  const state = {
    random,
    phase: 'kickoff',
    phaseTime: KICKOFF_PAUSE,
    time: 0,
    score: [0, 0],
    players: [],
    ball: { x: CENTRE_X, y: CENTRE_Y, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0 },
    controlled: null,
    botMode: false,
    lastScorer: -1,
    crowdExcite: 0,
    teamTackleCd: [0, 0],
    stats: { shots: [0, 0], saves: [0, 0] },
    kickoffTeam: 0,
  };
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < 6; slot += 1) state.players.push(makePlayer(team, slot));
  }

  function placeKickoff(team) {
    for (const player of state.players) {
      const spot = homeSpot(player);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.tackleCd = 0;
      player.kickCd = 0;
      player.controlCd = 0;
      player.holdTime = 0;
    }
    const taker = state.players.find((p) => p.team === team && p.slot === 5);
    taker.x = CENTRE_X - TEAMS[team].attack * (PLAYER.radius + BALL.radius + 2);
    taker.y = CENTRE_Y;
    const ball = state.ball;
    ball.x = CENTRE_X;
    ball.y = CENTRE_Y;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.owner = taker;
    ball.lastTouch = team;
    state.kickoffTeam = team;
    state.controlled = state.players.find((p) => p.team === 0 && p.slot === 5);
  }

  function reset() {
    state.phase = 'kickoff';
    state.phaseTime = KICKOFF_PAUSE;
    state.time = 0;
    state.score = [0, 0];
    state.lastScorer = -1;
    state.crowdExcite = 0;
    state.stats = { shots: [0, 0], saves: [0, 0] };
    for (const player of state.players) player.stamina = 100;
    placeKickoff(0);
  }

  function kickBall(player, kind, target, aimPoint) {
    const ball = state.ball;
    let aim;
    let speed;
    let rise = 0;
    if (kind === 'pass') {
      aim = passAim(ball, target);
      const dist = Math.hypot(aim.x - ball.x, aim.y - ball.y);
      speed = Math.max(380, Math.min(660, 330 + dist * 0.95));
      player.kickCd = 0.35;
    } else if (kind === 'clear') {
      aim = target ? { x: target.x, y: target.y } : { x: CENTRE_X, y: CENTRE_Y };
      speed = 720;
      rise = 330;
      player.kickCd = 0.6;
    } else {
      aim = aimPoint ?? shotAim(state, player);
      speed = BALL.shotSpeed;
      rise = 250;
      player.kickCd = 0.5;
      state.stats.shots[player.team] += 1;
    }
    const dx = aim.x - ball.x;
    const dy = aim.y - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.vz = rise;
    ball.z = Math.max(ball.z, 2);
    ball.owner = null;
    ball.lastTouch = player.team;
    player.holdTime = 0;
    for (const p of state.players) p.controlCd = Math.max(p.controlCd, 0.14);
    if (target) target.controlCd = 0;
    return EVENT_KICK;
  }

  function humanKick(human) {
    const carrier = state.ball.owner;
    if (!carrier || carrier.team !== 0) return 0;
    if (human.clickShot) {
      return kickBall(carrier, 'shoot', null, human.clickShot);
    }
    if (human.shoot) {
      return kickBall(carrier, 'shoot', null, human.aim ?? undefined);
    }
    if (human.pass) {
      // Pass to the team-mate nearest the aim direction, or the best-placed one.
      let target = null;
      if (human.aim) {
        let best = Infinity;
        for (const mate of state.players) {
          if (mate.team !== 0 || mate === carrier || mate.slot === 0) continue;
          const d = Math.hypot(mate.x - human.aim.x, mate.y - human.aim.y);
          if (d < best) {
            best = d;
            target = mate;
          }
        }
      }
      if (!target) {
        let bestScore = -Infinity;
        for (const mate of state.players) {
          if (mate.team !== 0 || mate === carrier || mate.slot === 0) continue;
          const forward = -Math.abs(goalX(0) - mate.x);
          const score = forward - Math.hypot(mate.x - carrier.x, mate.y - carrier.y) * 0.4;
          if (score > bestScore) {
            bestScore = score;
            target = mate;
          }
        }
      }
      if (target) return kickBall(carrier, 'pass', target);
    }
    return 0;
  }

  function movePlayer(player, intent, dt) {
    const dx = intent.tx - player.x;
    const dy = intent.ty - player.y;
    const dist = Math.hypot(dx, dy);
    const staminaFactor = STAMINA.floor + (1 - STAMINA.floor) * (player.stamina / 100);
    let speed = (player.slot === 0 ? PLAYER.keeperSpeed : PLAYER.walkSpeed) * staminaFactor;
    if (intent.sprint && player.stamina > 4) speed = PLAYER.sprintSpeed * staminaFactor;
    if (state.ball.owner === player) speed *= 0.92;
    if (dist > 4) {
      const stepLen = Math.min(dist, speed * dt);
      player.vx = (dx / dist) * (stepLen / dt);
      player.vy = (dy / dist) * (stepLen / dt);
      player.x += (dx / dist) * stepLen;
      player.y += (dy / dist) * stepLen;
      player.facing = Math.atan2(dy, dx);
    } else {
      player.vx = 0;
      player.vy = 0;
    }
    // Stamina: sprinting and pressing cost, walking it back earns it back.
    const pressing = state.ball.owner && state.ball.owner.team !== player.team && dist < 60;
    if (intent.sprint && dist > 4 && player.stamina > 4) player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
    else if (pressing) player.stamina = Math.max(0, player.stamina - STAMINA.pressDrain * dt);
    else player.stamina = Math.min(100, player.stamina + STAMINA.regen * dt);
    player.x = Math.max(PITCH.x + PLAYER.radius, Math.min(PITCH.x + PITCH.width - PLAYER.radius, player.x));
    player.y = Math.max(PITCH.y + PLAYER.radius, Math.min(PITCH.y + PITCH.height - PLAYER.radius, player.y));
  }

  function separatePlayers() {
    const players = state.players;
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = ((min - d) / 2) * 0.7;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
    }
  }

  function tryTackles(dt) {
    const carrier = state.ball.owner;
    if (!carrier) return;
    let nearest = null;
    let nearestDist = Infinity;
    for (const foe of state.players) {
      if (foe.team === carrier.team || foe.slot === 0) continue;
      const d = Math.hypot(foe.x - carrier.x, foe.y - carrier.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = foe;
      }
    }
    if (!nearest || nearestDist > PLAYER.tackleRange || nearest.tackleCd > 0) return;
    if (state.teamTackleCd[nearest.team] > 0) return;
    nearest.tackleCd = PLAYER.tackleCooldown;
    state.teamTackleCd[nearest.team] = 0.85;
    const carrierShield = carrier.kickCd > 0 ? 0.2 : 0;
    if (state.random() < 0.52 - carrierShield + (100 - nearest.stamina) * -0.001) {
      const ball = state.ball;
      ball.owner = null;
      ball.vx = nearest.vx * 0.4 + (state.random() - 0.5) * 60;
      ball.vy = nearest.vy * 0.4 + (state.random() - 0.5) * 60;
      carrier.controlCd = 0.5;
      nearest.controlCd = 0.05;
    }
  }

  function stepBall(dt) {
    const ball = state.ball;
    let events = 0;
    if (ball.owner) {
      const owner = ball.owner;
      owner.holdTime += dt;
      ball.x = owner.x + Math.cos(owner.facing) * PLAYER.dribbleOffset;
      ball.y = owner.y + Math.sin(owner.facing) * PLAYER.dribbleOffset;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.z = Math.max(0, ball.z - 160 * dt);
      return events;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.exp(-BALL.friction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (ball.z > 0 || ball.vz > 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 980 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = Math.abs(ball.vz) > 120 ? -ball.vz * 0.42 : 0;
      }
    }
    // Touchlines bounce the ball back in: the derby never stops for a throw-in.
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    }
    if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    // Goal lines: a ball whose centre crosses the line inside the mouth is a goal and
    // dies in the net; anywhere else it plays off the line and stays in.
    const inMouth = Math.abs(ball.y - CENTRE_Y) < GOAL_HALF - 2;
    if (ball.x < PITCH.x) {
      if (inMouth) {
        ball.x = PITCH.x - 12;
        return events | scoreGoal(1);
      }
      ball.x = PITCH.x;
      ball.vx = Math.abs(ball.vx) * 0.55;
    } else if (!inMouth && ball.x < PITCH.x + BALL.radius) {
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
    if (ball.x > PITCH.x + PITCH.width) {
      if (inMouth) {
        ball.x = PITCH.x + PITCH.width + 12;
        return events | scoreGoal(0);
      }
      ball.x = PITCH.x + PITCH.width;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    } else if (!inMouth && ball.x > PITCH.x + PITCH.width - BALL.radius) {
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
    events |= tryControlOrSave();
    return events;
  }

  function tryControlOrSave() {
    const ball = state.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    let best = null;
    let bestDist = Infinity;
    for (const player of state.players) {
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (!best || bestDist > PLAYER.radius + BALL.radius + 4) return 0;
    const defendingTeam = ball.x < CENTRE_X ? 0 : 1;
    if (best.slot === 0 && best.team === defendingTeam && ball.z < 36 && bestDist < 23) {
      // The keeper saves at his line, not by charging out: only a ball arriving close
      // to the goal is his to take, and only a tame one is caught clean. A firm shot
      // is parried — and a parry can spill anywhere, including past him.
      const towardGoal = (best.team === 0 && ball.vx < 0) || (best.team === 1 && ball.vx > 0);
      const nearLine = Math.abs(ball.x - (best.team === 0 ? PITCH.x : PITCH.x + PITCH.width)) < 52;
      if (towardGoal && nearLine && speed > 150) {
        if (speed > 300) state.stats.saves[best.team] += 1;
        if (speed < 430) {
          ball.owner = best;
          ball.vx = 0;
          ball.vy = 0;
          ball.z = 0;
          best.holdTime = 0;
        } else if (speed < 680) {
          if (state.random() < 0.3) {
            // A weak parry: it takes the pace off but the ball runs on toward the line.
            ball.vx *= 0.55;
            ball.vy = ball.vy * 0.4 + (state.random() - 0.5) * 120;
          } else {
            ball.vx = -ball.vx * (0.1 + state.random() * 0.22);
            ball.vy = ball.vy * 0.25 + (state.random() - 0.5) * 340;
          }
          ball.z = 5;
          ball.vz = 130;
          best.controlCd = 0.35;
        } else if (bestDist < 15) {
          // A touch on a rocket: slows it and turns it, but it may still be going in.
          ball.vx *= 0.55;
          ball.vy = ball.vy * 0.5 + (state.random() - 0.5) * 200;
          best.controlCd = 0.35;
        } else {
          return 0;
        }
        return EVENT_SAVE;
      }
    }
    if (best.controlCd > 0) return 0;
    if (speed < 330 && ball.z < 15) {
      ball.owner = best;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      best.holdTime = 0;
    } else if (speed >= 330 && ball.z < 12 && bestDist < 16) {
      // A genuine block: he has to be right in its path, and even then it keeps
      // most of its pace and spins away rather than dying at his feet.
      ball.vx *= 0.65;
      ball.vy = ball.vy * 0.6 + (state.random() - 0.5) * 130;
      best.controlCd = 0.2;
    }
    return 0;
  }

  function scoreGoal(team) {
    state.score[team] += 1;
    state.lastScorer = team;
    state.phase = 'goal';
    state.phaseTime = GOAL_CELEBRATION;
    state.crowdExcite = 1;
    const ball = state.ball;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    ball.owner = null;
    return EVENT_GOAL;
  }

  function step(dt, human) {
    let events = 0;
    if (state.phase === 'over') return events;
    if (state.phase === 'goal') {
      state.phaseTime -= dt;
      state.crowdExcite = Math.max(0, state.crowdExcite - dt / 3);
      if (state.phaseTime <= 0) {
        placeKickoff(state.lastScorer === 0 ? 1 : 0);
        state.phase = 'kickoff';
        state.phaseTime = KICKOFF_PAUSE;
      }
      return events;
    }
    if (state.phase === 'kickoff') {
      state.phaseTime -= dt;
      if (state.phaseTime <= 0) {
        state.phase = 'play';
        events |= EVENT_WHISTLE;
      }
      return events;
    }
    state.time += dt;
    state.teamTackleCd[0] -= dt;
    state.teamTackleCd[1] -= dt;
    if (state.time >= MATCH_SECONDS) {
      state.phase = 'over';
      events |= EVENT_WHISTLE;
      return events;
    }

    // Decide and move everyone; the human steers one Azure player when not in bot mode.
    if (!state.botMode && state.ball.owner && state.ball.owner.team === 0) {
      state.controlled = state.ball.owner;
    } else if (!state.botMode) {
      let best = null;
      let bestDist = Infinity;
      for (const player of state.players) {
        if (player.team !== 0 || player.slot === 0) continue;
        const d = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
        if (d < bestDist) {
          bestDist = d;
          best = player;
        }
      }
      if (best) state.controlled = best;
    }

    for (const player of state.players) {
      player.think -= dt;
      player.tackleCd -= dt;
      player.kickCd -= dt;
      player.controlCd -= dt;
      let intent;
      if (!state.botMode && human && player === state.controlled) {
        intent = {
          tx: player.x + human.move.x * 60,
          ty: player.y + human.move.y * 60,
          sprint: human.sprint,
          kick: null,
        };
        if (human.move.x === 0 && human.move.y === 0) {
          intent.tx = player.x;
          intent.ty = player.y;
        }
      } else {
        intent = decidePlayer(state, player);
      }
      if (intent.kick) {
        player.think = 0.3;
        if (state.ball.owner === player && player.kickCd <= 0) {
          events |= kickBall(player, intent.kick.kind, intent.kick.target);
        }
      }
      movePlayer(player, intent, dt);
    }
    if (!state.botMode && human) events |= humanKick(human);
    separatePlayers();
    tryTackles(dt);
    events |= stepBall(dt);
    state.crowdExcite = Math.max(0, state.crowdExcite - dt / 3);
    return events;
  }

  reset();
  return { state, reset, step };
}
