import * as Crypto from 'expo-crypto';
import { uuidv7 } from '@irtiqa/core';

/** UUIDv7 (Spec §3) : identifiants triables, générés hors ligne. */
export const newId = (): string => uuidv7(Date.now(), (n: number) => Crypto.getRandomBytes(n));
