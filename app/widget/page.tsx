import type { Metadata } from 'next';
import Widget from '@/components/Widget';

export const metadata: Metadata = { title: 'Виджет', robots: { index: false } };
export default function Page() { return <Widget />; }
