/* Shaders de LightRays, LiquidChrome y MetallicPaint, de React Bits (licencia en
   src/components/reactbits/LICENSE-reactbits.md). Las fórmulas son las originales; se sacaron las
   opciones que la página no usa y los valores fijos quedaron escritos, así compilan y corren más rápido. */

/* Un triángulo que cubre todo el lienzo. */
export const VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() { gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0); }`;

/* Rayos de luz. El fondo de la página (color y penumbra) va incluido: el lienzo queda opaco y el
   navegador no tiene que mezclar nada debajo. uReach: hasta qué altura de la ventana llega el lienzo;
   antes de terminar, la luz (que ahí ya es de 3 niveles sobre 255) se apaga del todo. */
export const RAYS = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uReach;
uniform float uScale;
uniform float uTime;
uniform vec2 uAim;
uniform vec2 uIntro;
out vec4 fragColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), w.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), w.x), w.y);
}

float shape(float strength, float width) {
  float edge = max(0.353, width);
  return mix(strength, smoothstep(0.62 - edge, 0.62 + edge, strength), 0.35);
}

void main() {
  vec2 coord = vec2(gl_FragCoord.x / uScale, uSize.y * uReach - gl_FragCoord.y / uScale);
  float shadeAt = length((coord / uSize - vec2(0.7, 0.1)) / vec2(0.6, 0.45));
  vec3 base = mix(vec3(5.0, 5.0, 7.0), vec3(220.0, 224.0, 232.0), 0.07 * max(0.0, 1.0 - shadeAt / 0.7)) / 255.0;
  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;

  vec2 delta = coord - vec2(0.5, -0.2) * uSize;
  float distance = length(delta);
  vec2 dir = delta / max(distance, 1e-4);
  float angle = dot(dir, uAim);
  float slope = fwidth(angle);
  float depth = distance / max(uSize.x, uSize.y);

  float source = exp(-depth * depth * 9.0) * 0.9 + exp(-depth * 3.2) * 0.25;
  float glowLight = 0.6 * source * smoothstep(-0.2, 0.6, angle);
  float envelope = pow(max(angle, 0.0), 1.0 / 0.7) * clamp(1.0 - depth / 1.6, 0.0, 1.0) * clamp(1.0 - depth, 0.5, 1.0);
  float reveal = 0.55 * uIntro.y * (1.0 - smoothstep(uIntro.x - 0.35, uIntro.x, depth));
  reveal *= 1.0 - smoothstep(uReach - 0.16, uReach, coord.y / uSize.y);
  if ((envelope * 1.6 + glowLight) * reveal < 0.0015) {
    fragColor = vec4(base + grain, 1.0);
    return;
  }

  float phaseA = angle * 36.2214 + uTime * 1.5;
  float phaseB = -angle * 21.11349 + uTime * 1.5;
  float phaseC = angle * 22.3991 + uTime * 1.1;
  float phaseD = -angle * 18.0234 + uTime * 1.1;
  float strengthA = clamp(0.75 + 0.15 * sin(phaseA) + 0.2 * cos(phaseB), 0.0, 1.0);
  float strengthB = clamp(0.75 + 0.15 * sin(phaseC) + 0.2 * cos(phaseD), 0.0, 1.0);
  float widthA = abs(5.43321 * cos(phaseA) + 4.222698 * sin(phaseB)) * slope;
  float widthB = abs(3.359865 * cos(phaseC) + 3.60468 * sin(phaseD)) * slope;
  float rayLight = envelope * (0.5 * shape(strengthA, widthA) + 0.4 * shape(strengthB, widthB));

  float around = atan(uAim.x * dir.y - uAim.y * dir.x, angle);
  vec2 drift = vec2(around * 2.2 + uTime * 0.035, depth * 2.6 - uTime * 0.11);
  float fog = 0.65 * valueNoise(drift * vec2(3.0, 1.0)) + 0.35 * valueNoise(drift * vec2(7.0, 2.3) + 4.1);
  rayLight *= mix(1.0, 0.25 + 1.2 * fog, 0.25);

  // 0.98: brillo medio del ruido que tenía el original; el grano visible va pintado en el contenido (index.css).
  float light = (rayLight + glowLight) * reveal * 0.98;
  float near = clamp(1.2 - distance / uSize.y, 0.0, 1.0);
  vec3 hue = (vec3(0.1, 0.3, 0.5) + near * vec3(0.8, 0.6, 0.5)) * vec3(0.902, 0.914, 0.941);
  float level = light < 0.75 ? light : 0.75 + 0.25 * (1.0 - exp(-(light - 0.75) / 0.25));
  hue = mix(hue, vec3(max(hue.r, max(hue.g, hue.b))), smoothstep(0.8, 1.0, level) * 0.45);
  fragColor = vec4(clamp(hue * level, 0.0, 1.0) * level + base * (1.0 - level) + grain, 1.0);
}`;

