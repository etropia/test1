// ============================================================
// SECRET ENDING SEQUENCE
// A multi-step cinematic ending after the trophy is collected
// ============================================================

import { CANVAS_W, CANVAS_H, roundRect, drawFlower } from './main';
import { AudioManager } from './audio';
import { FireflySystem } from './fireflies';

// ── Step definitions ─────────────────────────────────────────
type Step =
  | 'you_did_it'      // Step 1: "You did it babe" fade in, hold 3s
  | 'but_wait'        // Step 2: fade darker, "But wait..." 2s
  | 'star_scene'      // Step 3: night scene + idle character
  | 'text_lines'      // Step 4: 3 lines appear one by one
  | 'heart_reveal'    // Step 5: giant heart in sky
  | 'personal'        // Step 6: "For: [Name] / From: Kartik"
  | 'final_button'    // Step 7: Play Again button
  | 'playful_msg'     // "Or maybe… come talk to me instead :)"
  | 'done';

interface StarField {
  x: number; y: number;
  size: number; alpha: number;
  twinkleSpeed: number; twinkleOffset: number;
}

interface FloatingPetal {
  x: number; y: number;
  vx: number; vy: number;
  size: number; alpha: number;
  color: string; rotation: number; rotSpeed: number;
}

// Per-line text reveal state
interface TextLine {
  text: string;
  alpha: number;   // 0→1
  y: number;
  style: 'normal' | 'bold' | 'italic';
  size: number;
  color: string;
}

export class SecretEnding {
  step: Step = 'you_did_it';
  done = false;

  private timer      = 0;
  private fadeAlpha  = 0;   // global overlay alpha (dark)
  private stepAlpha  = 0;   // content fade-in within each step

  // Stars
  private stars: StarField[] = [];
  // Fireflies (reuse system)
  private ff: FireflySystem;
  // Ground flowers
  private flowerPositions: number[] = [];
  // Floating petals
  private petals: FloatingPetal[] = [];
  private petalTimer = 0;

  // Text lines for step 4
  private textLines: TextLine[] = [];
  private lineRevealTimer = 0;
  private lineIndex = 0;

  // Giant heart
  private heartScale  = 0;
  private heartAlpha  = 0;
  heartPulse  = 0;

  // Personal message
  private personalAlpha = 0;

  // Button
  private btnAlpha   = 0;
  private btnHover   = false;
  private playfulAlpha = 0;
  private playfulTimer = 0;
  showPlayful  = false;

  // Idle character walk cycle
  private idleT = 0;
  private blinkTimer = 3;
  private blinkOpen  = true;

  // Callbacks
  private onReplay: (() => void) | null = null;
  private clickHandler: ((e: MouseEvent) => void) | null = null;
  private moveHandler:  ((e: MouseEvent) => void) | null = null;

  private playerName: string;
  private audio: AudioManager;

  constructor(playerName: string, audio: AudioManager) {
    this.playerName = playerName;
    this.audio = audio;
    this.ff = new FireflySystem();
    this.initStars();
    this.initFlowers();
    this.initTextLines();
  }

  private initStars() {
    for (let i = 0; i < 160; i++) {
      this.stars.push({
        x: Math.random() * CANVAS_W,
        y: Math.random() * CANVAS_H * 0.75,
        size: Math.random() * 2.8 + 0.4,
        alpha: Math.random() * 0.5 + 0.5,
        twinkleSpeed: Math.random() * 2.5 + 0.5,
        twinkleOffset: Math.random() * Math.PI * 2,
      });
    }
  }

  private initFlowers() {
    this.flowerPositions = [];
    for (let i = 0; i < 28; i++) {
      this.flowerPositions.push(30 + i * 31);
    }
  }

  private initTextLines() {
    const lineY = CANVAS_H * 0.28;
    this.textLines = [
      { text: 'This game had 15 hearts.',        alpha: 0, y: lineY,        style: 'italic', size: 22, color: '#ffb6c1' },
      { text: 'But the most important one...',   alpha: 0, y: lineY + 40,   style: 'italic', size: 22, color: '#ffb6c1' },
      { text: 'is yours.',                       alpha: 0, y: lineY + 80,   style: 'bold',   size: 30, color: '#ffffff' },
    ];
  }

