/**
 * Keeps an installed copy current. An app opened from the home screen can stay
 * in memory for days, so look for a new version whenever it comes back into
 * view, and switch to it only from the Train screen with nothing open: a reload
 * anywhere else could lose a set or a half-edited routine.
 */
export function keepUpdated() {
  const sw = navigator.serviceWorker;
  if (!sw) return;

  // Without a controller this is the first visit, which is already current.
  let hadController = !!sw.controller;
  let updateReady = false;

  const applyIfSafe = () => {
    const idle = document.querySelector("[data-idle-screen]") && !document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]');
    if (updateReady && idle) window.location.reload();
  };

  sw.addEventListener("controllerchange", () => {
    if (!hadController) { hadController = true; return; }
    updateReady = true;
    applyIfSafe();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    applyIfSafe();
    // Offline, or the check failed: the next time will do.
    sw.getRegistration().then((r) => r?.update()).catch(() => {});
  });
}
