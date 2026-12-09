// 术语识别离线回归：不连手机，直接拿「OCR 词表」跑 termsFromWords。
// 用法：node tools/term-regression.mjs
// 目的：像今天这种「Adagio 被当标题丢掉」的过滤器误杀，改完立刻能发现。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const appPath = path.join(here, '..', 'score-viewer', 'app.js');
const src = fs.readFileSync(appPath, 'utf8');
const a = src.indexOf('var TERMS = {');
const b = src.indexOf('/* 模糊结果的确认弹窗', a);
if (a < 0 || b < 0) throw new Error('找不到可切片的术语代码段');
const core = src.slice(a, b);

const factory = new Function(core + '\nreturn { termsFromWords: termsFromWords, TERMS: TERMS };');
const { termsFromWords } = factory();

const w = (t, x, y, ww, h) => ({ t, x, y, w: ww, h });
const zh = (hits) => hits.map((h) => h.zh);

// 青玉案第 1 页：页首同时有标题、作者署名、Adagio、8va
const page1 = [
  w('青玉案·元夕', 0.42, 0.055, 0.20, 0.038),  // 标题，大字号
  w('【宋】辛弃疾作词', 0.78, 0.06, 0.16, 0.013),
  w('李砚作曲', 0.80, 0.075, 0.10, 0.013),
  w('Adagio', 0.09, 0.085, 0.07, 0.014),        // 真记号，和标题同一带
  w('8va', 0.17, 0.130, 0.03, 0.012),
  w('东风', 0.20, 0.30, 0.03, 0.012),
  w('夜', 0.16, 0.30, 0.02, 0.012),
  w('放花千树', 0.40, 0.30, 0.07, 0.012),
];

const lyricLine = [
  w('In', 0.10, 0.30, 0.03, 0.012), w('te', 0.15, 0.30, 0.03, 0.012),
  w('ra', 0.20, 0.30, 0.03, 0.012), w('pi', 0.25, 0.30, 0.03, 0.012),
  w('to', 0.30, 0.30, 0.03, 0.012), w('al', 0.35, 0.30, 0.03, 0.012),
  w('suon', 0.40, 0.30, 0.05, 0.012), w('dolce', 0.70, 0.30, 0.05, 0.012),
];

const hyphenLine = [
  w('dol', 0.30, 0.70, 0.03, 0.012), w('-', 0.34, 0.70, 0.01, 0.012),
  w('ce', 0.36, 0.70, 0.03, 0.012), w('dolce', 0.39, 0.70, 0.05, 0.012),
];

const markPhrase = [
  w('cresc', 0.30, 0.60, 0.06, 0.014), w('a', 0.37, 0.60, 0.015, 0.014),
  w('poco', 0.40, 0.60, 0.035, 0.014), w('a', 0.44, 0.60, 0.015, 0.014),
  w('poco', 0.47, 0.60, 0.035, 0.014), w('col', 0.51, 0.60, 0.025, 0.014),
  w('canto', 0.54, 0.60, 0.04, 0.014),
];

const cases = [
  { name: '页首标题带里的 Adagio 必须保留', words: page1, must: ['柔板'], mustNot: [] },
  { name: '整行歌词不标', words: lyricLine, must: [], mustNot: ['柔美地'] },
  { name: '音节连字符行不标', words: hyphenLine, must: [], mustNot: ['柔美地'] },
  { name: '真实记号短语保留', words: markPhrase, must: ['一点一点地渐强'], mustNot: [] },
];

let failed = 0;
for (const c of cases) {
  const hits = termsFromWords(c.words);
  const got = zh(hits);
  const miss = c.must.filter((m) => !got.includes(m));
  const bad = c.mustNot.filter((m) => got.includes(m));
  const ok = !miss.length && !bad.length;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}`);
  console.log(`      得到: ${got.length ? got.join(' | ') : '(无)'}`);
  if (miss.length) console.log(`      缺少: ${miss.join(', ')}`);
  if (bad.length) console.log(`      误标: ${bad.join(', ')}`);
}
console.log(`\n${cases.length - failed}/${cases.length} 通过`);
process.exit(failed ? 1 : 0);
