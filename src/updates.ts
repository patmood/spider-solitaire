export async function enableUpdates(save: () => boolean): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;
  const panel = document.querySelector<HTMLElement>('#update')!;
  const button = document.querySelector<HTMLButtonElement>('#apply-update')!;
  const message = document.querySelector<HTMLElement>('#update-message')!;
  let applying = false;

  const existing = await workers.getRegistration();
  const registration = existing ?? await workers.register(new URL('../sw.js', import.meta.url), { updateViaCache: 'none' });
  const showUpdate = () => { panel.hidden = !(registration.active && registration.waiting); };
  const watchInstall = () => registration.installing?.addEventListener('statechange', showUpdate);

  workers.addEventListener('controllerchange', () => {
    if (applying && workers.controller) location.reload();
    else showUpdate();
  });
  registration.addEventListener('updatefound', watchInstall);
  watchInstall();
  showUpdate();

  const check = async () => {
    if (!navigator.onLine) return;
    try { await registration.update(); } catch { /* The cached release still works. */ }
    showUpdate();
  };
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void check();
  });
  if (existing) void check();

  button.addEventListener('click', () => {
    const waiting = registration.waiting;
    if (!waiting || applying || !save()) return;
    applying = true;
    button.disabled = true;
    message.textContent = 'Updating…';
    const timeout = window.setTimeout(() => {
      applying = false;
      button.disabled = false;
      message.textContent = 'Update did not finish. Try again.';
    }, 10_000);
    workers.addEventListener('controllerchange', () => window.clearTimeout(timeout), { once: true });
    waiting.postMessage('activate-update');
  });
}
