// 저장소 맨 위의 웹사이트를 앱에 넣을 www 폴더로 복사합니다.  실행: npm run www
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const d of ['css', 'js']) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = html.replace('<html lang="ko">', '<html lang="ko" class="in-app">');
if (app === html) throw new Error('index.html 의 <html lang="ko"> 를 찾지 못했습니다');
fs.writeFileSync(path.join(out, 'index.html'), app);
