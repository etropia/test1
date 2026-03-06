// ============================================================
// Particle System
// ============================================================

export interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  gravity: number;
  type: 'circle' | 'sparkle' | 'heart' | 'dust' | 'star';
  rotation?: number;
  rotSpeed?: number;
}

export interface EmitOptions {
  vx: number; vy: number;
  color: string;
  size: number;
  life: number;
  gravity?: number;
  type?: Particle['type'];
}

// ── Follow-hearts: orbit the player then drift away ──────────
export interface FollowHeart {
  // Current world position
  x: number;
  y: number;
  // Orbit parameters
  orbitAngle: number;       // current angle around player
  orbitRadius: number;      // distance from player center
  orbitSpeed: number;       // radians/sec
  orbitRadiusTarget: number;// spirals outward to this
  // Timing
  life: number;
  maxLife: number;
  followDuration: number;   // seconds to follow before drifting
  // Drift (after follow phase)
  driftVx: number;
  driftVy: number;
  // Visuals
  size: number;
  color: string;
  bobOffset: number;        // per-heart bob phase
  scaleAnim: number;        // 0→1 pop-in scale
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private followHearts: FollowHeart[] = [];

  // ── Standard particles ────────────────────────────────────

  emit(x: number, y: number, opts: EmitOptions) {
    this.particles.push({
      x, y,
      vx: opts.vx,
      vy: opts.vy,
      color: opts.color,
      size: opts.size,
      life: opts.life,
      maxLife: opts.life,
      gravity: opts.gravity ?? 0.15,
      type: opts.type ?? 'circle',
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.3
    });
  }