/* Cromo líquido (el cartel del final y los botones claros), en tres pasos: el original hacía todo en
   cada píxel. Cómo se dobla la superficie cambia poco de un punto a otro: va en una imagen chica
   (BEND). Las luces no cambian nunca: van una sola vez a una tabla (STUDIO). A cada píxel le queda
   buscar su reflejo (CHROME): el mismo dibujo con la novena parte del trabajo. */

/** rojo: cuánto corre la onda; verde y azul: hacia dónde mira la pendiente. */
export const BEND = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uSpan;
uniform float uTime;
uniform float uAmplitude;
uniform float uFrequency;
uniform float uDetail;
out vec4 fragColor;
void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy / uSize - 1.0) * uSpan;
  vec2 p = uv;
  vec2 rowX = vec2(1.0, 0.0);
  vec2 rowY = vec2(0.0, 1.0);
  for (float i = 1.0; i < 5.0; i++) {
    if (i > uDetail) break;
    float a = uAmplitude / i;
    float turn = a * i * uFrequency * exp(0.3 - 0.3 * i);
    float argX = i * uFrequency * p.y + uTime;
    p.x += a * cos(argX);
    rowX -= turn * sin(argX) * rowY;
    float argY = i * uFrequency * p.x + uTime;
    p.y += a * cos(argY);
    rowY -= turn * sin(argY) * rowX;
  }
  fragColor = vec4(uv.x + uv.y - p.x - p.y, rowX + rowY, 1.0);
}`;

/** Lo que refleja el metal según para dónde mira, con el color final. Mitad izquierda: metal blanco;
    derecha: con el tinte. */
export const STUDIO = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec3 uTint;
uniform float uExposure;
out vec4 fragColor;

float lamp(vec2 p, vec2 center, vec2 size, float soft) {
  vec2 grown = size + soft;
  vec2 q = (p - center) / grown;
  q *= q;
  float d = sqrt(sqrt(dot(q, q)));
  float edge = soft / min(grown.x, grown.y);
  float shape = (1.0 - smoothstep(1.0 - edge, 1.0 + edge, d)) * (1.0 - 0.45 * d * d);
  return shape * size.x * size.y / (grown.x * grown.y);
}

void main() {
  float tinted = step(uSize.y, gl_FragCoord.x);
  vec2 p = ((gl_FragCoord.xy - vec2(tinted * uSize.y, 0.0)) / uSize.y * 2.0 - 1.0) * 2.4;
  float radius = length(p);
  const float soft = 0.113;
  vec2 dir = p / max(radius, 1e-3);
  float key = lamp(p, vec2(-0.25, 0.42), vec2(0.3, 0.12), soft);
  float side = lamp(p, vec2(0.48, 0.12), vec2(0.06, 0.3), soft);
  float ground = lamp(p, vec2(-0.1, -0.55), vec2(0.45, 0.06), soft);
  float width = 0.015 + soft * 2.0;
  float rim = exp(-abs(radius - 1.0) / width) * 0.031 / width * (0.8 + smoothstep(-0.5, 0.8, p.y));
  float band = 1.0 - 0.95 * smoothstep(1.04 - soft, 1.12 + soft, radius);
  float wall = smoothstep(1.25, 1.55, radius) * (0.6 + 0.4 * smoothstep(-1.0, 1.0, dir.y));
  float streak = smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(atan(dir.y, dir.x) * 3.0 + 0.6));
  vec3 color = vec3(0.004, 0.004, 0.005) + 0.02 * smoothstep(-0.4, 0.6, p.y);
  color += vec3(1.0, 0.97, 0.94) * key * 4.0 + vec3(0.9, 0.95, 1.0) * side * 3.0 + ground * 1.2;
  color += vec3(1.0, 0.98, 0.95) * rim;
  color = color * band + vec3(mix(0.45, 1.8, streak)) * wall;
  float graze = 1.0 - inversesqrt(1.0 + radius * radius);
  vec3 f0 = 0.92 * mix(vec3(1.0), uTint, tinted);
  vec3 x = color * mix(f0, vec3(1.0), pow(graze, 5.0)) * uExposure;
  fragColor = vec4(pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

/** uBack: color de lo que hay detrás, si el lienzo es opaco (alfa 1). uCard: centro y mitad del tamaño
    del vidrio del cartel; ahí va uFrost, el mismo cromo ya desenfocado. */
export const CHROME = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uUnit;
uniform float uTime;
uniform vec2 uShift;
uniform vec4 uBack;
uniform vec2 uCells;
uniform float uRipple;
uniform vec4 uCard;
uniform float uCorner;
uniform sampler2D uBend;
uniform sampler2D uStudio;
uniform sampler2D uSlope;
uniform sampler2D uFrost;
out vec4 fragColor;

// Interpolación suave de las olas: con la común, los reflejos mostrarían la cuadrícula.
vec2 slopeAt(vec2 uv) {
  vec2 st = uv * uCells - 0.5;
  vec2 i = floor(st);
  vec2 f = st - i;
  vec2 f2 = f * f;
  vec2 f3 = f2 * f;
  vec2 w0 = (-f3 + 3.0 * f2 - 3.0 * f + 1.0) / 6.0;
  vec2 w1 = (3.0 * f3 - 6.0 * f2 + 4.0) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 g0 = w0 + w1;
  vec2 g1 = 1.0 - g0;
  vec2 h0 = (i - 0.5 + w1 / g0) / uCells;
  vec2 h1 = (i + 1.5 + w3 / g1) / uCells;
  vec2 a = textureLod(uSlope, h0, 0.0).rg;
  vec2 b = textureLod(uSlope, vec2(h1.x, h0.y), 0.0).rg;
  vec2 c = textureLod(uSlope, vec2(h0.x, h1.y), 0.0).rg;
  vec2 d = textureLod(uSlope, h1, 0.0).rg;
  return g0.y * (g0.x * a + g1.x * b) + g1.y * (g0.x * c + g1.x * d);
}

void main() {
  vec2 at = gl_FragCoord.xy / uSize;
  vec2 uv = (2.0 * gl_FragCoord.xy - uSize) / uUnit;
  vec3 bend = textureLod(uBend, at, 0.0).xyz;
  float phase = uTime - uv.x - uv.y + bend.x;
  float th = tanh(1.6666667 * sin(phase));
  float cs = cos(phase);
  float bevel = 1.0 - th * th;
  // En los pliegues la dirección gira de golpe: la pendiente se apaga a lo ancho de un píxel y no quedan dientes.
  vec2 turnX = dFdx(bend.yz);
  vec2 turnY = dFdy(bend.yz);
  float dense = dot(bend.yz, bend.yz);
  vec2 slope = bend.yz * (-1.7898 * cs * bevel * inversesqrt(max(dense + 0.2 * (dot(turnX, turnX) + dot(turnY, turnY)), 1e-6)));
  // Donde el reflejo pasa apretado, la tabla se lee achicada.
  float rush = 95.4 * bevel * (sin(phase) + 3.3333333 * cs * cs * th) / uUnit;
  float level = 0.5 * log2(max(1.0, dense * rush * rush));
  if (uRipple > 0.0) slope += slopeAt(at) * uRipple;
  float steepness = dot(slope, slope);
  float steep = sqrt(steepness);
  slope *= (135.0 + steepness) / (135.0 + 6.0 * steepness); // 3 · tanh(steep / 3) / steep
  vec2 view = uv * 0.08;
  float m = 1.0 + dot(slope, slope);
  float d = 2.0 + 2.0 * dot(slope, view);
  vec2 p = (view * m - d * slope) / (0.5 * dot(view, view) * m + d);
  float radius = length(p);
  p = (p + uShift * smoothstep(0.3, 1.0, radius)) * min(1.0, 1.9 / max(radius, 1e-3));
  vec2 spot = clamp(p / 4.8 + 0.5, 0.004, 0.996) * vec2(0.5, 1.0);
  vec3 color = mix(textureLod(uStudio, spot, level).rgb, textureLod(uStudio, spot + vec2(0.5, 0.0), level).rgb, smoothstep(0.05, 0.6, steep));
  float alpha = smoothstep(0.0, 0.1, steep);
  color = mix(uBack.rgb, color, alpha);
  if (uCard.z > 0.0) {
    vec2 q = abs(gl_FragCoord.xy - uCard.xy) - uCard.zw + uCorner;
    color = mix(textureLod(uFrost, at, 0.0).rgb, color, clamp(length(max(q, 0.0)) - uCorner + 0.5, 0.0, 1.0));
  }
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  fragColor = vec4(clamp(color + (grain - 0.5) / 255.0, 0.0, 1.0), max(alpha, uBack.a));
  if (uBack.a == 0.0) fragColor.rgb *= alpha;
}`;

