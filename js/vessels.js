// Catálogo de 18 recipientes com perfis geométricos analíticos + gerador de rodadas e modificadores
(() => {
  const AB = (window.AteABorda = window.AteABorda || {});
  const SAMPLES = 220;

  const RAW_VESSELS = [
    {
      id: 'classic',
      name: 'Copo Americano',
      tag: 'Clássico',
      difficulty: 1,
      aspect: 1.28,
      rimFlare: 0.03,
      hasStem: false,
      profile: (u) => 0.34 + 0.08 * u
    },
    {
      id: 'boba',
      name: 'Copo Boba',
      tag: 'Largo',
      difficulty: 1,
      aspect: 1.22,
      rimFlare: 0.04,
      hasStem: false,
      profile: (u) => 0.32 + 0.11 * Math.pow(u, 0.85)
    },
    {
      id: 'beaker',
      name: 'Béquer Lab',
      tag: 'Reto',
      difficulty: 1,
      aspect: 1.25,
      rimFlare: 0.03,
      hasStem: false,
      profile: () => 0.39
    },
    {
      id: 'martini',
      name: 'Taça Martini',
      tag: 'Cone Invertido',
      difficulty: 2,
      aspect: 0.92,
      rimFlare: 0.01,
      hasStem: true,
      profile: (u) => 0.09 + 0.41 * Math.pow(u, 0.92)
    },
    {
      id: 'erlenmeyer',
      name: 'Erlenmeyer',
      tag: 'Gargalo Rápido!',
      difficulty: 2,
      aspect: 1.32,
      rimFlare: 0.035,
      hasStem: false,
      profile: (u) => {
        if (u < 0.12) return 0.44 + 0.04 * Math.sin((u / 0.12) * Math.PI * 0.5);
        if (u < 0.76) {
          const t = (u - 0.12) / 0.64;
          return 0.48 - 0.31 * t;
        }
        return 0.17;
      }
    },
    {
      id: 'tulip',
      name: 'Taça Tulipa',
      tag: 'Curvada',
      difficulty: 2,
      aspect: 1.18,
      rimFlare: 0.02,
      hasStem: true,
      profile: (u) => 0.18 + 0.24 * Math.sin(u * Math.PI * 0.82) + 0.06 * u
    },
    {
      id: 'bottle',
      name: 'Garrafa Retrô',
      tag: 'Armadilha no Topo',
      difficulty: 3,
      aspect: 1.48,
      rimFlare: 0.025,
      hasStem: false,
      profile: (u) => {
        if (u < 0.55) return 0.42;
        if (u < 0.76) {
          const t = (u - 0.55) / 0.21;
          const s = t * t * (3 - 2 * t);
          return 0.42 - 0.27 * s;
        }
        return 0.15;
      }
    },
    {
      id: 'hourglass',
      name: 'Ampulheta',
      tag: 'Cintura Fina',
      difficulty: 3,
      aspect: 1.38,
      rimFlare: 0.02,
      hasStem: false,
      profile: (u) => {
        const mid = Math.abs(u - 0.5) * 2;
        return 0.14 + 0.29 * Math.pow(mid, 1.35);
      }
    },
    {
      id: 'potion',
      name: 'Frasco de Poção',
      tag: 'Esférico',
      difficulty: 3,
      aspect: 1.36,
      rimFlare: 0.035,
      hasStem: false,
      profile: (u) => {
        if (u < 0.72) {
          const y = (u - 0.36) / 0.38;
          const r = Math.sqrt(Math.max(0.04, 1 - y * y));
          return Math.max(0.14, 0.46 * r);
        }
        return 0.14 + 0.02 * ((u - 0.72) / 0.28);
      }
    },
    {
      id: 'champagne',
      name: 'Taça Flûte',
      tag: 'Alta e Veloz',
      difficulty: 2,
      aspect: 1.52,
      rimFlare: 0.015,
      hasStem: true,
      profile: (u) => 0.12 + 0.12 * Math.sin(u * Math.PI * 0.65) + 0.04 * u
    },
    {
      id: 'amphora',
      name: 'Ânfora Grega',
      tag: 'Onda Dupla',
      difficulty: 3,
      aspect: 1.38,
      rimFlare: 0.04,
      hasStem: false,
      profile: (u) => {
        return 0.24 + 0.18 * Math.sin(u * Math.PI * 1.15) - 0.07 * Math.sin(u * Math.PI * 2.2);
      }
    },
    {
      id: 'diamond',
      name: 'Copo Diamante',
      tag: 'Facetado',
      difficulty: 2,
      aspect: 1.24,
      rimFlare: 0.01,
      hasStem: false,
      profile: (u) => {
        if (u < 0.48) return 0.18 + (u / 0.48) * 0.28;
        return 0.46 - ((u - 0.48) / 0.52) * 0.20;
      }
    },
    {
      id: 'lavalamp',
      name: 'Lâmpada de Lava',
      tag: 'Afina no Topo',
      difficulty: 3,
      aspect: 1.44,
      rimFlare: 0.02,
      hasStem: false,
      profile: (u) => {
        if (u < 0.24) return 0.26 + (u / 0.24) * 0.18;
        return 0.44 - ((u - 0.24) / 0.76) * 0.27;
      }
    },
    {
      id: 'chalice',
      name: 'Cálice Real',
      tag: 'Boca Larga',
      difficulty: 2,
      aspect: 1.12,
      rimFlare: 0.03,
      hasStem: true,
      profile: (u) => 0.14 + 0.27 * Math.pow(u, 0.52) + 0.06 * Math.pow(u, 3)
    },
    {
      id: 'decanter',
      name: 'Decanter',
      tag: 'Pescoço Relâmpago!',
      difficulty: 4,
      aspect: 1.42,
      rimFlare: 0.03,
      hasStem: false,
      profile: (u) => {
        if (u < 0.46) {
          const y = (u - 0.23) / 0.26;
          return Math.max(0.24, 0.49 * Math.sqrt(Math.max(0.1, 1 - y * y * 0.72)));
        }
        if (u < 0.64) {
          const t = (u - 0.46) / 0.18;
          const s = t * t * (3 - 2 * t);
          return 0.42 - 0.29 * s;
        }
        return 0.13 + 0.03 * Math.pow((u - 0.64) / 0.36, 2);
      }
    },
    {
      id: 'testtube',
      name: 'Tubo Turbo',
      tag: 'Ultra Rápido!',
      difficulty: 4,
      aspect: 1.56,
      rimFlare: 0.03,
      hasStem: false,
      profile: (u) => {
        if (u < 0.1) return 0.12 + 0.08 * Math.sin((u / 0.1) * Math.PI * 0.5);
        return 0.20;
      }
    },
    {
      id: 'vase',
      name: 'Vaso Sinodal',
      tag: 'Surpresa',
      difficulty: 4,
      aspect: 1.36,
      rimFlare: 0.03,
      hasStem: false,
      profile: (u) => 0.28 + 0.14 * Math.sin(u * Math.PI * 2.4 + 0.35)
    },
    {
      id: 'mug',
      name: 'Caneca Chopp',
      tag: 'Robusta',
      difficulty: 1,
      aspect: 1.24,
      rimFlare: 0.02,
      hasStem: false,
      hasHandle: true,
      profile: (u) => 0.40 - 0.03 * Math.sin(u * Math.PI)
    }
  ];

  function buildVessel(raw) {
    const halfWidths = new Float32Array(SAMPLES + 1);
    const cumArea = new Float32Array(SAMPLES + 1);
    const du = 1 / SAMPLES;

    for (let i = 0; i <= SAMPLES; i++) {
      const u = i * du;
      halfWidths[i] = Math.max(0.1, raw.profile(u));
    }

    cumArea[0] = 0;
    for (let i = 1; i <= SAMPLES; i++) {
      const slice = (halfWidths[i - 1] + halfWidths[i]) * du;
      cumArea[i] = cumArea[i - 1] + slice;
    }

    const totalArea = cumArea[SAMPLES];
    for (let i = 0; i <= SAMPLES; i++) {
      cumArea[i] /= totalArea;
    }

    return {
      ...raw,
      halfWidths,
      cumArea,
      totalArea,
      widthAt(u) {
        const clamped = Math.max(0, Math.min(1, u));
        const pos = clamped * SAMPLES;
        const idx = Math.min(SAMPLES - 1, Math.floor(pos));
        const frac = pos - idx;
        return halfWidths[idx] * (1 - frac) + halfWidths[idx + 1] * frac;
      },
      volumeAt(u) {
        const clamped = Math.max(0, Math.min(1, u));
        const pos = clamped * SAMPLES;
        const idx = Math.min(SAMPLES - 1, Math.floor(pos));
        const frac = pos - idx;
        return cumArea[idx] * (1 - frac) + cumArea[idx + 1] * frac;
      },
      heightForVolume(vol) {
        if (vol <= 0) return 0;
        if (vol >= 1) return 1 + (vol - 1) * 0.5;
        let lo = 0;
        let hi = SAMPLES;
        while (lo + 1 < hi) {
          const mid = (lo + hi) >> 1;
          if (cumArea[mid] <= vol) lo = mid;
          else hi = mid;
        }
        const v0 = cumArea[lo];
        const v1 = cumArea[hi];
        const frac = v1 > v0 ? (vol - v0) / (v1 - v0) : 0;
        return (lo + frac) / SAMPLES;
      }
    };
  }

  AB.VESSELS = RAW_VESSELS.map(buildVessel);

  AB.MODIFIERS = {
    NONE: {
      id: 'none',
      label: '',
      badge: '',
      hint: 'Segure para despejar · Solte antes da linha'
    },
    RIM: {
      id: 'rim',
      label: 'ATÉ A BORDA!',
      badge: '⚠️ NA BORDA',
      hint: 'Encha até o limite da borda sem derramar 1 gota!'
    },
    FOAM: {
      id: 'foam',
      label: 'ESPUMANTE',
      badge: '🫧 ESPUMA SOBE',
      hint: 'A espuma continua subindo depois que você solta!'
    },
    ICE: {
      id: 'ice',
      label: 'COM GELO',
      badge: '🧊 GELO',
      hint: 'Cubos de gelo ocupam espaço e balançam a superfície!'
    },
    PULSE: {
      id: 'pulse',
      label: 'JATO TURBO',
      badge: '⚡ PRESSÃO',
      hint: 'O fluxo acelera e desacelera — sinta o ritmo!'
    },
    BLIND: {
      id: 'blind',
      label: 'COPO FOSCO',
      badge: '🌫️ FOSCO',
      hint: 'A parte de cima fica embaçada — confie no ouvido e no ritmo!'
    }
  };

  AB.generateRoundConfig = function generateRoundConfig({ mode, round, rng = Math.random, lastVesselId = null }) {
    let maxDiff = 1;
    if (mode === 'zen') {
      maxDiff = 4;
    } else if (mode === 'daily') {
      maxDiff = Math.min(4, Math.ceil((round + 1) * 0.85));
    } else {
      if (round >= 2) maxDiff = 2;
      if (round >= 5) maxDiff = 3;
      if (round >= 9) maxDiff = 4;
    }

    let pool = AB.VESSELS.filter((v) => v.difficulty <= maxDiff && v.id !== lastVesselId);
    if (round >= 4 && mode !== 'zen') {
      const spicy = pool.filter((v) => v.difficulty >= 2);
      if (spicy.length > 0 && rng() < 0.75) pool = spicy;
    }
    if (pool.length === 0) pool = AB.VESSELS;
    const vessel = pool[Math.floor(rng() * pool.length)];

    let modifier = AB.MODIFIERS.NONE;
    if (mode === 'daily') {
      const dailyMods = [AB.MODIFIERS.NONE, AB.MODIFIERS.RIM, AB.MODIFIERS.FOAM, AB.MODIFIERS.ICE, AB.MODIFIERS.BLIND];
      modifier = dailyMods[(round - 1) % dailyMods.length];
      if (round === 5) modifier = rng() < 0.5 ? AB.MODIFIERS.RIM : AB.MODIFIERS.FOAM;
    } else if (mode === 'classic') {
      if (round === 3 || (round > 3 && round % 5 === 0)) {
        modifier = AB.MODIFIERS.RIM;
      } else if (round >= 4) {
        const roll = rng();
        if (roll < 0.24) modifier = AB.MODIFIERS.FOAM;
        else if (roll < 0.44) modifier = AB.MODIFIERS.ICE;
        else if (roll < 0.60 && round >= 6) modifier = AB.MODIFIERS.PULSE;
        else if (roll < 0.74 && round >= 8) modifier = AB.MODIFIERS.BLIND;
        else if (roll < 0.86) modifier = AB.MODIFIERS.RIM;
      }
    } else if (mode === 'zen') {
      const zenMods = [AB.MODIFIERS.NONE, AB.MODIFIERS.NONE, AB.MODIFIERS.ICE, AB.MODIFIERS.FOAM, AB.MODIFIERS.RIM];
      modifier = zenMods[Math.floor(rng() * zenMods.length)];
    }

    let targetU = 0.78;
    if (modifier.id === 'rim') {
      targetU = 0.965;
    } else {
      const minU = 0.54;
      const maxU = 0.87;
      targetU = minU + rng() * (maxU - minU);
      targetU = Math.round(targetU * 100) / 100;
    }

    let toleranceU = 0.085;
    if (mode === 'classic') {
      toleranceU = Math.max(0.042, 0.088 - (round - 1) * 0.0036);
    } else if (mode === 'daily') {
      toleranceU = 0.068 - (round - 1) * 0.004;
    } else {
      toleranceU = 0.095;
    }

    let baseFlowRate = 0.34;
    if (mode === 'classic') {
      baseFlowRate = Math.min(0.56, 0.32 + (round - 1) * 0.015 + (rng() - 0.5) * 0.04);
    } else if (mode === 'daily') {
      baseFlowRate = 0.35 + (round - 1) * 0.025;
    } else {
      baseFlowRate = 0.30;
    }

    if (vessel.totalArea < 0.48) {
      baseFlowRate *= 0.84;
    }

    const foamRatio = modifier.id === 'foam' ? (0.12 + rng() * 0.06) : 0.018;
    const iceCount = modifier.id === 'ice' ? (3 + Math.floor(rng() * 3)) : 0;
    const passThreshold = Math.round((1 - toleranceU * 1.45) * 100);

    return {
      round,
      vessel,
      modifier,
      targetU,
      toleranceU,
      passThreshold: Math.max(82, Math.min(93, passThreshold)),
      baseFlowRate,
      foamRatio,
      iceCount,
      drinkIndex: Math.floor(rng() * 100)
    };
  };
})();
