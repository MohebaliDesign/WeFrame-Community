/* What a guest can pick with one tap, and the sentence each answer turns into.
   Every pastime and every word has at least one ready opener. Lengths follow shared/limits.js. */

/* Shown under the photo. The opener is what we suggest when this chip is picked. */
export const WORDS = [
  ['شب‌بیدار', 'ازم بپرس ساعت سه صبح با چی سرگرمم.'],
  ['سحرخیز', 'ازم بپرس قبل از هفت صبح چه خبره که از دستش می‌دی.'],
  ['شکمو', 'بهم بگو بهترین غذایی که امسال خوردی چی بود.'],
  ['کنجکاو', 'یه چیز عجیب که تازه یاد گرفتی برام تعریف کن.'],
  ['گربه‌دوست', 'عکس گربه‌ت رو نشونم بده. گربه‌ی همسایه هم قبوله.'],
  ['قهوه‌خور', 'بهم بگو قهوه‌ت رو چطوری می‌خوری تا بگم چه آدمی هستی.'],
  ['پرحرف', 'یه موضوع بهم بده و راحت بشین.'],
  ['کم‌حرف ولی پایه', 'تو شروع کن، من قول می‌دم جواب بلند بدم.'],
  ['بی‌برنامه', 'ازم بپرس آخرین سفر بی‌برنامه‌م به کجا رسید.'],
  ['همیشه دیر می‌رسم', 'ازم بپرس این بار بهونه‌م چی بود.'],
  ['خوش‌خنده', 'بی‌مزه‌ترین جوکت رو برام تعریف کن.'],
  ['مسیرگم‌کن', 'ازم بپرس آخرین بار کجا گم شدم.'],
];
/* The same twelve as the current form, so every one already has its sticker. Two openers each. */
export const WEEKENDS = [
  ['دوچرخه‌سواری', 'ازم بپرس با دوچرخه تا کجا رفتم و چطور برگشتم.', 'یه مسیر دوچرخه بهم پیشنهاد بده. پایه‌ی رفتنش هم هستم.'],
  ['کوه', 'ازم بپرس کدوم قله رو نصفه ول کردم.', 'ازم بپرس توی کوله‌م همیشه چی هست که به هیچ دردی نمی‌خوره.'],
  ['کافه‌گردی', 'یه کافه بهم معرفی کن که فکر می‌کنی نرفتم.', 'ازم بپرس توی کافه کدوم میز رو انتخاب می‌کنم و چرا.'],
  ['بازی رومیزی', 'بهم بگو کدوم بازی رفاقتت رو به هم زده.', 'ازم بپرس توی راز هیتلر چند بار لو رفتم.'],
  ['آشپزی', 'ازم بپرس کدوم غذا رو هنوز بلد نشدم.', 'سه تا چیزی که توی یخچالت هست رو بگو تا بگم چی بپزی.'],
  ['کتاب', 'بهم بگو کدوم کتاب رو نصفه ول کردی.', 'یه کتاب بگو که همه ازش تعریف می‌کنن و تو دوستش نداشتی.'],
  ['فیلم و سریال', 'یه فیلم بگو که فکر می‌کنی ندیدم.', 'بهم بگو کدوم سریال رو بیشتر از دو بار دیدی.'],
  ['ساز زدن', 'ازم بپرس چه سازی می‌زنم و همسایه‌ها چی می‌گن.', 'بهم بگو کدوم آهنگ رو باید دور هم بخونیم.'],
  ['عکاسی', 'ازم بپرس داستان آخرین عکسی که گرفتم چیه.', 'ازم بخواه یه عکس خوب ازت بگیرم.'],
  ['گیم', 'بهم بگو سر کدوم بازی تا صبح بیدار موندی.', 'ازم بپرس کدوم مرحله رو هیچ‌وقت رد نکردم.'],
  ['پیاده‌روی', 'ازم بپرس قشنگ‌ترین مسیر پیاده‌رویم کجاست.', 'بعد از دورهمی بگو بریم یه دور بزنیم.'],
  ['خواب عمیق', 'ازم بپرس رکورد خوابم چند ساعته.', 'ازم بپرس امروز چطوری بیدار شدم و رسیدم.'],
];
export const OWN_CHIP = x => `ازم بپرس داستان «${x}» چیه.`;             // for a chip they typed themselves
export const FILL = 'یه سؤال ازم بپرس که معمولاً از کسی نمی‌پرسی.';     // when there are fewer than three

/* [start, end, full example that stays visible under the field] */
export const HALVES = [
  ['این روزها گیر دادم به', '', 'نون خمیرترش. سه تا آجر پختم تا حالا.'],
  ['همه دوستش دارن و من نه:', '', 'ساحل. شنش تا یه هفته توی کفشمه.'],
  ['می‌تونم یادت بدم چطور', '', 'یه چمدون رو توی پنج دقیقه ببندی.'],
  ['دنبال یه هم‌پا می‌گردم برای', '', 'کنسرت‌هایی که هیچ‌کس اسمشون رو نشنیده.'],
  ['توی دورهمی منو کنار', 'پیدا می‌کنی.', 'ظرف چیپس'],
];

/** The finished sentences are lines of the "about me" text. Read back: [start, what was written, end], and the lines that are none of ours. */
export function readHalves(bio) {
  const done = [], rest = [];
  for (const line of String(bio || '').split('\n').map(s => s.trim()).filter(Boolean)) {
    const f = HALVES.find(([a, b]) => line.startsWith(a) && line.endsWith(b));
    f ? done.push([f[0], line.slice(f[0].length, f[1] ? -f[1].length : undefined).trim(), f[1]]) : rest.push(line);
  }
  return { done, rest };
}
export const writeHalves = (done, rest) => [...done.filter(d => d[1].trim()).map(([a, x, b]) => [a, x.trim(), b].filter(Boolean).join(' ')), ...rest].join('\n');

/** Three sentences: weekend things first, then words, then the general one. A sentence that is already on the wall goes to the back. */
export function suggest(weekend, words, onWall = []) {
  const used = new Set(onWall), all = [];
  const add = (list, k) => { const r = list.find(x => x[0] === k); all.push(r ? r.slice(1) : [OWN_CHIP(k)]); };
  weekend.forEach(k => add(WEEKENDS, k)); words.forEach(k => add(WORDS, k));
  const rows = [0, 1].flatMap(i => all.map(r => r[i]).filter(Boolean)); // one from every answer before a second one from any
  rows.push(FILL);
  return [...rows.filter(s => !used.has(s)), ...rows.filter(s => used.has(s))]; // show 3; «سه تای دیگه» moves on by 3
}
