import Link from 'next/link';
export default function NotFound() { return <section className="wrap"><h1 className="h">Такой страницы нет</h1><p style={{ margin: '20px 0 28px' }}>Возможно, адрес изменился.</p><Link className="cta" href="/">На главную</Link></section>; }
