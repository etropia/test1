// ============================================================
// UI Manager - Start Screen, HUD, Leaderboard
// ============================================================

import type { GameState, SavedStats } from './main';
import { roundRect, formatTime, CANVAS_W, CANVAS_H } from './main';
import { AudioManager } from './audio';
import { Player } from './player';
import { LevelManager } from './levels';

export class UIManager {
  private game: GameState;
  private audio: AudioManager;
  private nameInput: HTMLInputElement | null = null;
  private statsFromServer: SavedStats | null = null;
  private statsLoading = false;
  private musicMuted = false;

  constructor(game: GameState, audio: AudioManager) {
    this.game = game;
    this.audio = audio;
    // Clear stale local stats — always use server as source of truth
    localStorage.removeItem('cmw_stats');
    this.game.savedStats = null;
    this.createNameInput();
    if (game.playerName) {
      this.loadStats(game.playerName);
    }
  }

  private createNameInput() {
    // Remove existing
    const existing = document.getElementById('cmw-name-input');
    if (existing) existing.remove();

    const input = document.createElement('input');
    input.id = 'cmw-name-input';
    input.type = 'text';
    input.placeholder = 'Enter your name...';
    input.maxLength = 20;
    input.value = this.game.playerName;
    input.style.cssText = `
      position: absolute;
      left: 50%;
      top: 55%;
      transform: translate(-50%, -50%);
      width: 220px;
      padding: 10px 16px;
      border: 2px solid rgba(255,150,180,0.6);
      border-radius: 25px;
      background: rgba(20,5,40,0.85);
      color: #ffb6c1;
      font-size: 16px;
      font-family: 'Georgia', serif;
      text-align: center;
      outline: none;
      z-index: 100;
      transition: border-color 0.2s, box-shadow 0.2s;
    `;
    input.addEventListener('focus', () => {
      input.style.borderColor = '#ff6b9d';
      input.style.boxShadow = '0 0 20px rgba(255,100,160,0.4)';
    });
    input.addEventListener('blur', () => {
      input.style.borderColor = 'rgba(255,150,180,0.6)';
      input.style.boxShadow = 'none';
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.startGame();
    });
    // Re-fetch stats whenever name changes, clear stale data immediately
    let debounceTimer: ReturnType<typeof setTimeout>;
    input.addEventListener('input', () => {
      this.statsFromServer = null;
      clearTimeout(debounceTimer);
      const name = input.value.trim();
      if (name.length >= 2) {
        debounceTimer = setTimeout(() => this.loadStats(name), 500);
      }
    });
    document.body.appendChild(input);
    this.nameInput = input;
  }

  private hideNameInput() {
    if (this.nameInput) {
      this.nameInput.style.display = 'none';
    }
  }

  showStart() {
    if (this.nameInput) {
      this.nameInput.style.display = 'block';
    }
  }

  private async loadStats(name: string) {
    if (!name || this.statsLoading) return;
    this.statsLoading = true;
    try {
      const res = await fetch(`/api/leaderboard?name=${encodeURIComponent(name)}`);
      if (res.ok) {
        const data = await res.json();
        if (data) {
          this.statsFromServer = {
            playerName: data.player_name,
            levelsCompleted: data.levels_completed,
            heartsCollected: data.hearts_collected,
            fastestTime: data.fastest_time
          };
        }
      }
    } catch {}
    this.statsLoading = false;
  }

  update(_t: number) {
    // Update input position based on canvas
    if (this.nameInput && this.game.screen === 'start') {
      const canvas = this.game.canvas;
      const rect = canvas.getBoundingClientRect();
      const scaleX = rect.width / CANVAS_W;
      const scaleY = rect.height / CANVAS_H;
      const inputW = 220 * scaleX;
      const inputH = 44 * scaleY;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height * 0.575;
      this.nameInput.style.left = (centerX - inputW / 2) + 'px';
      this.nameInput.style.top = (centerY - inputH / 2) + 'px';
      this.nameInput.style.transform = 'none';
      this.nameInput.style.width = inputW + 'px';
      this.nameInput.style.fontSize = Math.max(12, 16 * scaleX) + 'px';
      this.nameInput.style.padding = `${8 * scaleY}px ${16 * scaleX}px`;
    }
  }

  handleClick(mx: number, my: number, _player: Player, _levelManager: LevelManager) {
    if (this.game.screen === 'start') {
      // Start button
      const btnX = CANVAS_W / 2 - 90;
      const btnY = CANVAS_H * 0.65;
      const btnW = 180;
      const btnH = 46;
      if (mx >= btnX && mx <= btnX + btnW && my >= btnY && my <= btnY + btnH) {
        this.startGame();
      }
      // Music toggle
      if (mx >= CANVAS_W - 50 && mx <= CANVAS_W - 10 && my >= 10 && my <= 50) {
        this.musicMuted = this.audio.toggle();
      }
    }

    if (this.game.screen === 'game') {
      // Music toggle
      if (mx >= CANVAS_W - 50 && mx <= CANVAS_W - 10 && my >= 10 && my <= 50) {
        this.musicMuted = this.audio.toggle();
      }
    }
  }