/* Las olas que deja el mouse en el cromo del cartel. Es una lámina de agua en la imagen chica: rojo, la
   altura; verde, la de un paso antes. */
export const RIPPLE = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform vec4 uStroke;
uniform vec2 uImpulse;
out vec4 fragColor;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  ivec2 end = textureSize(uState, 0) - 1;
  vec2 state = texelFetch(uState, at, 0).rg;
  vec2 around =
    texelFetch(uState, ivec2(max(at.x - 1, 0), at.y), 0).rg +
    texelFetch(uState, ivec2(min(at.x + 1, end.x), at.y), 0).rg +
    texelFetch(uState, ivec2(at.x, max(at.y - 1, 0)), 0).rg +
    texelFetch(uState, ivec2(at.x, min(at.y + 1, end.y)), 0).rg -
    4.0 * state;
  float next = (state.r + (state.r - state.g) * 0.982 + 0.3 * around.r + 0.08 * (around.r - around.g)) * 0.998;
  if (uImpulse.x != 0.0) {
    vec2 ab = uStroke.zw - uStroke.xy;
    vec2 from = gl_FragCoord.xy - uStroke.xy;
    float d = length(from - ab * clamp(dot(from, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0)) / uImpulse.y;
    next += uImpulse.x * exp(-d * d);
  }
  fragColor = vec4(next, state.r, 0.0, 1.0);
}`;

/** Pendiente de esas olas. */
export const SLOPE = `#version 300 es
precision highp float;
uniform sampler2D uState;
out vec4 fragColor;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  ivec2 end = textureSize(uState, 0) - 1;
  float left = texelFetch(uState, ivec2(max(at.x - 1, 0), at.y), 0).r;
  float right = texelFetch(uState, ivec2(min(at.x + 1, end.x), at.y), 0).r;
  float down = texelFetch(uState, ivec2(at.x, max(at.y - 1, 0)), 0).r;
  float up = texelFetch(uState, ivec2(at.x, min(at.y + 1, end.y)), 0).r;
  fragColor = vec4((right - left) * 0.5, (up - down) * 0.5, 0.0, 1.0);
}`;

/** El vidrio esmerilado del cartel: blur(20px) saturate(140%), una pasada por eje. Pedírselo al navegador
    (backdrop-filter) obliga a releer la pantalla en cada cuadro; acá son 7.000 píxeles. */
export const FROST = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uSize;
uniform vec2 uStep;
uniform float uVivid;
out vec4 fragColor;
void main() {
  vec2 at = gl_FragCoord.xy / uSize;
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (float i = -6.0; i < 7.0; i++) {
    float w = exp(-0.08 * i * i);
    sum += w * textureLod(uImage, at + i * uStep, 0.0).rgb;
    all += w;
  }
  sum /= all;
  fragColor = vec4(mix(vec3(dot(sum, vec3(0.213, 0.715, 0.072))), sum, uVivid), 1.0);
}`;

