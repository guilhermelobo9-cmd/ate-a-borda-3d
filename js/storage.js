// Persistência local de recordes, estatísticas, temas e preferências
(() => {
  const AB = (window.AteABorda = window.AteABorda || {});
  const STORAGE_KEY = 'ate_a_borda_v1';

  const DEFAULT_STATE = {
    bestScore: 0,
    bestRound: 0,
    bestStreak: 0,
    bestAccuracy: 0,
    totalPours: 0,
    totalPerfects: 0,
    totalOverflows: 0,
    gamesPlayed: 0,
    dailyCompletedCount: 0,
    dailyStreak: 0,
    lastDailyDate: null,
    dailyHistory: {},
    unlockedThemeIds: [],
    themeId: 'cafe',
    soundOn: true,
    hapticsOn: true,
    darkMode: false,
    colorblindMode: false,
    reduceMotion: false
  };

  class StorageManager {
    constructor() {
      this.data = this.load();
    }

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { ...DEFAULT_STATE };
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_STATE,
          ...parsed,
          dailyHistory: parsed.dailyHistory || {},
          unlockedThemeIds: Array.isArray(parsed.unlockedThemeIds) ? parsed.unlockedThemeIds : []
        };
      } catch {
        return { ...DEFAULT_STATE };
      }
    }

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch {
        // Ignora erro de quota
      }
    }

    get(key) {
      return this.data[key];
    }

    set(key, value) {
      this.data[key] = value;
      this.save();
    }

    recordPour({ accuracy, perfect, overflowed }) {
      this.data.totalPours += 1;
      if (perfect) this.data.totalPerfects += 1;
      if (overflowed) this.data.totalOverflows += 1;
      if (!overflowed && accuracy > this.data.bestAccuracy) {
        this.data.bestAccuracy = Number(accuracy.toFixed(1));
      }
      this.save();
    }

    recordClassicEnd({ score, round, maxStreak }) {
      let isNewRecord = false;
      this.data.gamesPlayed += 1;
      if (score > this.data.bestScore) {
        this.data.bestScore = score;
        isNewRecord = true;
      }
      if (round > this.data.bestRound) this.data.bestRound = round;
      if (maxStreak > this.data.bestStreak) this.data.bestStreak = maxStreak;
      this.save();
      return isNewRecord;
    }

    recordDailyComplete({ dateKey = AB.getTodayKey(), avg, totalScore, emojis, results }) {
      if (!this.data.dailyHistory[dateKey]) {
        this.data.dailyCompletedCount += 1;
        if (this.data.lastDailyDate) {
          const prev = new Date(this.data.lastDailyDate + 'T00:00:00');
          const curr = new Date(dateKey + 'T00:00:00');
          const diffDays = Math.round((curr - prev) / 86400000);
          if (diffDays === 1) this.data.dailyStreak += 1;
          else if (diffDays > 1) this.data.dailyStreak = 1;
        } else {
          this.data.dailyStreak = 1;
        }
        this.data.lastDailyDate = dateKey;
      }
      this.data.dailyHistory[dateKey] = { avg, totalScore, emojis, results };
      this.save();
    }

    getTodayDaily() {
      return this.data.dailyHistory[AB.getTodayKey()] || null;
    }

    unlockTheme(themeId) {
      if (!this.data.unlockedThemeIds.includes(themeId)) {
        this.data.unlockedThemeIds.push(themeId);
        this.save();
      }
    }

    isThemeUnlocked(theme) {
      if (!theme.unlockReq) return true;
      if (this.data.unlockedThemeIds.includes(theme.id)) return true;
      const { type, value } = theme.unlockReq;
      if (type === 'score') return this.data.bestScore >= value;
      if (type === 'perfects') return this.data.totalPerfects >= value;
      if (type === 'daily') return this.data.dailyCompletedCount >= value;
      return false;
    }

    getCurrentTheme() {
      const found = AB.THEMES.find((t) => t.id === this.data.themeId);
      if (found && this.isThemeUnlocked(found)) return found;
      return AB.THEMES[0];
    }
  }

  AB.storage = new StorageManager();
})();
