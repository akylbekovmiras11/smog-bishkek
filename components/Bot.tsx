'use client';
import { BOT } from '@/lib/store';
import { tx } from '@/lib/tx';
import { Out, Src, useT } from './ui';

const X = {
  h: ['Утром бот сам напишет, какой воздух', 'Эртең менен бот абанын абалын өзү жазат', 'Every morning the bot tells you about the air'],
  p: ['Выберите район и время. Бот пришлёт показания датчиков и скажет, что делать: прогулки, физкультура, окна.', 'Районду жана убакытты тандаңыз. Бот датчиктердин көрсөткүчтөрүн жана кеңешти жөнөтөт: сейил, дене тарбия, терезелер.', 'Pick a district and a time. The bot sends the sensor readings and tells you what to do: walks, PE, windows.'],
  a: ['Предупредит днём, если воздух станет очень вредным', 'Күндүз аба өтө зыяндуу болуп калса, эскертет', 'Warns you during the day if the air becomes very unhealthy'],
  b: ['Работает в группах класса', 'Класстын топторунда иштейт', 'Works in class groups'],
  c: ['Русский, кыргызский, английский', 'Орусча, кыргызча, англисче', 'Russian, Kyrgyz, English'],
  go: ['Открыть бота в Telegram', 'Ботту Telegram\u2019да ачуу', 'Open the bot in Telegram'],
  qr: ['Наведите камеру телефона', 'Телефондун камерасын багыттаңыз', 'Point your phone camera here'],
} as const;

export const Plane = () => <svg viewBox="0 0 24 24" aria-hidden="true" className="plane"><path d="M21.500 3.200 2.800 10.500c-1 .4-1 1.300-.1 1.600l4.700 1.500 1.800 5.600c.3.800.9.900 1.500.400l2.600-2.300 4.800 3.500c.8.500 1.400.2 1.600-.8L22.900 4.400c.3-1.200-.5-1.700-1.400-1.200zM8.600 13.200l9.600-6.100c.4-.3.800 0 .4.300l-7.800 7.200-.3 3.100z" /></svg>;

