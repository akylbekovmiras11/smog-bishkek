import type { Metadata } from 'next';
import About from '@/components/About';

export const metadata: Metadata = { title: 'О проекте', description: 'Зачем нужен сайт «Смог Бишкека», как он считает и чего не умеет.' };
export default function Page() { return <About />; }
