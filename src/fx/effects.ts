import { CHROME, METAL, RAYS, VERTEX } from './shaders';

type GL = WebGL2RenderingContext;

export type Spec =
  | { kind: 'rays'; reach: number }
  | { kind: 'chrome'; tint: string; speed: number; amplitude: number; frequency: number; detail: number; exposure: number; time: number; scale: number }
  | { kind: 'metal'; map: string; box: number[]; radius: number; small: number; density: number; dispersion: number; speed: number };

export interface Effect {
  /** Píxeles del lienzo por píxel CSS: los que no se distinguen del original y el mínimo aceptable. */
  scale: number;
  min: number;
  /** Milisegundos entre cuadros. El movimiento es lento: con esto cada cuadro avanza menos de un píxel. */
  every: number;
  /** Está entrando en escena: va a 30 por segundo y termina aunque los efectos estén en pausa. */
  entering?: () => boolean;
  draw: (view: View) => void;
  aim?: (x: number, y: number) => void;
  tint?: (hex: string) => void;
  free?: () => void;
}

/** Tamaño en píxeles CSS (w, h) y del lienzo (W, H), segundos desde el cuadro anterior, y si es una
    prueba: ahí se dibuja el caso más caro, para medirlo. */
export interface View { w: number; h: number; W: number; H: number; scale: number; dt: number; probe?: boolean }

const smoother = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

type Paint = (values: Record<string, number[]>, w: number, h: number, target?: WebGLFramebuffer) => void;

/* Todos los efectos comparten un contexto, así que cada shader se compila una sola vez. */
const compiled = new Map<string, Promise<Paint>>();
/** Se perdió la placa: al volver hay que compilar de nuevo. */
export const forget = () => compiled.clear();
const program = (gl: GL, fragment: string) => compiled.get(fragment) ?? compiled.set(fragment, compile(gl, fragment)).get(fragment)!;

/** Compila sin trabar: con la extensión se espera a que la placa termine antes de preguntarle nada. */
async function compile(gl: GL, fragment: string): Promise<Paint> {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(p, shader);
  }
  gl.linkProgram(p);
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  while (parallel && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 16));
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
  const at: Record<string, WebGLUniformLocation | null> = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--; ) {
    const { name } = gl.getActiveUniform(p, i)!;
    at[name] = gl.getUniformLocation(p, name);
  }
  /** Dibuja con estos valores; el largo de cada lista dice su tipo (float, vec2, vec3 o vec4). */
  return (values, w, h, target) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ?? null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(p);
    for (const name in values) {
      const v = values[name];
      gl[`uniform${v.length as 1 | 2 | 3 | 4}fv`](at[name] ?? null, v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

async function rays(gl: GL, { reach }: Extract<Spec, { kind: 'rays' }>): Promise<Effect> {
  const paint = await program(gl, RAYS);
  let time = 0;
  let opening = 0;
  const to = { x: 0.5, y: 0.5 };
  const at = { ...to };
  return {
    // Son manchas de luz: a un cuarto de resolución difieren 3 niveles de 255 del dibujo completo.
    scale: 0.25,
    min: 0.15,
    every: 50,
    entering: () => opening < 1,
    aim: (x, y) => Object.assign(to, { x, y }),
    draw({ w, h, W, H, scale, dt, probe }) {
      time += dt * 0.6;
      opening = Math.min(1, opening + dt / 1.8);
      const follow = 1 - Math.exp(-dt / 0.2);
      at.x += (to.x - at.x) * follow;
      at.y += (to.y - at.y) * follow;
      // Los rayos se calculan sobre la ventana entera, aunque el lienzo cubra una parte.
      h /= reach;
      // Apuntan hacia abajo, con un 6 % de tirón hacia el mouse.
      const mx = (at.x - 0.5) * w;
      const my = (at.y + 0.2) * h;
      const far = Math.hypot(mx, my) || 1;
      const x = (mx / far) * 0.06;
      const y = 1 + (my / far - 1) * 0.06;
      const n = Math.hypot(x, y);
      const open = probe ? 1 : opening;
      paint({ uSize: [w, h], uReach: [reach], uScale: [scale], uTime: [time], uAim: [x / n, y / n], uIntro: [(1 - (1 - open) ** 3) * 2.6, smoother(open / 0.5)] }, W, H);
    },
  };
}

const linear = (hex: string) => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

async function chrome(gl: GL, o: Extract<Spec, { kind: 'chrome' }>): Promise<Effect> {
  const paint = await program(gl, CHROME);
  let tint = linear(o.tint);
  let time = o.time;
  return {
    scale: o.scale,
    min: o.scale / 2,
    every: 33,
    tint: hex => void (tint = linear(hex)),
    draw({ W, H, dt }) {
      time += dt * o.speed;
      paint({
        uResolution: [W, H], uUnit: [Math.min(W, H)], uTime: [time], uAmplitude: [o.amplitude], uFrequency: [o.frequency], uDetail: [o.detail],
        uTint: tint, uExposure: [o.exposure], uShift: [0.22 * Math.sin(time * 1.3), 0.16 * Math.sin(time * 0.9 + 1.7)], // el reflejo se balancea despacio
      }, W, H);
    },
  };
}

async function metal(gl: GL, o: Extract<Spec, { kind: 'metal' }>): Promise<Effect> {
  const image = fetch(o.map)
    .then(r => (r.ok ? r.blob() : Promise.reject(new Error(o.map))))
    .then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  const [paint, map] = await Promise.all([program(gl, METAL), image]);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
  gl.generateMipmap(gl.TEXTURE_2D);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  let time = 4; // el instante de las imágenes fijas: el relevo no se nota
  return {
    scale: 2,
    min: 1,
    every: 33,
    free: () => gl.deleteTexture(texture),
    draw({ W, H, dt }) {
      time += dt * o.speed;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      paint({ uBox: o.box, uTime: [time], uDensity: [o.density], uDispersion: [o.dispersion], uSmall: [o.small], uRadius: [o.radius] }, W, H);
    },
  };
}

export const create = (gl: GL, spec: Spec) => (spec.kind === 'rays' ? rays(gl, spec) : spec.kind === 'chrome' ? chrome(gl, spec) : metal(gl, spec));
