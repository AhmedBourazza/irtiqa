/** Seule information de « Mes défis » exposée au reste de l'app : un booléen (rappel neutre M4-F5). Aucun contenu. */
import { hasActiveStruggle } from './store';

export const m4HasActiveStruggle = (): boolean => hasActiveStruggle();
