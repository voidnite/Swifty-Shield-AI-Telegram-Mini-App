export function getTelegramWebApp() {
  return window.Telegram?.WebApp || null;
}

export function initTelegramApp() {
  const webApp = getTelegramWebApp();
  if (!webApp) {
    return {
      isTelegram: false,
      initData: "",
      user: null,
      platform: "web",
      colorScheme: "light",
      startParam: ""
    };
  }

  webApp.ready();
  webApp.expand();
  webApp.setHeaderColor?.("#15151f");
  webApp.setBackgroundColor?.("#f6f5fb");

  return {
    isTelegram: true,
    initData: webApp.initData || "",
    user: webApp.initDataUnsafe?.user || null,
    platform: webApp.platform || "telegram",
    colorScheme: webApp.colorScheme || "light",
    startParam: webApp.initDataUnsafe?.start_param || ""
  };
}

export function triggerHaptic(type = "selection") {
  const haptic = getTelegramWebApp()?.HapticFeedback;
  if (!haptic) return;

  if (type === "success") {
    haptic.notificationOccurred?.("success");
    return;
  }

  if (type === "warning") {
    haptic.notificationOccurred?.("warning");
    return;
  }

  haptic.selectionChanged?.();
}

export function showTelegramAlert(message) {
  const webApp = getTelegramWebApp();
  if (webApp?.showAlert) {
    webApp.showAlert(message);
  }
}
