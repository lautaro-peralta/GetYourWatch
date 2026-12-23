import { BEND, CHROME, FROST, GRID, METAL, RAYS, RELIEF, RIPPLE, SLOPE, STUDIO, VERTEX } from './shaders';

type GL = WebGL2RenderingContext;

export type Spec =
  | { kind: 'rays'; reach: number }
  | { kind: 'chrome'; tint: string; speed: number; amplitude: number; frequency: number; detail: number; exposure: number; time: number; scale: number; cell: number; back?: number[]; waves?: boolean }
  | { kind: 'metal'; map: string; box: number[]; grid: number[]; radius: number; small: number; density: number; dispersion: number; speed: number; large?: boolean };

export interface Effect {
  /** Píxeles del lienzo por píxel CSS: los que no se distinguen del original y el mínimo aceptable. */
  scale: number;
  min: number;
  /** Responde al mouse ahora mismo: va a la par de la pantalla. Lo demás se mueve despacio y a 30 por
      segundo cada cuadro avanza menos de un píxel. */
  lively?: () => boolean;
  /** Entra en escena: termina aunque los efectos estén en pausa. */
  entering?: () => boolean;
  draw: (view: View) => void;
  /** Mouse (o dedo) sobre el lienzo, de 0 a 1; `tap`: recién apoyado. */
  aim?: (x: number, y: number, tap?: boolean) => void;
  tint?: (hex: string) => void;
  free?: () => void;
}

/** Tamaño en píxeles CSS (w, h) y del lienzo (W, H), segundos desde el cuadro anterior y, si el lienzo
    tiene un vidrio encima, dónde está (x, y, ancho, alto y radio, en píxeles CSS). */
export interface View { w: number; h: number; W: number; H: number; scale: number; dt: number; card?: number[] }

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const smoother = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** Una imagen de trabajo: se dibuja en ella y después se lee. */
interface Sheet { texture: WebGLTexture; buffer: WebGLFramebuffer; w: number; h: number }

function sheet(gl: GL, w: number, h: number, format: number = gl.RGBA16F): Sheet {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(w, h))), format, w, h);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const buffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('sin texturas de 16 bits');
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { texture, buffer, w, h };
}

const drop = (gl: GL, ...sheets: (Sheet | undefined)[]) => {
  for (const s of sheets) if (s) { gl.deleteTexture(s.texture); gl.deleteFramebuffer(s.buffer); }
};

/** Versiones reducidas de la imagen, para leerla achicada sin que titile. */
function shrinkable(gl: GL, { texture }: Sheet) {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}

type Paint = (values: Record<string, number[] | WebGLTexture>, to: Sheet | { w: number; h: number }, grid?: number[]) => void;

/* Cada shader se compila una sola vez por contexto. */
const compiled = new WeakMap<GL, Map<string, Promise<Paint>>>();
/** Se perdió la placa: al volver hay que compilar de nuevo. */
export const forget = (gl: GL) => compiled.delete(gl);

function program(gl: GL, fragment: string, vertex = VERTEX) {
  const mine = compiled.get(gl) ?? compiled.set(gl, new Map()).get(gl)!;
  return mine.get(fragment) ?? mine.set(fragment, compile(gl, fragment, vertex)).get(fragment)!;
}

/** Compila sin trabar: con la extensión se espera a que la placa termine antes de preguntarle nada. */
async function compile(gl: GL, fragment: string, vertex: string): Promise<Paint> {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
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
  /** Dibuja con estos valores: listas de números (el largo dice el tipo) o texturas. */
  return (values, to, grid) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, 'buffer' in to ? to.buffer : null);
    gl.viewport(0, 0, to.w, to.h);
    gl.useProgram(p);
    let unit = 0;
    for (const name in values) {
      const v = values[name];
      if (Array.isArray(v)) gl[`uniform${v.length as 1 | 2 | 3 | 4}fv`](at[name] ?? null, v);
      else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v);
        gl.uniform1i(at[name] ?? null, unit++);
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    if (grid) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (grid[0] + 1), grid[1]);
    else gl.drawArrays(gl.TRIANGLES, 0, 3);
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
    entering: () => opening < 1,
    aim: (x, y) => Object.assign(to, { x, y }),
    draw({ w, h, W, H, scale, dt }) {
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
      paint({ uSize: [w, h], uReach: [reach], uScale: [scale], uTime: [time], uAim: [x / n, y / n], uIntro: [(1 - (1 - opening) ** 3) * 2.6, smoother(opening / 0.5)] }, { w: W, h: H });
    },
  };
}

