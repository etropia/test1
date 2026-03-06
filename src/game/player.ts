// ============================================================
// Player - Cute Girl Character
// ============================================================

import { mobileControls } from "../mobileControls";
import type { GameState } from './main';
import { ParticleSystem } from './particles';
import { AudioManager } from './audio';
import { Platform } from './levels';

type AnimState = 'idle' | 'walk' | 'jump' | 'fall' | 'land';

export class Player {
  x: number = 100;
  y: number = 300;
  w: number = 26;
  h: number = 42;

  vx: number = 0;
  vy: number = 0;
  onGround: boolean = false;
  facingRight: boolean = true;
  ridingPlatform: Platform | null = null;

  animState: AnimState = 'idle';
  walkCycle: number = 0;
  idleSway: number = 0;
  jumpStretch: number = 0;
  landSquash: number = 0;
  blinkOpen: boolean = true;
  blinkTimer: number = 3;
  hairPhase: number = 0;

  private wasOnGround: boolean = false;
  private jumpPressed: boolean = false;
  private isJumping: boolean = false;

  // Coyote time & jump buffer
  private coyoteTimer: number = 0;
  private jumpBufferTimer: number = 0;
  private readonly COYOTE_TIME  = 0.12;
  private readonly JUMP_BUFFER  = 0.12;

  // Physics
  private readonly SPEED        = 210;
  private readonly JUMP_FORCE   = -570;
  private readonly JUMP_CUT     = 0.45;
  private readonly GRAVITY      = 1050;
  private readonly GRAVITY_FALL = 1400;
  private readonly MAX_FALL     = 680;

  private game: GameState;
  private particles: ParticleSystem;
  private audio: AudioManager;

  constructor(game: GameState, particles: ParticleSystem, audio: AudioManager) {
    this.game = game;
    this.particles = particles;
    this.audio = audio;
    this.blinkTimer = 2 + Math.random() * 3;
  }

