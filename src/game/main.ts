// ============================================================
// COLOR MY WORLD - Full Game Engine
// ============================================================

import { AudioManager } from './audio';
import { ParticleSystem } from './particles';
import { Player } from './player';
import { LevelManager } from './levels';
import { UIManager } from './ui';
import { CameraSystem } from './camera';
import { LoveLetterEvent } from './loveLetter';
import { FireflySystem } from './fireflies';
import { SecretEnding } from './secretEnding';

export interface GameState {
  screen: 'start' | 'game' | 'transition' | 'walkway' | 'end';
  playerName: string;
  currentLevel: number;
  heartsCollected: number;
  totalHearts: number;
  levelHearts: number;
  startTime: number;
  levelStartTime: number;
  totalTime: number;
  levelTimes: number[];
  fastestLevelTime: number;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  keys: Record<string, boolean>;
  lastTime: number;
  dt: number;
  showArrow: boolean;
  arrowTimer: number;
  transitionAlpha: number;
  transitionDir: number;
  transitionCallback: (() => void) | null;
  walkwayProgress: number;
  confetti: ConfettiPiece[];
  floatingHearts: FloatingHeart[];
  trophyCollected: boolean;
  trophyGlow: number;
  savedStats: SavedStats | null;
  nextScreen: GameState['screen'] | null;
  loveLetterActive: boolean;
  loveLetterDone: boolean;
}

export interface ConfettiPiece {
  x: number; y: number; vx: number; vy: number;
  color: string; size: number; rotation: number; rotSpeed: number;
}

export interface FloatingHeart {
  x: number; y: number; vy: number; alpha: number; size: number; color: string;
}

export interface SavedStats {
  playerName: string;
  levelsCompleted: number;
  heartsCollected: number;
  fastestTime: number;
}

export const CANVAS_W = 900;
export const CANVAS_H = 550;

let game: GameState;
let audio: AudioManager;
let particles: ParticleSystem;
let player: Player;
let levelManager: LevelManager;
let ui: UIManager;
let camera: CameraSystem;

// Stars for parallax background
interface Star { x: number; y: number; size: number; alpha: number; twinkleSpeed: number; twinkleOffset: number; layer: number; }
export let stars: Star[] = [];

// Clouds
interface Cloud { x: number; y: number; w: number; h: number; speed: number; alpha: number; }
export let clouds: Cloud[] = [];

function initStars() {
  stars = [];
  for (let i = 0; i < 120; i++) {
    stars.push({
      x: Math.random() * CANVAS_W * 3,
      y: Math.random() * CANVAS_H * 0.7,
      size: Math.random() * 2.5 + 0.5,
      alpha: Math.random() * 0.5 + 0.5,
      twinkleSpeed: Math.random() * 2 + 0.5,
      twinkleOffset: Math.random() * Math.PI * 2,
      layer: Math.floor(Math.random() * 3)
    });
  }
  clouds = [];
  for (let i = 0; i < 8; i++) {
    clouds.push({
      x: Math.random() * CANVAS_W * 3,
      y: Math.random() * 120 + 20,
      w: Math.random() * 120 + 60,
      h: Math.random() * 40 + 20,
      speed: Math.random() * 0.3 + 0.1,
      alpha: Math.random() * 0.3 + 0.1
    });
  }
}

