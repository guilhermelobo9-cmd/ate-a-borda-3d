// Ponte nativa Capacitor (Android StatusBar, SplashScreen, Haptics e Botão Voltar)
(() => {
  const AB = (window.AteABorda = window.AteABorda || {});

  function getPlugins() {
    const cap = window.Capacitor;
    if (!cap || !cap.Plugins) return null;
    return cap.Plugins;
  }

  function isNative() {
    const cap = window.Capacitor;
    return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  }

  function syncStatusBar(isDark, bgColor) {
    const plugins = getPlugins();
    if (!plugins || !plugins.StatusBar) return;
    try {
      plugins.StatusBar.setStyle({ style: isDark ? 'DARK' : 'LIGHT' });
      if (bgColor) plugins.StatusBar.setBackgroundColor({ color: bgColor });
    } catch {
      // Ignora fora do Android
    }
  }

  function hideSplash() {
    const plugins = getPlugins();
    if (!plugins || !plugins.SplashScreen) return;
    try {
      plugins.SplashScreen.hide({ fadeOutDuration: 260 });
    } catch {
      // Ignora
    }
  }

  function hapticImpact(style = 'LIGHT') {
    const plugins = getPlugins();
    if (plugins && plugins.Haptics && typeof plugins.Haptics.impact === 'function') {
      try {
        plugins.Haptics.impact({ style });
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  function hapticNotification(type = 'SUCCESS') {
    const plugins = getPlugins();
    if (plugins && plugins.Haptics && typeof plugins.Haptics.notification === 'function') {
      try {
        plugins.Haptics.notification({ type });
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  function bindBackButton(handler) {
    const plugins = getPlugins();
    if (!plugins || !plugins.App || typeof plugins.App.addListener !== 'function') return;
    try {
      plugins.App.addListener('backButton', () => {
        const consumed = handler();
        if (!consumed && typeof plugins.App.exitApp === 'function') {
          plugins.App.exitApp();
        }
      });
    } catch {
      // Ignora
    }
  }

  AB.native = {
    isNative,
    syncStatusBar,
    hideSplash,
    hapticImpact,
    hapticNotification,
    bindBackButton
  };
})();