  register(canvas: HTMLCanvasElement, onReplay: () => void) {
    this.onReplay = onReplay;

    this.clickHandler = (e: MouseEvent) => {
      if (this.step !== 'final_button') return;
      const rect = canvas.getBoundingClientRect();
      const sx = CANVAS_W / rect.width;
      const sy = CANVAS_H / rect.height;
      const mx = (e.clientX - rect.left) * sx;
      const my = (e.clientY - rect.top) * sy;
      const b = this.btnBounds();
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        this.step = 'playful_msg';
        this.playfulAlpha = 0;
        this.showPlayful = true;
        this.playfulTimer = 2.5;
      }
    };

    this.moveHandler = (e: MouseEvent) => {
      if (this.step !== 'final_button') { this.btnHover = false; return; }
      const rect = canvas.getBoundingClientRect();
      const sx = CANVAS_W / rect.width;
      const sy = CANVAS_H / rect.height;
      const mx = (e.clientX - rect.left) * sx;
      const my = (e.clientY - rect.top) * sy;
      const b = this.btnBounds();
      this.btnHover = mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h;
      canvas.style.cursor = this.btnHover ? 'pointer' : 'default';
    };

    canvas.addEventListener('click', this.clickHandler);
    canvas.addEventListener('mousemove', this.moveHandler);
  }

  unregister(canvas: HTMLCanvasElement) {
    if (this.clickHandler) canvas.removeEventListener('click', this.clickHandler);
    if (this.moveHandler)  canvas.removeEventListener('mousemove', this.moveHandler);
    canvas.style.cursor = 'default';
  }

  private btnBounds() {
    const w = 200, h = 46;
    return { x: CANVAS_W / 2 - w / 2, y: CANVAS_H - 90, w, h };
  }

  // ── Update ────────────────────────────────────────────────
  update(dt: number, t: number) {
    this.timer   += dt;
    this.idleT   += dt;
    this.petalTimer -= dt;
    this.ff.update(dt, t);

    // Blink
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkOpen = !this.blinkOpen;
      this.blinkTimer = this.blinkOpen ? 2 + Math.random() * 3 : 0.1;
    }

    // Spawn petals
    if (this.petalTimer <= 0 && this.step !== 'you_did_it' && this.step !== 'but_wait') {
      this.petalTimer = 0.3 + Math.random() * 0.4;
      this.spawnPetal();
    }
    for (let i = this.petals.length - 1; i >= 0; i--) {
      const p = this.petals[i];
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotSpeed;
      p.alpha -= dt * 0.12;
      if (p.alpha <= 0 || p.y > CANVAS_H + 20) this.petals.splice(i, 1);
    }

    switch (this.step) {
      case 'you_did_it':
        this.stepAlpha = Math.min(1, this.stepAlpha + dt * 0.9);
        if (this.timer > 3.5) {
          this.timer = 0;
          this.step = 'but_wait';
          this.stepAlpha = 0;
          this.fadeAlpha = 0;
        }
        break;

      case 'but_wait':
        this.fadeAlpha = Math.min(0.75, this.fadeAlpha + dt * 0.8);
        this.stepAlpha = Math.min(1, this.stepAlpha + dt * 0.7);
        if (this.timer > 3.2) {
          this.timer = 0;
          this.step = 'star_scene';
          this.stepAlpha = 0;
          this.fadeAlpha = 0;
          this.audio.playSecretTheme();
        }
        break;

      case 'star_scene':
        this.stepAlpha = Math.min(1, this.stepAlpha + dt * 0.6);
        if (this.timer > 2.5) {
          this.timer = 0;
          this.step = 'text_lines';
          this.lineRevealTimer = 0.8;
          this.lineIndex = 0;
        }
        break;

      case 'text_lines':
        // Reveal lines one by one
        this.lineRevealTimer -= dt;
        if (this.lineIndex < this.textLines.length) {
          if (this.lineRevealTimer <= 0) {
            this.lineRevealTimer = 1.6;
            this.lineIndex++;
          }
        }
        for (let i = 0; i < this.lineIndex && i < this.textLines.length; i++) {
          this.textLines[i].alpha = Math.min(1, this.textLines[i].alpha + dt * 1.2);
        }
        // Move on after all lines shown + pause
        if (this.lineIndex >= this.textLines.length &&
            this.textLines[this.textLines.length - 1].alpha >= 1 &&
            this.timer > 6) {
          this.timer = 0;
          this.step = 'heart_reveal';
        }
        break;

      case 'heart_reveal':
        this.heartAlpha = Math.min(1, this.heartAlpha + dt * 0.7);
        this.heartScale = Math.min(1, this.heartScale + dt * 0.9);
        this.heartPulse = t;
        if (this.timer > 3.5) {
          this.timer = 0;
          this.step = 'personal';
        }
        break;

      case 'personal':
        this.heartPulse = t;
        this.personalAlpha = Math.min(1, this.personalAlpha + dt * 0.7);
        if (this.timer > 3) {
          this.timer = 0;
          this.step = 'final_button';
        }
        break;

      case 'final_button':
        this.heartPulse = t;
        this.personalAlpha = 1;
        this.btnAlpha = Math.min(1, this.btnAlpha + dt * 1.2);
        break;

      case 'playful_msg':
        this.playfulAlpha = Math.min(1, this.playfulAlpha + dt * 1.5);
        this.playfulTimer -= dt;
        if (this.playfulTimer <= 0) {
          this.done = true;
          if (this.onReplay) this.onReplay();
        }
        break;
    }
  }

  private spawnPetal() {
    const colors = ['#ffb6c1','#ffd1e8','#ff9eb5','#ffe4f0','#c77dff','#ffcce0'];
    this.petals.push({
      x: Math.random() * CANVAS_W,
      y: -10,
      vx: (Math.random() - 0.5) * 1.2,
      vy: Math.random() * 0.8 + 0.4,
      size: Math.random() * 5 + 3,
      alpha: Math.random() * 0.5 + 0.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.06,
    });
  }

  // ── Draw ─────────────────────────────────────────────────
  draw(ctx: CanvasRenderingContext2D, t: number) {
    if (this.step === 'you_did_it') {
      this.drawYouDidIt(ctx, t);
      return;
    }
    if (this.step === 'but_wait') {
      this.drawButWait(ctx, t);
      return;
    }
    // All remaining steps share the star scene background
    this.drawStarScene(ctx, t);
    this.drawPetals(ctx);
    this.ff.draw(ctx, 0, t);
    this.drawIdleCharacter(ctx, t);

    if (this.step === 'text_lines' || this.step === 'heart_reveal' ||
        this.step === 'personal'   || this.step === 'final_button' ||
        this.step === 'playful_msg') {
      this.drawTextLines(ctx);
    }
    if (this.step === 'heart_reveal' || this.step === 'personal' ||
        this.step === 'final_button' || this.step === 'playful_msg') {
      this.drawGiantHeart(ctx, t);
    }
    if (this.step === 'personal' || this.step === 'final_button' || this.step === 'playful_msg') {
      this.drawPersonalMsg(ctx, t);
    }
    if (this.step === 'final_button') {
      this.drawButton(ctx, t);
    }
    if (this.step === 'playful_msg') {
      this.drawPlayfulMsg(ctx, t);
    }
  }

  // ── Step 1: You did it ────────────────────────────────────
  private drawYouDidIt(ctx: CanvasRenderingContext2D, t: number) {
    // Deep romantic bg
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, '#0a0015');
    bg.addColorStop(1, '#1a0030');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Soft star sprinkle
    for (const s of this.stars) {
      const tw = Math.sin(t * s.twinkleSpeed + s.twinkleOffset) * 0.3 + 0.7;
      ctx.globalAlpha = s.alpha * tw * this.stepAlpha * 0.5;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * tw, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Glow aura
    const aura = ctx.createRadialGradient(CANVAS_W/2, CANVAS_H/2, 40, CANVAS_W/2, CANVAS_H/2, 280);
    aura.addColorStop(0, `rgba(255,100,160,${0.18 * this.stepAlpha})`);
    aura.addColorStop(1, 'rgba(255,100,160,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(CANVAS_W/2, CANVAS_H/2, 280, 0, Math.PI*2); ctx.fill();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.globalAlpha = this.stepAlpha;

    // Main text
    const pulse = Math.sin(t * 1.5) * 3;
    ctx.shadowColor = '#ff6b9d';
    ctx.shadowBlur = 28;
    ctx.font = `bold ${52 + pulse * 0.5}px Georgia, serif`;
    const tg = ctx.createLinearGradient(CANVAS_W/2-180, 0, CANVAS_W/2+180, 0);
    tg.addColorStop(0, '#ff9eb5'); tg.addColorStop(0.5, '#fff'); tg.addColorStop(1, '#ff9eb5');
    ctx.fillStyle = tg;
    ctx.fillText('You did it babe', CANVAS_W/2, CANVAS_H/2 - 20);

    ctx.shadowBlur = 12;
    ctx.font = `italic 24px Georgia, serif`;
    ctx.fillStyle = '#ffb6c1';
    ctx.fillText('I Love You So Much, mwahhhhh', CANVAS_W/2, CANVAS_H/2 + 30);

    ctx.restore();
  }

  // ── Step 2: But wait ─────────────────────────────────────
  private drawButWait(ctx: CanvasRenderingContext2D, t: number) {
    // Reuse step 1 bg but darken
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, '#0a0015'); bg.addColorStop(1, '#1a0030');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    for (const s of this.stars) {
      const tw = Math.sin(t * s.twinkleSpeed + s.twinkleOffset) * 0.3 + 0.7;
      ctx.globalAlpha = s.alpha * tw * 0.3;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.size * tw, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Dark overlay
    ctx.fillStyle = `rgba(5,0,15,${this.fadeAlpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.globalAlpha = this.stepAlpha;
    ctx.shadowColor = '#c77dff';
    ctx.shadowBlur = 18;
    ctx.font = 'bold 36px Georgia, serif';
    ctx.fillStyle = '#e8c4ff';
    ctx.fillText('But wait...', CANVAS_W/2, CANVAS_H/2 - 18);
    ctx.shadowBlur = 8;
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillStyle = '#d4a8ff';
    ctx.fillText('there is one more thing.', CANVAS_W/2, CANVAS_H/2 + 22);
    ctx.restore();
  }

  // ── Star scene background ─────────────────────────────────
  private drawStarScene(ctx: CanvasRenderingContext2D, t: number) {
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0,   '#020010');
    bg.addColorStop(0.5, '#080020');
    bg.addColorStop(0.8, '#0f0530');
    bg.addColorStop(1,   '#1a0a20');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Stars
    for (const s of this.stars) {
      const tw = Math.sin(t * s.twinkleSpeed + s.twinkleOffset) * 0.35 + 0.65;
      ctx.globalAlpha = s.alpha * tw * this.stepAlpha;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.size * tw, 0, Math.PI*2); ctx.fill();
      if (s.size > 2) {
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(s.x - s.size*2.5, s.y); ctx.lineTo(s.x + s.size*2.5, s.y);
        ctx.moveTo(s.x, s.y - s.size*2.5); ctx.lineTo(s.x, s.y + s.size*2.5);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = this.stepAlpha;

    // Ground
    const groundY = CANVAS_H - 80;
    const gg = ctx.createLinearGradient(0, groundY, 0, CANVAS_H);
    gg.addColorStop(0, '#1a3a18'); gg.addColorStop(1, '#0a1a08');
    ctx.fillStyle = gg;
    ctx.fillRect(0, groundY, CANVAS_W, CANVAS_H - groundY);

    // Ground glow
    const groundGlow = ctx.createLinearGradient(0, groundY - 30, 0, groundY + 10);
    groundGlow.addColorStop(0, 'rgba(100,200,80,0)');
    groundGlow.addColorStop(1, 'rgba(60,160,40,0.15)');
    ctx.fillStyle = groundGlow;
    ctx.fillRect(0, groundY - 30, CANVAS_W, 40);

    // Flowers along ground
    for (let i = 0; i < this.flowerPositions.length; i++) {
      drawFlower(ctx, this.flowerPositions[i], groundY, t, i);
    }

    // Tree silhouettes
    const treeXs = [60, 160, 280, 420, 580, 720, 800, 860];
    for (const tx of treeXs) {
      const th = 70 + Math.sin(tx) * 18;
      ctx.fillStyle = 'rgba(8,4,20,0.85)';
      ctx.fillRect(tx - 4, groundY - th, 8, th * 0.4);
      ctx.beginPath();
      ctx.moveTo(tx, groundY - th - 25); ctx.lineTo(tx-22, groundY-th+18); ctx.lineTo(tx+22, groundY-th+18); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tx, groundY - th - 50); ctx.lineTo(tx-16, groundY-th-8); ctx.lineTo(tx+16, groundY-th-8); ctx.closePath(); ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  // ── Floating petals ───────────────────────────────────────
  private drawPetals(ctx: CanvasRenderingContext2D) {
    for (const p of this.petals) {
      ctx.save();
      ctx.globalAlpha = p.alpha * this.stepAlpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ── Idle character ────────────────────────────────────────
  private drawIdleCharacter(ctx: CanvasRenderingContext2D, t: number) {
    const groundY = CANVAS_H - 80;
    const cx = CANVAS_W / 2;
    const sway = Math.sin(t * 1.4) * 1.2;
    const bob  = Math.abs(Math.sin(t * 1.4)) * 1.5;

    ctx.save();
    ctx.globalAlpha = this.stepAlpha;
    ctx.translate(cx, groundY - bob);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 2, 14, 5, 0, 0, Math.PI*2); ctx.fill();

    ctx.rotate(sway * Math.PI / 180);

    // Legs
    ctx.fillStyle = '#f8f0f4';
    ctx.beginPath(); ctx.roundRect(-9, -16, 7, 14, 3); ctx.fill();
    ctx.beginPath(); ctx.roundRect(2, -16, 7, 14, 3); ctx.fill();
    // Shoes
    ctx.fillStyle = '#ff6b9d';
    ctx.beginPath(); ctx.ellipse(-5, -2, 5, 3, 0, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, -2, 5, 3, 0, 0, Math.PI*2); ctx.fill();

    // Dress
    const dg = ctx.createLinearGradient(-12, -42, 12, -16);
    dg.addColorStop(0, '#ffb6c8'); dg.addColorStop(1, '#ff6b8a');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(-10, -42); ctx.lineTo(10, -42);
    ctx.lineTo(14, -16); ctx.lineTo(-14, -16); ctx.closePath(); ctx.fill();

    // Collar
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-4,-42); ctx.lineTo(4,-42); ctx.lineTo(2.5,-35); ctx.lineTo(-2.5,-35); ctx.closePath(); ctx.fill();

    // Arms idle sway
    const armSway = Math.sin(t * 1.4) * 8;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 11, -36);
      ctx.rotate((s * 5 + armSway * s) * Math.PI / 180);
      ctx.fillStyle = '#ffdbac';
      ctx.beginPath(); ctx.roundRect(-3, 0, 6, 12, 3); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 12, 3, 0, Math.PI*2); ctx.fill();
      ctx.restore();
    }

    // Head
    ctx.fillStyle = '#ffdbac';
    ctx.fillRect(-3, -48, 6, 6);
    ctx.beginPath(); ctx.arc(0, -54, 13, 0, Math.PI*2); ctx.fill();

    // Hair
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(0, -55, 13.5, Math.PI*0.85, Math.PI*2.15); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -58, 13, Math.PI, 0); ctx.fill();
    ctx.fillRect(-13, -58, 26, 7);
    // Highlight
    ctx.fillStyle = 'rgba(80,80,80,0.4)';
    ctx.beginPath(); ctx.ellipse(-2, -63, 4, 7, -0.2, 0, Math.PI*2); ctx.fill();

    // Pigtails
    const hairBob = Math.sin(t * 3) * 3;
    ctx.fillStyle = '#1a1a1a';
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 13, -56);
      ctx.rotate((s * 12 + hairBob * s * 0.5) * Math.PI / 180);
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-3,2); ctx.lineTo(3,2); ctx.lineTo(2,12); ctx.lineTo(-2,12); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 12, 3, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#ff6b9d';
      ctx.beginPath(); ctx.arc(0, 4, 3.5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#1a1a1a';
      ctx.restore();
    }

    // Eyes
    const eyeY = -54;
    if (!this.blinkOpen) {
      ctx.strokeStyle = '#1a0a0a'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      for (const s of [-1,1]) { ctx.beginPath(); ctx.arc(s*3.5, eyeY+1, 3, Math.PI*1.1, Math.PI*1.9); ctx.stroke(); }
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(-3.5, eyeY, 4, 3.5, 0, 0, Math.PI*2); ctx.ellipse(3.5, eyeY, 4, 3.5, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#3a6bbf';
      ctx.beginPath(); ctx.arc(-3.5, eyeY, 2.5, 0, Math.PI*2); ctx.arc(3.5, eyeY, 2.5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#0d0d1a';
      ctx.beginPath(); ctx.arc(-3.5, eyeY, 1.4, 0, Math.PI*2); ctx.arc(3.5, eyeY, 1.4, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-2.8, eyeY-0.8, 0.9, 0, Math.PI*2); ctx.arc(4.2, eyeY-0.8, 0.9, 0, Math.PI*2); ctx.fill();
    }
    // Blush
    ctx.fillStyle = 'rgba(255,100,140,0.34)';
    ctx.beginPath(); ctx.ellipse(-6.5, eyeY+4, 5.5, 3, 0, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6.5, eyeY+4, 5.5, 3, 0, 0, Math.PI*2); ctx.fill();
    // Smile
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, eyeY+6, 3.5, 0.15, Math.PI-0.15); ctx.stroke();

    ctx.restore();
  }

  // ── Step 4: Text lines ────────────────────────────────────
  private drawTextLines(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const line of this.textLines) {
      if (line.alpha <= 0) continue;
      ctx.globalAlpha = line.alpha * this.stepAlpha;
      ctx.shadowColor = '#ff6b9d';
      ctx.shadowBlur = line.style === 'bold' ? 18 : 10;
      ctx.font = `${line.style === 'bold' ? 'bold' : 'italic'} ${line.size}px Georgia, serif`;
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, CANVAS_W / 2, line.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // ── Step 5: Giant heart ───────────────────────────────────
  private drawGiantHeart(ctx: CanvasRenderingContext2D, t: number) {
    const cx = CANVAS_W / 2;
    const cy = CANVAS_H * 0.52;
    const scale = easeOutBack(Math.min(1, this.heartScale));
    const pulse = Math.sin(t * 1.6) * 0.04 + 1;
    const glow  = Math.sin(t * 1.6) * 0.25 + 0.75;

    ctx.save();
    ctx.globalAlpha = this.heartAlpha * this.stepAlpha;
    ctx.translate(cx, cy);
    ctx.scale(scale * pulse, scale * pulse);

    // Outer glow layers
    for (let g = 3; g >= 1; g--) {
      ctx.save();
      ctx.globalAlpha = (this.heartAlpha * 0.12 * (4-g)) * glow;
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = g * 22;
      drawHeartPath(ctx, 0, 0, 90);
      ctx.fillStyle = '#ff4d6d';
      ctx.fill();
      ctx.restore();
    }

    // Heart fill
    const hg = ctx.createLinearGradient(-90, -80, 90, 90);
    hg.addColorStop(0, '#ffb6c8');
    hg.addColorStop(0.4, '#ff4d6d');
    hg.addColorStop(1, '#a0001e');
    ctx.fillStyle = hg;
    ctx.shadowColor = '#ff6b9d';
    ctx.shadowBlur = 30 * glow;
    drawHeartPath(ctx, 0, 0, 90);
    ctx.fill();

    // Stroke
    ctx.strokeStyle = 'rgba(255,200,220,0.7)';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 0;
    drawHeartPath(ctx, 0, 0, 90);
    ctx.stroke();

    // Shine
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.beginPath(); ctx.ellipse(-28, -35, 22, 13, -0.4, 0, Math.PI*2); ctx.fill();

    // Text inside heart
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Thank you for being', 0, 5);
    ctx.fillText('in my life ❤️', 0, 25);

    ctx.restore();
  }

  // ── Step 6: Personal message ──────────────────────────────
  private drawPersonalMsg(ctx: CanvasRenderingContext2D, t: number) {
    const cy = CANVAS_H * 0.52 + 120;
    ctx.save();
    ctx.globalAlpha = this.personalAlpha * this.stepAlpha;
    ctx.textAlign = 'center';

    // Glow card
    ctx.shadowColor = '#c77dff';
    ctx.shadowBlur = 20;
    const pulse = Math.sin(t * 1.8) * 0.08 + 1;

    ctx.font = `bold ${18 * pulse}px Georgia, serif`;
    ctx.fillStyle = '#e8c4ff';
    ctx.fillText(`For: ${this.playerName}`, CANVAS_W/2, cy);

    ctx.font = `italic ${16 * pulse}px Georgia, serif`;
    ctx.fillStyle = '#ffb6c1';
    ctx.fillText('From: Kartik  ♥', CANVAS_W/2, cy + 28);

    ctx.restore();
  }

  // ── Step 7: Button ────────────────────────────────────────
  private drawButton(ctx: CanvasRenderingContext2D, t: number) {
    const b = this.btnBounds();
    ctx.save();
    ctx.globalAlpha = this.btnAlpha * this.stepAlpha;

    const scale = this.btnHover ? 1.05 : 0.96 + Math.sin(t * 2.2) * 0.04;
    ctx.translate(b.x + b.w/2, b.y + b.h/2);
    ctx.scale(scale, scale);
    ctx.translate(-(b.x + b.w/2), -(b.y + b.h/2));

    ctx.shadowColor = '#ff6b9d';
    ctx.shadowBlur = this.btnHover ? 28 : 14;
    const bg = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    bg.addColorStop(0, this.btnHover ? '#ff4d7a' : '#ff6b9d');
    bg.addColorStop(1, this.btnHover ? '#c0002a' : '#e0235a');
    ctx.fillStyle = bg;
    roundRect(ctx, b.x, b.y, b.w, b.h, b.h/2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,220,235,0.6)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, b.h/2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('↺  Play Again', b.x + b.w/2, b.y + b.h/2 + 6);

    ctx.restore();
  }

  // ── Playful message ───────────────────────────────────────
  private drawPlayfulMsg(ctx: CanvasRenderingContext2D, t: number) {
    // Dim overlay
    ctx.fillStyle = `rgba(5,0,20,${Math.min(0.7, this.playfulAlpha * 0.85)})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.save();
    ctx.globalAlpha = this.playfulAlpha;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#c77dff';
    ctx.shadowBlur = 22;
    const pulse = Math.sin(t * 2) * 2;
    ctx.font = `italic bold ${22 + pulse * 0.3}px Georgia, serif`;
    ctx.fillStyle = '#e8c4ff';
    ctx.fillText('Or maybe…', CANVAS_W/2, CANVAS_H/2 - 18);
    ctx.shadowBlur = 12;
    ctx.font = 'italic 18px Georgia, serif';
    ctx.fillStyle = '#ffb6c1';
    ctx.fillText('come talk to me instead :)', CANVAS_W/2, CANVAS_H/2 + 18);
    ctx.restore();
  }
}

// ── Heart path helper (centered at cx,cy, size = half-width) ─
function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const s = size / 70;
  ctx.beginPath();
  ctx.moveTo(cx,          cy + s*30);
  ctx.bezierCurveTo(cx,          cy+s*20, cx-s*20, cy,       cx-s*35, cy);
  ctx.bezierCurveTo(cx-s*70,     cy,      cx-s*70, cy+s*45,  cx-s*70, cy+s*45);
  ctx.bezierCurveTo(cx-s*70,     cy+s*70, cx-s*40, cy+s*90,  cx,      cy+s*110);
  ctx.bezierCurveTo(cx+s*40,     cy+s*90, cx+s*70, cy+s*70,  cx+s*70, cy+s*45);
  ctx.bezierCurveTo(cx+s*70,     cy+s*45, cx+s*70, cy,       cx+s*35, cy);
  ctx.bezierCurveTo(cx+s*20,     cy,      cx,      cy+s*20,  cx,      cy+s*30);
  ctx.closePath();
}

function easeOutBack(t: number): number {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t-1, 3) + c1 * Math.pow(t-1, 2);
}
