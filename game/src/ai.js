// The team brains. Every computer player is steered by decidePlayer, which reads the
// match state and returns an intent: where to run this step, whether to sprint, and a
// kick to attempt (a pass to a named team-mate, or a shot). The world carries intents
// out; this file only decides. Shape comes first: off the ball, players hold their
// formation spot shifted toward the ball, the nearest two press, and the carrier
// dribbles at the goal until pressure or a shooting chance says otherwise.
import { BALL, GOAL_HALF, PITCH, PLAYER, TEAMS } from './config.js';

const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;

export function goalX(team) {
  return TEAMS[team].attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
}

export function ownGoalX(team) {
  return TEAMS[team].attack === 1 ? PITCH.x : PITCH.x + PITCH.width;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The formation spot of a player in pitch pixels, from his team's own goal line. */
export function homeSpot(player) {
  const [fx, fy] = TEAMS[player.team].formation[player.slot];
  const fromOwn = TEAMS[player.team].attack === 1 ? fx : 1 - fx;
  return { x: PITCH.x + fromOwn * PITCH.width, y: PITCH.y + fy * PITCH.height };
}

/** The team-mate of `player` with the clearest run at goal: forward progress plus open space. */
function bestPassTarget(state, player) {
  const goal = { x: goalX(player.team), y: CENTRE_Y };
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== player.team || mate === player || mate.slot === 0) continue;
    const forward = (goal.x - Math.abs(goal.x - mate.x)) - (goal.x - Math.abs(goal.x - player.x));
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team === player.team) continue;
      nearestFoe = Math.min(nearestFoe, distance(mate.x, mate.y, foe.x, foe.y));
    }
    const score = forward * 2.4 + Math.min(nearestFoe, 160) - distance(player.x, player.y, mate.x, mate.y) * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** How close the nearest opponent is to a player. */
function pressureOn(state, player) {
  let nearest = Infinity;
  for (const foe of state.players) {
    if (foe.team === player.team) continue;
    nearest = Math.min(nearest, distance(player.x, player.y, foe.x, foe.y));
  }
  return nearest;
}

function keeperIntent(state, player) {
  const ball = state.ball;
  const own = ownGoalX(player.team);
  const dir = TEAMS[player.team].attack;
  const intent = { tx: own + dir * 30, ty: CENTRE_Y + Math.max(-GOAL_HALF + 6, Math.min(GOAL_HALF - 6, (ball.y - CENTRE_Y) * 0.5)), sprint: false, kick: null };
  if (ball.owner === player) {
    // Gathered safely: launch it long toward the team-mate with the most room, once
    // the defence settles — never straight back into the striker camping centrally.
    if (player.holdTime > 0.7) {
      let target = null;
      let bestRoom = -Infinity;
      for (const mate of state.players) {
        if (mate.team !== player.team || mate.slot === 0 || mate.slot === 5) continue;
        let nearestFoe = Infinity;
        for (const foe of state.players) {
          if (foe.team === player.team) continue;
          nearestFoe = Math.min(nearestFoe, distance(mate.x, mate.y, foe.x, foe.y));
        }
        if (nearestFoe > bestRoom) {
          bestRoom = nearestFoe;
          target = mate;
        }
      }
      intent.kick = { kind: 'clear', target };
    }
    return intent;
  }
  if (!ball.owner && distance(player.x, player.y, ball.x, ball.y) < 120 && Math.sign(ball.x - own) === dir) {
    intent.tx = ball.x;
    intent.ty = ball.y;
    intent.sprint = true;
  }
  return intent;
}

function carrierIntent(state, player) {
  const ball = state.ball;
  const goal = { x: goalX(player.team), y: CENTRE_Y };
  const intent = { tx: goal.x, ty: goal.y, sprint: false, kick: null };
  const toGoal = distance(player.x, player.y, goal.x, goal.y);
  const pressure = pressureOn(state, player);
  // Dribble around the nearest marker: aim at the goal but bow out to his far side.
  let marker = null;
  let markerDist = Infinity;
  for (const foe of state.players) {
    if (foe.team === player.team) continue;
    const d = distance(player.x, player.y, foe.x, foe.y);
    if (d < markerDist) {
      markerDist = d;
      marker = foe;
    }
  }
  if (marker && markerDist < 130) {
    const side = player.y <= marker.y ? -1 : 1;
    intent.ty = goal.y + side * 130;
  }
  intent.sprint = pressure > 90 && player.stamina > 30;
  if (player.think <= 0) {
    // Dribbling is how ground is gained: the ball only moves on when a man is right on
    // top of the carrier, or a team-mate stands clearly further forward in space for
    // the through ball.
    const target = bestPassTarget(state, player);
    let throughBall = false;
    if (target) {
      const gain = Math.abs(goal.x - player.x) - Math.abs(goal.x - target.x);
      throughBall = gain > 110 && pressureOn(state, target) > 70;
    }
    if (toGoal < 320) intent.kick = { kind: 'shoot' };
    else if (pressure < 46) intent.kick = { kind: 'pass', target };
    else if (throughBall) intent.kick = { kind: 'pass', target };
    else if (pressure < 84 && state.random() < 0.22) intent.kick = { kind: 'pass', target };
  }
  return intent;
}

