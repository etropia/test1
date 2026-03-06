// ============================================================
// LOVE LETTER HEART EVENT
// A magical romantic moment when the last heart in Level 3 is collected
// ============================================================

import { CANVAS_W, CANVAS_H, roundRect } from './main';
import { AudioManager } from './audio';
import { ParticleSystem } from './particles';

// ── Phases ───────────────────────────────────────────────────
type Phase =
  | 'fade_in'       // background darkens
  | 'heart_appear'  // big heart scales up
  | 'heart_open'    // heart splits open
  | 'letter_reveal' // paper slides out + typewriter text
  | 'reading'       // player reads, button visible
  | 'close'         // heart closes
  | 'done';         // event finished

// ── Floating mini-heart ──────────────────────────────────────
interface MiniHeart {
  x: number; y: number;
  vx: number; vy: number;
  size: number;
  alpha: number;
  color: string;
  wobble: number;
  wobbleSpeed: number;
}

// ── Full message ─────────────────────────────────────────────
const LETTER_TEXT = [
  'Heyyy meri jaan,',
  '',
  'i wanted to say that aapka meri life me hona really',
  'means a lot to me. Apke sath baat krna, hasi mazaak',
  'krna, aur choti choti cheezein share krna… it just',
  'makes my day better.',
  '',
  'Sometimes i think ki aapne meri ekdam boring aur',
  'simple life ko bahut special bna diya. I am really',
  'lucky to have you.',
  '',
  'Bas ese hi hamesha meri life mein rehna, because',
  'you make everything feel lighter and happier.',
  '',
  'I love you so much  ♥',
];

export class LoveLetterEvent {
  phase: Phase = 'fade_in';
  done = false;

  // Timers / progress
  private phaseTimer = 0;
  private bgAlpha = 0;           // 0→0.82 dark overlay
  private heartScale = 0;        // 0→1
  private openAmount = 0;        // 0→1 (heart splits)
  private letterSlide = 0;       // 0→1 (paper slides out)
  private typewriterPos = 0;     // char count revealed
  private typewriterTimer = 0;
  private closeAmount = 0;       // 0→1

  // Button
  private btnHover = false;
  private btnVisible = false;
  private btnAlpha = 0;

  // Mini floating hearts
  private miniHearts: MiniHeart[] = [];
  private heartSpawnTimer = 0;

  // Sparkle particles around big heart
  private sparkles: Array<{
    angle: number; r: number; size: number;
    speed: number; alpha: number; color: string;
  }> = [];

  // Canvas click handler (stored so we can remove it)
  private clickHandler: ((e: MouseEvent) => void) | null = null;
  private onContinue: (() => void) | null = null;

  constructor(audio: AudioManager, _particles: ParticleSystem) {
    this.initSparkles();
    audio.playLoveLetter();
  }

  private initSparkles() {
    for (let i = 0; i < 18; i++) {
      this.sparkles.push({
        angle: (i / 18) * Math.PI * 2,
        r: 120 + Math.random() * 30,
        size: Math.random() * 4 + 2,
        speed: (Math.random() * 0.4 + 0.2) * (Math.random() < 0.5 ? 1 : -1),
        alpha: Math.random() * 0.6 + 0.4,
        color: ['#ffb6c1', '#ff9eb5', '#ffe4f0', '#ffd1e8', '#fff0f5', '#c77dff'][
          Math.floor(Math.random() * 6)
        ],
      });
    }
  }

  // Register canvas for click detection
  registerCanvas(canvas: HTMLCanvasElement, onContinue: () => void) {
    this.onContinue = onContinue;
    this.clickHandler = (e: MouseEvent) => {
      if (!this.btnVisible || this.phase !== 'reading') return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_W / rect.width;
      const scaleY = CANVAS_H / rect.height;
      const mx = (e.clientX - rect.left) * scaleX;
      const my = (e.clientY - rect.top) * scaleY;
      const { x, y, w, h } = this.btnBounds();
      if (mx >= x && mx <= x + w && my >= y && my <= y + h) {
        this.startClose();
      }
    };
    canvas.addEventListener('click', this.clickHandler);

    // Hover detection
    canvas.addEventListener('mousemove', (e) => {
      if (!this.btnVisible) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_W / rect.width;
      const scaleY = CANVAS_H / rect.height;
      const mx = (e.clientX - rect.left) * scaleX;
      const my = (e.clientY - rect.top) * scaleY;
      const { x, y, w, h } = this.btnBounds();
      this.btnHover = mx >= x && mx <= x + w && my >= y && my <= y + h;
      canvas.style.cursor = this.btnHover ? 'pointer' : 'default';
    });
  }

