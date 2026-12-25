// node madang.mjs — 이 게임들을 블록 마당(game/blockmadang/roblox)으로 복사한다. 고친 뒤 다시 실행하면 된다.
// 달라지는 것 두 가지: 계정을 잇는 account.js를 먼저 부르고, 옛 파일과 섞이지 않게 js·css 주소에 ?v=를 붙인다.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FROM = dirname(fileURLToPath(import.meta.url)), TO = join(FROM, '../../blockmadang/roblox'), KEEP = ['account.js', 'test.mjs'];
if (!existsSync(join(TO, 'account.js'))) throw new Error('블록 마당 폴더를 찾지 못했어요: ' + TO);
const files = readdirSync(FROM, { recursive: true }).map(String).filter((f) => !f.startsWith('.git') && /\.(js|css|html)$/.test(f)).sort();
const hash = createHash('sha256'); for (const f of [...files.map((f) => join(FROM, f)), ...['account.js', '../api.js', '../config.js'].map((f) => join(TO, f))]) hash.update(readFileSync(f));
const v = '?v=' + hash.digest('hex').slice(0, 8);
for (const f of readdirSync(TO)) if (!KEEP.includes(f)) rmSync(join(TO, f), { recursive: true }); // 전에 복사한 것만 있는 폴더
for (const f of files) {
  mkdirSync(dirname(join(TO, f)), { recursive: true });
  let t = readFileSync(join(FROM, f), 'utf8');
  if (f.endsWith('.js')) t = t.replace(/((?:from|import)\s*\(?')(\.[^']+\.js)'/g, `$1$2${v}'`);
  if (f.endsWith('.html')) {
    const up = '../'.repeat(f.split('/').length), main = '<script type="module" src="main.js"></script>';
    if (!t.includes(main)) throw new Error(f + '에 main.js가 없어요');
    t = t.replace(/href="([^":]+\.css)"/g, `href="$1${v}"`).replace(main, ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', `${up}config.js${v}`, `${up}api.js${v}`, `${up}roblox/account.js${v}`].map((s) => `<script src="${s}"></script>`).join('\n') + `\n<script>Roblox.boot('main.js${v}', '${up}');</script>`);
  }
  writeFileSync(join(TO, f), t);
}
console.log(`${files.length}개 파일을 복사했어요 ${v}`);
