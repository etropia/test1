// ============================================================
// Level Manager - Platforms, Hearts, Level Data
// ============================================================

import type { GameState } from './main';
import { ParticleSystem } from './particles';
import { CameraSystem } from './camera';
import { AudioManager } from './audio';
import { drawFlower } from './main';

export interface PlatformBounds {
  x: number; y: number; w: number; h: number;
}

export class Platform {
  x: number; y: number; w: number; h: number;
  isMoving: boolean = false;
  vx: number = 0; vy: number = 0;
  private startX: number; private startY: number;
  private rangeX: number = 0; private rangeY: number = 0;
  private phase: number = 0;
  private speed: number = 1;
  flowers: number[] = [];

  constructor(x: number, y: number, w: number, h: number = 20) {
    this.x = x; this.y = y; this.w = w; this.h = h;
    this.startX = x; this.startY = y;
    // Random flowers on platform
    const count = Math.floor(w / 30);
    for (let i = 0; i < count; i++) {
      this.flowers.push(20 + i * 30 + Math.random() * 10);
    }
  }

  setMovingX(range: number, speed: number, phaseOffset: number = 0) {
    this.isMoving = true;
    this.rangeX = range;
    this.speed = speed;
    this.phase = phaseOffset;
    return this;
  }

  setMovingY(range: number, speed: number, phaseOffset: number = 0) {
    this.isMoving = true;
    this.rangeY = range;
    this.speed = speed;
    this.phase = phaseOffset;
    return this;
  }

  update(dt: number, t: number) {
    if (!this.isMoving) return;
    const prevX = this.x;
    const prevY = this.y;

    if (this.rangeX > 0) {
      this.x = this.startX + Math.sin(t * this.speed + this.phase) * this.rangeX;
    }
    if (this.rangeY > 0) {
      this.y = this.startY + Math.sin(t * this.speed + this.phase) * this.rangeY;
    }

    this.vx = (this.x - prevX) / Math.max(dt, 0.001);
    this.vy = (this.y - prevY) / Math.max(dt, 0.001);
  }

  getBounds(): PlatformBounds {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  draw(ctx: CanvasRenderingContext2D, t: number) {
    // Platform shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(this.x + this.w / 2, this.y + this.h + 4, this.w / 2 - 5, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Platform body
    const grad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.h);
    grad.addColorStop(0, '#4a7c3f');
    grad.addColorStop(0.3, '#3d6b33');
    grad.addColorStop(1, '#2d4f25');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(this.x, this.y + 6, this.w, this.h - 6, [0, 0, 6, 6]);
    ctx.fill();

    // Grass top
    const grassGrad = ctx.createLinearGradient(this.x, this.y, this.x, this.y + 8);
    grassGrad.addColorStop(0, '#6dbf5c');
    grassGrad.addColorStop(1, '#4a7c3f');
    ctx.fillStyle = grassGrad;
    ctx.beginPath();
    ctx.roundRect(this.x, this.y, this.w, 10, [6, 6, 0, 0]);
    ctx.fill();

    // Grass texture blades
    ctx.strokeStyle = '#7dd66a';
    ctx.lineWidth = 1.5;
    for (let gx = this.x + 8; gx < this.x + this.w - 8; gx += 12) {
      const wobble = Math.sin(t * 1.5 + gx * 0.1) * 2;
      ctx.beginPath();
      ctx.moveTo(gx, this.y + 3);
      ctx.quadraticCurveTo(gx + wobble, this.y - 3, gx + 2, this.y - 6);
      ctx.stroke();
    }

    // Moving platform indicator
    if (this.isMoving) {
      ctx.strokeStyle = 'rgba(255,220,100,0.4)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.roundRect(this.x + 1, this.y + 1, this.w - 2, this.h - 2, 5);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Flowers
    for (let i = 0; i < this.flowers.length; i++) {
      const fx = this.x + this.flowers[i];
      if (fx < this.x + 10 || fx > this.x + this.w - 10) continue;
      drawFlower(ctx, fx, this.y, t, i + Math.floor(this.x));
    }
  }
}

export class Heart {
  x: number; y: number;
  collected: boolean = false;
  collectAnim: number = 0;
  bobOffset: number;
  sparkleAngle: number = 0;
  id: number;