function shapeIntent(state, player, shift) {
  const spot = homeSpot(player);
  const ball = state.ball;
  return {
    tx: spot.x + (ball.x - CENTRE_X) * shift,
    ty: spot.y + (ball.y - CENTRE_Y) * shift * 0.7,
    sprint: false,
    kick: null,
  };
}

export function decidePlayer(state, player) {
  const ball = state.ball;
  if (player.slot === 0) return keeperIntent(state, player);
  if (ball.owner === player) return carrierIntent(state, player);

  const myTeamHasBall = ball.owner !== null && ball.owner.team === player.team;
  if (myTeamHasBall) {
    const intent = shapeIntent(state, player, 0.34);
    // The striker gambles on the run behind the line when a midfielder carries it.
    if (player.slot === 5 && ball.owner.slot >= 3) {
      intent.tx = goalX(player.team) - TEAMS[player.team].attack * 170;
      intent.ty = CENTRE_Y + (player.slot % 2 === 0 ? -70 : 70);
      intent.sprint = player.stamina > 45;
    }
    return intent;
  }

  if (!ball.owner) {
    // Loose ball: the two nearest of each team go to it — and a third man of the team
    // that played it last, since a pass is only complete when someone meets it.
    const mates = state.players
      .filter((p) => p.team === player.team && p.slot !== 0)
      .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
    const chasers = ball.lastTouch === player.team ? 3 : 2;
    if (mates.indexOf(player) < chasers) {
      const lead = 0.22;
      return { tx: ball.x + ball.vx * lead, ty: ball.y + ball.vy * lead, sprint: distance(player.x, player.y, ball.x, ball.y) > 110 && player.stamina > 25, kick: null };
    }
    return shapeIntent(state, player, 0.4);
  }

  // The other team has it: nearest presses the carrier, second stands goal-side, rest hold shape.
  const carrier = ball.owner;
  const mates = state.players
    .filter((p) => p.team === player.team && p.slot !== 0)
    .sort((a, b) => distance(a.x, a.y, carrier.x, carrier.y) - distance(b.x, b.y, carrier.x, carrier.y));
  if (mates[0] === player) {
    return { tx: carrier.x, ty: carrier.y, sprint: distance(player.x, player.y, carrier.x, carrier.y) > 95 && player.stamina > 30, kick: null };
  }
  if (mates[1] === player) {
    const own = ownGoalX(player.team);
    return { tx: (carrier.x + own) / 2 + (CENTRE_X - carrier.x) * 0.12, ty: (carrier.y + CENTRE_Y) / 2, sprint: false, kick: null };
  }
  const intent = shapeIntent(state, player, 0.46);
  intent.sprint = distance(player.x, player.y, intent.tx, intent.ty) > 190 && player.stamina > 40;
  return intent;
}

/** Where a pass should be aimed so the receiver meets it on the run. */
export function passAim(ball, receiver) {
  const dist = distance(ball.x, ball.y, receiver.x, receiver.y);
  const lead = Math.min(dist / BALL.passSpeed, 0.55);
  return { x: receiver.x + receiver.vx * lead, y: receiver.y + receiver.vy * lead };
}

/** Where a shot should be aimed: the far corner of the goal mouth, off the keeper's side. */
export function shotAim(state, player) {
  const gx = goalX(player.team);
  const keeper = state.players.find((p) => p.team !== player.team && p.slot === 0);
  const keeperY = keeper ? keeper.y : CENTRE_Y;
  const corner = keeperY <= CENTRE_Y ? CENTRE_Y + GOAL_HALF - 9 : CENTRE_Y - GOAL_HALF + 9;
  return { x: gx, y: corner + (state.random() - 0.5) * 10 };
}
