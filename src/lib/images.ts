// Fotos con versiones AVIF en public/img/r (las genera scripts/optimize-assets.py).
// Una foto nueva que todavía no pasó por el script se sirve en su tamaño original.
const READY = new Set([
  'casio-efk-200', 'casio-efs-s660pb', 'citizen-nj0150', 'citizen-nj0150-hero', 'citizen-nk0030', 'seiko-sne597', 'seiko-ssa459',
]);

export function avifSet(src: string, widths = [360, 720, 1000]) {
  const name = src.match(/^\.\/img\/([\w-]+)\.webp$/)?.[1];
  return name && READY.has(name) ? widths.map(w => `./img/r/${name}-${w}.avif ${w}w`).join(', ') : undefined;
}
