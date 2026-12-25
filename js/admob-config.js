// Configuração central de anúncios Google AdMob (@capacitor-community/admob) — Até a Borda 3D
//
// DURANTE TESTES: mantenha ADMOB_IS_TESTING: true e os IDs oficiais de teste do Google abaixo.
// ANTES DE PUBLICAR NA PLAY STORE:
//   1) Troque ADMOB_IS_TESTING para false
//   2) Coloque seus Ad Unit IDs reais criados no console do AdMob (admob.google.com)
//   3) Cadastre seu App ID real em GitHub -> Settings -> Secrets -> Actions -> ADMOB_APP_ID
//      (formato: ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY)

window.ATE_A_BORDA_CONFIG = {
  ADMOB_ENABLED: true,
  ADMOB_IS_TESTING: true,

  // IDs OFICIAIS de teste do Google AdMob para Android (seguros, nunca geram banimento)
  ADMOB_REWARDED_ID: 'ca-app-pub-3940256099942544/5224354917',
  ADMOB_INTERSTITIAL_ID: 'ca-app-pub-3940256099942544/1033173712',
  ADMOB_BANNER_ID: 'ca-app-pub-3940256099942544/6300978111',

  // Intersticial entre partidas (respeita intervalo mínimo de 90s para não irritar o jogador)
  ADMOB_ENABLE_INTERSTITIAL: true,
  ADMOB_INTERSTITIAL_EVERY: 3,

  // Banner opcional no rodapé (desligado por padrão para manter a tela cheia limpa)
  ADMOB_ENABLE_BANNER: false,

  // Simula o vídeo recompensado no navegador/PC para testar o fluxo antes de gerar o APK
  SIMULATE_ADS_IN_BROWSER: true
};