const linear = (hex: string) => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

async function chrome(gl: GL, o: Extract<Spec, { kind: 'chrome' }>): Promise<Effect> {
  const [bend, studio, look, ripple, slope, frost] = await Promise.all([BEND, STUDIO, CHROME, ...(o.waves ? [RIPPLE, SLOPE, FROST] : [])].map(s => program(gl, s)));
  const lights = sheet(gl, 256, 128, gl.RGBA8);
  const tint = (hex: string) => {
    studio({ uSize: [lights.w, lights.h], uTint: linear(hex), uExposure: [o.exposure] }, lights);
    shrinkable(gl, lights);
  };
  tint(o.tint);

  /* Las imágenes chicas: la forma del cromo, las olas (dos, que se turnan) con su pendiente, y el cromo
     achicado y desenfocado que va en el vidrio. */
  let small: Record<'shape' | 'water' | 'past' | 'tilt' | 'copy' | 'half' | 'glass', Sheet> | undefined;
  const fit = (w: number, h: number) => {
    const cols = clamp(Math.round(w / o.cell), 16, 1024);
    const rows = clamp(Math.round(h / o.cell), 16, 1024);
    if (small?.shape.w === cols && small.shape.h === rows) return small;
    if (small) drop(gl, ...Object.values(small));
    const make = (k: number, format?: number) => (o.waves || k === 1 ? sheet(gl, Math.ceil(cols / k), Math.ceil(rows / k), format) : sheet(gl, 1, 1, gl.RGBA8));
    strokes.length = energy = 0;
    return (small = { shape: make(1), water: make(2), past: make(2), tilt: make(2), copy: make(2, gl.RGBA8), half: make(4, gl.RGBA8), glass: make(4, gl.RGBA8) });
  };

  let time = o.time;
  const sway = () => [0.22 * Math.sin(time * 1.3), 0.16 * Math.sin(time * 0.9 + 1.7)]; // sin mouse, el reflejo se balancea despacio
  let [yaw, pitch] = sway();
  let vyaw = 0;
  let vpitch = 0;
  let mouse: { x: number; y: number } | undefined;
  const strokes: { line: number[]; push: number[] }[] = [];
  let energy = 0;
  let owed = 0;

  function water(dt: number, s: NonNullable<typeof small>) {
    if (!energy) return;
    // La lámina avanza en pasos fijos de 1/120 s: así se mueve igual en cualquier pantalla.
    owed = Math.min(owed + dt * 120, 4);
    for (; owed >= 1; owed--) {
      const next = strokes.shift();
      const { w, h } = s.water;
      ripple({ uState: s.water.texture, uStroke: next ? next.line.map((v, i) => v * (i % 2 ? h : w)) : [0, 0, 0, 0], uImpulse: next?.push ?? [0, 1] }, s.past);
      [s.water, s.past] = [s.past, s.water];
      energy *= 0.982;
    }
    if (energy < 0.002 && !strokes.length) energy = 0;
    slope({ uState: s.water.texture }, s.tilt);
  }

  return {
    scale: o.scale,
    min: o.scale / 2,
    lively: () => !o.waves || energy > 0,
    tint,
    free: () => drop(gl, lights, ...(small ? Object.values(small) : [])),
    aim(x, y, tap) {
      const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (inside && small && (tap || mouse)) {
        const from = tap ? { x, y } : mouse!;
        const { w, h } = small.water;
        const far = Math.hypot((x - from.x) * w, (y - from.y) * h);
        if (tap || far > 0.25) {
          strokes.push({ line: [from.x, 1 - from.y, x, 1 - y], push: tap ? [-1.6, 6] : [-Math.min(0.45, 0.04 + far * 0.045), 4] });
          if (strokes.length > 6) strokes.shift();
          energy = 1;
        }
      }
      mouse = inside ? { x, y } : undefined;
    },
    draw({ w, h, W, H, scale, dt, card }) {
      const s = fit(w, h);
      time += dt * o.speed;
      // El reflejo se inclina hacia el mouse con un resorte.
      const [toYaw, toPitch] = mouse && o.waves ? [(mouse.x * 2 - 1) * 0.35, (1 - mouse.y * 2) * 0.28] : sway();
      for (let left = dt; left > 0; left -= 1 / 60) {
        const step = Math.min(left, 1 / 60);
        vyaw += ((toYaw - yaw) * 36 - vyaw * 11.4) * step;
        vpitch += ((toPitch - pitch) * 36 - vpitch * 11.4) * step;
        yaw += vyaw * step;
        pitch += vpitch * step;
      }
      water(dt, s);
      const unit = Math.min(W, H);
      bend({ uSize: [s.shape.w, s.shape.h], uSpan: [W / unit, H / unit], uTime: [time], uAmplitude: [o.amplitude], uFrequency: [o.frequency], uDetail: [o.detail] }, s.shape);
      const paint = (to: Sheet | { w: number; h: number }, glass?: number[]) => look({
        uSize: [to.w, to.h], uUnit: [Math.min(to.w, to.h)], uTime: [time], uShift: [yaw, pitch], uBack: o.back ?? [0, 0, 0, 0],
        uCells: [s.tilt.w, s.tilt.h], uRipple: [energy ? 2.2 : 0],
        uCard: glass ? [(glass[0] + glass[2] / 2) * scale, H - (glass[1] + glass[3] / 2) * scale, (glass[2] / 2) * scale, (glass[3] / 2) * scale] : [0, 0, 0, 0],
        uCorner: [glass ? glass[4] * scale : 0],
        uBend: s.shape.texture, uStudio: lights.texture, uSlope: s.tilt.texture, uFrost: s.glass.texture,
      }, to);
      if (card) {
        paint(s.copy);
        frost({ uImage: s.copy.texture, uSize: [s.half.w, s.half.h], uStep: [8 / w, 0], uVivid: [1] }, s.half);
        frost({ uImage: s.half.texture, uSize: [s.glass.w, s.glass.h], uStep: [0, 8 / h], uVivid: [1.4] }, s.glass);
      }
      paint({ w: W, h: H }, card);
    },
  };
}

