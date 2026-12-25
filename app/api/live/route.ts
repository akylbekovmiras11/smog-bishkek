import geo from '@/public/data/districts.json';
import { collect } from '@/lib/hydromet';
import type { Geo } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** Свежие показания датчиков. Ответ хранится в кэше 5 минут, чтобы не нагружать сайт Гидромета. */
export async function GET() {
  try { return Response.json(await collect(geo as unknown as Geo), { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }); }
  catch (e) { console.error(e); return Response.json({ error: 'Датчики сейчас недоступны' }, { status: 502, headers: { 'Cache-Control': 'public, s-maxage=30' } }); }
}
