'use client';
import Link from 'next/link';
import { useT } from './ui';

export default function NotFound() {
  const { u } = useT();
  return <section className="wrap"><h1 className="h">{u.nfH}</h1><p style={{ margin: '20px 0 28px' }}>{u.nfP}</p><Link className="cta" href="/">{u.nfB}</Link></section>;
}
