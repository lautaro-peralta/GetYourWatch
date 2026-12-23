/* Shaders de LightRays, LiquidChrome y MetallicPaint, de React Bits (licencia en
   src/components/reactbits/LICENSE-reactbits.md). Las fórmulas son las originales; se sacaron las
   opciones que la página no usa y los valores fijos quedaron escritos, así compilan y corren más rápido. */

/* Un triángulo que cubre todo el lienzo. uBox: qué parte del dibujo entra (solo la usa el metal). */
export const VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
uniform vec4 uBox;
out vec2 vUV;
void main() {
  vec2 c = corners[gl_VertexID];
  gl_Position = vec4(c, 0.0, 1.0);
  vUV = mix(uBox.xy, uBox.zw, vec2(c.x, -c.y) * 0.5 + 0.5);
}`;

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

  // 0.98: brillo medio del ruido que tenía el original; el grano visible lo pone grain.webp.
  float light = (rayLight + glowLight) * reveal * 0.98;
  float near = clamp(1.2 - distance / uSize.y, 0.0, 1.0);
  vec3 hue = (vec3(0.1, 0.3, 0.5) + near * vec3(0.8, 0.6, 0.5)) * vec3(0.902, 0.914, 0.941);
  float level = light < 0.75 ? light : 0.75 + 0.25 * (1.0 - exp(-(light - 0.75) / 0.25));
  hue = mix(hue, vec3(max(hue.r, max(hue.g, hue.b))), smoothstep(0.8, 1.0, level) * 0.45);
  fragColor = vec4(clamp(hue * level, 0.0, 1.0) * level + base * (1.0 - level) + grain, 1.0);
}`;

/* Cromo líquido: el cartel del final y los botones claros al pasar el mouse. */
export const CHROME = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uUnit;
uniform float uTime;
uniform float uAmplitude;
uniform float uFrequency;
uniform float uDetail;
uniform vec3 uTint;
uniform vec2 uShift;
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

vec3 studio(vec3 r, float blur) {
  vec2 p = r.xy / max(r.z + 1.0, 0.05);
  p += uShift * smoothstep(0.3, 1.0, length(p));
  float radius = length(p);
  float soft = 0.008 + blur;
  vec2 dir = p / max(radius, 1e-3);
  float key = lamp(p, vec2(-0.25, 0.42), vec2(0.3, 0.12), soft);
  float side = lamp(p, vec2(0.48, 0.12), vec2(0.06, 0.3), soft);
  float ground = lamp(p, vec2(-0.1, -0.55), vec2(0.45, 0.06), soft);
  float rise = smoothstep(-1.0, 1.0, dir.y);
  float width = 0.015 + soft * 2.0;
  float rim = exp(-abs(radius - 1.0) / width) * 0.031 / width * (0.8 + smoothstep(-0.5, 0.8, p.y));
  float band = 1.0 - 0.95 * smoothstep(1.04 - soft, 1.12 + soft, radius);
  float wall = smoothstep(1.25, 1.55, radius) * (0.6 + 0.4 * rise);
  float streak = smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(atan(dir.y, dir.x) * 3.0 + 0.6));
  vec3 color = vec3(0.004, 0.004, 0.005) + 0.02 * smoothstep(-0.4, 0.6, p.y);
  color += vec3(1.0, 0.97, 0.94) * key * 4.0 + vec3(0.9, 0.95, 1.0) * side * 3.0 + ground * 1.2;
  color += vec3(1.0, 0.98, 0.95) * rim;
  color *= band;
  return color + vec3(mix(0.45, 1.8, streak)) * wall;
}

