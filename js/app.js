// Controlador principal de telas, HUD, modais, temas, gravação e compartilhamento
(() => {
  const AB = window.AteABorda;
  const { storage, sound } = AB;
  const $ = (id) => document.getElementById(id);

  const els = {
    glCanvas: $('glCanvas'),
    canvas: $('gameCanvas'),
    metaThemeColor: $('metaThemeColor'),
    impactFlash: $('impactFlash'),
    hud: $('hud'),
    hudBottom: $('hudBottom'),
    screenHome: $('screenHome'),

    btnOpenThemes: $('btnOpenThemes'),
    homeThemeName: $('homeThemeName'),
    btnOpenA11y: $('btnOpenA11y'),
    btnOpenStats: $('btnOpenStats'),
    btnSoundHome: $('btnSoundHome'),
    btnPlayClassic: $('btnPlayClassic'),
    homeBestPill: $('homeBestPill'),
    btnPlayDaily: $('btnPlayDaily'),
    homeDailyNum: $('homeDailyNum'),
    homeDailyStatus: $('homeDailyStatus'),
    btnPlayZen: $('btnPlayZen'),

    btnPause: $('btnPause'),
    livesStack: $('livesStack'),
    livesBox: $('livesBox'),
    healDots: $('healDots'),
    hudScore: $('hudScore'),
    hudFever: $('hudFever'),
    hudSub: $('hudSub'),
    streakPill: $('streakPill'),
    streakNum: $('streakNum'),
    btnRecHud: $('btnRecHud'),
    recLabel: $('recLabel'),
    btnSoundHud: $('btnSoundHud'),
    dailyProgress: $('dailyProgress'),
    vesselName: $('vesselName'),
    drinkName: $('drinkName'),
    modifierBadge: $('modifierBadge'),
    hintText: $('hintText'),
    zenActions: $('zenActions'),
    btnZenNext: $('btnZenNext'),
    btnHudSaveReplay: $('btnHudSaveReplay'),
    recordBanner: $('recordBanner'),

    modalResult: $('modalResult'),
    resBadge: $('resBadge'),
    resBigValue: $('resBigValue'),
    resBigLabel: $('resBigLabel'),
    resNewRecord: $('resNewRecord'),
    resDailyStrip: $('resDailyStrip'),
    resStat1Val: $('resStat1Val'),
    resStat1Lbl: $('resStat1Lbl'),
    resStat2Val: $('resStat2Val'),
    resStat2Lbl: $('resStat2Lbl'),
    resStat3Val: $('resStat3Val'),
    resStat3Lbl: $('resStat3Lbl'),
    btnResultContinue: $('btnResultContinue'),
    btnShareText: $('btnShareText'),
    btnShareCard: $('btnShareCard'),
    btnResultReplay: $('btnResultReplay'),
    btnResultHome: $('btnResultHome'),
    btnResultAgain: $('btnResultAgain'),

    modalThemes: $('modalThemes'),
    themesList: $('themesList'),
    modalStats: $('modalStats'),
    statsGrid: $('statsGrid'),
    modalA11y: $('modalA11y'),
    chkDarkMode: $('chkDarkMode'),
    chkColorblind: $('chkColorblind'),
    chkHaptics: $('chkHaptics'),
    chkReduceMotion: $('chkReduceMotion'),

    modalPause: $('modalPause'),
    btnResume: $('btnResume'),
    btnRestart: $('btnRestart'),
    btnPauseHome: $('btnPauseHome'),

    toast: $('toast')
  };

  let currentTheme = storage.getCurrentTheme();
  let lastSessionSummary = null;
  let recordBannerShown = false;
  let toastTimer = null;
  let displayedScore = 0;
  let scoreRaf = null;
  let unlockedSet = new Set(AB.THEMES.filter((t) => storage.isThemeUnlocked(t)).map((t) => t.id));

  function animateScoreTo(target) {
    if (scoreRaf) cancelAnimationFrame(scoreRaf);
    const start = displayedScore;
    if (target <= start) {
      displayedScore = target;
      els.hudScore.textContent = target.toLocaleString('pt-BR');
      return;
    }
    const startTime = performance.now();
    const duration = 380;
    els.hudScore.classList.remove('score-pop');
    void els.hudScore.offsetWidth;
    els.hudScore.classList.add('score-pop');

    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      displayedScore = Math.round(start + (target - start) * ease);
      els.hudScore.textContent = displayedScore.toLocaleString('pt-BR');
      if (t < 1) scoreRaf = requestAnimationFrame(step);
    };
    scoreRaf = requestAnimationFrame(step);
  }

  function checkThemeUnlocks() {
    for (const t of AB.THEMES) {
      if (!unlockedSet.has(t.id) && storage.isThemeUnlocked(t)) {
        unlockedSet.add(t.id);
        showToast(`🎉 Novo tema desbloqueado: ${t.name}!`);
      }
    }
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, 2600);
  }

  function flashScreen(type) {
    els.impactFlash.className = `impact-flash ${type === 'good' ? 'flash-good' : 'flash-bad'}`;
    setTimeout(() => {
      els.impactFlash.className = 'impact-flash';
    }, 260);
  }

  const recorder = new AB.ReplayRecorder(els.glCanvas || els.canvas);
  if (!recorder.isSupported()) {
    els.btnRecHud.classList.add('hidden');
  }

  const game = new AB.PourGame(els.canvas, els.glCanvas, {
    onRoundStart(config, drink) {
      els.vesselName.textContent = config.vessel.name;
      els.drinkName.textContent = drink.name;

      if (config.modifier.id !== 'none') {
        els.modifierBadge.textContent = config.modifier.badge;
        els.modifierBadge.classList.remove('hidden', 'mod-rim');
        if (config.modifier.id === 'rim') els.modifierBadge.classList.add('mod-rim');
        els.hintText.textContent = config.modifier.hint;
      } else {
        els.modifierBadge.classList.add('hidden');
        els.hintText.textContent = config.round === 1
          ? 'Segure a tela (ou Espaço) para despejar'
          : 'Segure e solte na hora exata!';
      }
    },
    onPourStart() {
      els.hintText.textContent = 'Solte antes de passar da linha!';
    },
    onRoundResult(res, hud) {
      storage.recordPour({
        accuracy: res.accuracy,
        perfect: res.tier.perfect,
        overflowed: res.overflowed
      });
      checkThemeUnlocks();

      if (res.passed) {
        if (res.tier.perfect) flashScreen('good');
      } else {
        flashScreen('bad');
      }

      if (
        hud.mode === 'classic' &&
        !recordBannerShown &&
        storage.get('bestScore') > 0 &&
        hud.score > storage.get('bestScore')
      ) {
        recordBannerShown = true;
        els.recordBanner.classList.remove('hidden');
        setTimeout(() => els.recordBanner.classList.add('hidden'), 2400);
      }

      els.hintText.textContent = 'Toque para o próximo copo';
    },
    onHudUpdate(hud) {
      updateHud(hud);
    },
    onSessionEnd(summary) {
      handleSessionEnd(summary);
    }
  });

  function applyVisualSettings() {
    currentTheme = storage.getCurrentTheme();
    const darkPref = storage.get('darkMode');
    const isDark = darkPref || Boolean(currentTheme.dark);

    document.body.dataset.theme = currentTheme.id;
    document.body.classList.toggle('is-dark', isDark);
    document.documentElement.style.setProperty('--accent', currentTheme.accent);
    document.documentElement.style.setProperty('--accent-2', currentTheme.accent2);
    const barColor = isDark ? '#14101D' : currentTheme.metaColor;
    els.metaThemeColor.setAttribute('content', barColor);
    AB.native?.syncStatusBar(isDark, barColor);
    els.homeThemeName.textContent = currentTheme.name;

    game.setTheme(currentTheme);
    game.setPreferences({
      darkMode: darkPref,
      colorblindMode: storage.get('colorblindMode'),
      reduceMotion: storage.get('reduceMotion')
    });

    sound.setEnabled(storage.get('soundOn'));
    sound.setHaptics(storage.get('hapticsOn'));
    syncSoundIcons();
  }

  function syncSoundIcons() {
    const on = storage.get('soundOn');
    document.querySelectorAll('.icon-sound-on').forEach((el) => el.classList.toggle('hidden', !on));
    document.querySelectorAll('.icon-sound-off').forEach((el) => el.classList.toggle('hidden', on));
  }

  function refreshHomeInfo() {
    const best = storage.get('bestScore');
    els.homeBestPill.textContent = best > 0 ? `Recorde: ${best.toLocaleString('pt-BR')} pts` : 'Infinito · 3 vidas';

    const dailyNum = AB.getDailyNumber();
    els.homeDailyNum.textContent = `#${dailyNum}`;
    const todayDone = storage.getTodayDaily();
    if (todayDone) {
      els.homeDailyStatus.textContent = `Feito · ${todayDone.avg.toFixed(1)}% ${todayDone.emojis}`;
    } else {
      els.homeDailyStatus.textContent = '5 copos de hoje';
    }
  }

  function updateHud(hud) {
    if (hud.mode === 'zen') {
      els.hudScore.textContent = `#${hud.round}`;
    } else {
      animateScoreTo(hud.score);
    }
    els.hudFever.classList.toggle('hidden', !hud.fever || hud.mode === 'zen');

    if (hud.mode === 'daily') {
      els.hudSub.textContent = `DIÁRIO #${AB.getDailyNumber()} · ${hud.round}/${AB.DAILY_ROUNDS}`;
    } else if (hud.mode === 'zen') {
      els.hudSub.textContent = 'MODO ZEN ASMR';
    } else {
      els.hudSub.textContent = `COPO ${hud.round}`;
    }

    if (hud.mode === 'classic') {
      els.livesStack.classList.remove('hidden');
      els.livesBox.setAttribute('aria-label', `${hud.lives} de ${AB.MAX_LIVES} vidas`);
      let heartsHtml = '';
      for (let i = 0; i < AB.MAX_LIVES; i++) {
        const alive = i < hud.lives;
        const fill = alive ? '#FF4D6D' : '#C8B8A8';
        heartsHtml += `<svg class="heart-svg ${alive ? '' : 'heart-lost'}" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s-7.2-4.6-9.5-8.9C.7 8.7 2.5 4.5 6.4 4.1c2.2-.2 4.1.9 5.6 2.7 1.5-1.8 3.4-2.9 5.6-2.7 3.9.4 5.7 4.6 3.9 8C19.2 16.4 12 21 12 21z" fill="${fill}" stroke="#2C1810" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
      }
      els.livesBox.innerHTML = heartsHtml;

      const showHeal = hud.lives < AB.MAX_LIVES && hud.perfectHealCount > 0;
      els.healDots.classList.toggle('hidden', !showHeal);
      els.healDots.querySelectorAll('.hd').forEach((dot, idx) => {
        dot.classList.toggle('filled', idx < hud.perfectHealCount);
      });
    } else {
      els.livesStack.classList.add('hidden');
    }

    if (hud.streak >= 2 && hud.mode !== 'zen') {
      els.streakPill.classList.remove('hidden');
      els.streakNum.textContent = String(hud.streak);
    } else {
      els.streakPill.classList.add('hidden');
    }

    if (hud.mode === 'daily') {
      els.dailyProgress.classList.remove('hidden');
      let slots = '';
      for (let i = 0; i < AB.DAILY_ROUNDS; i++) {
        const done = hud.dailyResults[i];
        const active = i === hud.round - 1 && !done;
        slots += `<div class="daily-slot ${active ? 'active' : ''}">${done ? done.emoji : i + 1}</div>`;
      }
      els.dailyProgress.innerHTML = slots;
    } else {
      els.dailyProgress.classList.add('hidden');
    }

    els.zenActions.classList.toggle('hidden', hud.mode !== 'zen');
  }

  function startMode(mode) {
    sound.playClick();
    recordBannerShown = false;
    displayedScore = 0;
    closeAllModals();
    els.screenHome.classList.add('hidden');
    els.hud.classList.remove('hidden');
    els.hudBottom.classList.remove('hidden');
    game.startSession(mode);
  }

  function goHome() {
    sound.playClick();
    if (recorder.recording) recorder.stop();
    closeAllModals();
    els.hud.classList.add('hidden');
    els.hudBottom.classList.add('hidden');
    els.recordBanner.classList.add('hidden');
    els.screenHome.classList.remove('hidden');
    game.showHome();
    refreshHomeInfo();
  }

  function handleSessionEnd(summary) {
    if (recorder.recording) recorder.stop();
    lastSessionSummary = summary;

    if (summary.mode === 'daily') {
      const avg = summary.dailyResults.reduce((s, r) => s + r.accuracy, 0) / Math.max(1, summary.dailyResults.length);
      const emojis = summary.dailyResults.map((r) => r.emoji).join('');
      storage.recordDailyComplete({
        avg,
        totalScore: summary.score,
        emojis,
        results: summary.dailyResults
      });

      const rank = AB.getRankBadge(0, avg);
      els.resBadge.textContent = `${rank.icon} ${rank.title.toUpperCase()}`;
      els.resBigValue.textContent = `${avg.toFixed(1)}%`;
      els.resBigLabel.textContent = `MÉDIA NO DIÁRIO #${AB.getDailyNumber()}`;
      els.resNewRecord.classList.add('hidden');

      els.resDailyStrip.classList.remove('hidden');
      els.resDailyStrip.innerHTML = summary.dailyResults
        .map((r) => `<div class="res-daily-item"><span>${r.emoji}</span><small>${r.overflowed ? '💦' : `${Math.round(r.accuracy)}%`}</small></div>`)
        .join('');

      els.resStat1Val.textContent = `${summary.bestAcc.toFixed(1)}%`;
      els.resStat1Lbl.textContent = 'Melhor Gota';
      els.resStat2Val.textContent = `${summary.score}`;
      els.resStat2Lbl.textContent = 'Pontos';
      els.resStat3Val.textContent = `🔥 ${storage.get('dailyStreak')}d`;
      els.resStat3Lbl.textContent = 'Dias Seguidos';
      els.btnResultAgain.textContent = 'Jogar Clássico ▶';
    } else {
      const isNewRecord = storage.recordClassicEnd({
        score: summary.score,
        round: summary.round,
        maxStreak: summary.maxStreak
      });
      const rank = AB.getRankBadge(summary.score, summary.bestAcc);
      els.resBadge.textContent = `${rank.icon} ${rank.title.toUpperCase()}`;
      els.resBigValue.textContent = summary.score.toLocaleString('pt-BR');
      els.resBigLabel.textContent = 'PONTOS TOTAIS';
      els.resNewRecord.classList.toggle('hidden', !isNewRecord);
      els.resDailyStrip.classList.add('hidden');

      els.resStat1Val.textContent = `${summary.bestAcc.toFixed(1)}%`;
      els.resStat1Lbl.textContent = 'Melhor Gota';
      els.resStat2Val.textContent = `${summary.maxStreak}x`;
      els.resStat2Lbl.textContent = 'Combo Máx';
      els.resStat3Val.textContent = `#${summary.round}`;
      els.resStat3Lbl.textContent = 'Copo';
      els.btnResultAgain.textContent = 'Jogar de Novo ↻';
    }

    const showRevive = Boolean(summary.canRevive && AB.ads?.isAvailable());
    els.btnResultContinue.classList.toggle('hidden', !showRevive);
    els.btnResultReplay.classList.toggle('hidden', !recorder.lastBlobUrl);
    els.modalResult.classList.remove('hidden');
    checkThemeUnlocks();
    refreshHomeInfo();

    // Exibe intersticial respeitando frequência e cooldown (apenas se não estiver no fluxo de Diário)
    if (summary.mode === 'classic' && !showRevive) {
      AB.ads?.maybeShowInterstitial();
    }
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
  }

  function renderThemesModal() {
    const activeId = currentTheme.id;
    els.themesList.innerHTML = AB.THEMES.map((t) => {
      const unlocked = storage.isThemeUnlocked(t);
      const isSelected = t.id === activeId;
      const swatches = t.drinks.slice(0, 3)
        .map((d) => `<span class="theme-swatch" style="background:${d.mid}"></span>`)
        .join('');
      const canAdUnlock = !unlocked && AB.ads?.isAvailable();
      const sub = unlocked
        ? t.tagline
        : (canAdUnlock ? `🔒 ${t.unlockReq.label} · ou toque p/ desbloquear (vídeo)` : `🔒 ${t.unlockReq.label}`);
      return `
        <button class="theme-item ${isSelected ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-theme-id="${t.id}">
          <div class="theme-swatches">${swatches}</div>
          <div class="theme-info">
            <strong>${t.name} ${isSelected ? '✓' : ''}</strong>
            <small>${sub}</small>
          </div>
          ${canAdUnlock ? '<span class="theme-ad-pill">🎬 Abrir</span>' : ''}
        </button>
      `;
    }).join('');

    els.themesList.querySelectorAll('.theme-item').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.themeId;
        const t = AB.THEMES.find((x) => x.id === id);
        if (!t) return;
        if (!storage.isThemeUnlocked(t)) {
          if (AB.ads?.isAvailable()) {
            sound.playClick();
            const res = await AB.ads.showRewarded(`Desbloquear tema "${t.name}"`);
            if (res.rewarded) {
              storage.unlockTheme(t.id);
              unlockedSet.add(t.id);
              storage.set('themeId', t.id);
              applyVisualSettings();
              renderThemesModal();
              showToast(`Tema ${t.name} desbloqueado!`);
            } else {
              showToast('Assista até o final para desbloquear o tema.');
            }
          } else {
            showToast(`🔒 ${t.unlockReq.label}`);
          }
          return;
        }
        sound.playClick();
        storage.set('themeId', t.id);
        applyVisualSettings();
        renderThemesModal();
        showToast(`Tema ${t.name} ativado!`);
      });
    });
  }

  function renderStatsModal() {
    const d = storage.data;
    const items = [
      { val: d.bestScore.toLocaleString('pt-BR'), lbl: 'Melhor Pontuação' },
      { val: `${d.bestAccuracy.toFixed(1)}%`, lbl: 'Gota Mais Exata' },
      { val: `🔥 ${d.bestStreak}`, lbl: 'Maior Combo' },
      { val: `${d.bestRound}`, lbl: 'Maior Rodada' },
      { val: `${d.totalPerfects}`, lbl: 'Perfeitos (98%+)' },
      { val: `${d.totalPours}`, lbl: 'Copos Enchidos' },
      { val: `${d.dailyCompletedCount}`, lbl: 'Diários Feitos' },
      { val: `${d.totalOverflows} 💦`, lbl: 'Transbordamentos' }
    ];
    els.statsGrid.innerHTML = items
      .map((it) => `<div class="stat-box"><strong>${it.val}</strong><span>${it.lbl}</span></div>`)
      .join('');
  }

  function syncA11yChecks() {
    els.chkDarkMode.checked = storage.get('darkMode');
    els.chkColorblind.checked = storage.get('colorblindMode');
    els.chkHaptics.checked = storage.get('hapticsOn');
    els.chkReduceMotion.checked = storage.get('reduceMotion');
  }

  els.btnPlayClassic.addEventListener('click', () => startMode('classic'));
  els.btnPlayDaily.addEventListener('click', () => startMode('daily'));
  els.btnPlayZen.addEventListener('click', () => startMode('zen'));
  els.btnZenNext.addEventListener('click', () => {
    sound.playClick();
    game.skipZenRound();
  });

  const toggleSound = () => {
    const next = !storage.get('soundOn');
    storage.set('soundOn', next);
    sound.setEnabled(next);
    syncSoundIcons();
    if (next) sound.playClick();
    showToast(next ? '🔊 Som ativado' : '🔇 Som silenciado');
  };
  els.btnSoundHome.addEventListener('click', toggleSound);
  els.btnSoundHud.addEventListener('click', toggleSound);

  els.btnOpenThemes.addEventListener('click', () => {
    sound.playClick();
    renderThemesModal();
    els.modalThemes.classList.remove('hidden');
  });

  els.btnOpenStats.addEventListener('click', () => {
    sound.playClick();
    renderStatsModal();
    els.modalStats.classList.remove('hidden');
  });

  els.btnOpenA11y.addEventListener('click', () => {
    sound.playClick();
    syncA11yChecks();
    els.modalA11y.classList.remove('hidden');
  });

  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playClick();
      $(btn.dataset.close)?.classList.add('hidden');
    });
  });

  [els.modalThemes, els.modalStats, els.modalA11y].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });

  els.chkDarkMode.addEventListener('change', (e) => {
    storage.set('darkMode', e.target.checked);
    applyVisualSettings();
  });
  els.chkColorblind.addEventListener('change', (e) => {
    storage.set('colorblindMode', e.target.checked);
    applyVisualSettings();
  });
  els.chkHaptics.addEventListener('change', (e) => {
    storage.set('hapticsOn', e.target.checked);
    sound.setHaptics(e.target.checked);
  });
  els.chkReduceMotion.addEventListener('change', (e) => {
    storage.set('reduceMotion', e.target.checked);
    applyVisualSettings();
  });

  els.btnPause.addEventListener('click', () => {
    sound.playClick();
    game.setPaused(true);
    els.modalPause.classList.remove('hidden');
  });
  els.btnResume.addEventListener('click', () => {
    sound.playClick();
    els.modalPause.classList.add('hidden');
    game.setPaused(false);
  });
  els.btnRestart.addEventListener('click', () => {
    startMode(game.mode);
  });
  els.btnPauseHome.addEventListener('click', goHome);

  els.btnResultContinue.addEventListener('click', async () => {
    sound.playClick();
    const res = await AB.ads?.showRewarded('Ganhe +1 vida e continue sua partida!');
    if (res && res.rewarded) {
      els.modalResult.classList.add('hidden');
      game.continueWithExtraLife();
      showToast('+1 vida restaurada! Capricha na gota!');
    } else {
      showToast('Vídeo fechado antes do prêmio.');
    }
  });

  els.btnResultHome.addEventListener('click', () => {
    AB.ads?.maybeShowInterstitial();
    goHome();
  });
  els.btnResultAgain.addEventListener('click', () => {
    AB.ads?.maybeShowInterstitial();
    const nextMode = lastSessionSummary?.mode === 'daily' ? 'classic' : (lastSessionSummary?.mode || 'classic');
    startMode(nextMode);
  });

  els.btnShareText.addEventListener('click', async () => {
    if (!lastSessionSummary) return;
    sound.playClick();
    const txt = AB.buildShareText(lastSessionSummary);
    const res = await AB.copyOrShareText(txt);
    showToast(res === 'shared' ? 'Compartilhado! 🚀' : 'Copiado! Cole no WhatsApp 🚀');
  });

  els.btnShareCard.addEventListener('click', async () => {
    if (!lastSessionSummary) return;
    sound.playClick();
    const res = await AB.generateStoryCard({ ...lastSessionSummary, theme: currentTheme });
    if (res === 'shared') showToast('Card enviado para Stories! 🖼️');
    else if (res === 'downloaded') showToast('Card PNG salvo para Stories! 🖼️');
    else showToast('Não foi possível gerar o card.');
  });

  recorder.onStateChange = ({ recording, hasClip }) => {
    els.btnRecHud.classList.toggle('is-rec', recording);
    els.recLabel.textContent = recording ? 'PARAR' : 'REC';
    els.btnHudSaveReplay.classList.toggle('hidden', recording || !hasClip);
  };

  els.btnRecHud.addEventListener('click', () => {
    sound.playClick();
    recorder.toggle();
    showToast(recorder.recording ? '🔴 Gravando replay em vídeo...' : '🎬 Gravação concluída!');
  });

  els.btnHudSaveReplay.addEventListener('click', () => {
    sound.playClick();
    if (recorder.downloadLastClip()) showToast('🎬 Vídeo salvo! Pronto p/ Reels/TikTok');
  });

  els.btnResultReplay.addEventListener('click', () => {
    sound.playClick();
    if (recorder.downloadLastClip()) showToast('🎬 Vídeo salvo! Pronto p/ Reels/TikTok');
  });

  // Remove qualquer Service Worker antigo preso em localhost para evitar cache desatualizado
  if ('serviceWorker' in navigator) {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocal) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        if (regs.length > 0) {
          Promise.all(regs.map((r) => r.unregister())).then(() => {
            if (caches && caches.keys) {
              caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k))));
            }
          });
        }
      }).catch(() => {});
    } else if (window.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  // Botão Voltar nativo do Android (Capacitor)
  AB.native?.bindBackButton(() => {
    const openModal = document.querySelector('.modal-backdrop:not(.hidden)');
    if (openModal) {
      if (openModal === els.modalPause) {
        els.modalPause.classList.add('hidden');
        game.setPaused(false);
        return true;
      }
      if (openModal === els.modalResult) {
        goHome();
        return true;
      }
      openModal.classList.add('hidden');
      return true;
    }
    if (game.screen === 'playing') {
      game.setPaused(true);
      els.modalPause.classList.remove('hidden');
      return true;
    }
    return false;
  });

  applyVisualSettings();
  refreshHomeInfo();
  AB.ads?.init();
  setTimeout(() => AB.native?.hideSplash(), 180);
})();
