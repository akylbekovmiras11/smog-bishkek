// Тексты, которые есть только у бота. Советы, уровни и названия районов бот берёт из lib/i18n.ts, как и сайт.
import type { Lang } from '../../lib/types';

export interface Texts {
  hello: string; pickLang: string; pickD: string; pickT: string; askA: string; yes: string; no: string; never: string; done: string;
  now: string; adv: string; mor: string; set: string; stop: string; site: string; lang: string; back: string;
  setH: string; morOn(t: string): string; morOff: string; aOn: string; aOff: string; stopped: string; admin: string;
  help: string; group: string; school(n: string): string; badTime: string; delayed: string; few: string; sensors(n: number): string;
  bad: string; worse: string; good: string; noMorning: string; about: string; short: string; cmd: Record<'now' | 'advice' | 'morning' | 'settings' | 'school' | 'help' | 'stop', string>;
}
export const T: Record<Lang, Texts> = {
  ru: {
    hello: 'Это бот «Смог Бишкека». Он показывает, чем дышит ваш район, и подсказывает, что делать.', pickLang: 'Выберите язык', pickD: 'Выберите район', pickT: 'Когда присылать утреннее сообщение?', askA: 'Предупреждать, если воздух станет очень вредным? Ночью, с 22:00 до 07:00, бот молчит.', yes: 'Да', no: 'Нет', never: 'Не присылать', done: 'Готово. Всё можно поменять в настройках.',
    now: 'Воздух сейчас', adv: 'Что делать', mor: 'Утренняя рассылка', set: 'Настройки', stop: 'Остановить бота', site: 'Карта на сайте', lang: 'Язык', back: 'Назад',
    setH: 'Настройки', morOn: t => `Утреннее сообщение: ${t}`, morOff: 'Утреннее сообщение: выключено', aOn: 'Тревога: включена', aOff: 'Тревога: выключена', stopped: 'Бот остановлен, ваши настройки удалены. Чтобы вернуться, отправьте /start', admin: 'Менять настройки в группе могут только администраторы.',
    help: 'Что умеет бот:\n/now — воздух сейчас\n/advice — прогулки, физкультура, окна\n/morning 07:15 — утреннее сообщение в удобное время\n/settings — район, язык, тревога\n/stop — остановить и удалить настройки\n\nДля школы: добавьте бота в группу класса. Название школы можно задать так: /school Школа №5\n\nЧисла берутся с датчиков Кыргызгидромета. Они ориентировочные. Бот хранит номер чата, язык, район, время рассылки и название школы, если вы его указали.',
    group: 'Здравствуйте! Каждое утро я могу присылать сюда сообщение о воздухе и физкультуре. Настроить меня может администратор группы.', school: n => `Название сохранено: ${n}`, badTime: 'Напишите время так: /morning 07:15. Подходит любое время с 05:00 до 12:00. Чтобы выключить: /morning off',
    delayed: 'Данные приходят с задержкой.', few: 'В районе сейчас мало датчиков, поэтому число приблизительное.', sensors: n => `Кыргызгидромет, датчиков: ${n}`,
    bad: 'Внимание: воздух стал очень вредным', worse: 'Внимание: воздух стал крайне опасным', good: 'Воздух стал чище', noMorning: 'Доброе утро! Свежих показаний датчиков сейчас нет, поэтому совет на утро дать нельзя. Проверьте позже: /now',
    about: 'Показывает уровень смога в вашем районе Бишкека по датчикам Кыргызгидромета и подсказывает, что делать: прогулки, физкультура, окна.\n\nУтреннее сообщение, предупреждения и рассылка для школьных групп.', short: 'Смог в районах Бишкека и совет, что делать. smogbishkek.info',
    cmd: { now: 'Воздух сейчас', advice: 'Что делать', morning: 'Утреннее сообщение', settings: 'Настройки', school: 'Название школы для группы', help: 'Помощь', stop: 'Остановить бота' }
  },
  ky: {
    hello: 'Бул «Бишкектин смогу» боту. Ал районуңуздун абасын көрсөтүп, эмне кылуу керектигин айтат.', pickLang: 'Тилди тандаңыз', pickD: 'Районду тандаңыз', pickT: 'Эртең мененки билдирүүнү качан жөнөтөлү?', askA: 'Аба өтө зыяндуу болуп калса, эскертели? Түнкүсүн, 22:00дөн 07:00гө чейин, бот жазбайт.', yes: 'Ооба', no: 'Жок', never: 'Жөнөтпөө', done: 'Даяр. Баарын жөндөөлөрдөн өзгөртсө болот.',
    now: 'Азыркы аба', adv: 'Эмне кылуу керек', mor: 'Эртең мененки билдирүү', set: 'Жөндөөлөр', stop: 'Ботту токтотуу', site: 'Сайттагы карта', lang: 'Тил', back: 'Артка',
    setH: 'Жөндөөлөр', morOn: t => `Эртең мененки билдирүү: ${t}`, morOff: 'Эртең мененки билдирүү: өчүк', aOn: 'Эскертүү: күйүк', aOff: 'Эскертүү: өчүк', stopped: 'Бот токтотулду, жөндөөлөрүңүз өчүрүлдү. Кайра баштоо үчүн /start жөнөтүңүз', admin: 'Топто жөндөөлөрдү администраторлор гана өзгөртө алат.',
    help: 'Бот эмне кыла алат:\n/now — азыркы аба\n/advice — сейил, дене тарбия, терезелер\n/morning 07:15 — ыңгайлуу убакытта эртең мененки билдирүү\n/settings — район, тил, эскертүү\n/stop — токтотуу жана жөндөөлөрдү өчүрүү\n\nМектеп үчүн: ботту класстын тобуна кошуңуз. Мектептин атын мындай жазсаңыз болот: /school №5 мектеп\n\nСандар Кыргызгидрометтин датчиктеринен алынат. Алар болжолдуу. Бот чаттын номерин, тилди, районду, билдирүүнүн убактысын жана көрсөтсөңүз, мектептин атын сактайт.',
    group: 'Саламатсыздарбы! Мен бул жерге күн сайын эртең менен аба жана дене тарбия жөнүндө билдирүү жөнөтө алам. Мени топтун администратору жөндөй алат.', school: n => `Аталышы сакталды: ${n}`, badTime: 'Убакытты мындай жазыңыз: /morning 07:15. 05:00дөн 12:00гө чейинки убакыт болот. Өчүрүү үчүн: /morning off',
    delayed: 'Маалымат кечигип келип жатат.', few: 'Районда азыр датчиктер аз, ошондуктан сан болжолдуу.', sensors: n => `Кыргызгидромет, датчик: ${n}`,
    bad: 'Көңүл буруңуз: аба өтө зыяндуу болуп калды', worse: 'Көңүл буруңуз: аба өтө коркунучтуу болуп калды', good: 'Аба тазарды', noMorning: 'Кутман таң! Азыр датчиктердин жаңы көрсөткүчтөрү жок, ошондуктан кеңеш бере албайбыз. Кийинчерээк текшериңиз: /now',
    about: 'Кыргызгидрометтин датчиктери боюнча Бишкектеги районуңуздун смогун көрсөтүп, эмне кылуу керектигин айтат: сейил, дене тарбия, терезелер.\n\nЭртең мененки билдирүү, эскертүүлөр жана мектеп топтору үчүн билдирүүлөр.', short: 'Бишкектин райондорундагы смог жана кеңеш. smogbishkek.info',
    cmd: { now: 'Азыркы аба', advice: 'Эмне кылуу керек', morning: 'Эртең мененки билдирүү', settings: 'Жөндөөлөр', school: 'Топ үчүн мектептин аты', help: 'Жардам', stop: 'Ботту токтотуу' }
  },
  en: {
    hello: 'This is the Bishkek Smog bot. It shows what your district is breathing and tells you what to do about it.', pickLang: 'Choose a language', pickD: 'Choose a district', pickT: 'When should the morning message arrive?', askA: 'Warn you when the air becomes very unhealthy? The bot stays quiet at night, from 22:00 to 07:00.', yes: 'Yes', no: 'No', never: 'Do not send', done: 'All set. You can change everything in the settings.',
    now: 'Air now', adv: 'What to do', mor: 'Morning message', set: 'Settings', stop: 'Stop the bot', site: 'Map on the site', lang: 'Language', back: 'Back',
    setH: 'Settings', morOn: t => `Morning message: ${t}`, morOff: 'Morning message: off', aOn: 'Alerts: on', aOff: 'Alerts: off', stopped: 'The bot has stopped and your settings are deleted. To come back, send /start', admin: 'Only group admins can change the settings.',
    help: 'What the bot can do:\n/now — air now\n/advice — walks, PE, windows\n/morning 07:15 — a morning message at the time you like\n/settings — district, language, alerts\n/stop — stop and delete your settings\n\nFor schools: add the bot to a class group. You can set the school name like this: /school School No. 5\n\nThe numbers come from Kyrgyzhydromet sensors and are indicative. The bot stores the chat number, language, district, message time and the school name if you set one.',
    group: 'Hello! I can post a message here every morning about the air and PE. A group admin can set me up.', school: n => `Name saved: ${n}`, badTime: 'Write the time like this: /morning 07:15. Any time from 05:00 to 12:00 works. To turn it off: /morning off',
    delayed: 'The data is arriving with a delay.', few: 'There are few sensors in the district right now, so the number is approximate.', sensors: n => `Kyrgyzhydromet, sensors: ${n}`,
    bad: 'Warning: the air has become very unhealthy', worse: 'Warning: the air has become extremely dangerous', good: 'The air is cleaner now', noMorning: 'Good morning! There are no fresh sensor readings, so there is no advice for this morning. Check again later: /now',
    about: 'Shows the smog level in your Bishkek district from Kyrgyzhydromet sensors and tells you what to do: walks, PE, windows.\n\nA morning message, alerts and posts for school groups.', short: 'Smog in Bishkek districts and what to do about it. smogbishkek.info',
    cmd: { now: 'Air now', advice: 'What to do', morning: 'Morning message', settings: 'Settings', school: 'School name for a group', help: 'Help', stop: 'Stop the bot' }
  }
};
