import type { Metadata } from 'next';
import Analysis from '@/components/Analysis';

export const metadata: Metadata = { title: 'Анализ', description: 'Что говорят собранные замеры: тяжёлые часы, разброс датчиков, погода аэропорта Манас и пробелы в данных.' };
export default function Page() { return <Analysis />; }