  private startGame() {
    const name = this.nameInput?.value.trim() || 'Player';
    this.game.playerName = name;
    localStorage.setItem('cmw_playerName', name);
    this.loadStats(name);
    this.hideNameInput();

    // Set up transition: fade to black, run setup, then fade in on game screen
    this.game.screen = 'transition';
    this.game.nextScreen = 'game';
    this.game.transitionAlpha = 0;
    this.game.transitionDir = 1;
    this.game.transitionCallback = () => {
      // This runs at peak black - set up the game world
      this.game.currentLevel = 1;
      this.game.heartsCollected = 0;
      this.game.levelHearts = 0;
      this.game.startTime = Date.now();
      this.game.levelStartTime = this.game.lastTime / 1000;

      const lm = (window as any).__levelManager as LevelManager;
      if (lm) {
        lm.loadLevel(1);
        const sp = lm.getSpawnPoint();
        const p = (window as any).__player as Player;
        if (p) {
          p.respawn(sp);
          const cam = (window as any).__camera;
          if (cam) cam.snapTo(sp.x + 14, sp.y + 22);
        }
      }
      this.audio.startBgMusic();
    };
  }

  drawStartScreen(ctx: CanvasRenderingContext2D, t: number) {
    // Title glow
    ctx.save();
    ctx.textAlign = 'center';

    // Title
    const titlePulse = Math.sin(t * 1.5) * 4;
    ctx.shadowColor = '#ff6b9d';
    ctx.shadowBlur = 30 + titlePulse;
    const tg = ctx.createLinearGradient(CANVAS_W / 2 - 200, 0, CANVAS_W / 2 + 200, 0);
    tg.addColorStop(0, '#ff9eb5');
    tg.addColorStop(0.5, '#ffffff');
    tg.addColorStop(1, '#ff9eb5');
    ctx.fillStyle = tg;
    ctx.font = `bold ${68 + titlePulse * 0.5}px "Georgia", serif`;
    ctx.fillText('Color My World', CANVAS_W / 2, CANVAS_H * 0.28);

    // Subtitle
    ctx.shadowBlur = 10;
    ctx.font = 'italic 20px "Georgia", serif';
    ctx.fillStyle = '#ffb6c1';
    ctx.fillText('A little game made with love ♥', CANVAS_W / 2, CANVAS_H * 0.38);

    // Name label
    ctx.shadowBlur = 0;
    ctx.font = '15px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(255,182,193,0.7)';
    ctx.fillText('What\'s your name?', CANVAS_W / 2, CANVAS_H * 0.51);

    // Start button
    const btnX = CANVAS_W / 2 - 90;
    const btnY = CANVAS_H * 0.65;
    const btnW = 180;
    const btnH = 46;

    ctx.shadowColor = '#ff6b9d';
    ctx.shadowBlur = 20;
    const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX, btnY + btnH);
    btnGrad.addColorStop(0, '#ff6b9d');
    btnGrad.addColorStop(1, '#e0235a');
    ctx.fillStyle = btnGrad;
    roundRect(ctx, btnX, btnY, btnW, btnH, 23);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,200,220,0.6)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, btnX, btnY, btnW, btnH, 23);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px "Georgia", serif';
    ctx.fillText('✨ Start Game', CANVAS_W / 2, btnY + 30);

    // Stats card — only show confirmed server data for the current typed name
    const typedName = (this.nameInput?.value.trim() || '').toLowerCase();
    const serverName = (this.statsFromServer?.playerName || '').toLowerCase();
    if (this.statsFromServer && typedName.length > 0 && typedName === serverName) {
      this.drawStatsCard(ctx, this.statsFromServer, t);
    }

    // Controls hint
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(255,182,193,0.5)';
    ctx.fillText('Arrow Keys / WASD to move  •  Space to jump', CANVAS_W / 2, CANVAS_H - 25);

    // Music toggle
    this.drawMusicToggle(ctx);

    ctx.restore();
  }

  private drawStatsCard(ctx: CanvasRenderingContext2D, stats: SavedStats, t: number) {
    const cardW = 300;
    const cardH = 130;
    const cardX = CANVAS_W / 2 - cardW / 2;
    const cardY = CANVAS_H * 0.73;

    ctx.save();
    ctx.shadowColor = '#c77dff';
    ctx.shadowBlur = 15;
    const bg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    bg.addColorStop(0, 'rgba(20,0,40,0.9)');
    bg.addColorStop(1, 'rgba(40,0,70,0.9)');
    ctx.fillStyle = bg;
    roundRect(ctx, cardX, cardY, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,100,255,0.4)';
    ctx.lineWidth = 1;
    roundRect(ctx, cardX, cardY, cardW, cardH, 12);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c77dff';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.fillText(`Welcome back, ${stats.playerName}! ✨`, CANVAS_W / 2, cardY + 22);

    const items = [
      { label: 'Levels Completed', value: `${stats.levelsCompleted} / 3` },
      { label: 'Hearts Collected', value: `${stats.heartsCollected} / 15` },
      { label: 'Best Level Time', value: stats.fastestTime > 0 ? formatTime(stats.fastestTime) : '--:--' }
    ];

    ctx.font = '12px "Segoe UI", sans-serif';
    for (let i = 0; i < items.length; i++) {
      const iy = cardY + 42 + i * 26;
      ctx.fillStyle = 'rgba(255,182,193,0.6)';
      ctx.textAlign = 'left';
      ctx.fillText(items[i].label, cardX + 20, iy);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'right';
      ctx.fillText(items[i].value, cardX + cardW - 20, iy);
    }
    ctx.restore();
    void t;
  }

  drawHUD(ctx: CanvasRenderingContext2D, t: number) {
    ctx.save();

    // Hearts counter
    const heartY = 20;
    ctx.fillStyle = 'rgba(10,5,30,0.7)';
    roundRect(ctx, 10, 10, 160, 40, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,100,160,0.4)';
    ctx.lineWidth = 1;
    roundRect(ctx, 10, 10, 160, 40, 20);
    ctx.stroke();

    // Draw small hearts
    for (let i = 0; i < 5; i++) {
      const collected = i < this.game.levelHearts;
      const hx = 28 + i * 28;
      ctx.save();
      ctx.globalAlpha = collected ? 1 : 0.3;
      ctx.translate(hx, heartY + 10);
      ctx.scale(0.55, 0.55);
      const s = 1.8;
      ctx.fillStyle = collected ? '#ff4d6d' : '#888';
      ctx.shadowColor = collected ? '#ff6b9d' : 'transparent';
      ctx.shadowBlur = collected ? 8 : 0;
      ctx.beginPath();
      ctx.moveTo(0, s * 3);
      ctx.bezierCurveTo(0, s * 2, -s * 2, 0, -s * 3.5, 0);
      ctx.bezierCurveTo(-s * 7, 0, -s * 7, s * 4.5, -s * 7, s * 4.5);
      ctx.bezierCurveTo(-s * 7, s * 7, -s * 4, s * 9, 0, s * 11);
      ctx.bezierCurveTo(s * 4, s * 9, s * 7, s * 7, s * 7, s * 4.5);
      ctx.bezierCurveTo(s * 7, s * 4.5, s * 7, 0, s * 3.5, 0);
      ctx.bezierCurveTo(s * 2, 0, 0, s * 2, 0, s * 3);
      ctx.fill();
      ctx.restore();
    }

    // Level indicator
    ctx.fillStyle = 'rgba(10,5,30,0.7)';
    roundRect(ctx, CANVAS_W / 2 - 60, 10, 120, 36, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,150,255,0.4)';
    ctx.lineWidth = 1;
    roundRect(ctx, CANVAS_W / 2 - 60, 10, 120, 36, 18);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c77dff';
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.fillText(`Level ${this.game.currentLevel}`, CANVAS_W / 2, 33);

    // Timer
    const elapsed = (Date.now() - this.game.startTime) / 1000;
    ctx.fillStyle = 'rgba(10,5,30,0.7)';
    roundRect(ctx, CANVAS_W - 110, 10, 100, 36, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(100,200,255,0.3)';
    ctx.lineWidth = 1;
    roundRect(ctx, CANVAS_W - 110, 10, 100, 36, 18);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#a0d8ef';
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillText(`⏱ ${formatTime(elapsed)}`, CANVAS_W - 60, 33);

    // Player name tag
    ctx.fillStyle = 'rgba(10,5,30,0.6)';
    const nameW = ctx.measureText(this.game.playerName).width + 24;
    roundRect(ctx, 10, CANVAS_H - 36, nameW, 26, 13);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb6c1';
    ctx.font = '12px "Segoe UI", sans-serif';
    ctx.fillText(`♥ ${this.game.playerName}`, 22, CANVAS_H - 18);

    // Music toggle
    this.drawMusicToggle(ctx);

    ctx.restore();
    void t;
  }

  private drawMusicToggle(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,5,30,0.7)';
    roundRect(ctx, CANVAS_W - 48, 10, 38, 38, 19);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,150,180,0.3)';
    ctx.lineWidth = 1;
    roundRect(ctx, CANVAS_W - 48, 10, 38, 38, 19);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '18px sans-serif';
    ctx.fillText(this.musicMuted ? '🔇' : '🎵', CANVAS_W - 29, 34);
    ctx.restore();
  }
}
