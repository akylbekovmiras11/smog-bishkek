import type { Metadata } from 'next';
import DistrictPage from '@/components/DistrictPage';

export const metadata: Metadata = { title: 'Районы', description: 'PM2.5 в каждом районе Бишкека: сейчас, за сутки и неделю, датчики района и доверие к данным.' };
export default function Page() { return <DistrictPage />; }