/* Metal que fluye: los íconos y el GYW del pie. El mapa trae el relieve ya resuelto (public/img/fx/map-*):
   rojo = profundidad, verde = silueta. */

/** Una sola vez por pieza: el relieve suavizado y con su curva. */
export const RELIEF = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform float uRadius;
out vec4 fragColor;
void main() {
  vec2 size = vec2(textureSize(uImage, 0));
  vec2 uv = gl_FragCoord.xy / size;
  vec4 img = textureLod(uImage, uv, 0.0);
  float sum = 4.0 * img.r;
  for (float y = -1.0; y < 2.0; y++) for (float x = -1.0; x < 2.0; x++)
    if (x != 0.0 || y != 0.0) sum += (x == 0.0 || y == 0.0 ? 2.0 : 1.0) * textureLod(uImage, uv + uRadius / size * vec2(x, y), 0.0).r;
  fragColor = vec4(pow(sum / 16.0, 1.6), img.g, 0.0, 1.0);
}`;

/** Lo que varía suave se calcula en los cruces de una grilla y la placa lo reparte entre los píxeles.
    uBox: qué parte del dibujo entra en el lienzo. */
export const GRID = `#version 300 es
precision highp float;
uniform vec4 uBox;
uniform vec2 uCells;
uniform float uTime;
uniform float uDispersion;
out vec2 vUV;
out vec4 vWave; // ruido, diagonal, relieve general y el mismo ya atenuado arriba
out vec4 vTone; // dirección, corrimiento del rojo y del azul, y tono azulado de lo oscuro
out vec2 vRise;

vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float hill(float a, float b, float c, float d, float x) { return smoothstep(a, b, x) * (1.0 - smoothstep(c, d, x)); }

void main() {
  vec2 at = vec2(gl_VertexID >> 1, gl_InstanceID + (gl_VertexID & 1)) / uCells;
  gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0);
  vUV = mix(uBox.xy, uBox.zw, vec2(at.x, 1.0 - at.y));
  // Fuera del rango la potencia no está definida, y ahí no hay dibujo.
  vec2 uv = clamp(vUV, 1e-4, 1.0);
  float diagonal = uv.x - uv.y;
  vec2 g = uv - 0.5;
  float turn = (0.25 - 0.2 * diagonal) * 3.14159265;
  float relief = (1.0 - pow(1.8 * length(g + vec2(0.0, 0.2 * diagonal)), 1.2)) * pow(uv.y, 0.3);
  float bump = relief * clamp(pow(uv.y, 0.1), 0.3, 1.0);
  float noise = snoise(uv - 0.3 * (uTime + 2.8));
  float spread = clamp(1.0 - bump, 0.0, 1.0);
  vWave = vec4(noise, diagonal, relief, bump);
  vTone = vec4(cos(turn) * g.x - sin(turn) * g.y + diagonal,
    (spread + 0.03 * bump * noise + 5.0 * hill(-0.1, 0.2, 0.1, 0.5, uv.y) * hill(0.4, 0.6, 0.4, 1.0, bump) - diagonal) * uDispersion / 20.0,
    (spread * 1.3 + hill(0.0, 0.4, 0.1, 0.8, uv.y) * hill(0.4, 0.6, 0.4, 0.8, bump)) * uDispersion / 20.0,
    0.1 + 0.1 * smoothstep(0.7, 1.3, uv.x + uv.y));
  vRise = vec2(0.18 * hill(0.1, 0.2, 0.2, 0.4, uv.y) + 0.03 * hill(0.1, 0.2, 0.2, 0.4, 1.0 - uv.y), 0.5 + 0.5 * uv.y * uv.y);
}`;

export const METAL = `#version 300 es
precision highp float;
uniform sampler2D uRelief;
uniform float uTime;
uniform float uDensity;
uniform float uDispersion;
uniform float uSmall;
in vec2 vUV;
in vec4 vWave;
in vec4 vTone;
in vec2 vRise;
out vec4 fragColor;

