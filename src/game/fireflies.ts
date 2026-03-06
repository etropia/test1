// ============================================================
// Firefly System
// Soft glowing bugs that drift lazily across the screen with
// trailing glow particles and organic sine-wave flight paths.
// ============================================================

interface GlowTrail {
  x: number;
  y: number;
  alpha: number;
  size: number;
}

interface Firefly {
  // World-space X (wraps across a wide virtual world)
  wx: number;
  // Screen-space Y (stays within lower 60% of screen)
  y: number;
  // Base drift speed
  speedX: number;
  speedY: number;
  // Sine-wave flight parameters
  waveAmpX: number;
  waveAmpY: number;
  waveFreqX: number;
  waveFreqY: number;
  wavePhaseX: number;
  wavePhaseY: number;
  // Glow pulse
  pulseFreq: number;
  pulsePhase: number;
  pulseMin: number;   // minimum glow alpha
  pulseMax: number;   // maximum glow alpha
  // Visual
  size: number;       // core dot radius
  glowSize: number;   // outer glow radius
  // Trail
  trail: GlowTrail[];
  trailTimer: number;
  trailInterval: number;
}

const WORLD_WIDTH  = 4000;
const FIREFLY_COUNT = 22;

export class FireflySystem {
  private flies: Firefly[] = [];

  constructor() {
    this.init();
  }

  private init() {
    this.flies = [];
    for (let i = 0; i < FIREFLY_COUNT; i++) {
      this.flies.push(this.createFirefly(Math.random() * WORLD_WIDTH));
    }
  }

  private createFirefly(wx: number): Firefly {
    return {
      wx,
      y: 180 + Math.random() * 280,     // lower sky / mid-screen area
      speedX: (Math.random() * 18 + 8) * (Math.random() < 0.5 ? 1 : -1),
      speedY: (Math.random() * 6 + 2)   * (Math.random() < 0.5 ? 1 : -1),
      waveAmpX: Math.random() * 12 + 4,
      waveAmpY: Math.random() * 18 + 8,
      waveFreqX: Math.random() * 0.8 + 0.3,
      waveFreqY: Math.random() * 1.2 + 0.4,
      wavePhaseX: Math.random() * Math.PI * 2,
      wavePhaseY: Math.random() * Math.PI * 2,
      pulseFreq:  Math.random() * 1.5 + 0.6,
      pulsePhase: Math.random() * Math.PI * 2,
      pulseMin:   0.35 + Math.random() * 0.2,
      pulseMax:   0.85 + Math.random() * 0.15,
      size:       1.2 + Math.random() * 1.2,
      glowSize:   14  + Math.random() * 14,
      trail: [],
      trailTimer: 0,
      trailInterval: 0.04 + Math.random() * 0.04,
    };
  }

  update(dt: number, t: number) {
    const screenH = 550;

    for (const f of this.flies) {
      // Organic sine-wave movement
      const dx = f.speedX + Math.sin(t * f.waveFreqX + f.wavePhaseX) * f.waveAmpX;
      const dy = f.speedY + Math.cos(t * f.waveFreqY + f.wavePhaseY) * f.waveAmpY;

      f.wx += dx * dt;
      f.y  += dy * dt;

      // Wrap world-X
      if (f.wx < -100)           f.wx += WORLD_WIDTH + 200;
      if (f.wx > WORLD_WIDTH + 100) f.wx -= WORLD_WIDTH + 200;

      // Bounce Y gently off bounds
      const yMin = 120, yMax = screenH - 80;
      if (f.y < yMin) { f.y = yMin; f.speedY = Math.abs(f.speedY); }
      if (f.y > yMax) { f.y = yMax; f.speedY = -Math.abs(f.speedY); }

      // Spawn trail glow dots
      f.trailTimer -= dt;
      if (f.trailTimer <= 0) {
        f.trailTimer = f.trailInterval;
        f.trail.push({
          x: f.wx,
          y: f.y,
          alpha: 0.5,
          size: f.size * 0.7,
        });
        // Cap trail length
        if (f.trail.length > 12) f.trail.shift();
      }

      // Fade trail
      for (let i = f.trail.length - 1; i >= 0; i--) {
        f.trail[i].alpha -= dt * 1.4;
        f.trail[i].size  *= 0.97;
        if (f.trail[i].alpha <= 0) f.trail.splice(i, 1);
      }
    }
  }

  // camX: camera world offset (for parallax — fireflies are mid-layer)
  draw(ctx: CanvasRenderingContext2D, camX: number, t: number) {
    const parallax = 0.55; // mid-layer parallax factor

    for (const f of this.flies) {
      // Compute screen X with parallax and world-wrap
      let sx = f.wx - camX * parallax;
      // Wrap to screen
      sx = ((sx % (WORLD_WIDTH - camX * parallax + 1200)) + 2000) % 2000 - 200;

      // Skip if off-screen (with margin for glow)
      if (sx < -60 || sx > 960) continue;

      // Pulse alpha
      const pulse = Math.sin(t * f.pulseFreq + f.pulsePhase) * 0.5 + 0.5;
      const glowAlpha = f.pulseMin + (f.pulseMax - f.pulseMin) * pulse;

      // ── Trail ───────────────────────────────────────────────
      for (let i = 0; i < f.trail.length; i++) {
        const tr = f.trail[i];
        let tsx = tr.x - camX * parallax;
        tsx = ((tsx % (WORLD_WIDTH - camX * parallax + 1200)) + 2000) % 2000 - 200;
        const trAlpha = tr.alpha * glowAlpha * 0.5;
        if (trAlpha <= 0) continue;

        ctx.save();
        ctx.globalAlpha = trAlpha;
        const trGrd = ctx.createRadialGradient(tsx, tr.y, 0, tsx, tr.y, tr.size * 3);
        trGrd.addColorStop(0, 'rgba(255,240,100,0.9)');
        trGrd.addColorStop(1, 'rgba(180,220,0,0)');
        ctx.fillStyle = trGrd;
        ctx.beginPath();
        ctx.arc(tsx, tr.y, tr.size * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ── Outer soft glow ─────────────────────────────────────
      ctx.save();
      ctx.globalAlpha = glowAlpha * 0.28;
      const outerGrd = ctx.createRadialGradient(sx, f.y, 0, sx, f.y, f.glowSize * 1.8);
      outerGrd.addColorStop(0, 'rgba(200,255,80,0.6)');
      outerGrd.addColorStop(0.4, 'rgba(255,240,60,0.25)');
      outerGrd.addColorStop(1, 'rgba(255,200,0,0)');
      ctx.fillStyle = outerGrd;
      ctx.beginPath();
      ctx.arc(sx, f.y, f.glowSize * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // ── Inner glow halo ─────────────────────────────────────
      ctx.save();
      ctx.globalAlpha = glowAlpha * 0.65;
      const innerGrd = ctx.createRadialGradient(sx, f.y, 0, sx, f.y, f.glowSize);
      innerGrd.addColorStop(0,   'rgba(255,255,180,1)');
      innerGrd.addColorStop(0.3, 'rgba(220,255,80,0.7)');
      innerGrd.addColorStop(0.7, 'rgba(180,230,40,0.25)');
      innerGrd.addColorStop(1,   'rgba(100,200,0,0)');
      ctx.fillStyle = innerGrd;
      ctx.beginPath();
      ctx.arc(sx, f.y, f.glowSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // ── Core bright dot ─────────────────────────────────────
      ctx.save();
      ctx.globalAlpha = glowAlpha;
      ctx.shadowColor = 'rgba(220,255,100,0.9)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#fffff0';
      ctx.beginPath();
      ctx.arc(sx, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
