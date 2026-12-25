// Configurações globais, paletas ilustradas, ranks e utilitários — Até a Borda v4
(() => {
  const AB = (window.AteABorda = window.AteABorda || {});

  AB.GAME_VERSION = '4.0.0';
  AB.DAILY_ROUNDS = 5;
  AB.MAX_LIVES = 3;

  AB.THEMES = [
    {
      id: 'cafe',
      name: 'Cafeteria Retrô',
      tagline: 'Azulejos quentes e bebidas cremosas',
      unlockReq: null,
      metaColor: '#F7ECD8',
      wallBg: '#F6EBD7',
      wallTile: '#EBDAC0',
      counterTop: '#D99352',
      counterFront: '#B76D34',
      ink: '#2C1810',
      pitcherBody: '#E85D3F',
      pitcherStripe: '#FFF4DF',
      pitcherRim: '#2C1810',
      accent: '#E85D3F',
      accent2: '#C23D22',
      bgTop: '#F6EBD7',
      bgBottom: '#EBDAC0',
      drinks: [
        { name: 'Iced Latte', top: '#E8A872', mid: '#C27438', deep: '#87451A', foam: '#FFF8EB', bubble: '#FFF2DC', boba: '#2D1810' },
        { name: 'Matcha Cremoso', top: '#9AD66B', mid: '#63AD3E', deep: '#3C7A22', foam: '#F4FFE8', bubble: '#E2FAC8', boba: '#1F3B15' },
        { name: 'Taro Milk', top: '#CFA5F5', mid: '#9E64D9', deep: '#6A38A3', foam: '#FAF2FF', bubble: '#ECDBFF', boba: '#311552' },
        { name: 'Caramelo Salgado', top: '#FFBF54', mid: '#E3841E', deep: '#A34F0B', foam: '#FFF5DD', bubble: '#FFE8B8', boba: '#3D1D06' },
        { name: 'Morango Shake', top: '#FF9EB5', mid: '#F05B7E', deep: '#BA2D52', foam: '#FFF0F4', bubble: '#FFD9E3', boba: '#591225' }
      ]
    },
    {
      id: 'tropical',
      name: 'Quiosque Tropical',
      tagline: 'Sucos cítricos e clima de praia',
      unlockReq: null,
      metaColor: '#FFF0D6',
      wallBg: '#FFF1D6',
      wallTile: '#F7DFB5',
      counterTop: '#33B59B',
      counterFront: '#1E8A75',
      ink: '#242038',
      pitcherBody: '#FFB703',
      pitcherStripe: '#FFF8E8',
      pitcherRim: '#242038',
      accent: '#FF5A36',
      accent2: '#D93B1A',
      bgTop: '#FFF1D6',
      bgBottom: '#F7DFB5',
      drinks: [
        { name: 'Manga Rosa', top: '#FFE052', mid: '#FF9E1B', deep: '#D96400', foam: '#FFFBE0', bubble: '#FFF2B2', boba: '#9C3B00' },
        { name: 'Morango Fresh', top: '#FF7082', mid: '#E82E4C', deep: '#A6112C', foam: '#FFEBF0', bubble: '#FFD1DB', boba: '#63081A' },
        { name: 'Limonada Suíça', top: '#E2F763', mid: '#9FD923', deep: '#61960B', foam: '#FBFFE3', bubble: '#ECFFB0', boba: '#3B6105' },
        { name: 'Curaçau Azul', top: '#66E5FF', mid: '#14AEEB', deep: '#0A67AD', foam: '#EBFCFF', bubble: '#C4F3FF', boba: '#043866' },
        { name: 'Açaí da Praia', top: '#AB59DB', mid: '#7322A8', deep: '#450C6E', foam: '#F3DEFF', bubble: '#E1BDFF', boba: '#25053D' }
      ]
    },
    {
      id: 'bar',
      name: 'Boteco & Drinks',
      tagline: 'Noite retrô e chopp trincando',
      unlockReq: { type: 'score', value: 600, label: 'Faça 600 pts no Clássico' },
      metaColor: '#16302B',
      wallBg: '#183630',
      wallTile: '#1F453E',
      counterTop: '#8C4E2B',
      counterFront: '#5E3018',
      ink: '#12101A',
      dark: true,
      pitcherBody: '#F2B138',
      pitcherStripe: '#FFF3D4',
      pitcherRim: '#12101A',
      accent: '#F5B83D',
      accent2: '#CC8614',
      bgTop: '#183630',
      bgBottom: '#102420',
      drinks: [
        { name: 'Chopp Dourado', top: '#FFDA5C', mid: '#E89B17', deep: '#A86005', foam: '#FFFDF5', bubble: '#FFF3C4', boba: '#784202' },
        { name: 'Aperol Spritz', top: '#FF8C4C', mid: '#FF4838', deep: '#B81B26', foam: '#FFEBE0', bubble: '#FFD2BD', boba: '#6E0C17' },
        { name: 'Mojito Menta', top: '#80F5C2', mid: '#26C989', deep: '#0E7D54', foam: '#EBFFF6', bubble: '#C4FFE6', boba: '#064731' },
        { name: 'Kir Royale', top: '#EE6BC0', mid: '#BA2586', deep: '#750D54', foam: '#FFEBF8', bubble: '#FFC9EC', boba: '#420731' }
      ]
    },
    {
      id: 'alchemy',
      name: 'Oficina Alquímica',
      tagline: 'Poções borbulhantes na bancada',
      unlockReq: { type: 'perfects', value: 8, label: 'Faça 8 enchimentos 98%+' },
      metaColor: '#1E1B30',
      wallBg: '#221E38',
      wallTile: '#2B2647',
      counterTop: '#57466E',
      counterFront: '#3C2E4F',
      ink: '#120E1F',
      dark: true,
      pitcherBody: '#9B5DE5',
      pitcherStripe: '#00F5D4',
      pitcherRim: '#120E1F',
      accent: '#00E5B0',
      accent2: '#00AD84',
      bgTop: '#221E38',
      bgBottom: '#151226',
      drinks: [
        { name: 'Elixir Esmeralda', top: '#59FFD4', mid: '#00D19B', deep: '#00785B', foam: '#DCFFF5', bubble: '#A8FFE8', boba: '#004736' },
        { name: 'Poção Plasma', top: '#E582FF', mid: '#A330FF', deep: '#580BB0', foam: '#F8E5FF', bubble: '#E6BDFF', boba: '#2D0461' },
        { name: 'Fogo Líquido', top: '#FFE359', mid: '#FF621A', deep: '#AD1D00', foam: '#FFF6CC', bubble: '#FFE099', boba: '#5E0C00' },
        { name: 'Crio Azul', top: '#82F2FF', mid: '#17ADFF', deep: '#074DAD', foam: '#E5FAFF', bubble: '#B8EEFF', boba: '#04275E' }
      ]
    },
    {
      id: 'galaxy',
      name: 'Fliperama Cósmico',
      tagline: 'Néctar retrô e estrelas neon',
      unlockReq: { type: 'daily', value: 1, label: 'Complete 1 Desafio Diário' },
      metaColor: '#16122E',
      wallBg: '#191436',
      wallTile: '#231C4A',
      counterTop: '#3C2D75',
      counterFront: '#261A52',
      ink: '#0D091C',
      dark: true,
      pitcherBody: '#FF54B0',
      pitcherStripe: '#FFE66D',
      pitcherRim: '#0D091C',
      accent: '#FF54B0',
      accent2: '#D12684',
      bgTop: '#191436',
      bgBottom: '#0F0B24',
      drinks: [
        { name: 'Nebulosa Pink', top: '#FF94E3', mid: '#DF2EFF', deep: '#6312B0', foam: '#FFECFA', bubble: '#FFC9F4', boba: '#2E0559' },
        { name: 'Supernova', top: '#FFF27D', mid: '#FF7059', deep: '#99166F', foam: '#FFFCE3', bubble: '#FFEBB8', boba: '#4D0838' },
        { name: 'Aurora Boreal', top: '#80FFD9', mid: '#2EC0FF', deep: '#2D2DA6', foam: '#E8FFF8', bubble: '#BFF7FF', boba: '#131359' }
      ]
    }
  ];

  AB.ACCURACY_TIERS = [
    { min: 99.2, key: 'godlike',  label: 'CIRÚRGICO!',   emoji: '💎', color: '#00B88D', points: 250, perfect: true },
    { min: 97.5, key: 'perfect',  label: 'PERFEITO!',    emoji: '🔥', color: '#F58A07', points: 180, perfect: true },
    { min: 94.0, key: 'great',    label: 'NA MOSCA!',    emoji: '✨', color: '#2B8CFF', points: 120, perfect: false },
    { min: 88.0, key: 'good',     label: 'BOM!',         emoji: '💧', color: '#7B61FF', points: 75,  perfect: false },
    { min: 0,    key: 'miss',     label: 'FALTOU!',      emoji: '🫧', color: '#E63956', points: 0,   perfect: false }
  ];

  AB.OVERFLOW_TIER = {
    key: 'overflow',
    label: 'TRANSBORDOU!',
    emoji: '💦',
    color: '#E63956',
    points: 0,
    perfect: false
  };

  AB.getTierForResult = function getTierForResult(accuracy, overflowed, passThreshold, diffU = 0) {
    if (overflowed) return AB.OVERFLOW_TIER;
    if (accuracy < passThreshold) {
      return {
        ...AB.ACCURACY_TIERS[AB.ACCURACY_TIERS.length - 1],
        label: diffU > 0 ? 'PASSOU!' : 'FALTOU!'
      };
    }
    for (const tier of AB.ACCURACY_TIERS) {
      if (accuracy >= tier.min) return tier;
    }
    return AB.ACCURACY_TIERS[AB.ACCURACY_TIERS.length - 1];
  };

  AB.getRankBadge = function getRankBadge(score, avgAcc = 0) {
    if (score >= 3500 || avgAcc >= 98.5) return { title: 'Mestre da Gota', icon: '👑', color: '#F5A300' };
    if (score >= 2200 || avgAcc >= 96.5) return { title: 'Barista Supremo', icon: '💎', color: '#00B88D' };
    if (score >= 1200 || avgAcc >= 93.0) return { title: 'Mão Cirúrgica', icon: '🎯', color: '#2B8CFF' };
    if (score >= 500  || avgAcc >= 88.0) return { title: 'Bom de Olho', icon: '✨', color: '#E85D3F' };
    return { title: 'Aprendiz do Copo', icon: '🥤', color: '#7A6C64' };
  };

  AB.getTodayKey = function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  AB.getDailyNumber = function getDailyNumber(dateKey = AB.getTodayKey()) {
    const [y, m, d] = dateKey.split('-').map(Number);
    const current = Date.UTC(y, m - 1, d);
    const epoch = Date.UTC(2026, 0, 1);
    return Math.max(1, Math.floor((current - epoch) / 86400000) + 1);
  };

  AB.createSeededRng = function createSeededRng(seedStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    let a = h >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
})();