export default function Bot() {
  const { s } = useT(), t = tx(X, s.lang);
  return (
    <section id="bot"><div className="wrap botw">
      <div><h2>{t.h}</h2><p className="botp">{t.p}</p><Src ids={['hydro', 'wa', 'noaa']} />
        <ul>{[t.a, t.b, t.c].map(q => <li key={q}>{q}</li>)}</ul>
        <Out className="cta" href={BOT}><Plane />{t.go}</Out></div>
      <Out className="qr" href={BOT}><svg viewBox="-2 -2 33 33" role="img" aria-label="t.me/smogbishkek11_bot"><path fill="#fff" d="M-2-2h33v33H-2z" /><path fill="#080d13" d="M0 0h7v1h-7zM8 0h3v1h-3zM12 0h4v1h-4zM18 0h3v1h-3zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h1v1h-1zM13 1h1v1h-1zM16 1h3v1h-3zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h1v1h-1zM12 2h1v1h-1zM16 2h1v1h-1zM18 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h1v1h-1zM11 3h1v1h-1zM14 3h2v1h-2zM17 3h1v1h-1zM19 3h1v1h-1zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h4v1h-4zM14 4h1v1h-1zM16 4h1v1h-1zM19 4h1v1h-1zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h3v1h-3zM13 5h1v1h-1zM15 5h3v1h-3zM19 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h3v1h-3zM15 7h4v1h-4zM20 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM9 8h2v1h-2zM12 8h2v1h-2zM15 8h1v1h-1zM17 8h1v1h-1zM22 8h1v1h-1zM25 8h1v1h-1zM27 8h2v1h-2zM0 9h2v1h-2zM4 9h1v1h-1zM8 9h1v1h-1zM10 9h1v1h-1zM12 9h4v1h-4zM19 9h4v1h-4zM24 9h1v1h-1zM28 9h1v1h-1zM3 10h6v1h-6zM11 10h3v1h-3zM16 10h2v1h-2zM21 10h2v1h-2zM26 10h2v1h-2zM0 11h1v1h-1zM2 11h2v1h-2zM5 11h1v1h-1zM8 11h1v1h-1zM10 11h1v1h-1zM12 11h1v1h-1zM16 11h1v1h-1zM18 11h1v1h-1zM21 11h1v1h-1zM23 11h1v1h-1zM28 11h1v1h-1zM0 12h1v1h-1zM2 12h3v1h-3zM6 12h7v1h-7zM14 12h2v1h-2zM17 12h2v1h-2zM20 12h1v1h-1zM25 12h2v1h-2zM0 13h1v1h-1zM3 13h1v1h-1zM5 13h1v1h-1zM8 13h1v1h-1zM11 13h2v1h-2zM14 13h1v1h-1zM16 13h4v1h-4zM21 13h2v1h-2zM26 13h3v1h-3zM0 14h2v1h-2zM3 14h2v1h-2zM6 14h1v1h-1zM10 14h2v1h-2zM13 14h1v1h-1zM15 14h2v1h-2zM19 14h2v1h-2zM22 14h2v1h-2zM26 14h3v1h-3zM0 15h1v1h-1zM2 15h2v1h-2zM7 15h6v1h-6zM14 15h1v1h-1zM16 15h1v1h-1zM22 15h2v1h-2zM27 15h1v1h-1zM0 16h3v1h-3zM5 16h2v1h-2zM8 16h2v1h-2zM11 16h1v1h-1zM14 16h8v1h-8zM23 16h3v1h-3zM27 16h1v1h-1zM1 17h1v1h-1zM4 17h2v1h-2zM7 17h1v1h-1zM10 17h1v1h-1zM14 17h1v1h-1zM16 17h3v1h-3zM20 17h1v1h-1zM23 17h1v1h-1zM25 17h3v1h-3zM0 18h1v1h-1zM2 18h6v1h-6zM11 18h7v1h-7zM22 18h1v1h-1zM26 18h1v1h-1zM2 19h2v1h-2zM5 19h1v1h-1zM13 19h2v1h-2zM17 19h5v1h-5zM24 19h1v1h-1zM26 19h1v1h-1zM1 20h2v1h-2zM4 20h3v1h-3zM8 20h3v1h-3zM12 20h3v1h-3zM16 20h11v1h-11zM8 21h5v1h-5zM15 21h2v1h-2zM18 21h1v1h-1zM20 21h1v1h-1zM24 21h5v1h-5zM0 22h7v1h-7zM8 22h1v1h-1zM10 22h2v1h-2zM14 22h2v1h-2zM19 22h2v1h-2zM22 22h1v1h-1zM24 22h2v1h-2zM27 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM8 23h8v1h-8zM20 23h1v1h-1zM24 23h2v1h-2zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM9 24h1v1h-1zM11 24h1v1h-1zM17 24h1v1h-1zM20 24h5v1h-5zM26 24h1v1h-1zM28 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM8 25h4v1h-4zM13 25h1v1h-1zM19 25h1v1h-1zM21 25h1v1h-1zM23 25h3v1h-3zM27 25h1v1h-1zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM8 26h1v1h-1zM10 26h2v1h-2zM16 26h3v1h-3zM26 26h1v1h-1zM28 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM9 27h3v1h-3zM13 27h1v1h-1zM15 27h2v1h-2zM20 27h1v1h-1zM22 27h1v1h-1zM24 27h2v1h-2zM27 27h1v1h-1zM0 28h7v1h-7zM8 28h3v1h-3zM14 28h1v1h-1zM16 28h1v1h-1zM18 28h5v1h-5zM25 28h1v1h-1zM27 28h1v1h-1z" /></svg><span>{t.qr}</span><b>@smogbishkek11_bot</b></Out>
    </div></section>
  );
}
