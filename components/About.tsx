'use client';
import Link from 'next/link';
import { Out, useT } from './ui';

export default function About() {
  const { u } = useT();
  return <section id="about"><div className="wrap"><h1 className="h">{u.aboutH}</h1><p className="lead">{u.aboutP}</p>
    <div className="abs">{([[u.ab1, u.ab1p], [u.ab2, u.ab2p], [u.ab3, u.ab3p]]).map(([h, p]) => <div key={h}><h2 className="h3">{h}</h2><p>{p}</p></div>)}</div>
    <div className="fbtn"><Link className="cta" href="/#map">{u.open}</Link><Out href="https://github.com/akylbekovmiras11/smog-bishkek">{u.code}</Out></div></div></section>;
}
