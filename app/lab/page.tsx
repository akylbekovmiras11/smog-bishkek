import type { Metadata } from 'next';
import Lab from '@/components/Lab';

export const metadata: Metadata = { title: 'Air Lab', description: 'Пять 3D-моделей о воздухе: частица PM2.5, лёгкие, слои атмосферы, датчик и зимний квартал. И опыт с ползунком.' };
export default function Page() { return <Lab />; }