async function metal(gl: GL, o: Extract<Spec, { kind: 'metal' }>): Promise<Effect> {
  const image = fetch(o.map)
    .then(r => (r.ok ? r.blob() : Promise.reject(new Error(o.map))))
    .then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  const [bake, paint, map] = await Promise.all([program(gl, RELIEF), program(gl, METAL, GRID), image]);
  const source = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, source);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const relief = sheet(gl, map.width, map.height);
  bake({ uImage: source, uRadius: [o.radius] }, relief);
  shrinkable(gl, relief);
  gl.deleteTexture(source);
  map.close();
  let time = 4; // el instante de las imágenes fijas: el relevo no se nota
  return {
    scale: 2,
    min: 1,
    free: () => drop(gl, relief),
    draw({ W, H, dt }) {
      time += dt * o.speed;
      paint({ uBox: o.box, uCells: o.grid, uTime: [time], uDensity: [o.density], uDispersion: [o.dispersion], uSmall: [o.small], uRelief: relief.texture }, { w: W, h: H }, o.grid);
    },
  };
}

export function create(gl: GL, spec: Spec) {
  // Permite guardar valores con decimales en las imágenes de trabajo.
  if (!gl.getExtension('EXT_color_buffer_float')) gl.getExtension('EXT_color_buffer_half_float');
  return spec.kind === 'rays' ? rays(gl, spec) : spec.kind === 'chrome' ? chrome(gl, spec) : metal(gl, spec);
}