  emitBurst(x: number, y: number, count: number, color: string, type: Particle['type'] = 'sparkle') {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const speed = Math.random() * 3 + 1;
      this.emit(x, y, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        color,
        size: Math.random() * 5 + 2,
        life: Math.random() * 0.8 + 0.5,
        gravity: 0.1,
        type
      });
    }
  }

  emitDust(x: number, y: number) {
    for (let i = 0; i < 5; i++) {
      this.emit(x + (Math.random() - 0.5) * 10, y, {
        vx: (Math.random() - 0.5) * 2,
        vy: -Math.random() * 1.5,
        color: 'rgba(200,200,200,0.6)',
        size: Math.random() * 4 + 2,
        life: 0.5,
        gravity: 0,
        type: 'dust'
      });
    }
  }

  emitHeartBurst(x: number, y: number) {
    const colors = ['#ff6b9d', '#ff9eb5', '#ff4d6d', '#ffb6c1', '#c77dff'];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      this.emit(x, y, {
        vx: Math.cos(angle) * (Math.random() * 3 + 1),
        vy: Math.sin(angle) * (Math.random() * 3 + 1) - 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 8 + 5,
        life: 1.0,
        gravity: 0.05,
        type: 'heart'
      });
    }
  }

  // ── Follow-hearts ─────────────────────────────────────────

  emitFollowHearts(playerX: number, playerY: number, count: number = 5) {
    const colors = ['#ff6b9d', '#ff4d6d', '#ffb6c1', '#ff9eb5', '#c77dff', '#ff85b3'];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.8;
      const followDur = 1.2 + Math.random() * 0.8; // 1.2–2s following
      const totalLife  = followDur + 0.8 + Math.random() * 0.4; // then 0.8–1.2s drifting
      this.followHearts.push({
        x: playerX + Math.cos(angle) * 20,
        y: playerY + Math.sin(angle) * 20,
        orbitAngle: angle,
        orbitRadius: 22 + Math.random() * 18,
        orbitSpeed: (Math.random() * 1.5 + 1.5) * (Math.random() < 0.5 ? 1 : -1),
        orbitRadiusTarget: 38 + Math.random() * 20,
        life: totalLife,
        maxLife: totalLife,
        followDuration: followDur,
        driftVx: (Math.random() - 0.5) * 40,
        driftVy: -(Math.random() * 50 + 30),
        size: 7 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        bobOffset: Math.random() * Math.PI * 2,
        scaleAnim: 0,
      });
    }
  }

  // ── Update ────────────────────────────────────────────────

  update(dt: number, playerX?: number, playerY?: number) {
    // Standard particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.98;
      p.life -= dt;
      if (p.rotation !== undefined && p.rotSpeed !== undefined) {
        p.rotation += p.rotSpeed;
      }
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Follow hearts
    const t = performance.now() / 1000;
    for (let i = this.followHearts.length - 1; i >= 0; i--) {
      const h = this.followHearts[i];
      h.life -= dt;
      if (h.life <= 0) { this.followHearts.splice(i, 1); continue; }

      // Pop-in scale animation
      h.scaleAnim = Math.min(1, h.scaleAnim + dt * 8);

      const elapsed = h.maxLife - h.life;
      const following = elapsed < h.followDuration;

      if (following && playerX !== undefined && playerY !== undefined) {
        // Orbit the player — radius slowly expands
        h.orbitAngle += h.orbitSpeed * dt;
        h.orbitRadius += (h.orbitRadiusTarget - h.orbitRadius) * dt * 1.2;

        // Bob up and down on the orbit
        const bob = Math.sin(t * 4 + h.bobOffset) * 5;

        h.x = playerX + Math.cos(h.orbitAngle) * h.orbitRadius;
        h.y = playerY + Math.sin(h.orbitAngle) * h.orbitRadius * 0.6 + bob;
      } else {
        // Drift phase — float upward and sideways
        h.x += h.driftVx * dt;
        h.y += h.driftVy * dt;
        h.driftVy *= 0.96; // slow down
        h.driftVx *= 0.96;
        // Gentle bob during drift too
        h.y += Math.sin(t * 3 + h.bobOffset) * 0.4;
      }
    }
  }

  // ── Draw ─────────────────────────────────────────────────

  draw(ctx: CanvasRenderingContext2D) {
    // Standard particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;

      if (p.type === 'sparkle') {
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation ?? 0);
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const angle = (i / 4) * Math.PI * 2;
          const innerAngle = angle + Math.PI / 4;
          if (i === 0) ctx.moveTo(Math.cos(angle) * p.size, Math.sin(angle) * p.size);
          else ctx.lineTo(Math.cos(angle) * p.size, Math.sin(angle) * p.size);
          ctx.lineTo(Math.cos(innerAngle) * p.size * 0.3, Math.sin(innerAngle) * p.size * 0.3);
        }
        ctx.closePath();
        ctx.fill();
      } else if (p.type === 'heart') {
        ctx.translate(p.x, p.y);
        drawHeartShape(ctx, 0, 0, p.size, p.color);
      } else if (p.type === 'dust') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * Math.max(0.1, alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Follow hearts — drawn on top with glow
    for (const h of this.followHearts) {
      const alpha = Math.max(0, h.life / h.maxLife);
      const elapsed = h.maxLife - h.life;
      const following = elapsed < h.followDuration;

      // Fade in quickly, fade out during drift phase
      const fadeIn  = Math.min(1, h.scaleAnim);
      const fadeOut = following ? 1 : Math.max(0, h.life / (h.maxLife - h.followDuration));
      const finalAlpha = fadeIn * fadeOut * alpha;
      if (finalAlpha <= 0) continue;

      const scale = easeOutBack(Math.min(1, h.scaleAnim));

      ctx.save();
      ctx.globalAlpha = finalAlpha;
      ctx.translate(h.x, h.y);
      ctx.scale(scale, scale);

      // Soft glow ring
      const glowR = h.size * 2.2;
      const grd = ctx.createRadialGradient(0, 0, 0, 0, 0, glowR);
      grd.addColorStop(0, hexToRgba(h.color, 0.35));
      grd.addColorStop(1, hexToRgba(h.color, 0));
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Heart shape
      drawHeartShape(ctx, 0, 0, h.size, h.color);

      // Shine
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-h.size * 0.25, -h.size * 0.15, h.size * 0.22, h.size * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  hasFollowHearts() { return this.followHearts.length > 0; }
}

// ── Helpers ───────────────────────────────────────────────────

function drawHeartShape(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const s = size / 10;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 3);
  ctx.bezierCurveTo(x,        y + s * 2, x - s * 2,  y,        x - s * 3.5, y);
  ctx.bezierCurveTo(x - s * 7, y,        x - s * 7,  y + s * 4.5, x - s * 7, y + s * 4.5);
  ctx.bezierCurveTo(x - s * 7, y + s * 7, x - s * 4, y + s * 9,  x,          y + s * 11);
  ctx.bezierCurveTo(x + s * 4, y + s * 9, x + s * 7, y + s * 7,  x + s * 7,  y + s * 4.5);
  ctx.bezierCurveTo(x + s * 7, y + s * 4.5, x + s * 7, y,        x + s * 3.5, y);
  ctx.bezierCurveTo(x + s * 2, y,         x,           y + s * 2, x,           y + s * 3);
  ctx.fill();
}

function easeOutBack(t: number): number {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function hexToRgba(hex: string, alpha: number): string {
  // Handle both #rrggbb and named-ish colors by falling back
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  if (isNaN(r)) return `rgba(255,100,160,${alpha})`;
  return `rgba(${r},${g},${b},${alpha})`;
}
