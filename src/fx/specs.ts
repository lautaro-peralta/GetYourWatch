import type { Spec } from './effects';

/* Los valores de cada efecto, los mismos del diseño original. */

// reach: el mismo alto que .fx-bg > canvas en index.css.
export const RAYS: Spec = { kind: 'rays', reach: 0.88 };

export const CHROME: Spec = { kind: 'chrome', tint: '#b9bcc4', speed: 0.15, amplitude: 0.25, frequency: 3, detail: 4, exposure: 1, time: 9, scale: 1.25 };

export const BUTTON: Spec = { kind: 'chrome', tint: '#f4f4f5', speed: 0.3, amplitude: 0.16, frequency: 1.1, detail: 2, exposure: 1.7, time: 9, scale: 2 };

// box: qué parte del relieve entra en el lienzo. En los íconos, todo más un margen; en GYW, justo las letras.
const icon = (name: string): Spec => ({ kind: 'metal', map: `./img/fx/map-${name}.webp`, box: [-0.0556, -0.0556, 1.0556, 1.0556], radius: 0.75, small: 0.8656, density: 2.2, dispersion: 0.12, speed: 0.5 });

export const METAL = {
  shield: icon('shield'),
  pin: icon('pin'),
  truck: icon('truck'),
  gyw: { kind: 'metal', map: './img/fx/map-gyw.webp', box: [0.04473, 0.11607, 0.95527, 0.88393], radius: 6, small: 0.0463, density: 2.4, dispersion: 0.15, speed: 0.6 },
} satisfies Record<string, Spec>;