vec3 shade(vec2 slope, vec3 v, float blur, vec3 f0) {
  float steep = length(slope);
  slope *= 3.0 * tanh(steep / 3.0) / max(steep, 1e-6);
  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 r = reflect(v, n);
  float facing = clamp(dot(n, -v), 0.0, 1.0);
  return studio(r, blur) * (f0 + (1.0 - f0) * pow(1.0 - facing, 5.0));
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (2.0 * frag - uResolution) / uUnit;
  vec2 p = uv;
  vec2 rowX = vec2(1.0, 0.0);
  vec2 rowY = vec2(0.0, 1.0);
  for (float i = 1.0; i < 5.0; i++) {
    if (i > uDetail) break;
    float a = uAmplitude / i;
    float soften = exp(0.3 - 0.3 * i);
    float argX = i * uFrequency * p.y + uTime;
    p.x += a * cos(argX);
    rowX -= a * sin(argX) * i * uFrequency * soften * rowY;
    float argY = i * uFrequency * p.x + uTime;
    p.y += a * cos(argY);
    rowY -= a * sin(argY) * i * uFrequency * soften * rowX;
  }
  float phase = uTime - p.x - p.y;
  vec2 field = -(rowX + rowY);
  float density = max(length(field), 1e-3);
  vec2 across = field / density;
  const float k = 1.6666667;
  float sn = sin(phase);
  float cs = cos(phase);
  float th = tanh(k * sn);
  float bevel = (1.0 - th * th) / tanh(k);
  float weight = smoothstep(3.0, 9.0, 3.14159 * uUnit / density);
  vec2 slope = k * cs * bevel * weight * across;
  vec2 sweep = -k * bevel * (sn + 2.0 * k * cs * cs * th) * weight * density * 2.0 / uUnit * across;
  vec2 stepX = dFdx(slope);
  vec2 stepY = dFdy(slope);
  vec2 crease = dot(stepX, stepX) > dot(stepY, stepY) ? stepX : stepY;
  if (dot(crease, crease) > dot(sweep, sweep)) sweep = crease;
  float bend = length(sweep);
  float alpha = smoothstep(0.0, 0.1, length(slope));
  vec3 f0 = mix(vec3(1.0), uTint, smoothstep(0.05, 0.6, length(slope))) * 0.92;
  vec3 v = normalize(vec3(uv * 0.08, -1.0));
  const float blur = 0.105;
  vec3 light;
  if (bend < 0.01) {
    light = shade(slope, v, blur + bend * 0.5, f0);
  } else {
    light = vec3(0.0);
    for (float t = -0.375; t < 0.4; t += 0.25) {
      light += shade(slope + sweep * t, v, blur + bend * 0.15, f0);
    }
    light *= 0.25;
  }
  vec3 color = pow(aces(light * uExposure), vec3(1.0 / 2.2));
  float grain = fract(52.9829189 * fract(dot(frag, vec2(0.06711056, 0.00583715))));
  color += (grain - 0.5) / 255.0;
  fragColor = vec4(clamp(color, 0.0, 1.0) * alpha, alpha);
}`;

/* Metal que fluye: los íconos y el GYW del pie. uImage trae el relieve ya resuelto (public/img/fx/map-*):
   rojo = profundidad, verde = silueta. */
export const METAL = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform float uTime;
uniform float uDensity;
uniform float uDispersion;
uniform float uSmall;
uniform float uRadius;
in vec2 vUV;
out vec4 fragColor;

#define PI 3.14159265358979323846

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

float stripes(float c1, float c2, float stripe, vec3 w, float blur, float bump) {
  float ch = mix(c2, c1, smoothstep(0.0, 2.0 * blur, stripe));
  float border = w[0];
  ch = mix(ch, c2, smoothstep(border, border + 2.0 * blur, stripe));
  bump = smoothstep(0.2, 0.8, bump);
  border = w[0] + 0.4 * (1.0 - bump) * w[1];
  ch = mix(ch, c1, smoothstep(border, border + 2.0 * blur, stripe));
  border = w[0] + 0.5 * (1.0 - bump) * w[1];
  ch = mix(ch, c2, smoothstep(border, border + 2.0 * blur, stripe));
  border = w[0] + w[1];
  ch = mix(ch, c1, smoothstep(border, border + 2.0 * blur, stripe));
  float gradient = mix(c1, c2, smoothstep(0.0, 1.0, (stripe - w[0] - w[1]) / w[2]));
  return mix(ch, gradient, smoothstep(border, border + 0.5 * blur, stripe));
}

float softDepth(vec2 uv, vec2 dx, vec2 dy, float center) {
  vec2 r = uRadius / vec2(textureSize(uImage, 0));
  float sum = 4.0 * center;
  sum += 2.0 * textureGrad(uImage, uv + vec2(0.0, -r.y), dx, dy).r;
  sum += 2.0 * textureGrad(uImage, uv + vec2(0.0, r.y), dx, dy).r;
  sum += 2.0 * textureGrad(uImage, uv + vec2(-r.x, 0.0), dx, dy).r;
  sum += 2.0 * textureGrad(uImage, uv + vec2(r.x, 0.0), dx, dy).r;
  sum += textureGrad(uImage, uv + vec2(-r.x, -r.y), dx, dy).r;
  sum += textureGrad(uImage, uv + vec2(r.x, -r.y), dx, dy).r;
  sum += textureGrad(uImage, uv + vec2(-r.x, r.y), dx, dy).r;
  sum += textureGrad(uImage, uv + vec2(r.x, r.y), dx, dy).r;
  return sum / 16.0;
}

void main() {
  float t = 0.3 * (uTime + 2.8);
  vec2 dx = dFdx(vUV);
  vec2 dy = dFdy(vUV);
  vec4 img = textureGrad(uImage, vUV, dx, dy);
  // Fuera del rango la potencia no está definida, y ahí no hay dibujo.
  vec2 uv = clamp(vUV, 1e-4, 1.0);

  float edge = pow(softDepth(vUV, dx, dy, img.r), 1.6);
  float diagUp = uv.x - uv.y;
  float diagDown = uv.x + uv.y;
  vec3 color1 = vec3(0.98, 0.98, 1.0);
  vec3 color2 = vec3(0.1, 0.1, 0.1 + 0.1 * smoothstep(0.7, 1.3, diagDown));

  vec2 gradUV = uv - 0.5;
  float dist = length(gradUV + vec2(0.0, 0.2 * diagUp));
  float turn = (0.25 - 0.2 * diagUp) * PI;
  float direction = cos(turn) * gradUV.x - sin(turn) * gradUV.y;

  float bump = (1.0 - pow(1.8 * dist, 1.2)) * pow(uv.y, 0.3);
  float strip1 = 0.12 / uDensity * (1.0 - 0.4 * bump);
  float strip2 = 0.07 / uDensity * (1.0 + 0.4 * bump);

  float noise = snoise(uv - t);
  edge += (1.0 - edge) * 0.07 * noise;
  float soft = smoothstep(0.0, 1.0, edge);

  direction += diagUp;
  direction -= 2.0 * noise * diagUp * (soft * (1.0 - soft));
  direction *= mix(1.0, 1.0 - edge, 0.104);
  direction -= 1.7 * edge * 0.104;
  direction += 0.02592 * (1.0 - soft);

  bump *= clamp(pow(uv.y, 0.1), 0.3, 1.0);
  direction *= 0.1 + (1.1 - edge) * bump;
  direction *= 0.4 + 0.6 * (1.0 - smoothstep(0.5, 1.0, edge));
  direction += 0.18 * (smoothstep(0.1, 0.2, uv.y) * (1.0 - smoothstep(0.2, 0.4, uv.y)));
  direction += 0.03 * (smoothstep(0.1, 0.2, 1.0 - uv.y) * (1.0 - smoothstep(0.2, 0.4, 1.0 - uv.y)));
  direction *= 0.5 + 0.5 * uv.y * uv.y;
  direction = direction * uDensity - t;

  float spread = clamp(1.0 - bump, 0.0, 1.0);
  float red = spread + 0.03 * bump * noise;
  red += 5.0 * (smoothstep(-0.1, 0.2, uv.y) * (1.0 - smoothstep(0.1, 0.5, uv.y))) * (smoothstep(0.4, 0.6, bump) * (1.0 - smoothstep(0.4, 1.0, bump)));
  red -= diagUp;
  float blue = spread * 1.3;
  blue += (smoothstep(0.0, 0.4, uv.y) * (1.0 - smoothstep(0.1, 0.8, uv.y))) * (smoothstep(0.4, 0.6, bump) * (1.0 - smoothstep(0.4, 0.8, bump)));
  blue -= 0.2 * edge;
  red *= uDispersion / 20.0;
  blue *= uDispersion / 20.0;

  float blur = 0.005 + 0.5 * smoothstep(1.0, 10.0, uDensity) * soft + uSmall * soft;
  vec3 w = vec3(strip1 * uDensity, strip2 * uDensity - 0.02 * smoothstep(0.0, 1.0, edge + bump), 1.0 - strip1 - strip2);
  float atRed = fract(direction + red);
  float atGreen = fract(direction);
  float atBlue = fract(direction - blue);
  vec3 color = vec3(
    stripes(color1.r, color2.r, atRed, w, blur + fwidth(atRed) + 0.005 * (0.05 + 0.1 * (uDispersion / 20.0) * bump), bump),
    stripes(color1.g, color2.g, atGreen, w, blur + fwidth(atGreen) + 0.00025 / max(0.001, abs(1.0 - diagUp)), bump),
    stripes(color1.b, color2.b, atBlue, w, blur + fwidth(atBlue), bump)
  );
  float grain = (fract(sin(dot(0.014 * gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453123) - 0.5) / 256.0;
  fragColor = vec4(color * img.g + grain * img.g, img.g);
}`;
