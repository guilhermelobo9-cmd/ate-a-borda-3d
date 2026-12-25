// Motor de física líquida 3D + renderização WebGL PBR + camada de efeitos 2D — Até a Borda 3D
(() => {
  const AB = (window.AteABorda = window.AteABorda || {});
  const GRAVITY = 2400;

  class PourGame {
    constructor(overlayCanvas, glCanvas, callbacks = {}) {
      this.canvas = overlayCanvas;
      this.ctx = overlayCanvas.getContext('2d');
      this.glCanvas = glCanvas;
      this.gl3d = glCanvas && AB.WebGL3DRenderer ? new AB.WebGL3DRenderer(glCanvas) : null;
      this.cb = callbacks;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.theme = null;
      this.darkMode = false;
      this.colorblindMode = false;
      this.reduceMotion = false;

      this.screen = 'home';
      this.mode = 'classic';
      this.rng = Math.random;

      this.score = 0;
      this.round = 1;
      this.lives = AB.MAX_LIVES;
      this.streak = 0;
      this.maxStreak = 0;
      this.perfectHealCount = 0;
      this.bestAccSession = 0;
      this.usedRevive = false;
      this.dailyResults = [];
      this.lastVesselId = null;

      this.config = null;
      this.drink = null;
      this.phase = 'ready';
      this.phaseTime = 0;
      this.pourElapsed = 0;
      this.isPointerDown = false;
      this.hasPouredOnce = false;

      this.liquidVol = 0;
      this.foamVol = 0;
      this.pendingFoam = 0;
      this.overflowVol = 0;
      this.overflowed = false;
      this.currentU = 0;
      this.liquidOnlyU = 0;

      // Pacotes físicos em queda livre (em espaço 3D y ∈ [yBot..1.14])
      this.packets = [];
      this.spoutTilt = 0;
      this.spoutFlowIntensity = 0;
      this.waveAmp = 0;
      this.pulsePhase = 0;

      // Câmera 3D suave (paralaxe sutil com mouse/toque + balanço cinematográfico)
      this.camYaw = 0;
      this.targetCamYaw = 0;

      // Partículas 2D nítidas sobre o 3D
      this.splashes = [];
      this.confetti = [];
      this.overflowDrops = [];
      this.floatingTexts = [];
      this.sparkles = [];

      this.shakeTime = 0;
      this.shakeAmp = 0;
      this.frostAlpha = 0;
      this.vesselEnter = 1;
      this.resultData = null;

      this.demoTime = 0;
      this.demoVessel = AB.VESSELS[0];

      this.time = 0;
      this.lastTime = 0;
      this.rafId = null;
      this.hitstopTimer = 0;

      this.resize();
      this.bindEvents();
      this.startLoop();
    }

    setTheme(theme) {
      this.theme = theme;
      if (this.config && this.theme) {
        this.drink = this.theme.drinks[this.config.drinkIndex % this.theme.drinks.length];
      }
    }

    setPreferences({ darkMode, colorblindMode, reduceMotion }) {
      if (typeof darkMode === 'boolean') this.darkMode = darkMode;
      if (typeof colorblindMode === 'boolean') this.colorblindMode = colorblindMode;
      if (typeof reduceMotion === 'boolean') this.reduceMotion = reduceMotion;
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      if (this.gl3d) {
        this.gl3d.resize(this.width, this.height);
      }
    }

    bindEvents() {
      window.addEventListener('resize', () => this.resize());

      const onDown = (e) => {
        if (this.screen !== 'playing') return;
        if (e.target !== this.canvas && e.target !== this.glCanvas) return;
        e.preventDefault();
        this.handlePressStart();
      };

      const onUp = () => {
        if (this.screen !== 'playing') return;
        this.handlePressEnd();
      };

      const onMove = (e) => {
        if (this.reduceMotion) return;
        const nx = (e.clientX / Math.max(1, this.width)) * 2 - 1;
        this.targetCamYaw = nx * 0.22;
      };

      this.canvas.addEventListener('pointerdown', onDown, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      window.addEventListener('pointermove', onMove, { passive: true });

      window.addEventListener('keydown', (e) => {
        if (this.screen !== 'playing') return;
        if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
          if (!e.repeat) {
            e.preventDefault();
            this.handlePressStart();
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        if (this.screen !== 'playing') return;
        if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
          e.preventDefault();
          this.handlePressEnd();
        }
      });
    }

    handlePressStart() {
      if (this.phase === 'result' && this.phaseTime > 0.35) {
        this.advanceRound();
        return;
      }
      if (this.phase !== 'ready' || this.hasPouredOnce) return;

      this.isPointerDown = true;
      this.hasPouredOnce = true;
      this.phase = 'pouring';
      this.phaseTime = 0;
      this.pourElapsed = 0;

      AB.sound.startPour(this.config.modifier.id === 'foam');
      AB.sound.vibrate(10);
      this.cb.onPourStart?.();
    }

    handlePressEnd() {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      AB.sound.stopPour();

      if (this.phase === 'pouring') {
        this.phase = 'settling';
        this.phaseTime = 0;
        AB.sound.playDrop();
        if (this.config.modifier.id === 'foam' && this.pendingFoam > 0.02) {
          AB.sound.playFizz(0.85);
        }
      }
    }

    startSession(mode = 'classic') {
      this.mode = mode;
      this.screen = 'playing';
      this.score = 0;
      this.round = 1;
      this.lives = AB.MAX_LIVES;
      this.streak = 0;
      this.maxStreak = 0;
      this.perfectHealCount = 0;
      this.bestAccSession = 0;
      this.usedRevive = false;
      this.dailyResults = [];
      this.lastVesselId = null;

      if (mode === 'daily') {
        this.rng = AB.createSeededRng(`ate-a-borda-daily-${AB.getTodayKey()}`);
      } else {
        this.rng = Math.random;
      }

      this.setupRound();
      this.cb.onHudUpdate?.(this.getHudState());
    }

    showHome() {
      AB.sound.stopPour();
      this.screen = 'home';
      this.isPointerDown = false;
      this.packets = [];
      this.confetti = [];
      this.floatingTexts = [];
      this.sparkles = [];
    }

    setPaused(paused) {
      if (paused && this.screen === 'playing') {
        AB.sound.stopPour();
        this.isPointerDown = false;
        this.screen = 'paused';
      } else if (!paused && this.screen === 'paused') {
        this.screen = 'playing';
      }
    }

    skipZenRound() {
      if (this.mode !== 'zen' || this.screen !== 'playing') return;
      AB.sound.stopPour();
      this.isPointerDown = false;
      this.round += 1;
      this.setupRound();
    }

    setupRound() {
      AB.sound.stopPour();
      this.config = AB.generateRoundConfig({
        mode: this.mode,
        round: this.round,
        rng: this.rng,
        lastVesselId: this.lastVesselId
      });
      this.lastVesselId = this.config.vessel.id;
      this.drink = this.theme
        ? this.theme.drinks[this.config.drinkIndex % this.theme.drinks.length]
        : { name: 'Líquido', top: '#FF9A3C', mid: '#E86A1F', deep: '#9C3B0B', foam: '#FFF7EC' };

      this.phase = 'ready';
      this.phaseTime = 0;
      this.pourElapsed = 0;
      this.isPointerDown = false;
      this.hasPouredOnce = false;

      this.liquidVol = 0;
      this.foamVol = 0;
      this.pendingFoam = 0;
      this.overflowVol = 0;
      this.overflowed = false;
      this.currentU = 0;
      this.liquidOnlyU = 0;

      this.packets = [];
      this.spoutTilt = 0;
      this.spoutFlowIntensity = 0;
      this.waveAmp = 0;
      this.pulsePhase = this.rng() * Math.PI * 2;

      this.splashes = [];
      this.overflowDrops = [];
      this.floatingTexts = [];
      this.sparkles = [];
      this.resultData = null;

      this.frostAlpha = this.config.modifier.id === 'blind' ? 1 : 0;
      this.vesselEnter = 0;

      if (this.config.iceCount > 0) {
        setTimeout(() => AB.sound.playIceClink(), 180);
      }

      this.cb.onRoundStart?.(this.config, this.drink);
      this.cb.onHudUpdate?.(this.getHudState());
    }

    getHudState() {
      return {
        mode: this.mode,
        score: this.score,
        round: this.round,
        lives: this.lives,
        streak: this.streak,
        fever: this.streak >= 3,
        perfectHealCount: this.perfectHealCount,
        dailyResults: this.dailyResults,
        config: this.config,
        drink: this.drink
      };
    }

    startLoop() {
      const tick = (now) => {
        if (!this.lastTime) this.lastTime = now;
        let dt = (now - this.lastTime) / 1000;
        this.lastTime = now;
        dt = Math.min(dt, 0.045);

        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    get3DYBounds(vessel) {
      const yBot = vessel.hasStem ? -0.30 : -0.78;
      const yTop = 0.56;
      return { yBot, yTop, h: yTop - yBot };
    }

    update(dt) {
      if (this.screen === 'paused') return;
      this.time += dt;

      // Movimento cinematográfico suave da câmera 3D
      const idleSway = this.screen === 'home'
        ? Math.sin(this.time * 0.65) * 0.34
        : Math.sin(this.time * 0.55) * 0.06;
      const desiredYaw = this.reduceMotion ? 0 : (this.screen === 'home' ? idleSway : this.targetCamYaw + idleSway);
      this.camYaw += (desiredYaw - this.camYaw) * Math.min(1, dt * 4.5);

      if (this.screen === 'home') {
        this.updateHomeDemo(dt);
        return;
      }

      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        dt *= 0.22;
      }

      this.phaseTime += dt;

      if (this.vesselEnter < 1) {
        this.vesselEnter = Math.min(1, this.vesselEnter + dt * 4.0);
      }

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
      }

      const vessel = this.config.vessel;
      const b3d = this.get3DYBounds(vessel);
      const surfY3D = b3d.yBot + Math.min(1.03, this.currentU) * b3d.h;

      const targetTilt = this.isPointerDown ? 1 : 0;
      this.spoutTilt += (targetTilt - this.spoutTilt) * Math.min(1, dt * 12);

      if (this.phase === 'pouring' && this.isPointerDown) {
        this.pourElapsed += dt;
        let rate = this.config.baseFlowRate;

        if (this.config.modifier.id === 'pulse') {
          const wave = 0.5 + 0.5 * Math.sin(this.pourElapsed * 5.2 + this.pulsePhase);
          rate *= 0.62 + wave * 0.88;
          this.spoutFlowIntensity = 0.6 + wave * 0.7;
        } else {
          this.spoutFlowIntensity = 1;
        }

        const dVol = rate * dt;
        this.packets.push({
          y3d: 0.74,
          vy3d: -1.35,
          vol: dVol
        });

        AB.sound.updatePour(this.currentU, this.spoutFlowIntensity);

        if (this.overflowVol > 0.14) {
          this.handlePressEnd();
        }
      } else {
        this.spoutFlowIntensity *= Math.max(0, 1 - dt * 12);
      }

      // Queda física em 3D dos pacotes de líquido até a superfície 3D
      for (let i = this.packets.length - 1; i >= 0; i--) {
        const p = this.packets[i];
        p.vy3d -= 12.5 * dt;
        p.y3d += p.vy3d * dt;

        if (p.y3d <= surfY3D) {
          this.addLiquidVolume(p.vol, surfY3D);
          this.packets.splice(i, 1);
        }
      }

      this.waveAmp *= Math.max(0, 1 - dt * 3.8);

      // Expansão da espuma
      if (this.foamVol < this.pendingFoam) {
        const foamSpeed = this.config.modifier.id === 'foam' ? 2.4 : 5.0;
        const delta = (this.pendingFoam - this.foamVol) * Math.min(1, dt * foamSpeed);
        this.foamVol += delta;
      }

      const iceDisplace = this.config.iceCount > 0 ? Math.min(0.055, this.liquidVol * 0.12) : 0;
      const totalVol = this.liquidVol + this.foamVol + iceDisplace;
      this.liquidOnlyU = vessel.heightForVolume(this.liquidVol + iceDisplace);
      this.currentU = vessel.heightForVolume(totalVol);

      if (this.currentU > 1.018) {
        const excess = this.currentU - 1.018;
        this.overflowVol += excess * dt * 2.8;
        if (!this.overflowed) {
          this.overflowed = true;
          AB.sound.playOverflow();
          this.triggerShake(0.35, 9);
        }
        // Gotas 2D transbordando da borda 3D projetada
        if (this.gl3d?.ok) {
          const rTop = vessel.widthAt(1) * (b3d.h / Math.max(0.75, vessel.aspect)) * 0.96;
          for (const side of [-1, 1]) {
            if (Math.random() < 0.78) {
              const pt = this.gl3d.project3D(side * rTop, b3d.yTop, 0, this.camYaw, false, this.width, this.height);
              this.overflowDrops.push({
                x: pt.x,
                y: pt.y,
                vx: side * (28 + Math.random() * 68),
                vy: -35 + Math.random() * 45,
                r: 3 + Math.random() * 4.5,
                life: 1
              });
            }
          }
        }
      }

      this.updateParticles(dt);

      if (this.phase === 'settling') {
        const streamDone = this.packets.length === 0;
        const foamSettled = Math.abs(this.pendingFoam - this.foamVol) < 0.0028;

        if (this.frostAlpha > 0) {
          this.frostAlpha = Math.max(0, this.frostAlpha - dt * 2.1);
        }

        if ((streamDone && foamSettled && this.phaseTime > 0.32) || this.phaseTime > 1.45) {
          this.evaluateRound();
        }
      }

      if (this.phase === 'result') {
        if (this.frostAlpha > 0) {
          this.frostAlpha = Math.max(0, this.frostAlpha - dt * 3.5);
        }
        const waitSec = this.resultData?.tier.key === 'godlike' ? 1.9 : 1.5;
        if (this.phaseTime >= waitSec) {
          this.advanceRound();
        }
      }
    }

    addLiquidVolume(vol, surfY3D) {
      this.liquidVol += vol;
      this.pendingFoam += vol * this.config.foamRatio;
      this.waveAmp = Math.min(1.0, this.waveAmp + 0.35);

      if (this.gl3d?.ok && Math.random() < 0.65) {
        const pt = this.gl3d.project3D(0, surfY3D, 0, this.camYaw, false, this.width, this.height);
        const dir = Math.random() < 0.5 ? -1 : 1;
        this.splashes.push({
          x: pt.x + (Math.random() - 0.5) * 14,
          y: pt.y,
          vx: dir * (28 + Math.random() * 82),
          vy: -(95 + Math.random() * 145),
          r: 2.2 + Math.random() * 2.8,
          life: 1
        });
      }

      if (this.config.iceCount > 0 && Math.random() < 0.045) {
        AB.sound.playIceClink();
      }
    }

    updateParticles(dt) {
      for (let i = this.splashes.length - 1; i >= 0; i--) {
        const s = this.splashes[i];
        s.vy += 680 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt * 2.2;
        if (s.life <= 0) this.splashes.splice(i, 1);
      }

      for (let i = this.overflowDrops.length - 1; i >= 0; i--) {
        const d = this.overflowDrops[i];
        d.vy += 980 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.life -= dt * 0.95;
        if (d.life <= 0 || d.y > this.height + 30) this.overflowDrops.splice(i, 1);
      }

      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const c = this.confetti[i];
        c.vy += 520 * dt;
        c.vx *= 0.985;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        c.life -= dt * 0.85;
        if (c.life <= 0) this.confetti.splice(i, 1);
      }

      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const sp = this.sparkles[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.rot += sp.vrot * dt;
        sp.life -= dt * 1.25;
        if (sp.life <= 0) this.sparkles.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y += ft.vy * dt;
        ft.vy *= 0.9;
        ft.scale += (1 - ft.scale) * Math.min(1, dt * 14);
        ft.life -= dt * 0.65;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    evaluateRound() {
      this.phase = 'result';
      this.phaseTime = 0;

      const targetU = this.config.targetU;
      const diffU = this.currentU - targetU;
      const absErr = Math.abs(diffU);

      const rawAcc = this.overflowed ? 0 : Math.max(0, Math.min(100, (1 - absErr * 1.45) * 100));
      const accuracy = Math.round(rawAcc * 10) / 10;
      const passed = !this.overflowed && absErr <= this.config.toleranceU;
      const tier = AB.getTierForResult(accuracy, this.overflowed, this.config.passThreshold, diffU);

      const isFever = this.streak >= 3;
      const feverMult = isFever ? 2 : 1;
      let earnedPoints = 0;
      let healed = false;

      const b3d = this.get3DYBounds(this.config.vessel);
      const tgtPt = this.gl3d?.ok
        ? this.gl3d.project3D(0, b3d.yBot + targetU * b3d.h, 0, this.camYaw, false, this.width, this.height)
        : { x: this.width * 0.5, y: this.height * 0.45 };

      if (passed) {
        this.streak += 1;
        if (this.streak > this.maxStreak) this.maxStreak = this.streak;
        const precisionBonus = Math.round(Math.max(0, accuracy - 85) * 4);
        earnedPoints = (tier.points + precisionBonus) * feverMult;
        this.score += earnedPoints;

        if (accuracy > this.bestAccSession) this.bestAccSession = accuracy;

        if (tier.perfect && this.mode === 'classic') {
          this.perfectHealCount += 1;
          if (this.perfectHealCount >= 3) {
            this.perfectHealCount = 0;
            if (this.lives < AB.MAX_LIVES) {
              this.lives += 1;
              healed = true;
              AB.sound.playHeal();
            }
          }
        } else if (!tier.perfect) {
          this.perfectHealCount = 0;
        }

        AB.sound.playSuccess(tier.key, this.streak);

        if (tier.perfect) {
          this.spawnConfetti(tgtPt.x, tgtPt.y, tier.key === 'godlike' ? 58 : 32);
          this.spawnSparkles(tgtPt.x, tgtPt.y, tier.key === 'godlike' ? 18 : 10, tier.color);
          if (!this.reduceMotion) {
            this.hitstopTimer = tier.key === 'godlike' ? 0.22 : 0.11;
          }
        }
      } else {
        this.streak = 0;
        this.perfectHealCount = 0;
        if (this.mode === 'classic') {
          this.lives = Math.max(0, this.lives - 1);
        }
        if (!this.overflowed) {
          AB.sound.playMiss();
          this.triggerShake(0.22, 6);
        }
      }

      if (this.mode === 'daily') {
        this.dailyResults.push({
          round: this.round,
          vesselName: this.config.vessel.name,
          accuracy,
          overflowed: this.overflowed,
          emoji: tier.emoji,
          passed
        });
      }

      this.resultData = {
        accuracy,
        diffU,
        overflowed: this.overflowed,
        passed,
        tier,
        earnedPoints,
        healed,
        feverMult
      };

      const actualPct = Math.round(Math.min(100, this.currentU * 100));
      const targetPct = Math.round(targetU * 100);
      const labelMain = this.overflowed
        ? 'TRANSBORDOU!'
        : `${accuracy.toFixed(1)}% · ${tier.label}`;
      const labelSub = this.overflowed
        ? 'Exagerou na dose!'
        : passed
          ? `+${earnedPoints} pts${healed ? ' · +1 VIDA!' : ` · Encheu ${actualPct}%`}`
          : `Encheu ${actualPct}% · Alvo era ${targetPct}%`;

      this.floatingTexts.push({
        x: this.width * 0.5,
        y: Math.max(158, this.height * 0.23),
        vy: -5,
        scale: 0.65,
        main: labelMain,
        sub: labelSub,
        color: tier.color,
        life: 1.45
      });

      this.cb.onRoundResult?.(this.resultData, this.getHudState());
      this.cb.onHudUpdate?.(this.getHudState());
    }

    advanceRound() {
      if (this.mode === 'daily' && this.round >= AB.DAILY_ROUNDS) {
        this.finishSession();
        return;
      }
      if (this.mode === 'classic' && this.lives <= 0) {
        this.finishSession();
        return;
      }
      this.round += 1;
      this.setupRound();
    }

    continueWithExtraLife() {
      if (this.mode !== 'classic' || this.usedRevive) return false;
      this.usedRevive = true;
      this.lives = 1;
      this.screen = 'playing';
      this.round += 1;
      AB.sound.playHeal();
      this.setupRound();
      return true;
    }

    finishSession() {
      AB.sound.stopPour();
      this.screen = 'gameover';
      this.cb.onSessionEnd?.({
        mode: this.mode,
        score: this.score,
        round: this.round,
        bestAcc: this.bestAccSession,
        maxStreak: this.maxStreak,
        dailyResults: this.dailyResults,
        canRevive: this.mode === 'classic' && !this.usedRevive
      });
    }

    triggerShake(duration, amp) {
      if (this.reduceMotion) return;
      this.shakeTime = duration;
      this.shakeAmp = amp;
    }

    spawnSparkles(x, y, count, color) {
      if (this.reduceMotion) return;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = 70 + Math.random() * 140;
        this.sparkles.push({
          x: x + (Math.random() - 0.5) * 90,
          y: y + (Math.random() - 0.5) * 16,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 6 + Math.random() * 6,
          color: i % 2 === 0 ? '#FFFFFF' : color,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 6,
          life: 1
        });
      }
    }

    spawnConfetti(x, y, count) {
      if (this.reduceMotion) return;
      const colors = ['#FF3B5C', '#FFB703', '#00D4A8', '#38BDF8', '#A855F7'];
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
        const speed = 220 + Math.random() * 440;
        this.confetti.push({
          x: x + (Math.random() - 0.5) * 50,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          w: 8 + Math.random() * 5,
          h: 5 + Math.random() * 4,
          color: colors[i % colors.length],
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 12,
          life: 1.2 + Math.random() * 0.5
        });
      }
    }

    updateHomeDemo(dt) {
      this.demoTime += dt;
      const cycle = this.demoTime % 5.6;
      const vesselIdx = Math.floor(this.demoTime / 5.6) % 4;
      const demoPool = [AB.VESSELS[0], AB.VESSELS[3], AB.VESSELS[4], AB.VESSELS[8]];
      this.demoVessel = demoPool[vesselIdx];

      if (cycle < 2.4) {
        this.currentU = (cycle / 2.4) * 0.84;
        this.liquidOnlyU = this.currentU * 0.94;
        this.spoutFlowIntensity = 1;
        this.waveAmp = 0.72;
      } else if (cycle < 4.5) {
        this.currentU = 0.84;
        this.liquidOnlyU = 0.79;
        this.spoutFlowIntensity = 0;
        this.waveAmp *= Math.max(0, 1 - dt * 3.5);
      } else {
        const t = (cycle - 4.5) / 1.1;
        this.currentU = 0.84 * (1 - t);
        this.liquidOnlyU = this.currentU * 0.94;
        this.spoutFlowIntensity = 0;
        this.waveAmp = 0;
      }
    }

    render() {
      const theme = this.theme || AB.THEMES[0];
      const isDark = this.darkMode || Boolean(theme.dark);
      const isHome = this.screen === 'home';
      const vessel = isHome ? this.demoVessel : (this.config?.vessel || AB.VESSELS[0]);
      const drink = isHome ? theme.drinks[0] : (this.drink || theme.drinks[0]);
      const b3d = this.get3DYBounds(vessel);

      // Calcula limites 3D do jato de líquido
      let streamTop = 0.74;
      let streamBot = 0.74;
      let streamWidth = 0;
      if (isHome) {
        streamWidth = 0;
      } else if (this.packets.length > 0) {
        let minY = Infinity;
        let maxY = -Infinity;
        for (const p of this.packets) {
          if (p.y3d < minY) minY = p.y3d;
          if (p.y3d > maxY) maxY = p.y3d;
        }
        const surfY = b3d.yBot + this.currentU * b3d.h - 0.04;
        streamTop = this.isPointerDown ? 0.74 : maxY;
        streamBot = this.isPointerDown ? Math.min(minY, surfY) : Math.max(surfY, minY);
        streamWidth = 0.030 + this.spoutFlowIntensity * 0.013;
      }

      const shakeMag = this.shakeTime > 0 ? (this.shakeAmp * (this.shakeTime / 0.35)) / 420 : 0;
      const shakeX = shakeMag ? (Math.random() - 0.5) * shakeMag * 2 : 0;
      const shakeY = shakeMag ? (Math.random() - 0.5) * shakeMag * 2 : 0;
      const easeOut = 1 - Math.pow(1 - this.vesselEnter, 3);

      const bgTop = (this.darkMode && !theme.dark) ? '#171324' : theme.bgTop;
      const bgBot = (this.darkMode && !theme.dark) ? '#0B0914' : theme.bgBottom;
      const tableCol = (this.darkMode && !theme.dark) ? '#211B33' : (theme.tableCol || theme.counterTop || '#EBD9C5');
      const targetAccent = this.colorblindMode
        ? '#00A87E'
        : (!isHome && this.config?.modifier.id === 'rim' ? '#FF3B5C' : theme.accent);

      // 1. Renderiza cena 3D PBR em WebGL!
      if (this.gl3d?.ok) {
        this.gl3d.render({
          vessel,
          drink,
          time: this.time,
          enterOffset: isHome ? 0 : (1 - easeOut),
          shakeX,
          shakeY,
          camYaw: this.camYaw,
          isHome,
          liquidOnlyU: this.liquidOnlyU,
          totalU: this.currentU,
          targetU: isHome ? 0.84 : (this.config?.targetU || 0.78),
          waveAmp: this.waveAmp,
          streamTop,
          streamBot,
          streamWidth,
          spoutTilt: this.spoutTilt,
          frostAlpha: isHome ? 0 : this.frostAlpha,
          iceCount: isHome ? 0 : (this.config?.iceCount || 0),
          bobaOn: !isHome && theme.id === 'cafe',
          fever: !isHome && this.streak >= 3,
          overflow: this.overflowed,
          bgTop,
          bgBot,
          tableCol,
          accent: targetAccent,
          isDark
        });
      }

      // 2. Renderiza camada 2D limpa por cima (etiqueta % projetada no anel 3D, respingos, confetes e resultado)
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      if (!isHome && this.config && this.gl3d?.ok) {
        this.renderTargetTagOverlay(ctx, vessel, b3d, targetAccent, isDark);
        this.renderParticles(ctx, drink);
        this.renderFloatingTexts(ctx, isDark);
      }
    }

    renderTargetTagOverlay(ctx, vessel, b3d, accent, isDark) {
      const targetU = this.config.targetU;
      const ty = b3d.yBot + targetU * b3d.h;
      const rTarget = vessel.widthAt(targetU) * (b3d.h / Math.max(0.80, vessel.aspect)) * 0.94 + 0.07;
      const pt = this.gl3d.project3D(rTarget, ty, 0, this.camYaw, false, this.width, this.height);

      const label = this.config.modifier.id === 'rim' ? 'BORDA!' : `${Math.round(targetU * 100)}%`;
      ctx.save();
      ctx.font = '800 12.5px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(label).width;
      const pw = tw + 18;
      const ph = 26;
      const drawX = Math.min(this.width - pw - 10, pt.x + 10);
      const drawY = pt.y - ph * 0.5;

      // Linha conectora sutil até o anel 3D
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pt.x - 2, pt.y);
      ctx.lineTo(drawX, pt.y);
      ctx.stroke();

      ctx.shadowColor = `${accent}55`;
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(drawX, drawY, pw, ph, 13);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, drawX + pw * 0.5, pt.y + 0.5);
      ctx.restore();
    }

    renderParticles(ctx, drink) {
      if (this.sparkles.length > 0) {
        ctx.save();
        for (const sp of this.sparkles) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, sp.life);
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.rot);
          ctx.fillStyle = sp.color;
          const s = sp.size * sp.life;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.quadraticCurveTo(s * 0.2, -s * 0.2, s, 0);
          ctx.quadraticCurveTo(s * 0.2, s * 0.2, 0, s);
          ctx.quadraticCurveTo(-s * 0.2, s * 0.2, -s, 0);
          ctx.quadraticCurveTo(-s * 0.2, -s * 0.2, 0, -s);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      if (this.splashes.length > 0) {
        ctx.save();
        for (const s of this.splashes) {
          ctx.globalAlpha = Math.max(0, s.life);
          ctx.fillStyle = drink?.top || '#FF9A3C';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (this.overflowDrops.length > 0) {
        ctx.save();
        for (const d of this.overflowDrops) {
          ctx.globalAlpha = Math.max(0, d.life);
          ctx.fillStyle = drink?.mid || '#E86A1F';
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (this.confetti.length > 0) {
        ctx.save();
        for (const c of this.confetti) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.beginPath();
          ctx.roundRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h, 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    renderFloatingTexts(ctx, isDark) {
      if (this.floatingTexts.length === 0) return;
      ctx.save();
      ctx.textAlign = 'center';
      for (const ft of this.floatingTexts) {
        const alpha = Math.max(0, Math.min(1, ft.life * 1.45));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(ft.x, ft.y);
        ctx.scale(ft.scale, ft.scale);

        ctx.font = '900 24px system-ui, -apple-system, sans-serif';
        const w1 = ctx.measureText(ft.main).width;
        ctx.font = '700 13.5px system-ui, -apple-system, sans-serif';
        const w2 = ctx.measureText(ft.sub).width;
        const boxW = Math.max(w1, w2) + 40;
        const boxH = 66;

        ctx.fillStyle = isDark ? 'rgba(18, 21, 34, 0.90)' : 'rgba(255, 255, 255, 0.94)';
        ctx.shadowColor = isDark ? 'rgba(0,0,0,0.5)' : 'rgba(30,24,21,0.16)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
        ctx.beginPath();
        ctx.roundRect(-boxW * 0.5, -33, boxW, boxH, 22);
        ctx.fill();
        ctx.shadowColor = 'transparent';

        ctx.font = '900 23px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.main, 0, -4);

        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = isDark ? 'rgba(244,247,255,0.82)' : '#6B584E';
        ctx.fillText(ft.sub, 0, 18);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  AB.PourGame = PourGame;
})();