vec3 rise(vec3 x, float from, float slope) {
  vec3 s = clamp((x - from) * slope, 0.0, 1.0);
  return s * s * (3.0 - 2.0 * s);
}

void main() {
  vec2 img = texture(uRelief, vUV).rg;
  float noise = vWave.x;
  float bump = vWave.w;
  float edge = clamp(img.r + (1.0 - img.r) * 0.07 * noise, 0.0, 1.0);
  float soft = edge * edge * (3.0 - 2.0 * edge);

  float direction = vTone.x - 2.0 * noise * vWave.y * (soft * (1.0 - soft));
  direction = direction * (1.0 - 0.104 * edge) - 0.1768 * edge + 0.02592 * (1.0 - soft);
  direction *= (0.1 + (1.1 - edge) * bump) * (1.0 - 0.6 * smoothstep(0.5, 1.0, edge));
  direction = (direction + vRise.x) * vRise.y * uDensity - 0.3 * (uTime + 2.8);

  float strip1 = 0.12 / uDensity * (1.0 - 0.4 * vWave.z);
  float strip2 = 0.07 / uDensity * (1.0 + 0.4 * vWave.z);
  float w0 = strip1 * uDensity;
  float w1 = strip2 * uDensity - 0.02 * smoothstep(0.0, 1.0, edge + bump);
  float blur = 0.005 + (0.5 * smoothstep(1.0, 10.0, uDensity) + uSmall) * soft + fwidth(direction);
  float sharp = 0.5 / blur;
  float shut = 1.0 - smoothstep(0.2, 0.8, bump);

  // Las franjas claras y oscuras, a la vez para rojo, verde y azul: cada uno, un poco corrido.
  vec3 x = fract(direction + vec3(vTone.y, 0.0, 0.01 * edge * uDispersion - vTone.z));
  vec3 dark = 1.0 - rise(x, 0.0, sharp);
  dark = mix(dark, vec3(1.0), rise(x, w0, sharp));
  dark *= 1.0 - rise(x, w0 + 0.4 * shut * w1, sharp);
  dark = mix(dark, vec3(1.0), rise(x, w0 + 0.5 * shut * w1, sharp));
  dark *= 1.0 - rise(x, w0 + w1, sharp);
  dark = mix(dark, rise(x, w0 + w1, 1.0 / (1.0 - strip1 - strip2)), rise(x, w0 + w1, 4.0 * sharp));
  vec3 color = mix(vec3(0.98, 0.98, 1.0), vec3(0.1, 0.1, vTone.w), dark);
  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 256.0;
  fragColor = vec4((color + grain) * img.g, img.g);
}`;