export function drawBackground(ctx: CanvasRenderingContext2D, camX: number, t: number) {
  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#050514');
  grad.addColorStop(0.4, '#0d0d2b');
  grad.addColorStop(0.7, '#1a1040');
  grad.addColorStop(1, '#2d1b5e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Stars (parallax layers)
  for (const s of stars) {
    const parallax = s.layer === 0 ? 0.05 : s.layer === 1 ? 0.15 : 0.3;
    const sx = ((s.x - camX * parallax) % (CANVAS_W * 3) + CANVAS_W * 3) % (CANVAS_W * 3);
    if (sx < 0 || sx > CANVAS_W) continue;
    const twinkle = Math.sin(t * s.twinkleSpeed + s.twinkleOffset) * 0.3 + 0.7;
    ctx.globalAlpha = s.alpha * twinkle;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, s.y, s.size * twinkle, 0, Math.PI * 2);
    ctx.fill();
    if (s.size > 1.8) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(sx - s.size * 2, s.y);
      ctx.lineTo(sx + s.size * 2, s.y);
      ctx.moveTo(sx, s.y - s.size * 2);
      ctx.lineTo(sx, s.y + s.size * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Moon
  const moonX = ((1200 - camX * 0.03) % (CANVAS_W * 4) + CANVAS_W * 4) % (CANVAS_W * 4);
  if (moonX > -80 && moonX < CANVAS_W + 80) {
    ctx.save();
    const mg = ctx.createRadialGradient(moonX, 60, 10, moonX, 60, 50);
    mg.addColorStop(0, 'rgba(255,240,200,0.15)');
    mg.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(moonX, 60, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffde0';
    ctx.beginPath();
    ctx.arc(moonX, 60, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5e8a0';
    ctx.beginPath();
    ctx.arc(moonX + 8, 55, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Clouds
  ctx.globalAlpha = 0.15;
  for (const c of clouds) {
    const cx = ((c.x - camX * 0.2) % (CANVAS_W * 3) + CANVAS_W * 3) % (CANVAS_W * 3);
    if (cx < -200 || cx > CANVAS_W + 200) continue;
    ctx.fillStyle = '#b0c4de';
    drawCloud(ctx, cx, c.y, c.w, c.h);
  }
  ctx.globalAlpha = 1;

  drawTreeSilhouettes(ctx, camX);
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.25, y + h * 0.1, w * 0.35, h * 0.4, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.25, y + h * 0.1, w * 0.35, h * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTreeSilhouettes(ctx: CanvasRenderingContext2D, camX: number) {
  const treePositions = [100, 250, 400, 600, 750, 900, 1100, 1300, 1500, 1700, 1900, 2100, 2300, 2500, 2700, 2900, 3100];
  for (const tx of treePositions) {
    const sx = tx - camX * 0.4;
    if (sx < -60 || sx > CANVAS_W + 60) continue;
    const h = 80 + Math.sin(tx) * 20;
    ctx.fillStyle = 'rgba(10,5,30,0.8)';
    ctx.fillRect(sx - 5, CANVAS_H - h, 10, h * 0.4);
    ctx.beginPath();
    ctx.moveTo(sx, CANVAS_H - h - 30);
    ctx.lineTo(sx - 25, CANVAS_H - h + 20);
    ctx.lineTo(sx + 25, CANVAS_H - h + 20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx, CANVAS_H - h - 60);
    ctx.lineTo(sx - 20, CANVAS_H - h - 10);
    ctx.lineTo(sx + 20, CANVAS_H - h - 10);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawFlower(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, idx: number) {
  const wobble = Math.sin(t * 1.5 + idx * 1.3) * 1.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(wobble * Math.PI / 180);
  ctx.strokeStyle = '#5a8a3c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -8);
  ctx.stroke();
  const petalColors = ['#ffb6c1', '#ff9eb5', '#ffd1e8', '#ffe4f0', '#ffcce0'];
  const color = petalColors[idx % petalColors.length];
  for (let p = 0; p < 5; p++) {
    const angle = (p / 5) * Math.PI * 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * 3, -8 + Math.sin(angle) * 3, 2.5, 2, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.arc(0, -8, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, alpha: number = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  const s = size / 10;
  ctx.moveTo(x, y + s * 3);
  ctx.bezierCurveTo(x, y + s * 2, x - s * 2, y, x - s * 3.5, y);
  ctx.bezierCurveTo(x - s * 7, y, x - s * 7, y + s * 4.5, x - s * 7, y + s * 4.5);
  ctx.bezierCurveTo(x - s * 7, y + s * 7, x - s * 4, y + s * 9, x, y + s * 11);
  ctx.bezierCurveTo(x + s * 4, y + s * 9, x + s * 7, y + s * 7, x + s * 7, y + s * 4.5);
  ctx.bezierCurveTo(x + s * 7, y + s * 4.5, x + s * 7, y, x + s * 3.5, y);
  ctx.bezierCurveTo(x + s * 2, y, x, y + s * 2, x, y + s * 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath();
  ctx.ellipse(x - s * 1.5, y + s * 2, s * 1.5, s * 0.8, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawTrophy(ctx: CanvasRenderingContext2D, x: number, y: number, glow: number, t: number) {
  ctx.save();
  const aura = ctx.createRadialGradient(x, y, 10, x, y, 70);
  aura.addColorStop(0, `rgba(255,215,0,${0.4 * glow})`);
  aura.addColorStop(0.5, `rgba(255,165,0,${0.2 * glow})`);
  aura.addColorStop(1, 'rgba(255,165,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y, 70, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + t;
    const sr = 45 + Math.sin(t * 3 + i) * 5;
    const sx = x + Math.cos(angle) * sr;
    const sy = y + Math.sin(angle) * sr;
    const ss = Math.sin(t * 4 + i * 1.2) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(255,255,150,${ss})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 3 * ss, 0, Math.PI * 2);
    ctx.fill();
  }

  const cupGrad = ctx.createLinearGradient(x - 25, y - 40, x + 25, y + 20);
  cupGrad.addColorStop(0, '#fff176');
  cupGrad.addColorStop(0.3, '#ffd700');
  cupGrad.addColorStop(0.7, '#ffa000');
  cupGrad.addColorStop(1, '#ff8f00');
  ctx.fillStyle = cupGrad;

  ctx.beginPath();
  ctx.moveTo(x - 22, y - 38);
  ctx.lineTo(x + 22, y - 38);
  ctx.lineTo(x + 18, y - 5);
  ctx.bezierCurveTo(x + 18, y + 8, x + 12, y + 15, x + 8, y + 18);
  ctx.lineTo(x - 8, y + 18);
  ctx.bezierCurveTo(x - 12, y + 15, x - 18, y + 8, x - 18, y - 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e65100';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.strokeStyle = cupGrad;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x - 26, y - 18, 8, Math.PI * 0.3, Math.PI * 1.7, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 26, y - 18, 8, -Math.PI * 0.7, Math.PI * 0.7, false);
  ctx.stroke();

  ctx.fillStyle = cupGrad;
  ctx.fillRect(x - 14, y + 18, 28, 8);
  ctx.fillRect(x - 18, y + 26, 36, 6);

  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(x - 8, y - 25, 5, 10, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff176';
  drawStar(ctx, x, y - 18, 8);
  ctx.restore();
}

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const innerAngle = angle + Math.PI / 5;
    if (i === 0) ctx.moveTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    else ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    ctx.lineTo(x + Math.cos(innerAngle) * r * 0.4, y + Math.sin(innerAngle) * r * 0.4);
  }
  ctx.closePath();
  ctx.fill();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// Walkway state
let walkwayPlayerX = 100;
const walkwayTrophyX = 780;

// Love letter event
let loveLetterEvent: LoveLetterEvent | null = null;

// Fireflies
let fireflies: FireflySystem;

// End screen button
let endScreenBtnHover = false;

// Secret ending
let secretEnding: SecretEnding | null = null;

export function initGame(canvas: HTMLCanvasElement) {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;

  const savedName = localStorage.getItem('cmw_playerName') || '';
  let savedStats: SavedStats | null = null;
  const savedStatsStr = localStorage.getItem('cmw_stats');
  if (savedStatsStr) {
    try { savedStats = JSON.parse(savedStatsStr); } catch {}
  }

  game = {
    screen: 'start',
    playerName: savedName,
    currentLevel: 1,
    heartsCollected: 0,
    totalHearts: 15,
    levelHearts: 0,
    startTime: 0,
    levelStartTime: 0,
    totalTime: 0,
    levelTimes: [],
    fastestLevelTime: 0,
    canvas,
    ctx,
    width: CANVAS_W,
    height: CANVAS_H,
    keys: {},
    lastTime: 0,
    dt: 0,
    showArrow: false,
    arrowTimer: 0,
    transitionAlpha: 0,
    transitionDir: 0,
    transitionCallback: null,
    walkwayProgress: 0,
    confetti: [],
    floatingHearts: [],
    trophyCollected: false,
    trophyGlow: 0,
    nextScreen: null,
    loveLetterActive: false,
    loveLetterDone: false,
    savedStats
  };

  audio = new AudioManager();
  particles = new ParticleSystem();
  camera = new CameraSystem(CANVAS_W, CANVAS_H);
  levelManager = new LevelManager(game, particles, camera, audio);
  player = new Player(game, particles, audio);
  ui = new UIManager(game, audio);

  // Expose for UI callbacks
  (window as any).__levelManager = levelManager;
  (window as any).__player = player;
  (window as any).__camera = camera;

  initStars();
  fireflies = new FireflySystem();

  window.addEventListener('keydown', (e) => {
    game.keys[e.code] = true;
    game.keys[e.key] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    game.keys[e.code] = false;
    game.keys[e.key] = false;
  });

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    ui.handleClick(mx, my, player, levelManager);

    // End screen replay button
    if (game.screen === 'end') {
      const cardH = 375;
      const cardY = (CANVAS_H - cardH) / 2;
      const btnW = 180, btnH = 42;
      const btnX = CANVAS_W / 2 - btnW / 2;
      const btnY = cardY + cardH - 68;
      if (mx >= btnX && mx <= btnX + btnW && my >= btnY && my <= btnY + btnH) {
        replayGame();
      }
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    if (game.screen !== 'end') { endScreenBtnHover = false; return; }
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const cardH = 375;
    const cardY = (CANVAS_H - cardH) / 2;
    const btnW = 180, btnH = 42;
    const btnX = CANVAS_W / 2 - btnW / 2;
    const btnY = cardY + cardH - 68;
    endScreenBtnHover = mx >= btnX && mx <= btnX + btnW && my >= btnY && my <= btnY + btnH;
    canvas.style.cursor = endScreenBtnHover ? 'pointer' : 'default';
  });

  function resize() {
    const ratio = CANVAS_W / CANVAS_H;
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const winRatio = winW / winH;
    if (winRatio > ratio) {
      canvas.style.height = winH + 'px';
      canvas.style.width = winH * ratio + 'px';
    } else {
      canvas.style.width = winW + 'px';
      canvas.style.height = winW / ratio + 'px';
    }
  }
  window.addEventListener('resize', resize);
  resize();

  function loop(timestamp: number) {
    if (game.lastTime === 0) game.lastTime = timestamp;
    game.dt = Math.min((timestamp - game.lastTime) / 1000, 0.05);
    game.lastTime = timestamp;
    update(timestamp / 1000);
    draw(timestamp / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

function update(t: number) {
  for (const c of clouds) {
    c.x -= c.speed;
    if (c.x < -300) c.x = CANVAS_W * 3 + 300;
  }
  if (game.screen !== 'end') {
    fireflies.update(game.dt, t);
  }

  if (game.screen === 'start') {
    ui.update(t);
    return;
  }

  if (game.screen === 'transition') {
    game.transitionAlpha += game.transitionDir * game.dt * 2.5;
    if (game.transitionDir > 0 && game.transitionAlpha >= 1) {
      game.transitionAlpha = 1;
      if (game.transitionCallback) {
        game.transitionCallback();
        game.transitionCallback = null;
        game.transitionDir = -1;
      }
    } else if (game.transitionDir < 0 && game.transitionAlpha <= 0) {
      game.transitionAlpha = 0;
      // screen was already set by the callback — just stay on 'transition' briefly
      // The nextScreen flag tells us where to go
      if (game.nextScreen) {
        game.screen = game.nextScreen;
        game.nextScreen = null;
        if (game.screen === 'game') {
          game.showArrow = true;
          game.arrowTimer = 4;
        }
      }
    }
    return;
  }

  if (game.screen === 'walkway') {
    updateWalkway(t);
    return;
  }

  if (game.screen === 'end') {
    updateEndScreen();
    return;
  }

  // Game screen
  if (game.showArrow) {
    game.arrowTimer -= game.dt;
    if (game.arrowTimer <= 0) game.showArrow = false;
  }

  // Love letter event - blocks player, updates overlay
  if (game.loveLetterActive && loveLetterEvent) {
    loveLetterEvent.update(game.dt, t);
    particles.update(game.dt, player.x + player.w / 2, player.y + player.h / 2);
    camera.update(player.x + player.w / 2, player.y + player.h / 2, game.dt, player.vx);
    return; // skip all player/level updates while event is active
  }

  levelManager.update(game.dt, t);
  player.update(game.dt, t, levelManager.getCurrentPlatforms(), levelManager.getCurrentHearts());

  // Check heart collection
  levelManager.checkHeartCollection(player.x, player.y, player.w, player.h);

  camera.update(player.x + player.w / 2, player.y + player.h / 2, game.dt, player.vx);
  particles.update(game.dt, player.x + player.w / 2, player.y + player.h / 2);

  // Count collected hearts this level
  const hearts = levelManager.getCurrentHearts();
  let collected = 0;
  for (const h of hearts) {
    if (h.collected) collected++;
  }
  game.levelHearts = collected;

  // Level complete
  if (collected >= 5 && !levelManager.levelComplete) {
    levelManager.levelComplete = true;
    const levelTime = t - game.levelStartTime;
    game.levelTimes.push(levelTime);
    if (game.fastestLevelTime === 0 || levelTime < game.fastestLevelTime) {
      game.fastestLevelTime = levelTime;
    }
    game.heartsCollected += collected;

    if (game.currentLevel < 3) {
      audio.playLevelComplete();
      startTransition('game', () => {
        game.currentLevel++;
        game.levelHearts = 0;
        levelManager.loadLevel(game.currentLevel);
        player.respawn(levelManager.getSpawnPoint());
        camera.snapTo(player.x + player.w / 2, player.y + player.h / 2);
        game.levelStartTime = t;
      });
    } else {
      // Level 3 complete — trigger love letter event first
      game.loveLetterActive = true;
      loveLetterEvent = new LoveLetterEvent(audio, particles);
      loveLetterEvent.registerCanvas(game.canvas, () => {
        // Called when player clicks Continue
        game.loveLetterActive = false;
        game.loveLetterDone = true;
        loveLetterEvent = null;
        startTransition('walkway', () => {
          game.trophyCollected = false;
          game.walkwayProgress = 0;
          walkwayPlayerX = 100;
        });
      });
    }
  }

  // Fall off map
  if (player.y > CANVAS_H + 200) {
    player.respawn(levelManager.getSpawnPoint());
    camera.snapTo(player.x + player.w / 2, player.y + player.h / 2);
  }
}

function startTransition(nextScreen: GameState['screen'], callback: () => void) {
  game.screen = 'transition';
  game.nextScreen = nextScreen;
  game.transitionAlpha = 0;
  game.transitionDir = 1;
  game.transitionCallback = callback;
}

function updateWalkway(_t: number) {
  particles.update(game.dt);

  if (!game.trophyCollected) {
    if (walkwayPlayerX < walkwayTrophyX - 60) {
      walkwayPlayerX += 120 * game.dt;
    }
    if (Math.abs(walkwayPlayerX - walkwayTrophyX) < 70) {
      game.trophyCollected = true;
      audio.playTrophy();
      for (let i = 0; i < 30; i++) {
        const angle = (i / 30) * Math.PI * 2;
        particles.emit(walkwayTrophyX, CANVAS_H - 120, {
          vx: Math.cos(angle) * (Math.random() * 4 + 2),
          vy: Math.sin(angle) * (Math.random() * 4 + 2) - 3,
          color: '#ffd700',
          size: Math.random() * 6 + 3,
          life: 1.5,
          gravity: 0.1,
          type: 'sparkle'
        });
      }
    }
  } else {
    game.trophyGlow += game.dt * 3;
    if (game.trophyGlow > 3) {
      game.totalTime = (Date.now() - game.startTime) / 1000;
      game.screen = 'end';
      saveStats();
      // Launch secret ending cinematic
      secretEnding = new SecretEnding(game.playerName, audio);
      secretEnding.register(game.canvas, () => replayGame());
    }
  }
}

function updateEndScreen() {
  if (secretEnding && !secretEnding.done) {
    secretEnding.update(game.dt, game.lastTime / 1000);
  }
}

function replayGame() {
  if (secretEnding) {
    secretEnding.unregister(game.canvas);
    secretEnding = null;
  }
  // Reset all game state and go back to start screen
  game.screen = 'start';
  game.currentLevel = 1;
  game.heartsCollected = 0;
  game.levelHearts = 0;
  game.totalTime = 0;
  game.levelTimes = [];
  game.fastestLevelTime = 0;
  game.confetti = [];
  game.floatingHearts = [];
  game.trophyCollected = false;
  game.trophyGlow = 0;
  game.loveLetterActive = false;
  game.loveLetterDone = false;
  loveLetterEvent = null;
  walkwayPlayerX = 100;
  endScreenBtnHover = false;
  audio.stopBgMusic();
  ui.showStart();
}

async function saveStats() {
  const stats = {
    playerName: game.playerName,
    levelsCompleted: 3,
    heartsCollected: game.heartsCollected,
    fastestTime: game.fastestLevelTime,
    totalTime: game.totalTime
  };
  localStorage.setItem('cmw_stats', JSON.stringify({
    playerName: stats.playerName,
    levelsCompleted: stats.levelsCompleted,
    heartsCollected: stats.heartsCollected,
    fastestTime: stats.fastestTime
  }));
  try {
    await fetch('/api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        player_name: stats.playerName,
        levels_completed: stats.levelsCompleted,
        hearts_collected: stats.heartsCollected,
        fastest_time: stats.fastestTime,
        total_time: stats.totalTime
      })
    });
  } catch {}
}

function draw(t: number) {
  const { ctx } = game;

  // Determine what to draw underneath any transition overlay
  const drawScreen = game.screen === 'transition' ? (game.nextScreen ?? 'start') : game.screen;

  if (drawScreen === 'start' || (game.screen === 'transition' && game.nextScreen === 'game' && !levelManager.isLoaded())) {
    drawBackground(ctx, 0, t);
    fireflies.draw(ctx, 0, t);
    ui.drawStartScreen(ctx, t);
  } else if (drawScreen === 'end') {
    if (secretEnding && !secretEnding.done) {
      secretEnding.draw(ctx, t);
    } else {
      drawEndScreen(ctx, t);
    }
  } else if (drawScreen === 'walkway') {
    drawBackground(ctx, 0, t);
    fireflies.draw(ctx, 0, t);
    drawWalkway(ctx, t);
  } else {
    // Game screen (or transition into/out of game)
    const camX = camera.x;
    const camY = camera.y;
    drawBackground(ctx, camX, t);
    fireflies.draw(ctx, camX, t);
    ctx.save();
    ctx.translate(-camX, -camY);
    levelManager.draw(ctx, t, camX, camY);
    player.draw(ctx, t);
    particles.draw(ctx);
    ctx.restore();
    ui.drawHUD(ctx, t);
    if (game.showArrow) {
      const px = player.x + player.w / 2 - camX;
      const py = player.y - camY;
      drawArrow(ctx, px, py, t, game.arrowTimer);
    }
    // Love letter event overlay (drawn on top of everything)
    if (game.loveLetterActive && loveLetterEvent) {
      loveLetterEvent.draw(ctx, t);
    }
  }

  // Transition fade overlay (always on top)
  if (game.transitionAlpha > 0) {
    ctx.fillStyle = `rgba(10,5,30,${game.transitionAlpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
}

function drawArrow(ctx: CanvasRenderingContext2D, px: number, py: number, t: number, timer: number) {
  const bounce = Math.sin(t * 4) * 6;
  const alpha = Math.min(1, timer);
  ctx.save();
  ctx.globalAlpha = alpha;
  const ax = px;
  const ay = py - 60 + bounce;

  ctx.fillStyle = '#ffd700';
  ctx.strokeStyle = '#ff9eb5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ax, ay + 20);
  ctx.lineTo(ax - 8, ay);
  ctx.lineTo(ax - 4, ay);
  ctx.lineTo(ax - 4, ay - 15);
  ctx.lineTo(ax + 4, ay - 15);
  ctx.lineTo(ax + 4, ay);
  ctx.lineTo(ax + 8, ay);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff6b9d';
  ctx.shadowBlur = 8;
  ctx.fillText('this is you', ax, ay - 22);
  ctx.restore();
}

function drawWalkway(ctx: CanvasRenderingContext2D, t: number) {
  const groundY = CANVAS_H - 80;

  // Ground
  const groundGrad = ctx.createLinearGradient(0, groundY, 0, CANVAS_H);
  groundGrad.addColorStop(0, '#2d5a27');
  groundGrad.addColorStop(0.3, '#1e3d1a');
  groundGrad.addColorStop(1, '#0f1f0d');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, groundY, CANVAS_W, CANVAS_H - groundY);

  // Flower path
  for (let i = 0; i < 36; i++) {
    const fx = 60 + i * 23;
    drawFlower(ctx, fx, groundY, t, i);
    if (i % 3 === 0) drawFlower(ctx, fx + 8, groundY - 5, t, i + 10);
  }

  // Glowing lights
  for (let i = 0; i < 12; i++) {
    const lx = 60 + i * 70;
    const ly = groundY - 40;
    const glow = Math.sin(t * 2 + i * 0.8) * 0.3 + 0.7;
    ctx.save();
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 30);
    lg.addColorStop(0, `rgba(255,220,100,${0.6 * glow})`);
    lg.addColorStop(1, 'rgba(255,220,100,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,240,150,${glow})`;
    ctx.beginPath();
    ctx.arc(lx, ly, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Trophy
  const trophyBob = Math.sin(t * 2) * 4;
  const trophyGlowAmt = game.trophyCollected
    ? Math.abs(Math.sin(game.trophyGlow * 3)) * 0.8 + 0.2
    : Math.sin(t * 2) * 0.3 + 0.7;
  drawTrophy(ctx, walkwayTrophyX, groundY - 50 + trophyBob, trophyGlowAmt, t);

  // Player
  if (!game.trophyCollected || game.trophyGlow < 2) {
    drawWalkwayPlayer(ctx, walkwayPlayerX, groundY, t);
  }

  // Trophy collected flash
  if (game.trophyCollected) {
    particles.draw(ctx);
    const flashAlpha = Math.max(0, 0.5 - game.trophyGlow * 0.3);
    ctx.fillStyle = `rgba(255,215,0,${flashAlpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
}

function drawWalkwayPlayer(ctx: CanvasRenderingContext2D, x: number, groundY: number, t: number) {
  ctx.save();
  ctx.translate(x, groundY);

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = '#ff9eb5';
  ctx.beginPath();
  ctx.moveTo(-8, -20);
  ctx.lineTo(8, -20);
  ctx.lineTo(12, 0);
  ctx.lineTo(-12, 0);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.fillStyle = '#ffdbac';
  ctx.beginPath();
  ctx.arc(0, -28, 12, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(0, -32, 12, Math.PI, 0);
  ctx.fill();
  const hairBounce = Math.sin(t * 6) * 2;
  ctx.beginPath();
  ctx.arc(-14, -28 + hairBounce, 5, 0, Math.PI * 2);
  ctx.arc(14, -28 + hairBounce, 5, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  const blink = Math.floor(t * 3) % 20 === 0;
  ctx.fillStyle = '#333';
  if (blink) {
    ctx.fillRect(-5, -29, 4, 1);
    ctx.fillRect(2, -29, 4, 1);
  } else {
    ctx.beginPath();
    ctx.arc(-3, -28, 2, 0, Math.PI * 2);
    ctx.arc(3, -28, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-2.5, -28.5, 0.8, 0, Math.PI * 2);
    ctx.arc(3.5, -28.5, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, -25, 4, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Blush
  ctx.fillStyle = 'rgba(255,105,140,0.38)';
  ctx.beginPath();
  ctx.ellipse(-6, -24, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,105,140,0.38)';
  ctx.beginPath();
  ctx.ellipse(6, -24, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Walking legs
  const legSwing = Math.sin(t * 8) * 8;
  ctx.fillStyle = '#ffdbac';
  ctx.save();
  ctx.translate(-4, 0);
  ctx.rotate(legSwing * Math.PI / 180);
  ctx.fillRect(-3, 0, 6, 14);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-3, 12, 7, 5);
  ctx.restore();

  ctx.save();
  ctx.translate(4, 0);
  ctx.rotate(-legSwing * Math.PI / 180);
  ctx.fillStyle = '#ffdbac';
  ctx.fillRect(-3, 0, 6, 14);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-3, 12, 7, 5);
  ctx.restore();

  ctx.restore();
}

function drawEndScreen(ctx: CanvasRenderingContext2D, t: number) {
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bg.addColorStop(0, '#1a0030');
  bg.addColorStop(0.5, '#2d0050');
  bg.addColorStop(1, '#1a0030');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Stars
  for (const s of stars) {
    const twinkle = Math.sin(t * s.twinkleSpeed + s.twinkleOffset) * 0.3 + 0.7;
    ctx.globalAlpha = s.alpha * twinkle * 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s.x % CANVAS_W, s.y, s.size * twinkle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Confetti
  for (const c of game.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rotation);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }

  // Floating hearts
  for (const h of game.floatingHearts) {
    drawHeart(ctx, h.x, h.y - h.size, h.size, h.color, h.alpha);
  }

  // Card
  const cardW = 520;
  const cardH = 375;
  const cardX = (CANVAS_W - cardW) / 2;
  const cardY = (CANVAS_H - cardH) / 2;

  const cardGlow = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 50, CANVAS_W / 2, CANVAS_H / 2, 300);
  cardGlow.addColorStop(0, 'rgba(255,100,180,0.2)');
  cardGlow.addColorStop(1, 'rgba(255,100,180,0)');
  ctx.fillStyle = cardGlow;
  ctx.beginPath();
  ctx.arc(CANVAS_W / 2, CANVAS_H / 2, 300, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = '#ff6b9d';
  ctx.shadowBlur = 30;
  const cardBg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
  cardBg.addColorStop(0, 'rgba(30,0,50,0.95)');
  cardBg.addColorStop(1, 'rgba(50,0,80,0.95)');
  ctx.fillStyle = cardBg;
  roundRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,100,180,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.stroke();
  ctx.restore();

  // Decorative hearts
  const pulse = Math.sin(t * 2) * 0.1 + 1;
  drawHeart(ctx, cardX + 40, cardY + 30, 20 * pulse, '#ff6b9d', 0.8);
  drawHeart(ctx, cardX + cardW - 40, cardY + 30, 20 * pulse, '#ff6b9d', 0.8);
  drawHeart(ctx, cardX + 40, cardY + cardH - 20, 15, '#c77dff', 0.6);
  drawHeart(ctx, cardX + cardW - 40, cardY + cardH - 20, 15, '#c77dff', 0.6);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#ff6b9d';
  ctx.shadowBlur = 20;

  const mainPulse = Math.sin(t * 1.5) * 3;
  ctx.font = `bold ${48 + mainPulse}px "Georgia", serif`;
  const textGrad = ctx.createLinearGradient(CANVAS_W / 2 - 150, 0, CANVAS_W / 2 + 150, 0);
  textGrad.addColorStop(0, '#ff9eb5');
  textGrad.addColorStop(0.5, '#ffffff');
  textGrad.addColorStop(1, '#ff9eb5');
  ctx.fillStyle = textGrad;
  ctx.fillText('You did it babe', CANVAS_W / 2, cardY + 80);

  ctx.shadowBlur = 10;
  ctx.font = 'italic 22px "Georgia", serif';
  ctx.fillStyle = '#ffb6c1';
  ctx.fillText('I Love You So Much, mwahhhhh', CANVAS_W / 2, cardY + 120);

  ctx.shadowBlur = 0;
  const statY = cardY + 170;
  ctx.font = 'bold 16px "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('— Your Journey —', CANVAS_W / 2, statY);

  const statsArr = [
    { label: '💖 Hearts Collected', value: `${game.heartsCollected} / 15` },
    { label: '⏱ Total Time', value: formatTime(game.totalTime) },
    { label: '🏆 Levels Completed', value: '3 / 3' }
  ];

  ctx.font = '15px "Segoe UI", sans-serif';
  for (let i = 0; i < statsArr.length; i++) {
    const sy = statY + 30 + i * 35;
    ctx.fillStyle = 'rgba(255,182,193,0.7)';
    ctx.fillText(statsArr[i].label, CANVAS_W / 2 - 60, sy);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(statsArr[i].value, CANVAS_W / 2 + 110, sy);
  }

  // Replay button
  const btnW = 180, btnH = 42;
  const btnX = CANVAS_W / 2 - btnW / 2;
  const btnY = cardY + cardH - 68;
  const btnHover = endScreenBtnHover;
  ctx.shadowColor = '#ff6b9d';
  ctx.shadowBlur = btnHover ? 24 : 14;
  const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX, btnY + btnH);
  btnGrad.addColorStop(0, btnHover ? '#ff4d7a' : '#ff6b9d');
  btnGrad.addColorStop(1, btnHover ? '#c0002a' : '#e0235a');
  ctx.fillStyle = btnGrad;
  const btnScale = btnHover ? 1.04 : 1;
  ctx.save();
  ctx.translate(CANVAS_W / 2, btnY + btnH / 2);
  ctx.scale(btnScale, btnScale);
  ctx.translate(-CANVAS_W / 2, -(btnY + btnH / 2));
  roundRect(ctx, btnX, btnY, btnW, btnH, btnH / 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,220,235,0.6)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, btnX, btnY, btnW, btnH, btnH / 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px "Georgia", serif';
  ctx.fillText('↺  Play Again', CANVAS_W / 2, btnY + btnH / 2 + 6);
  ctx.restore();

  ctx.shadowBlur = 0;
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillStyle = `rgba(255,182,193,${0.4 + Math.sin(t * 2) * 0.25})`;
  ctx.fillText('~ made with love ~', CANVAS_W / 2, cardY + cardH - 14);

  ctx.restore();
}
