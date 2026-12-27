import type { Lang } from './types';
type Row = readonly [string, string, string];
const N: Record<Lang, 0 | 1 | 2> = { ru: 0, ky: 1, en: 2 };
/** Тексты раздела записаны строками [RU, KG, EN]. tx() отдаёт их на нужном языке. */
export const tx = <K extends string>(t: Readonly<Record<K, Row>>, l: Lang) => Object.fromEntries(Object.entries<Row>(t).map(([k, v]) => [k, v[N[l]]])) as Record<K, string>;
