// Everything the eye sees: stands and crowd, the striped pitch with its marked areas,
// both goals, the players in their kits, the ball (with its shadow as it rises), the
// scoreboard and clock, and the screens for kick-off, a goal, half pauses and full time.
import { CROWD_COLOURS, FONT, GOAL_DEPTH, GOAL_HALF, HUD, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { hash01 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;
const BALL_R = 8;
const BALL_SHADOW_R = 9;
const SKIN = ['#e8b98a', '#c98d5e', '#8a5a34', '#f0c8a0', '#6e4525'];

function clockText(state) {
  const matchMinute = (state.time / MATCH_SECONDS) * 90;
  const mm = Math.floor(matchMinute);
  const ss = Math.floor((matchMinute - mm) * 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function drawCrowd(state, now) {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, HUD.height, VIEW.width, PITCH.y - HUD.height);
    ctx.fillRect(0, PITCH.y + PITCH.height, VIEW.width, VIEW.height - (PITCH.y + PITCH.height));
    const excite = state.crowdExcite;
    let seat = 0;
    for (const band of [[HUD.height + 6, PITCH.y - 8], [PITCH.y + PITCH.height + 8, VIEW.height - 34]]) {
      for (let y = band[0]; y < band[1]; y += 13) {
        for (let x = 14 + (seat % 2) * 6; x < VIEW.width - 10; x += 15) {
          seat += 1;
          const bounce = excite * Math.abs(Math.sin(now * 9 + seat * 0.71)) * 4 + Math.sin(now * 1.4 + seat * 0.37) * 0.7;
          ctx.fillStyle = CROWD_COLOURS[Math.floor(hash01(seat * 7) * CROWD_COLOURS.length)];
          ctx.beginPath();
          ctx.arc(x, y - bounce, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // The advertising board along the bottom stand.
    ctx.fillStyle = '#0d1710';
    ctx.fillRect(0, VIEW.height - 26, VIEW.width, 26);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DERBY DAY  ★  AZURE ATHLETIC  ★  EMBER ROVERS  ★  DERBY DAY  ★  AZURE ATHLETIC  ★  EMBER ROVERS', VIEW.width / 2, VIEW.height - 13);
  }

  function drawPitch() {
    const bands = 12;
    for (let i = 0; i < bands; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassDark : PALETTE.grassLight;
      ctx.fillRect(PITCH.x + (PITCH.width / bands) * i, PITCH.y, PITCH.width / bands + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(CENTRE_X, PITCH.y);
    ctx.lineTo(CENTRE_X, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CENTRE_X, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const dir of [1, -1]) {
      const lineX = dir === 1 ? PITCH.x : PITCH.x + PITCH.width;
      // Penalty box and six-yard box, opening toward the centre.
      ctx.strokeRect(Math.min(lineX, lineX + dir * 132), CENTRE_Y - 150, 132, 300);
      ctx.strokeRect(Math.min(lineX, lineX + dir * 48), CENTRE_Y - 75, 48, 150);
      ctx.beginPath();
      ctx.arc(lineX + dir * 88, CENTRE_Y, 4, 0, Math.PI * 2);
      ctx.fill();
      // The penalty arc, the part of the circle outside the box.
      ctx.beginPath();
      if (dir === 1) ctx.arc(lineX + 88, CENTRE_Y, 62, -0.93, 0.93);
      else ctx.arc(lineX - 88, CENTRE_Y, 62, Math.PI - 0.93, Math.PI + 0.93);
      ctx.stroke();
    }
    for (const [cx, cy, a0] of [[PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2], [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI], [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 13, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const dir of [1, -1]) {
      const lineX = dir === 1 ? PITCH.x : PITCH.x + PITCH.width;
      const backX = lineX - dir * GOAL_DEPTH;
      ctx.fillStyle = 'rgba(240,246,240,0.20)';
      ctx.fillRect(Math.min(lineX, backX), CENTRE_Y - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.strokeStyle = 'rgba(240,246,240,0.45)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= GOAL_DEPTH; gx += 6) {
        ctx.beginPath();
        ctx.moveTo(lineX - dir * gx, CENTRE_Y - GOAL_HALF);
        ctx.lineTo(lineX - dir * gx, CENTRE_Y + GOAL_HALF);
        ctx.stroke();
      }
      for (let gy = -GOAL_HALF; gy <= GOAL_HALF; gy += 8) {
        ctx.beginPath();
        ctx.moveTo(Math.min(lineX, backX), CENTRE_Y + gy);
        ctx.lineTo(Math.max(lineX, backX), CENTRE_Y + gy);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      for (const py of [CENTRE_Y - GOAL_HALF, CENTRE_Y + GOAL_HALF]) {
        ctx.beginPath();
        ctx.arc(lineX, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(backX, CENTRE_Y - GOAL_HALF);
      ctx.lineTo(backX, CENTRE_Y + GOAL_HALF);
      ctx.stroke();
    }
  }

  function drawPlayer(player, state, now) {
    const team = TEAMS[player.team];
    const isKeeper = player.slot === 0;
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 11, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (state.controlled === player && state.phase === 'play') {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      const bob = Math.sin(now * 5) * 2.5;
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(player.x - 6, player.y - PLAYER.radius - 15 + bob);
      ctx.lineTo(player.x + 6, player.y - PLAYER.radius - 15 + bob);
      ctx.lineTo(player.x, player.y - PLAYER.radius - 8 + bob);
      ctx.closePath();
      ctx.fill();
    }
    if (state.ball.owner === player) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Shorts first, then the shirt over them, then the head toward where he faces.
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(player.x, player.y + 4, PLAYER.radius - 2, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = isKeeper ? team.keeper : team.shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius - 1.5, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.stroke();
    ctx.fillStyle = SKIN[(player.team * 6 + player.slot) % SKIN.length];
    ctx.beginPath();
    ctx.arc(player.x + Math.cos(player.facing) * 4, player.y + Math.sin(player.facing) * 4, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = player.team === 0 ? '#0b2a3f' : '#ffffff';
    ctx.font = `700 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.slot === 0 ? 1 : player.slot + 1), player.x, player.y + 1);
    if (state.controlled === player && state.phase === 'play') {
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 7, w, 4);
      ctx.fillStyle = player.stamina > 35 ? '#57d977' : '#e8542f';
      ctx.fillRect(player.x - w / 2, player.y + PLAYER.radius + 7, (w * player.stamina) / 100, 4);
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const lift = ball.z;
    ctx.fillStyle = `rgba(0,0,0,${0.34 - Math.min(lift, 30) * 0.006})`;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 7, BALL_SHADOW_R - lift * 0.12, (BALL_SHADOW_R - lift * 0.12) * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const r = BALL_R + lift * 0.14;
    ctx.fillStyle = '#f7f9f7';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#20242a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#20242a';
    for (const [dx, dy] of [[0, 0], [-5, -3.4], [5, -3], [0, 5.4]]) {
      ctx.beginPath();
      ctx.arc(ball.x + dx * (r / BALL_R) * 0.9, ball.y - lift + dy * (r / BALL_R) * 0.9, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(state) {
    ctx.fillStyle = PALETTE.hudBar;
    ctx.fillRect(0, 0, VIEW.width, HUD.height);
    ctx.fillStyle = PALETTE.grassDark;
    ctx.fillRect(0, HUD.height - 3, VIEW.width, 3);
    const cy = HUD.height / 2;
    // Team chips and the score, home on the left, away on the right.
    for (const side of [0, 1]) {
      const team = TEAMS[side];
      const chipX = side === 0 ? 26 : VIEW.width - 26 - 64;
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.roundRect(chipX, cy - 15, 64, 30, 6);
      ctx.fill();
      ctx.fillStyle = side === 0 ? '#0b2a3f' : '#ffffff';
      ctx.font = `800 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(team.short, chipX + 32, cy + 1);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score[0]} — ${state.score[1]}`, VIEW.width / 2 - 120, cy + 1);
    // The clock in its own panel at centre.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 62, cy - 21, 124, 42, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(clockText(state), VIEW.width / 2, cy + 1);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(state.phase === 'over' ? 'FULL TIME' : state.phase === 'kickoff' ? 'KICK-OFF' : 'DERBY DAY', VIEW.width / 2 + 128, cy + 1);
    // The controlled player's stamina, named, on the right.
    if (state.controlled) {
      const x = VIEW.width - 330;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 11px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('STAMINA', x, cy - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x, cy + 2, 120, 7);
      ctx.fillStyle = state.controlled.stamina > 35 ? '#57d977' : '#e8542f';
      ctx.fillRect(x, cy + 2, (120 * state.controlled.stamina) / 100, 7);
    }
  }

  function panel(width, height) {
    ctx.fillStyle = PALETTE.banner;
    ctx.beginPath();
    ctx.roundRect(CENTRE_X - width / 2, CENTRE_Y - height / 2, width, height, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, now) {
    ctx.fillStyle = 'rgba(8,14,10,0.45)';
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, 118);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 54px ${FONT}`;
    ctx.fillText('DERBY DAY', CENTRE_X, PITCH.y + 52);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('Azure Athletic  vs  Ember Rovers', CENTRE_X, PITCH.y + 88);
    ctx.fillStyle = 'rgba(8,14,10,0.55)';
    ctx.fillRect(PITCH.x, PITCH.y + PITCH.height - 44, PITCH.width, 44);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 16px ${FONT}`;
    const blink = Math.floor(now * 1.6) % 2 === 0;
    ctx.fillText(blink ? 'PRESS ENTER TO KICK OFF' : 'Arrows / WASD move · J pass · K shoot · L sprint · mouse aim, click to shoot', CENTRE_X, PITCH.y + PITCH.height - 21);
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.lastScorer];
    ctx.textAlign = 'center';
    ctx.fillStyle = team.shirt;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 8;
    ctx.font = `900 92px ${FONT}`;
    ctx.strokeText('GOAL!', CENTRE_X, CENTRE_Y - 66);
    ctx.fillText('GOAL!', CENTRE_X, CENTRE_Y - 66);
    panel(560, 64);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(`${team.name} score!   AZU ${state.score[0]} — ${state.score[1]} EMB`, CENTRE_X, CENTRE_Y + 2);
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(6,10,8,0.45)';
    ctx.fillRect(0, HUD.height, VIEW.width, VIEW.height - HUD.height);
    panel(600, 320);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText('FULL TIME', CENTRE_X, CENTRE_Y - 108);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 58px ${FONT}`;
    ctx.fillText(`AZU ${state.score[0]} — ${state.score[1]} EMB`, CENTRE_X, CENTRE_Y - 40);
    ctx.font = `700 22px ${FONT}`;
    const verdict = state.score[0] > state.score[1]
      ? 'Azure Athletic win the derby!'
      : state.score[0] < state.score[1]
        ? 'Ember Rovers take the derby.'
        : 'The derby ends level — honours shared.';
    ctx.fillText(verdict, CENTRE_X, CENTRE_Y + 12);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(`Shots  AZU ${state.stats.shots[0]} · EMB ${state.stats.shots[1]}      Saves  AZU ${state.stats.saves[0]} · EMB ${state.stats.saves[1]}`, CENTRE_X, CENTRE_Y + 52);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('Press ENTER to play again', CENTRE_X, CENTRE_Y + 108);
  }

  function draw(state, screen, view) {
    const now = view && typeof view.now === 'number' ? view.now : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawCrowd(state, now);
    drawPitch();
    drawGoals();
    const ordered = [...state.players].sort((a, b) => a.y - b.y);
    for (const player of ordered) drawPlayer(player, state, now);
    drawBall(state);
    drawHud(state);
    if (screen === SCREEN_TITLE) drawTitle(state, now);
    if (state.phase === 'goal' || screen === SCREEN_GOAL) drawGoalBanner(state);
    if (screen === SCREEN_OVER || state.phase === 'over') drawOver(state);
    if (screen === SCREEN_PAUSED) {
      panel(300, 90);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 30px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CENTRE_X, CENTRE_Y + 2);
    }
  }

  return { draw, resize };
}
