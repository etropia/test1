// ============================================================
// Camera System
// Improvements:
//   • Exponential lerp (frame-rate independent via 1-(1-k)^dt)
//   • Horizontal lookahead — peeks ahead in the direction of travel
//   • Vertical deadzone — camera only moves vertically when player
//     leaves a comfortable band, preventing jitter on small hops
//   • Separate X / Y lerp speeds (X faster, Y slower & lazier)
//   • Snap method still available for instant cuts
// ============================================================

export class CameraSystem {
  x: number = 0;
  y: number = 0;

  private targetX: number = 0;
  private targetY: number = 0;
  private lookaheadX: number = 0;   // smoothed lookahead offset
  private screenW: number;
  private screenH: number;
  private worldW: number = 3200;
  private worldH: number = 1200;

  // Tuning
  private readonly LERP_X       = 0.10;  // per-frame factor (exponential)
  private readonly LERP_Y       = 0.07;
  private readonly LOOKAHEAD    = 80;    // max pixels to peek ahead
  private readonly LOOKAHEAD_K  = 0.08;  // how fast lookahead catches up
  private readonly DEADZONE_Y   = 60;    // vertical band where camera ignores player

  // Vertical anchor — camera only chases player outside the deadzone
  private anchorY: number = 0;
  private anchorSet: boolean = false;

  constructor(screenW: number, screenH: number) {
    this.screenW = screenW;
    this.screenH = screenH;
  }

  setWorldSize(w: number, h: number) {
    this.worldW = w;
    this.worldH = h;
  }

  update(playerCX: number, playerCY: number, dt: number, playerVx: number = 0) {
    // ── Lookahead X ───────────────────────────────────────────
    // Smoothly drift toward where the player is heading
    const lookaheadTarget = Math.sign(playerVx) * this.LOOKAHEAD * Math.min(1, Math.abs(playerVx) / 180);
    this.lookaheadX += (lookaheadTarget - this.lookaheadX) * Math.min(1, this.LOOKAHEAD_K * 60 * dt);

    // ── Target X ──────────────────────────────────────────────
    this.targetX = playerCX - this.screenW / 2 + this.lookaheadX;

    // ── Vertical deadzone ─────────────────────────────────────
    if (!this.anchorSet) {
      this.anchorY = playerCY;
      this.anchorSet = true;
    }

    const dy = playerCY - this.anchorY;
    if (dy > this.DEADZONE_Y) {
      this.anchorY = playerCY - this.DEADZONE_Y;
    } else if (dy < -this.DEADZONE_Y) {
      this.anchorY = playerCY + this.DEADZONE_Y;
    }

    // Camera sits so the anchor is 42% down the screen (player slightly above center)
    this.targetY = this.anchorY - this.screenH * 0.42;

    // ── Clamp to world ────────────────────────────────────────
    this.targetX = Math.max(0, Math.min(this.worldW - this.screenW, this.targetX));
    this.targetY = Math.max(0, Math.min(this.worldH - this.screenH, this.targetY));

    // ── Frame-rate-independent exponential lerp ───────────────
    // Formula: x += (target - x) * (1 - (1-k)^(dt*60))
    // This gives the same feel at 30fps, 60fps, 120fps
    const kx = 1 - Math.pow(1 - this.LERP_X, dt * 60);
    const ky = 1 - Math.pow(1 - this.LERP_Y, dt * 60);

    this.x += (this.targetX - this.x) * kx;
    this.y += (this.targetY - this.y) * ky;

    // Sub-pixel snap to avoid shimmering
    this.x = Math.round(this.x * 2) / 2;
    this.y = Math.round(this.y * 2) / 2;
  }

  snapTo(playerCX: number, playerCY: number) {
    this.targetX = playerCX - this.screenW / 2;
    this.targetY = playerCY - this.screenH * 0.42;
    this.targetX = Math.max(0, Math.min(this.worldW - this.screenW, this.targetX));
    this.targetY = Math.max(0, Math.min(this.worldH - this.screenH, this.targetY));
    this.x = this.targetX;
    this.y = this.targetY;
    this.anchorY = playerCY;
    this.anchorSet = true;
    this.lookaheadX = 0;
  }
}
