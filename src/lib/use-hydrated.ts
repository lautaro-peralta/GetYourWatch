import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** false en el HTML del build y true apenas React lo toma: lo decorativo no compite con la foto principal. */
export const useHydrated = () => useSyncExternalStore(never, () => true, () => false);