  unregisterCanvas(canvas: HTMLCanvasElement) {
    if (this.clickHandler) {
      canvas.removeEventListener('click', this.clickHandler);
      this.clickHandler = null;
    }
    canvas.style.cursor = 'default';
  }

  private btnBounds() {
    const cx = CANVAS_W / 2;
    const w = 160;
    const h = 42;
    const x = cx - w / 2;
    const y = CANVAS_H * 0.88;
    return { x, y, w, h };
  }

  private startClose() {
    this.phase = 'close';
    this.btnVisible = false;
    this.phaseTimer = 0;
  }

  update(dt: number, t: number) {
    this.phaseTimer += dt;

    // Spawn mini floating hearts during letter_reveal + reading
    if (this.phase === 'letter_reveal' || this.phase === 'reading') {
      this.heartSpawnTimer -= dt;
      if (this.heartSpawnTimer <= 0) {
        this.heartSpawnTimer = 0.35 + Math.random() * 0.4;
        this.spawnMiniHeart();
      }
    }

    // Update mini hearts
    for (let i = this.miniHearts.length - 1; i >= 0; i--) {
      const h = this.miniHearts[i];
      h.x += h.vx + Math.sin(t * h.wobbleSpeed + h.wobble) * 0.5;
      h.y += h.vy;
      h.alpha -= dt * 0.18;
      if (h.alpha <= 0) this.miniHearts.splice(i, 1);
    }

    // Update sparkles
    for (const s of this.sparkles) {
      s.angle += s.speed * dt;
      s.alpha = 0.4 + Math.sin(t * 3 + s.angle) * 0.35;
    }

    switch (this.phase) {
      case 'fade_in':
        this.bgAlpha = Math.min(0.82, this.bgAlpha + dt * 1.2);
        if (this.bgAlpha >= 0.82) {
          this.phase = 'heart_appear';
          this.phaseTimer = 0;
        }
        break;

      case 'heart_appear':
        this.heartScale = Math.min(1, this.heartScale + dt * 1.8);
        if (this.heartScale >= 1 && this.phaseTimer > 0.6) {
          this.phase = 'heart_open';
          this.phaseTimer = 0;
        }
        break;

      case 'heart_open':
        this.openAmount = Math.min(1, this.openAmount + dt * 0.9);
        if (this.openAmount >= 1 && this.phaseTimer > 0.4) {
          this.phase = 'letter_reveal';
          this.phaseTimer = 0;
        }
        break;

      case 'letter_reveal':
        this.letterSlide = Math.min(1, this.letterSlide + dt * 1.4);
        // Typewriter - total chars
        this.typewriterTimer += dt;
        if (this.typewriterTimer > 0.03) {
          this.typewriterTimer = 0;
          const total = LETTER_TEXT.join('\n').length;
          if (this.typewriterPos < total) this.typewriterPos++;
        }
        // Fade in button once all text shown
        if (this.typewriterPos >= LETTER_TEXT.join('\n').length) {
          this.btnVisible = true;
          this.btnAlpha = Math.min(1, this.btnAlpha + dt * 2);
          if (this.btnAlpha >= 1) this.phase = 'reading';
        }
        break;

      case 'reading':
        this.btnAlpha = 1;
        break;

      case 'close':
        this.closeAmount = Math.min(1, this.closeAmount + dt * 1.5);
        this.openAmount = Math.max(0, 1 - this.closeAmount * 1.2);
        this.letterSlide = Math.max(0, 1 - this.closeAmount * 1.5);
        this.heartScale = Math.max(0, 1 - Math.max(0, this.closeAmount - 0.6) * 2.5);
        this.bgAlpha = Math.max(0, 0.82 - this.closeAmount * 1.0);
        if (this.closeAmount >= 1) {
          this.phase = 'done';
          this.done = true;
          if (this.onContinue) this.onContinue();
        }
        break;
    }
  }

