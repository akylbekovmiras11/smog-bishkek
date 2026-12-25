import type { Metadata } from 'next';
import Bulletins from '@/components/Bulletins';
import HistoryChart from '@/components/HistoryChart';

export const metadata: Metadata = { title: 'История', description: 'PM2.5 в районах Бишкека по часам, за 7 и 30 дней, и сводки Кыргызгидромета.' };
export default function Page() { return <section id="history"><div className="wrap"><HistoryChart /><Bulletins /></div></section>; }