  constructor(x: number, y: number, id: number) {
    this.x = x; this.y = y;
    this.bobOffset = Math.random() * Math.PI * 2;
    this.id = id;
  }

  getBounds() {
    return { x: this.x - 16, y: this.y - 16, w: 32, h: 32 };
  }

  update(dt: number) {
    if (this.collected && this.collectAnim < 1) {
      this.collectAnim += dt * 3;
    }
    this.sparkleAngle += dt * 2;
  }

  draw(ctx: CanvasRenderingContext2D, t: number) {
    if (this.collected && this.collectAnim >= 1) return;

    const bob = Math.sin(t * 2 + this.bobOffset) * 5;
    const scale = this.collected ? Math.max(0, 1 - this.collectAnim * 2) : 1;
    const alpha = this.collected ? Math.max(0, 1 - this.collectAnim) : 1;

    ctx.save();
    ctx.translate(this.x, this.y + bob);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    // Glow
    const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 30);
    glow.addColorStop(0, 'rgba(255,100,160,0.4)');
    glow.addColorStop(1, 'rgba(255,100,160,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();

    // Sparkles
    for (let i = 0; i < 4; i++) {
      const angle = this.sparkleAngle + (i / 4) * Math.PI * 2;
      const r = 20 + Math.sin(t * 3 + i) * 3;
      const sx = Math.cos(angle) * r;
      const sy = Math.sin(angle) * r;
      const ss = Math.sin(t * 5 + i * 1.5) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(255,200,220,${ss * 0.8})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5 * ss, 0, Math.PI * 2);
      ctx.fill();
    }