  private spawnMiniHeart() {
    const cx = CANVAS_W / 2;
    const cy = CANVAS_H / 2;
    const colors = ['#ff6b9d', '#ff9eb5', '#ffb6c1', '#c77dff', '#ff4d6d', '#ffe4f0'];
    // Spawn around the heart perimeter
    const angle = Math.random() * Math.PI * 2;
    const r = 100 + Math.random() * 60;
    this.miniHearts.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      vx: (Math.random() - 0.5) * 1.2,
      vy: -(Math.random() * 1.5 + 0.5),
      size: Math.random() * 14 + 6,
      alpha: Math.random() * 0.5 + 0.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: Math.random() * 3 + 1,
    });
  }

  draw(ctx: CanvasRenderingContext2D, t: number) {
    if (this.phase === 'done') return;

    const cx = CANVAS_W / 2;
    const cy = CANVAS_H / 2;

    // ── 1. Dark overlay ───────────────────────────────────────
    ctx.save();
    ctx.fillStyle = `rgba(5, 2, 20, ${this.bgAlpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();

    if (this.heartScale <= 0) return;

    // ── 2. Sparkle ring ───────────────────────────────────────
    const hs = this.heartScale;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(hs, hs);
    for (const s of this.sparkles) {
      const sx = Math.cos(s.angle) * s.r;
      const sy = Math.sin(s.angle) * s.r;
      const pulse = Math.sin(t * 4 + s.angle) * 0.5 + 0.5;
      ctx.globalAlpha = s.alpha * hs;
      ctx.fillStyle = s.color;
      // 4-point star
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * s.speed * 2);
      ctx.beginPath();
      const ss = s.size * (0.6 + pulse * 0.4);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const ia = a + Math.PI / 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * ss, Math.sin(a) * ss);
        else ctx.lineTo(Math.cos(a) * ss, Math.sin(a) * ss);
        ctx.lineTo(Math.cos(ia) * ss * 0.3, Math.sin(ia) * ss * 0.3);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // ── 3. Big glowing heart ──────────────────────────────────
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(hs, hs);
    this.drawBigHeart(ctx, t);
    ctx.restore();

    // ── 4. Mini floating hearts ───────────────────────────────
    for (const h of this.miniHearts) {
      ctx.save();
      ctx.globalAlpha = h.alpha * hs;
      this.drawSmallHeart(ctx, h.x, h.y, h.size, h.color);
      ctx.restore();
    }

    // ── 5. Letter panel (inside the heart) ───────────────────
    if (this.letterSlide > 0 && this.openAmount > 0.5) {
      this.drawLetter(ctx, t);
    }

    // ── 6. Continue button ────────────────────────────────────
    if (this.btnVisible && this.btnAlpha > 0) {
      this.drawButton(ctx, t);
    }
  }

  // ── Heart shape path helper (centered at 0,0, size ~200px) ─
  private heartPath(ctx: CanvasRenderingContext2D, scale = 1) {
    const s = scale;
    ctx.beginPath();
    ctx.moveTo(0, s * 30);
    ctx.bezierCurveTo(0, s * 20, -s * 20, 0, -s * 35, 0);
    ctx.bezierCurveTo(-s * 70, 0, -s * 70, s * 45, -s * 70, s * 45);
    ctx.bezierCurveTo(-s * 70, s * 70, -s * 40, s * 90, 0, s * 110);
    ctx.bezierCurveTo(s * 40, s * 90, s * 70, s * 70, s * 70, s * 45);
    ctx.bezierCurveTo(s * 70, s * 45, s * 70, 0, s * 35, 0);
    ctx.bezierCurveTo(s * 20, 0, 0, s * 20, 0, s * 30);
    ctx.closePath();
  }

  private drawBigHeart(ctx: CanvasRenderingContext2D, t: number) {
    const bob = Math.sin(t * 1.8) * 4;
    ctx.save();
    ctx.translate(0, bob - 55); // center the heart vertically

    // Outer glow layers
    for (let g = 4; g >= 1; g--) {
      ctx.save();
      ctx.shadowColor = '#ff6b9d';
      ctx.shadowBlur = g * 18;
      ctx.globalAlpha = 0.12 * (5 - g);
      this.heartPath(ctx, 1);
      ctx.fillStyle = '#ff4d6d';
      ctx.fill();
      ctx.restore();
    }

    // If heart is open, clip the two halves apart
    if (this.openAmount > 0) {
      const split = this.openAmount * 28; // max 28px apart

      // Left half
      ctx.save();
      ctx.translate(-split, 0);
      ctx.beginPath();
      ctx.rect(-200, -200, 200, 400);
      ctx.clip();
      this.heartPath(ctx, 1);
      const lgL = ctx.createLinearGradient(-70, -10, 70, 120);
      lgL.addColorStop(0, '#ff9eb5');
      lgL.addColorStop(0.5, '#ff4d6d');
      lgL.addColorStop(1, '#c0002a');
      ctx.fillStyle = lgL;
      ctx.fill();
      // Edge glow
      ctx.strokeStyle = 'rgba(255,180,210,0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      // Right half
      ctx.save();
      ctx.translate(split, 0);
      ctx.beginPath();
      ctx.rect(0, -200, 200, 400);
      ctx.clip();
      this.heartPath(ctx, 1);
      const lgR = ctx.createLinearGradient(-70, -10, 70, 120);
      lgR.addColorStop(0, '#ff9eb5');
      lgR.addColorStop(0.5, '#ff4d6d');
      lgR.addColorStop(1, '#c0002a');
      ctx.fillStyle = lgR;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,180,210,0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      // Inner glow between the split
      if (split > 2) {
        const ig = ctx.createLinearGradient(-split, 0, split, 0);
        ig.addColorStop(0, 'rgba(255,150,180,0.0)');
        ig.addColorStop(0.5, `rgba(255,220,240,${this.openAmount * 0.7})`);
        ig.addColorStop(1, 'rgba(255,150,180,0.0)');
        ctx.fillStyle = ig;
        ctx.fillRect(-split, -60, split * 2, 180);
      }
    } else {
      // Closed heart
      this.heartPath(ctx, 1);
      const lg = ctx.createLinearGradient(-70, -10, 70, 120);
      lg.addColorStop(0, '#ff9eb5');
      lg.addColorStop(0.5, '#ff4d6d');
      lg.addColorStop(1, '#c0002a');
      ctx.fillStyle = lg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,180,210,0.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Shine on heart
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(-22, -8, 18, 10, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  private drawLetter(ctx: CanvasRenderingContext2D, t: number) {
    const cx = CANVAS_W / 2;
    const cy = CANVAS_H / 2;
    const slide = easeOutBack(this.letterSlide);
    const panelY = cy - 55 + (1 - slide) * 120; // slides up into position

    // Panel dimensions (heart-ish rounded rect)
    const pw = 370;
    const ph = 250;
    const px = cx - pw / 2;
    const py = panelY - 30;

    ctx.save();
    ctx.globalAlpha = Math.min(1, this.letterSlide * 2);

    // Paper shadow
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 6;

    // Paper background
    const paperGrad = ctx.createLinearGradient(px, py, px, py + ph);
    paperGrad.addColorStop(0, '#fff5f8');
    paperGrad.addColorStop(1, '#ffe4ee');
    ctx.fillStyle = paperGrad;
    roundRect(ctx, px, py, pw, ph, 16);
    ctx.fill();

    // Paper border
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(255,150,180,0.5)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, px, py, pw, ph, 16);
    ctx.stroke();

    // Decorative top bar
    const barGrad = ctx.createLinearGradient(px, py, px + pw, py);
    barGrad.addColorStop(0, '#ffb6c1');
    barGrad.addColorStop(0.5, '#ff6b9d');
    barGrad.addColorStop(1, '#ffb6c1');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.moveTo(px + 16, py);
    ctx.lineTo(px + pw - 16, py);
    ctx.quadraticCurveTo(px + pw, py, px + pw, py + 16);
    ctx.lineTo(px + pw, py + 22);
    ctx.lineTo(px, py + 22);
    ctx.lineTo(px, py + 16);
    ctx.quadraticCurveTo(px, py, px + 16, py);
    ctx.closePath();
    ctx.fill();

    // Small heart on top bar
    ctx.save();
    ctx.globalAlpha = 0.9;
    this.drawSmallHeart(ctx, cx, py + 11, 10, '#fff');
    ctx.restore();

    // Subtle lined paper effect
    ctx.strokeStyle = 'rgba(255,182,193,0.25)';
    ctx.lineWidth = 1;
    for (let li = 0; li < 8; li++) {
      const ly = py + 36 + li * 26;
      if (ly > py + ph - 10) break;
      ctx.beginPath();
      ctx.moveTo(px + 16, ly);
      ctx.lineTo(px + pw - 16, ly);
      ctx.stroke();
    }

    // Tiny floating hearts decoration on paper edges
    for (let i = 0; i < 3; i++) {
      const hx = px + 20 + i * (pw / 3);
      const hy = py + ph - 18 + Math.sin(t * 2 + i) * 2;
      ctx.save();
      ctx.globalAlpha = 0.3;
      this.drawSmallHeart(ctx, hx, hy, 7, '#ff6b9d');
      ctx.restore();
    }

    // ── Typewriter text ───────────────────────────────────────
    ctx.save();
    ctx.globalAlpha = 1;

    const fullText = LETTER_TEXT.join('\n');
    const visibleText = fullText.slice(0, Math.floor(this.typewriterPos));
    const lines = visibleText.split('\n');

    const textX = px + 22;
    let textY = py + 38;
    const lineH = 17.5;

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      if (li === 0) {
        // Greeting - styled differently
        ctx.font = 'bold italic 14px Georgia, serif';
        ctx.fillStyle = '#c0002a';
      } else if (line === '') {
        textY += lineH * 0.4;
        continue;
      } else if (line.startsWith('I love you')) {
        ctx.font = 'bold italic 14px Georgia, serif';
        ctx.fillStyle = '#e0235a';
      } else {
        ctx.font = '13px Georgia, serif';
        ctx.fillStyle = '#4a1020';
      }
      ctx.fillText(line, textX, textY);
      textY += lineH;
    }

    // Blinking cursor
    if (this.phase === 'letter_reveal' && Math.floor(t * 2) % 2 === 0) {
      ctx.fillStyle = '#ff6b9d';
      ctx.fillRect(textX + ctx.measureText(lines[lines.length - 1] || '').width, textY - lineH + 2, 2, 13);
    }

    ctx.restore();
    ctx.restore();
  }

  private drawButton(ctx: CanvasRenderingContext2D, t: number) {
    const { x, y, w, h } = this.btnBounds();
    ctx.save();
    ctx.globalAlpha = this.btnAlpha;

    const pulse = this.btnHover ? 1 : 0.92 + Math.sin(t * 2.5) * 0.08;

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(pulse, pulse);
    ctx.translate(-(x + w / 2), -(y + h / 2));

    // Glow
    ctx.shadowColor = '#ff6b9d';
    ctx.shadowBlur = this.btnHover ? 24 : 14;

    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, this.btnHover ? '#ff4d7a' : '#ff6b9d');
    bg.addColorStop(1, this.btnHover ? '#c0002a' : '#e0235a');
    ctx.fillStyle = bg;
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,220,235,0.7)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Continue  ♥', x + w / 2, y + h / 2 + 5);

    ctx.restore();
    ctx.restore();
  }

  private drawSmallHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
    const s = size / 10;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 3);
    ctx.bezierCurveTo(x, y + s * 2, x - s * 2, y, x - s * 3.5, y);
    ctx.bezierCurveTo(x - s * 7, y, x - s * 7, y + s * 4.5, x - s * 7, y + s * 4.5);
    ctx.bezierCurveTo(x - s * 7, y + s * 7, x - s * 4, y + s * 9, x, y + s * 11);
    ctx.bezierCurveTo(x + s * 4, y + s * 9, x + s * 7, y + s * 7, x + s * 7, y + s * 4.5);
    ctx.bezierCurveTo(x + s * 7, y + s * 4.5, x + s * 7, y, x + s * 3.5, y);
    ctx.bezierCurveTo(x + s * 2, y, x, y + s * 2, x, y + s * 3);
    ctx.fill();
  }
}

// Easing helper
function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
