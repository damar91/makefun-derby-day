// Canvas renderer: marked pitch, netted goals, numbered kits, scoreboard,
// match clock, stamina meters, the GOAL banner with its bouncing crowd,
// and the full-time stats screen.
import { MATCH, PITCH, TEAMS, TUNING, VIEW } from "./config.js";
import { clockMinutes } from "./sim.js";

function pitchRect() {
  return {
    x: (VIEW.width - PITCH.w) / 2,
    y: PITCH.marginTop,
    w: PITCH.w,
    h: PITCH.h,
  };
}

export function toScreen(x, y) {
  const r = pitchRect();
  return { x: r.x + x + PITCH.w / 2, y: r.y + y + PITCH.h / 2 };
}

function drawCrowd(ctx, world, t) {
  // Two-tone crowd bands above and below the pitch; on a goal they bounce.
  const bounce = world.phase === "goal" ? Math.abs(Math.sin(t * 9)) * 7 : 0;
  const rows = 3;
  for (let band = 0; band < 2; band += 1) {
    const baseY = band === 0 ? 8 : VIEW.height - 34;
    for (let row = 0; row < rows; row += 1) {
      for (let i = 0; i < 96; i += 1) {
        const hue = (i * 37 + row * 61 + band * 113) % 360;
        const lift = bounce * ((i + row) % 2 === 0 ? 1 : 0.4);
        ctx.fillStyle = `hsl(${hue} 45% ${38 + ((i * 13) % 18)}%)`;
        ctx.fillRect(14 + i * 13.1, baseY + row * 9 - lift, 7, 7);
      }
    }
  }
}