  respawn(spawn: { x: number; y: number }) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.ridingPlatform = null;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpPressed = false;
    this.isJumping = false;
    this.landSquash = 0;
    this.jumpStretch = 0;
    this.animState = 'idle';
  }

  update(dt: number, t: number, platforms: Platform[], _hearts: any[]) {
    const keys  = this.game.keys;
 const left =
  keys['ArrowLeft'] || keys['a'] || keys['A'] || mobileControls.left;

const right =
  keys['ArrowRight'] || keys['d'] || keys['D'] || mobileControls.right;

const jump =
  keys['Space'] || keys['ArrowUp'] || keys['w'] || keys['W'] || mobileControls.jump;

    this.wasOnGround = this.onGround;

    // ── Coyote timer ──────────────────────────────────────────
    if (this.wasOnGround) {
      this.coyoteTimer = this.COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // ── Jump buffer ───────────────────────────────────────────
    if (jump && !this.jumpPressed) {
      this.jumpBufferTimer = this.JUMP_BUFFER;
    }
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (!jump) this.jumpPressed = false;

    // ── Horizontal velocity ───────────────────────────────────
    if (left) {
      this.vx = -this.SPEED;
      this.facingRight = false;
    } else if (right) {
      this.vx = this.SPEED;
      this.facingRight = true;
    } else {
      // Friction
      this.vx *= this.onGround ? 0.75 : 0.92;
      if (Math.abs(this.vx) < 2) this.vx = 0;
    }

    // ── Jump ──────────────────────────────────────────────────
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !this.jumpPressed) {
      this.vy = this.JUMP_FORCE;
      this.onGround = false;
      this.isJumping = true;
      this.jumpPressed = true;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.ridingPlatform = null;
      this.audio.playJump();
      this.particles.emitDust(this.x + this.w / 2, this.y + this.h);
    }

    // Variable jump height
    if (this.isJumping && !jump && this.vy < -80) {
      this.vy *= this.JUMP_CUT;
      this.isJumping = false;
    }
    if (this.vy >= 0) this.isJumping = false;

    // ── Gravity ───────────────────────────────────────────────
    const grav = this.vy > 0 ? this.GRAVITY_FALL : this.GRAVITY;
    this.vy = Math.min(this.vy + grav * dt, this.MAX_FALL);

    // ── Move X then collide, Move Y then collide ──────────────
    // Snapshot vy BEFORE movement so resolveY knows which direction we came from
    const vyBeforeMove = this.vy;

    this.onGround = false;
    this.ridingPlatform = null;

    // --- X axis ---
    this.x += this.vx * dt;
    this.resolveX(platforms);

    // --- Y axis ---
    this.y += this.vy * dt;
    this.resolveY(platforms, dt, vyBeforeMove);

    // ── Landing detection ─────────────────────────────────────
    if (!this.wasOnGround && this.onGround) {
      this.landSquash = 1;
      this.audio.playLand();
      this.particles.emitDust(this.x + this.w / 2, this.y + this.h);
    }
    this.landSquash = Math.max(0, this.landSquash - dt * 7);

    // ── Animation state ───────────────────────────────────────
    if (!this.onGround) {
      this.animState = this.vy < 0 ? 'jump' : 'fall';
    } else if (this.landSquash > 0.3) {
      this.animState = 'land';
    } else if (Math.abs(this.vx) > 15) {
      this.animState = 'walk';
    } else {
      this.animState = 'idle';
    }

    if (this.animState === 'walk') {
      this.walkCycle += dt * (Math.abs(this.vx) / this.SPEED) * 10;
    } else {
      this.walkCycle += dt * 6; // keep cycling so it doesn't snap
    }

    if (!this.onGround) {
      const target = this.vy < 0 ? 1 : 0.3;
      this.jumpStretch += (target - this.jumpStretch) * Math.min(1, dt * 10);
    } else {
      this.jumpStretch += (0 - this.jumpStretch) * Math.min(1, dt * 14);
    }

    this.idleSway = Math.sin(t * 1.6) * 0.8;

    // Hair trails movement
    const hairTarget = this.vx * 0.012;
    this.hairPhase += (hairTarget - this.hairPhase) * Math.min(1, dt * 6);
    this.hairPhase += Math.sin(t * 4) * 0.006;

    // Blink
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkOpen = !this.blinkOpen;
      this.blinkTimer = this.blinkOpen ? 2 + Math.random() * 3 : 0.1;
    }
  }

  // ── X collision: only push out if truly overlapping from the side ──
  private resolveX(platforms: Platform[]) {
    for (const plat of platforms) {
      const pb = plat.getBounds();
      if (!this.overlapsRect(pb)) continue;

      // Only resolve X if the vertical overlap is LESS than horizontal overlap
      // (i.e. the player is more "inside" from the side than from top/bottom)
      const overlapL = (this.x + this.w) - pb.x;
      const overlapR = (pb.x + pb.w) - this.x;
      const overlapT = (this.y + this.h) - pb.y;
      const overlapB = (pb.y + pb.h) - this.y;

      const minVertical   = Math.min(overlapT, overlapB);
      const minHorizontal = Math.min(overlapL, overlapR);

      // Only push sideways if horizontal penetration is smaller than vertical
      if (minHorizontal < minVertical) {
        if (overlapL < overlapR) {
          this.x = pb.x - this.w;
        } else {
          this.x = pb.x + pb.w;
        }
        this.vx = 0;
      }
    }
  }

  // ── Y collision: land on top, bump ceiling ─────────────────
  private resolveY(platforms: Platform[], dt: number, vySnapshot: number) {
    for (const plat of platforms) {
      const pb = plat.getBounds();
      if (!this.overlapsRect(pb)) continue;

      const overlapT = (this.y + this.h) - pb.y;   // feet into platform top
      const overlapB = (pb.y + pb.h) - this.y;      // head into platform bottom

      if (overlapT < overlapB) {
        // Landing on top — only if we were moving downward
        if (vySnapshot >= 0) {
          this.y = pb.y - this.h;
          this.vy = 0;
          this.onGround = true;
          this.ridingPlatform = plat;

          // Ride moving platform horizontally
          if (plat.isMoving) {
            this.x += plat.vx * dt;
          }
        }
      } else {
        // Ceiling — only if we were moving upward
        if (vySnapshot < 0) {
          this.y = pb.y + pb.h;
          this.vy = 0;
        }
      }
    }
  }

  // No inset — use the full hitbox for overlap detection
  private overlapsRect(r: { x: number; y: number; w: number; h: number }): boolean {
    return (
      this.x < r.x + r.w &&
      this.x + this.w > r.x &&
      this.y < r.y + r.h &&
      this.y + this.h > r.y
    );
  }

  // ── Draw ───────────────────────────────────────────────────

  draw(ctx: CanvasRenderingContext2D, _t: number) {
    const t = _t;

    let sx = 1, sy = 1;
    if (this.landSquash > 0) {
      sx = 1 + this.landSquash * 0.32;
      sy = 1 - this.landSquash * 0.25;
    } else if (this.jumpStretch > 0.1) {
      sx = 1 - this.jumpStretch * 0.15;
      sy = 1 + this.jumpStretch * 0.20;
    }

    const sway = (this.animState === 'idle' || this.animState === 'walk') ? this.idleSway : 0;

    ctx.save();
    ctx.translate(this.x + this.w / 2, this.y + this.h);

    // Shadow
    const shadowAlpha = this.onGround ? 0.2 : Math.max(0.05, 0.15 - this.jumpStretch * 0.1);
    const shadowW = 13 * (1 + this.landSquash * 0.4);
    ctx.fillStyle = `rgba(0,0,0,${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 3, shadowW, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(this.facingRight ? 1 : -1, 1);
    ctx.scale(sx, sy);
    ctx.rotate(sway * Math.PI / 180);

    this.drawBody(ctx, t);
    ctx.restore();
  }

  private drawBody(ctx: CanvasRenderingContext2D, t: number) {
    const h = this.h;
    const eyeY = -h + 8;

    // Legs behind skirt
    this.drawLegs(ctx, t);

    // ── Dress ─────────────────────────────────────────────────
    const skirtFlare = this.animState === 'walk' ? Math.sin(this.walkCycle) * 3 : 0;

    const dressGrad = ctx.createLinearGradient(-11, -h + 12, 11, -h * 0.38);
    dressGrad.addColorStop(0, '#ffb6c8');
    dressGrad.addColorStop(1, '#ff6b8a');
    ctx.fillStyle = dressGrad;
    ctx.beginPath();
    ctx.moveTo(-9, -h + 13);
    ctx.lineTo(9, -h + 13);
    ctx.lineTo(12 + skirtFlare, -h * 0.38);
    ctx.lineTo(-12 - skirtFlare, -h * 0.38);
    ctx.closePath();
    ctx.fill();

    // Skirt flare
    const skirtGrad = ctx.createLinearGradient(0, -h * 0.38, 0, -h * 0.1);
    skirtGrad.addColorStop(0, '#ff6b8a');
    skirtGrad.addColorStop(1, '#ff4d70');
    ctx.fillStyle = skirtGrad;
    ctx.beginPath();
    ctx.moveTo(-12 - skirtFlare, -h * 0.38);
    ctx.lineTo(12 + skirtFlare, -h * 0.38);
    ctx.lineTo(15 + skirtFlare * 1.5, -h * 0.1);
    ctx.lineTo(-15 - skirtFlare * 1.5, -h * 0.1);
    ctx.closePath();
    ctx.fill();

    // Skirt hem highlight
    ctx.strokeStyle = 'rgba(255,180,200,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-15 - skirtFlare * 1.5, -h * 0.1);
    ctx.lineTo(15 + skirtFlare * 1.5, -h * 0.1);
    ctx.stroke();

    // Collar
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-4, -h + 13);
    ctx.lineTo(4, -h + 13);
    ctx.lineTo(2.5, -h + 20);
    ctx.lineTo(-2.5, -h + 20);
    ctx.closePath();
    ctx.fill();

    // Bow
    ctx.fillStyle = '#ff4d70';
    ctx.beginPath();
    ctx.moveTo(-5, -h + 13); ctx.lineTo(0, -h + 16); ctx.lineTo(-5, -h + 19); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, -h + 13);  ctx.lineTo(0, -h + 16); ctx.lineTo(5, -h + 19);  ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff9eb5';
    ctx.beginPath(); ctx.arc(0, -h + 16, 2, 0, Math.PI * 2); ctx.fill();

    // ── Arms ──────────────────────────────────────────────────
    const armSwing = this.animState === 'walk'
      ? Math.sin(this.walkCycle + Math.PI) * 22
      : (this.animState === 'jump' || this.animState === 'fall') ? -28 : 0;

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 11, -h + 18);
      ctx.rotate((side * 5 - armSwing * side) * Math.PI / 180);
      ctx.fillStyle = '#ffdbac';
      ctx.beginPath();
      ctx.roundRect(-3, 0, 6, 13, 3);
      ctx.fill();
      ctx.beginPath(); ctx.arc(0, 13, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // ── Head ──────────────────────────────────────────────────
    ctx.fillStyle = '#ffdbac';
    ctx.fillRect(-3, -h + 12, 6, 6); // neck
    ctx.beginPath(); ctx.arc(0, -h + 7, 13, 0, Math.PI * 2); ctx.fill();

    // ── Hair ──────────────────────────────────────────────────
    ctx.fillStyle = '#1a1a1a';
    // Back layer
    ctx.beginPath(); ctx.arc(0, -h + 6, 13.5, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
    // Top cap
    ctx.beginPath(); ctx.arc(0, -h + 3, 13, Math.PI, 0); ctx.fill();
    ctx.fillRect(-13, -h + 3, 26, 7);
    // Highlight
    ctx.fillStyle = 'rgba(90,90,90,0.45)';
    ctx.beginPath(); ctx.ellipse(-2, -h - 3, 4, 7, -0.2, 0, Math.PI * 2); ctx.fill();

    // Pigtails
    const hp = this.hairPhase;
    const walkHair = this.animState === 'walk' ? Math.sin(this.walkCycle * 0.5) * 4 : 0;

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 13, -h + 6);
      ctx.rotate((side * 12 + hp * 30 * side + walkHair * side) * Math.PI / 180);
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, 2); ctx.lineTo(4, 2); ctx.lineTo(2, 14); ctx.lineTo(-2, 14);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 14, 3, 0, Math.PI * 2); ctx.fill();
      // Ribbon
      ctx.fillStyle = '#ff6b9d';
      ctx.beginPath(); ctx.arc(0, 5, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // ── Eyes ──────────────────────────────────────────────────
    if (!this.blinkOpen) {
      ctx.strokeStyle = '#1a0a0a';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * 3.5, eyeY + 1, 3, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    } else {
      // Whites
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(-3.5, eyeY, 4, 3.5, 0, 0, Math.PI * 2);
      ctx.ellipse( 3.5, eyeY, 4, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Iris
      ctx.fillStyle = '#3a6bbf';
      ctx.beginPath();
      ctx.arc(-3.5, eyeY, 2.5, 0, Math.PI * 2);
      ctx.arc( 3.5, eyeY, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Pupil
      ctx.fillStyle = '#0d0d1a';
      ctx.beginPath();
      ctx.arc(-3.5, eyeY, 1.4, 0, Math.PI * 2);
      ctx.arc( 3.5, eyeY, 1.4, 0, Math.PI * 2);
      ctx.fill();
      // Catchlight
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-2.8, eyeY - 0.8, 0.9, 0, Math.PI * 2);
      ctx.arc( 4.2, eyeY - 0.8, 0.9, 0, Math.PI * 2);
      ctx.fill();
      // Lashes
      ctx.strokeStyle = '#1a0a0a';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-6.5 + i * 2, eyeY - 2.5); ctx.lineTo(-7 + i * 2, eyeY - 4.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo( 0.5 + i * 2, eyeY - 2.5); ctx.lineTo( 0 + i * 2, eyeY - 4.5); ctx.stroke();
      }
    }

    // Eyebrows
    const browRaise = this.animState === 'jump' ? -2 : 0;
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6.5, eyeY - 5 + browRaise);
    ctx.quadraticCurveTo(-3.5, eyeY - 7 + browRaise, -0.5, eyeY - 5 + browRaise);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6.5, eyeY - 5 + browRaise);
    ctx.quadraticCurveTo(3.5, eyeY - 7 + browRaise, 0.5, eyeY - 5 + browRaise);
    ctx.stroke();

    // Blush
    ctx.fillStyle = 'rgba(255,100,140,0.34)';
    ctx.beginPath(); ctx.ellipse(-6.5, eyeY + 4.5, 5.5, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse( 6.5, eyeY + 4.5, 5.5, 3, 0, 0, Math.PI * 2); ctx.fill();

    // Nose
    ctx.fillStyle = 'rgba(200,120,100,0.35)';
    ctx.beginPath(); ctx.arc(0, eyeY + 5, 1.2, 0, Math.PI * 2); ctx.fill();

    // Mouth
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    if (this.animState === 'jump' || this.animState === 'fall') {
      ctx.beginPath(); ctx.arc(0, eyeY + 7, 2, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(0, eyeY + 5.5, 3.5, 0.15, Math.PI - 0.15); ctx.stroke();
    }
  }

  private drawLegs(ctx: CanvasRenderingContext2D, _t: number) {
    const h = this.h;
    const swing = this.animState === 'walk' ? Math.sin(this.walkCycle) * 24 : 0;
    const jumpTuck = this.animState === 'jump' ? -10 : this.animState === 'fall' ? 6 : 0;

    for (let leg = 0; leg < 2; leg++) {
      const side = leg === 0 ? -1 : 1;
      const legSwing = side * swing + jumpTuck;

      ctx.save();
      ctx.translate(side * 5, -h * 0.28);
      ctx.rotate(legSwing * Math.PI / 180);

      // Stocking
      ctx.fillStyle = '#f8f0f4';
      ctx.beginPath(); ctx.roundRect(-4, 0, 8, 16, 3); ctx.fill();

      // Skin
      ctx.fillStyle = '#ffdbac';
      ctx.beginPath(); ctx.roundRect(-3.5, 0, 7, 6, 2); ctx.fill();

      // Shoe
      ctx.fillStyle = '#ff6b9d';
      ctx.beginPath(); ctx.ellipse(0, 17, 5.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.ellipse(-1, 15.5, 2, 1.2, -0.3, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    }
  }
}
