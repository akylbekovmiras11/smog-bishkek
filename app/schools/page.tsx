import type { Metadata } from 'next';
import SchoolReport from '@/components/SchoolReport';

export const metadata: Metadata = { title: 'Для школ', description: 'Готовое утреннее сообщение о воздухе для школы: физкультура, прогулки и проветривание.' };
export default function Page() { return <SchoolReport />; }
