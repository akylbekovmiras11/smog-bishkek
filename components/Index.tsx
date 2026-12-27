'use client';
import Link from 'next/link';
import { feed, IDS } from '@/lib/store';
import { rowsOf } from '@/lib/stats';
import { tx } from '@/lib/tx';
import { NAV } from './Menu';
import { useT } from './ui';

const X = {
  h: ['Дальше по городу', 'Шаар боюнча андан ары', 'Go further'],
  districts: ['Средние, минимумы, датчики и доверие к данным по каждому району.', 'Ар бир район боюнча орточолор, минимумдар, датчиктер жана маалыматка ишеним.', 'Averages, lows, sensors and data confidence for every district.'], history: ['Графики, сравнение двух дат и файл с данными.', 'Графиктер, эки күндү салыштыруу жана маалымат файлы.', 'Charts, a comparison of two dates and a data file.'], analysis: ['Какие часы тяжелее, что с погодой и чего мы не знаем.', 'Кайсы сааттар оор, аба ырайы кандай жана биз эмнени билбейбиз.', 'Which hours are heavier, what the weather is doing and what we do not know.'], lab: ['Покрутите частицу, лёгкие, атмосферу и датчик.', 'Бөлүкчөнү, өпкөнү, атмосфераны жана датчикти айландырып көрүңүз.', 'Rotate a particle, the lungs, the atmosphere and a sensor.'], schools: ['Сообщение для родителей, тест, презентация и отчёт в PDF.', 'Ата-энелерге билдирүү, тест, презентация жана PDF отчёт.', 'A message for parents, a quiz, slides and a PDF report.'],
  hrs: ['ч архива', 'саат архив', 'h of archive'], sens: ['датчиков', 'датчик', 'sensors'], mod: ['моделей', 'модель', 'models'], q: ['вопросов', 'суроо', 'questions'], d: ['района', 'район', 'districts'],
} as const;

export default function Index() {
  const { s } = useT(), t = tx(X, s.lang), n = tx(NAV, s.lang), facts = { districts: `${feed(s).sensors.length} ${t.sens}`, history: `${rowsOf(s.history).length} ${t.hrs}`, analysis: `${IDS.length} ${t.d}`, lab: `5 ${t.mod}`, schools: `6 ${t.q}` };
  return <section><div className="wrap"><h2>{t.h}</h2><ul className="index">{(['districts', 'history', 'analysis', 'lab', 'schools'] as const).map(k => <li key={k}><Link href={`/${k}/`}><strong>{n[k]}</strong><span>{t[k]}</span><em>{s.ready ? facts[k] : '…'}</em></Link></li>)}</ul></div></section>;
}
