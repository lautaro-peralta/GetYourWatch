// Ejecuta algo cuando la página terminó de cargar y el navegador está libre. Devuelve cómo cancelarlo.
export function onIdle(run: () => void) {
  let live = true;
  const go = () => live && run();
  // Safari no tiene requestIdleCallback
  const queue = () => ('requestIdleCallback' in window ? window.requestIdleCallback(go, { timeout: 2000 }) : setTimeout(go, 200));
  if (document.readyState === 'complete') queue();
  else window.addEventListener('load', queue, { once: true });
  return () => {
    live = false;
  };
}
