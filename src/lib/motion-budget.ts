/* Presupuesto de GPU para los efectos WebGL decorativos. Cada cuadro de un canvas
   obliga a recomponer el vidrio que tiene encima, así que se quedan quietos:
   - mientras se scrollea, para que todos los cuadros sean para el scroll;
   - siempre, si el equipo no llega: muestran su último cuadro, como una foto, y el
     vidrio pierde el desenfoque (.slow-gpu en index.css). */
let scrolledAt = -1e9;
let slow = false;
let watching = false;

export const scrolling = () => performance.now() - scrolledAt < 160;
export const resting = () => slow || scrolling();

const KEY = 'gyw.slow-gpu';

function goSlow() {
  slow = true;
  document.documentElement.classList.add('slow-gpu');
}

/** Empieza a escuchar el scroll y a medir los cuadros. Se puede llamar varias veces. */
export function watchFrames() {
  if (watching) return;
  watching = true;
  window.addEventListener('scroll', () => { scrolledAt = performance.now(); }, { passive: true });
  try {
    if (sessionStorage.getItem(KEY) === '1') goSlow();
  } catch {
    /* modo privado */
  }
  if (slow) return;

  // Mediana de 45 cuadros seguidos, quieto o scrolleando. Por debajo de ~40 fps se simplifica.
  let last = 0;
  let deltas: number[] = [];
  const started = performance.now();
  const sample = (now: number) => {
    if (document.hidden) deltas = [];
    else if (last && now - started > 1500) deltas.push(now - last); // saltea la compilación inicial
    last = now;
    if (deltas.length >= 45) {
      deltas.sort((a, b) => a - b);
      if (deltas[22] > 25) {
        goSlow();
        try {
          sessionStorage.setItem(KEY, '1');
        } catch {
          /* modo privado */
        }
      }
      if (slow || now - started > 20000) return;
      deltas = [];
    }
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}
