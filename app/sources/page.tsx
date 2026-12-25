import type { Metadata } from 'next';
import OwnForm from '@/components/OwnForm';
import Sources from '@/components/Sources';

export const metadata: Metadata = { title: 'Данные', description: 'Откуда сайт берёт показания PM2.5, какие датчики работают и как ввести свой замер.' };
export default function Page() { return <section id="data"><div className="wrap"><Sources /><OwnForm /></div></section>; }