    // Heart shape
    const s = 1.8;
    ctx.fillStyle = '#ff4d6d';
    ctx.shadowColor = '#ff6b9d';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, s * 3);
    ctx.bezierCurveTo(0, s * 2, -s * 2, 0, -s * 3.5, 0);
    ctx.bezierCurveTo(-s * 7, 0, -s * 7, s * 4.5, -s * 7, s * 4.5);
    ctx.bezierCurveTo(-s * 7, s * 7, -s * 4, s * 9, 0, s * 11);
    ctx.bezierCurveTo(s * 4, s * 9, s * 7, s * 7, s * 7, s * 4.5);
    ctx.bezierCurveTo(s * 7, s * 4.5, s * 7, 0, s * 3.5, 0);
    ctx.bezierCurveTo(s * 2, 0, 0, s * 2, 0, s * 3);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Gradient overlay
    const hg = ctx.createLinearGradient(-14, -8, 14, 14);
    hg.addColorStop(0, 'rgba(255,150,180,0.6)');
    hg.addColorStop(1, 'rgba(200,0,50,0.2)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(0, s * 3);
    ctx.bezierCurveTo(0, s * 2, -s * 2, 0, -s * 3.5, 0);
    ctx.bezierCurveTo(-s * 7, 0, -s * 7, s * 4.5, -s * 7, s * 4.5);
    ctx.bezierCurveTo(-s * 7, s * 7, -s * 4, s * 9, 0, s * 11);
    ctx.bezierCurveTo(s * 4, s * 9, s * 7, s * 7, s * 7, s * 4.5);
    ctx.bezierCurveTo(s * 7, s * 4.5, s * 7, 0, s * 3.5, 0);
    ctx.bezierCurveTo(s * 2, 0, 0, s * 2, 0, s * 3);
    ctx.fill();

    // Shine
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(-4, -2, 4, 2.5, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

// ============================================================
// Level Definitions
// ============================================================

function makeLevel1(): { platforms: Platform[]; hearts: Heart[]; spawn: { x: number; y: number }; worldW: number } {
  const groundY = 480;
  const platforms: Platform[] = [];
  const hearts: Heart[] = [];

  // Ground
  platforms.push(new Platform(0, groundY, 500, 30));
  platforms.push(new Platform(550, groundY, 400, 30));
  platforms.push(new Platform(1000, groundY, 350, 30));

  // Steps and platforms
  platforms.push(new Platform(200, 380, 120, 20));
  platforms.push(new Platform(380, 300, 100, 20));
  platforms.push(new Platform(550, 350, 130, 20));
  platforms.push(new Platform(720, 260, 110, 20));
  platforms.push(new Platform(880, 320, 120, 20));
  platforms.push(new Platform(1050, 250, 100, 20));
  platforms.push(new Platform(1200, 380, 150, 20));

  // Moving platforms
  platforms.push(new Platform(600, 420, 90, 20).setMovingX(80, 1.2, 0));
  platforms.push(new Platform(900, 200, 80, 20).setMovingY(40, 1.5, 1));

  // Hearts
  hearts.push(new Heart(250, 350, 0));
  hearts.push(new Heart(430, 265, 1));
  hearts.push(new Heart(640, 320, 2));
  hearts.push(new Heart(760, 230, 3));
  hearts.push(new Heart(1100, 215, 4));

  return { platforms, hearts, spawn: { x: 60, y: groundY - 50 }, worldW: 1500 };
}

function makeLevel2(): { platforms: Platform[]; hearts: Heart[]; spawn: { x: number; y: number }; worldW: number } {
  const groundY = 480;
  const platforms: Platform[] = [];
  const hearts: Heart[] = [];

  // Ground sections
  platforms.push(new Platform(0, groundY, 300, 30));
  platforms.push(new Platform(380, groundY, 200, 30));
  platforms.push(new Platform(700, groundY, 250, 30));
  platforms.push(new Platform(1100, groundY, 300, 30));
  platforms.push(new Platform(1500, groundY, 400, 30));

  // Platforms
  platforms.push(new Platform(150, 380, 100, 20));
  platforms.push(new Platform(300, 310, 110, 20));
  platforms.push(new Platform(460, 250, 100, 20));
  platforms.push(new Platform(620, 320, 120, 20));
  platforms.push(new Platform(800, 230, 100, 20));
  platforms.push(new Platform(970, 300, 110, 20));
  platforms.push(new Platform(1150, 220, 120, 20));
  platforms.push(new Platform(1350, 320, 100, 20));
  platforms.push(new Platform(1500, 250, 130, 20));
  platforms.push(new Platform(1680, 350, 120, 20));

  // Moving platforms
  platforms.push(new Platform(350, 420, 80, 20).setMovingX(100, 1.3, 0.5));
  platforms.push(new Platform(700, 380, 80, 20).setMovingY(60, 1.8, 1.2));
  platforms.push(new Platform(1050, 350, 90, 20).setMovingX(120, 1.0, 2));
  platforms.push(new Platform(1300, 180, 80, 20).setMovingY(50, 2.0, 0.8));

  // Hearts
  hearts.push(new Heart(200, 345, 5));
  hearts.push(new Heart(510, 215, 6));
  hearts.push(new Heart(850, 195, 7));
  hearts.push(new Heart(1200, 185, 8));
  hearts.push(new Heart(1730, 315, 9));

  return { platforms, hearts, spawn: { x: 60, y: groundY - 50 }, worldW: 1950 };
}

function makeLevel3(): { platforms: Platform[]; hearts: Heart[]; spawn: { x: number; y: number }; worldW: number } {
  const groundY = 480;
  const platforms: Platform[] = [];
  const hearts: Heart[] = [];

  // Ground
  platforms.push(new Platform(0, groundY, 250, 30));
  platforms.push(new Platform(400, groundY, 150, 30));
  platforms.push(new Platform(700, groundY, 200, 30));
  platforms.push(new Platform(1100, groundY, 200, 30));
  platforms.push(new Platform(1500, groundY, 200, 30));
  platforms.push(new Platform(1900, groundY, 300, 30));

  // Platforms - more interesting layout
  platforms.push(new Platform(100, 390, 90, 20));
  platforms.push(new Platform(250, 320, 100, 20));
  platforms.push(new Platform(420, 250, 90, 20));
  platforms.push(new Platform(580, 310, 100, 20));
  platforms.push(new Platform(730, 220, 90, 20));
  platforms.push(new Platform(890, 300, 100, 20));
  platforms.push(new Platform(1050, 210, 90, 20));
  platforms.push(new Platform(1200, 310, 100, 20));
  platforms.push(new Platform(1380, 220, 90, 20));
  platforms.push(new Platform(1560, 300, 100, 20));
  platforms.push(new Platform(1720, 200, 90, 20));
  platforms.push(new Platform(1900, 320, 110, 20));

  // Moving platforms
  platforms.push(new Platform(320, 420, 70, 20).setMovingX(100, 1.5, 0));
  platforms.push(new Platform(650, 380, 70, 20).setMovingY(70, 2.0, 0.5));
  platforms.push(new Platform(950, 400, 70, 20).setMovingX(130, 1.2, 1.5));
  platforms.push(new Platform(1300, 380, 70, 20).setMovingY(80, 2.2, 0.3));
  platforms.push(new Platform(1650, 380, 70, 20).setMovingX(100, 1.8, 2.0));

  // Hearts
  hearts.push(new Heart(290, 285, 10));
  hearts.push(new Heart(770, 185, 11));
  hearts.push(new Heart(1095, 175, 12));
  hearts.push(new Heart(1760, 165, 13));
  hearts.push(new Heart(1960, 285, 14));

  return { platforms, hearts, spawn: { x: 60, y: groundY - 50 }, worldW: 2350 };
}

export class LevelManager {
  private platforms: Platform[] = [];
  private hearts: Heart[] = [];
  private spawnPoint = { x: 100, y: 430 };
  levelComplete: boolean = false;
  private loaded: boolean = false;

  isLoaded() { return this.loaded; }

  private game: GameState;
  private particles: ParticleSystem;
  private camera: CameraSystem;
  private audio: AudioManager;

  constructor(game: GameState, particles: ParticleSystem, camera: CameraSystem, audio: AudioManager) {
    this.game = game;
    this.particles = particles;
    this.camera = camera;
    this.audio = audio;
  }

  loadLevel(level: number) {
    this.levelComplete = false;
    this.loaded = true;
    let data: ReturnType<typeof makeLevel1>;
    if (level === 1) data = makeLevel1();
    else if (level === 2) data = makeLevel2();
    else data = makeLevel3();

    this.platforms = data.platforms;
    this.hearts = data.hearts;
    this.spawnPoint = data.spawn;
    this.camera.setWorldSize(data.worldW, 600);
  }

  getSpawnPoint() { return this.spawnPoint; }
  getCurrentPlatforms() { return this.platforms; }
  getCurrentHearts() { return this.hearts; }

  update(dt: number, t: number) {
    for (const p of this.platforms) p.update(dt, t);
    for (const h of this.hearts) h.update(dt);
  }

  checkHeartCollection(playerX: number, playerY: number, playerW: number, playerH: number) {
    for (const h of this.hearts) {
      if (h.collected) continue;
      const hb = h.getBounds();
      if (
        playerX < hb.x + hb.w &&
        playerX + playerW > hb.x &&
        playerY < hb.y + hb.h &&
        playerY + playerH > hb.y
      ) {
        h.collected = true;
        this.audio.playHeartCollect();
        this.particles.emitHeartBurst(h.x, h.y);
        // Follow-hearts that orbit the player
        const playerCX = playerX + playerW / 2;
        const playerCY = playerY + playerH / 2;
        this.particles.emitFollowHearts(playerCX, playerCY, 6);
        // Extra sparkles
        for (let i = 0; i < 12; i++) {
          const angle = (i / 12) * Math.PI * 2;
          this.particles.emit(h.x, h.y, {
            vx: Math.cos(angle) * (Math.random() * 3 + 1),
            vy: Math.sin(angle) * (Math.random() * 3 + 1) - 1,
            color: '#ffe066',
            size: Math.random() * 4 + 2,
            life: 0.8,
            gravity: 0.05,
            type: 'sparkle'
          });
        }
        return true;
      }
    }
    return false;
  }

  draw(ctx: CanvasRenderingContext2D, t: number, camX: number, _camY: number) {
    // Draw platforms
    for (const p of this.platforms) {
      const pb = p.getBounds();
      if (pb.x + pb.w < camX - 50 || pb.x > camX + this.game.width + 50) continue;
      p.draw(ctx, t);
    }

    // Draw hearts
    for (const h of this.hearts) {
      if (h.x < camX - 60 || h.x > camX + this.game.width + 60) continue;
      h.draw(ctx, t);
    }

    // Check heart collection (called from here so we have access to player)
    // Actually this is called from update - but we also call it here for the player
  }
}