function drawPitch(ctx) {
  const r = pitchRect();
  // Striped grass.
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? "#2f8a49" : "#2a7c41";
    ctx.fillRect(r.x + (r.w / 12) * i, r.y, r.w / 12 + 1, r.h);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.lineWidth = 3;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(r.x + r.w / 2, r.y);
  ctx.lineTo(r.x + r.w / 2, r.y + r.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r.x + r.w / 2, r.y + r.h / 2, PITCH.centreR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath();
  ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, small boxes and penalty spots at both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? r.x : r.x + r.w;
    const inward = side === 0 ? 1 : -1;
    ctx.strokeRect(
      Math.min(gx, gx + inward * PITCH.boxW),
      r.y + r.h / 2 - PITCH.boxH / 2,
      PITCH.boxW, PITCH.boxH,
    );
    ctx.strokeRect(
      Math.min(gx, gx + inward * PITCH.smallBoxW),
      r.y + r.h / 2 - PITCH.smallBoxH / 2,
      PITCH.smallBoxW, PITCH.smallBoxH,
    );
    ctx.beginPath();
    ctx.arc(gx + inward * PITCH.spotDist, r.y + r.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGoals(ctx) {
  const r = pitchRect();
  for (const side of [0, 1]) {
    const gx = side === 0 ? r.x - PITCH.goalW : r.x + r.w;
    const gy = r.y + r.h / 2 - PITCH.goalH / 2;
    ctx.fillStyle = "rgba(240,248,255,0.28)";
    ctx.fillRect(gx, gy, PITCH.goalW, PITCH.goalH);
    ctx.strokeStyle = "#f4f8ff";
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, gy, PITCH.goalW, PITCH.goalH);
    // Net mesh.
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (PITCH.goalH / 5) * i);
      ctx.lineTo(gx + PITCH.goalW, gy + (PITCH.goalH / 5) * i);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, p, isControlled) {
  const s = toScreen(p.x, p.y);
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 11, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = "#ffe95e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 13, 17, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: kit shirt with trim, shorts below.
  ctx.fillStyle = p.isKeeper ? team.keeperKit : team.kit;
  ctx.beginPath();
  ctx.arc(s.x, s.y, TUNING.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.isKeeper ? team.keeperTrim : team.kitTrim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.fillRect(s.x - 8, s.y + 6, 16, 6);
  // Shirt number.
  ctx.fillStyle = p.isKeeper ? team.keeperTrim : team.kitTrim;
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(p.number), s.x, s.y - 1);
  // Stamina meter under each outfield player.
  if (!p.isKeeper) {
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(s.x - 12, s.y + 17, 24, 4);
    ctx.fillStyle = p.stamina > 0.35 ? "#7be495" : "#ffb84d";
    ctx.fillRect(s.x - 12, s.y + 17, 24 * p.stamina, 4);
  }
}

function drawBall(ctx, ball) {
  const s = toScreen(ball.x, ball.y);
  const lift = ball.z * 0.55;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 7, 8 - Math.min(4, lift * 0.05), 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fdfdf8";
  ctx.beginPath();
  ctx.arc(s.x, s.y - lift, TUNING.ballRadius + lift * 0.012, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#22252a";
  ctx.beginPath();
  ctx.arc(s.x - 2, s.y - lift - 2, 2.6, 0, Math.PI * 2);
  ctx.arc(s.x + 3, s.y - lift + 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const mins = Math.floor(clockMinutes(world));
  const secs = Math.floor((clockMinutes(world) - mins) * 60);
  const clock = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  ctx.fillStyle = "rgba(8, 20, 14, 0.88)";
  ctx.fillRect(VIEW.width / 2 - 235, 40, 470, 42);
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(VIEW.width / 2 - 235, 40, 470, 42);
  ctx.textBaseline = "middle";
  ctx.font = "bold 21px system-ui, sans-serif";
  ctx.fillStyle = TEAMS[0].kit === "#2470d8" ? "#7db4ff" : "#fff";
  ctx.textAlign = "right";
  ctx.fillText(`${TEAMS[0].name} ${world.score[0]}`, VIEW.width / 2 - 52, 62);
  ctx.fillStyle = "#ffb59d";
  ctx.textAlign = "left";
  ctx.fillText(`${world.score[1]} ${TEAMS[1].name}`, VIEW.width / 2 + 52, 62);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "bold 20px 'Courier New', monospace";
  ctx.fillText(clock, VIEW.width / 2, 62);
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText("DERBY DAY", VIEW.width / 2, 30);
  // Tackle-cooldown pips: one per team, lit while that side may tackle.
  for (const team of [0, 1]) {
    const ready = world.tackleCd[team] <= 0;
    ctx.fillStyle = ready ? "#7be495" : "rgba(255,255,255,0.25)";
    ctx.beginPath();
    ctx.arc(VIEW.width / 2 + (team === 0 ? -120 : 120), 30, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGoalBanner(ctx, world, t) {
  const pop = Math.min(1, world.phaseT * 5);
  const scale = 0.7 + 0.3 * pop + Math.sin(t * 6) * 0.015;
  ctx.save();
  ctx.translate(VIEW.width / 2, 250);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(10, 24, 16, 0.82)";
  ctx.fillRect(-270, -62, 540, 124);
  ctx.strokeStyle = "#ffd23e";
  ctx.lineWidth = 4;
  ctx.strokeRect(-270, -62, 540, 124);
  ctx.fillStyle = "#ffd23e";
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("GOAL!", 0, -12);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px system-ui, sans-serif";
  const team = TEAMS[world.lastGoalTeam];
  ctx.fillText(`${team.name} score — ${world.goalScorer}`, 0, 36);
  ctx.restore();
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = "rgba(6, 16, 11, 0.9)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd23e";
  ctx.font = "bold 54px system-ui, sans-serif";
  ctx.fillText("FULL TIME", VIEW.width / 2, 150);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 44px system-ui, sans-serif";
  ctx.fillText(
    `${TEAMS[0].name}  ${world.score[0]} — ${world.score[1]}  ${TEAMS[1].name}`,
    VIEW.width / 2, 225,
  );
  const possTotal =
    world.stats.possession[0] + world.stats.possession[1] || 1;
  const rows = [
    ["Shots", world.stats.shots[0], world.stats.shots[1]],
    ["Passes", world.stats.passes[0], world.stats.passes[1]],
    ["Tackles won", world.stats.tackles[0], world.stats.tackles[1]],
    ["Possession %",
      Math.round((world.stats.possession[0] / possTotal) * 100),
      Math.round((world.stats.possession[1] / possTotal) * 100)],
  ];
  ctx.font = "24px system-ui, sans-serif";
  rows.forEach(([label, a, b], i) => {
    const y = 310 + i * 52;
    ctx.fillStyle = "#9fd8ff";
    ctx.textAlign = "right";
    ctx.fillText(String(a), VIEW.width / 2 - 150, y);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.textAlign = "center";
    ctx.fillText(label, VIEW.width / 2, y);
    ctx.fillStyle = "#ffb59d";
    ctx.textAlign = "left";
    ctx.fillText(String(b), VIEW.width / 2 + 150, y);
  });
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Thanks for watching the derby.", VIEW.width / 2, 560);
}

export function renderWorld(ctx, world, tSeconds, controlledPlayer) {
  ctx.fillStyle = "#123524";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, world, tSeconds);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const p of world.players) {
    drawPlayer(ctx, p, p === controlledPlayer);
  }
  drawBall(ctx, world.ball);
  drawScoreboard(ctx, world);
  if (world.phase === "goal") drawGoalBanner(ctx, world, tSeconds);
  if (world.phase === "fulltime") drawFullTime(ctx, world);
}
