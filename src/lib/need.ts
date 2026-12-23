/* Al publicar una versión nueva desaparecen los .js de la anterior: a quien tenía la web abierta le faltan
   los que todavía no bajó. Se recarga sola y sigue en la misma dirección, ya con la versión nueva. */

const KEY = 'gyw.reload';
let going: Promise<never> | undefined;

async function renew(why: unknown): Promise<never> {
  // Una vez por minuto: si después de recargar sigue faltando, el problema es otro.
  if (Date.now() - Number(sessionStorage.getItem(KEY)) < 60_000) throw why;
  // Sin conexión falla acá: recargar dejaría a la persona sin la página que ya tiene.
  await fetch('./', { method: 'HEAD', cache: 'no-store' });
  sessionStorage.setItem(KEY, String(Date.now()));
  location.reload();
  return new Promise<never>(() => {});
}

/** Para lo que se está por usar. Las precargas en segundo plano van sin esto: si fallan, no se nota. */
export const need = <T>(load: () => Promise<T>) => () =>
  load().catch((why: unknown) => (going ??= renew(why).catch(e => {
    going = undefined;
    throw e;
  })));
