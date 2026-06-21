# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: indexview.spec.js >> IndexView 功能测试 >> 登录后首屏、桌面和移动端布局可用
- Location: 2606Test\IndexViewTest\e2e\indexview.spec.js:84:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('#si')
Expected: visible
Timeout: 8000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 8000ms
  - waiting for locator('#si')

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - generic [ref=e3] [cursor=pointer]:
      - text: ZrhAi
      - emphasis [ref=e4]: Prompts
    - generic [ref=e5]:
      - button "首页" [ref=e6] [cursor=pointer]
      - button "视图 ▼" [ref=e8] [cursor=pointer]
      - button "媒体 ▼" [ref=e10] [cursor=pointer]
      - button "管理" [ref=e11] [cursor=pointer]
      - button "AiApi ▼" [ref=e13] [cursor=pointer]
      - button "工具 ▼" [ref=e15] [cursor=pointer]
      - button "内容 ▼" [ref=e17] [cursor=pointer]
      - button "日程 ▼" [ref=e19] [cursor=pointer]
      - button "zrh ▼" [ref=e21] [cursor=pointer]
    - generic [ref=e22]:
      - button "过滤 ▼" [ref=e24] [cursor=pointer]
      - button "序号倒序 ▾" [ref=e26] [cursor=pointer]:
        - generic [ref=e27]: 序号倒序
        - text: ▾
      - generic [ref=e28]:
        - button "大" [ref=e29] [cursor=pointer]
        - button "中" [ref=e30] [cursor=pointer]
        - button "小" [ref=e31] [cursor=pointer]
        - button "密" [ref=e32] [cursor=pointer]
        - button "超密" [ref=e33] [cursor=pointer]
      - button "🌙" [ref=e34] [cursor=pointer]
      - generic [ref=e35]:
        - textbox "搜索提示词..." [ref=e36]
        - generic: 🔍
  - generic [ref=e37]:
    - generic [ref=e39]:
      - button "全部" [ref=e40] [cursor=pointer]
      - button "30日更新" [ref=e41] [cursor=pointer]
      - button "今日上新" [ref=e42] [cursor=pointer]
      - button "今日编辑" [ref=e43] [cursor=pointer]
      - button "本周更新" [ref=e44] [cursor=pointer]
      - button "本周编辑" [ref=e45] [cursor=pointer]
      - button "本月更新" [ref=e46] [cursor=pointer]
      - button "e2e-temp" [ref=e48] [cursor=pointer]
    - button "展开 ▼" [ref=e49] [cursor=pointer]
  - main [ref=e50]:
    - generic [ref=e51]:
      - generic [ref=e52] [cursor=pointer]:
        - generic [ref=e53]: "1294"
        - generic [ref=e54]:
          - img "__index_e2e_1781285097866__"
          - generic [ref=e56]: View Details
        - generic [ref=e57]:
          - generic [ref=e58]:
            - generic [ref=e59]: __index_e2e_1781285097866__
            - generic [ref=e60]: 1分钟前
          - generic [ref=e62]: e2e-temp
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e63] [cursor=pointer]:
        - generic [ref=e64]: "1289"
        - generic [ref=e65]:
          - img "海报汉堡王"
          - generic [ref=e67]: View Details
        - generic [ref=e69]:
          - generic [ref=e70]: 海报汉堡王
          - generic [ref=e71]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e72] [cursor=pointer]:
        - generic [ref=e73]: "1284"
        - generic [ref=e74]:
          - img "高保真2D动漫3D海报"
          - generic [ref=e76]: View Details
        - generic [ref=e78]:
          - generic [ref=e79]: 高保真2D动漫3D海报
          - generic [ref=e80]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e81] [cursor=pointer]:
        - generic [ref=e82]: "1279"
        - generic [ref=e83]:
          - img "英雄联盟风格角色王座海报，金克丝"
          - generic [ref=e85]: View Details
        - generic [ref=e87]:
          - generic [ref=e88]: 英雄联盟风格角色王座海报，金克丝
          - generic [ref=e89]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e90] [cursor=pointer]:
        - generic [ref=e91]: "1274"
        - generic [ref=e92]:
          - img "电影女性肖像"
          - generic [ref=e94]: View Details
        - generic [ref=e96]:
          - generic [ref=e97]: 电影女性肖像
          - generic [ref=e98]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e99] [cursor=pointer]:
        - generic [ref=e100]: "1269"
        - generic [ref=e101]:
          - img "电影风格海报"
          - generic [ref=e103]: View Details
        - generic [ref=e105]:
          - generic [ref=e106]: 电影风格海报
          - generic [ref=e107]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e108] [cursor=pointer]:
        - generic [ref=e109]: "1264"
        - generic [ref=e110]:
          - img "3D宫格"
          - generic [ref=e112]: View Details
        - generic [ref=e114]:
          - generic [ref=e115]: 3D宫格
          - generic [ref=e116]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e117] [cursor=pointer]:
        - generic [ref=e118]: "1259"
        - generic [ref=e119]:
          - img "9：16的动漫角色战斗侧脸海"
          - generic [ref=e121]: View Details
        - generic [ref=e123]:
          - generic [ref=e124]: 9：16的动漫角色战斗侧脸海
          - generic [ref=e125]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
    - generic [ref=e126]:
      - generic [ref=e127] [cursor=pointer]:
        - generic [ref=e128]: "1293"
        - generic [ref=e129]:
          - img "__index_e2e_1781284880141__"
          - generic [ref=e131]: View Details
        - generic [ref=e132]:
          - generic [ref=e133]:
            - generic [ref=e134]: __index_e2e_1781284880141__
            - generic [ref=e135]: 5分钟前
          - generic [ref=e137]: e2e-temp
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e138] [cursor=pointer]:
        - generic [ref=e139]: "1288"
        - generic [ref=e140]:
          - img "KFC海报"
          - generic [ref=e142]: View Details
        - generic [ref=e144]:
          - generic [ref=e145]: KFC海报
          - generic [ref=e146]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e147] [cursor=pointer]:
        - generic [ref=e148]: "1283"
        - generic [ref=e149]:
          - img "旅游背景"
          - generic [ref=e151]: View Details
        - generic [ref=e153]:
          - generic [ref=e154]: 旅游背景
          - generic [ref=e155]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e156] [cursor=pointer]:
        - generic [ref=e157]: "1278"
        - generic [ref=e158]:
          - img "赛博朋克漫画角色海报"
          - generic [ref=e160]: View Details
        - generic [ref=e162]:
          - generic [ref=e163]: 赛博朋克漫画角色海报
          - generic [ref=e164]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e165] [cursor=pointer]:
        - generic [ref=e166]: "1273"
        - generic [ref=e167]:
          - img "海边海滩美女"
          - generic [ref=e169]: View Details
        - generic [ref=e171]:
          - generic [ref=e172]: 海边海滩美女
          - generic [ref=e173]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e174] [cursor=pointer]:
        - generic [ref=e175]: "1268"
        - generic [ref=e176]:
          - img "球衣美女"
          - generic [ref=e178]: View Details
        - generic [ref=e180]:
          - generic [ref=e181]: 球衣美女
          - generic [ref=e182]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e183] [cursor=pointer]:
        - generic [ref=e184]: "1263"
        - generic [ref=e185]:
          - img "英雄联盟风格角色合集海报"
          - generic [ref=e187]: View Details
        - generic [ref=e189]:
          - generic [ref=e190]: 英雄联盟风格角色合集海报
          - generic [ref=e191]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e192] [cursor=pointer]:
        - generic [ref=e193]: "1258"
        - generic [ref=e194]:
          - img "3x3的九格肖像照片"
          - generic [ref=e196]: View Details
        - generic [ref=e198]:
          - generic [ref=e199]: 3x3的九格肖像照片
          - generic [ref=e200]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
    - generic [ref=e201]:
      - generic [ref=e202] [cursor=pointer]:
        - generic [ref=e203]: "1292"
        - generic [ref=e204]:
          - img "海报牛肉串"
          - generic [ref=e206]: View Details
        - generic [ref=e208]:
          - generic [ref=e209]: 海报牛肉串
          - generic [ref=e210]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e211] [cursor=pointer]:
        - generic [ref=e212]: "1287"
        - generic [ref=e213]:
          - img "益禾堂海报"
          - generic [ref=e215]: View Details
        - generic [ref=e217]:
          - generic [ref=e218]: 益禾堂海报
          - generic [ref=e219]: 1周前
        - generic [ref=e220]:
          - button "📋" [ref=e221]
          - button "🔍" [ref=e222]
      - generic [ref=e223] [cursor=pointer]:
        - generic [ref=e224]: "1282"
        - generic [ref=e225]:
          - img "苹果相册9宫格"
          - generic [ref=e227]: View Details
        - generic [ref=e229]:
          - generic [ref=e230]: 苹果相册9宫格
          - generic [ref=e231]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e232] [cursor=pointer]:
        - generic [ref=e233]: "1277"
        - generic [ref=e234]:
          - img "逼真的特写镜头"
          - generic [ref=e236]: View Details
        - generic [ref=e238]:
          - generic [ref=e239]: 逼真的特写镜头
          - generic [ref=e240]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e241] [cursor=pointer]:
        - generic [ref=e242]: "1272"
        - generic [ref=e243]:
          - img "联盟阿里海报"
          - generic [ref=e245]: View Details
        - generic [ref=e247]:
          - generic [ref=e248]: 联盟阿里海报
          - generic [ref=e249]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e250] [cursor=pointer]:
        - generic [ref=e251]: "1267"
        - generic [ref=e252]:
          - img "英伟达科技美女OOTD"
          - generic [ref=e254]: View Details
        - generic [ref=e256]:
          - generic [ref=e257]: 英伟达科技美女OOTD
          - generic [ref=e258]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e259] [cursor=pointer]:
        - generic [ref=e260]: "1262"
        - generic [ref=e261]:
          - img "竖版时尚杂志封面构图"
          - generic [ref=e263]: View Details
        - generic [ref=e265]:
          - generic [ref=e266]: 竖版时尚杂志封面构图
          - generic [ref=e267]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e268] [cursor=pointer]:
        - generic [ref=e269]: "1257"
        - generic [ref=e270]:
          - img "黑白照4段"
          - generic [ref=e272]: View Details
        - generic [ref=e274]:
          - generic [ref=e275]: 黑白照4段
          - generic [ref=e276]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
    - generic [ref=e277]:
      - generic [ref=e278] [cursor=pointer]:
        - generic [ref=e279]: "1291"
        - generic [ref=e280]:
          - img "海报小米Su7"
          - generic [ref=e282]: View Details
        - generic [ref=e284]:
          - generic [ref=e285]: 海报小米Su7
          - generic [ref=e286]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e287] [cursor=pointer]:
        - generic [ref=e288]: "1286"
        - generic [ref=e289]:
          - img "蜜雪冰城海报"
          - generic [ref=e291]: View Details
        - generic [ref=e293]:
          - generic [ref=e294]: 蜜雪冰城海报
          - generic [ref=e295]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e296] [cursor=pointer]:
        - generic [ref=e297]: "1281"
        - generic [ref=e298]:
          - img "英雄联盟风格角色王座海报，萨勒芬妮"
          - generic [ref=e300]: View Details
        - generic [ref=e302]:
          - generic [ref=e303]: 英雄联盟风格角色王座海报，萨勒芬妮
          - generic [ref=e304]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e305] [cursor=pointer]:
        - generic [ref=e306]: "1276"
        - generic [ref=e307]:
          - img "电影感人像写真"
          - generic [ref=e309]: View Details
        - generic [ref=e311]:
          - generic [ref=e312]: 电影感人像写真
          - generic [ref=e313]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e314] [cursor=pointer]:
        - generic [ref=e315]: "1271"
        - generic [ref=e316]:
          - img "故障风格海报"
          - generic [ref=e318]: View Details
        - generic [ref=e320]:
          - generic [ref=e321]: 故障风格海报
          - generic [ref=e322]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e323] [cursor=pointer]:
        - generic [ref=e324]: "1266"
        - generic [ref=e325]:
          - img "室内静态美女"
          - generic [ref=e327]: View Details
        - generic [ref=e329]:
          - generic [ref=e330]: 室内静态美女
          - generic [ref=e331]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e332] [cursor=pointer]:
        - generic [ref=e333]: "1261"
        - generic [ref=e334]:
          - img "甜辣辣妹装/辣妹穿搭”"
          - generic [ref=e336]: View Details
        - generic [ref=e338]:
          - generic [ref=e339]: 甜辣辣妹装/辣妹穿搭”
          - generic [ref=e340]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e341] [cursor=pointer]:
        - generic [ref=e342]: "1256"
        - generic [ref=e343]:
          - img "宫崎骏风格"
          - generic [ref=e345]: View Details
        - generic [ref=e347]:
          - generic [ref=e348]: 宫崎骏风格
          - generic [ref=e349]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
    - generic [ref=e350]:
      - generic [ref=e351] [cursor=pointer]:
        - generic [ref=e352]: "1290"
        - generic [ref=e353]:
          - img "海报小米飞机"
          - generic [ref=e355]: View Details
        - generic [ref=e357]:
          - generic [ref=e358]: 海报小米飞机
          - generic [ref=e359]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e360] [cursor=pointer]:
        - generic [ref=e361]: "1285"
        - generic [ref=e362]:
          - img "3D CG写实风格"
          - generic [ref=e364]: View Details
        - generic [ref=e366]:
          - generic [ref=e367]: 3D CG写实风格
          - generic [ref=e368]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e369] [cursor=pointer]:
        - generic [ref=e370]: "1280"
        - generic [ref=e371]:
          - img "英雄联盟风格角色王座海报，阿狸"
          - generic [ref=e373]: View Details
        - generic [ref=e375]:
          - generic [ref=e376]: 英雄联盟风格角色王座海报，阿狸
          - generic [ref=e377]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e378] [cursor=pointer]:
        - generic [ref=e379]: "1275"
        - generic [ref=e380]:
          - img "中国书法海报"
          - generic [ref=e382]: View Details
        - generic [ref=e384]:
          - generic [ref=e385]: 中国书法海报
          - generic [ref=e386]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e387] [cursor=pointer]:
        - generic [ref=e388]: "1270"
        - generic [ref=e389]:
          - img "宴会美女"
          - generic [ref=e391]: View Details
        - generic [ref=e393]:
          - generic [ref=e394]: 宴会美女
          - generic [ref=e395]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e396] [cursor=pointer]:
        - generic [ref=e397]: "1265"
        - generic [ref=e398]:
          - img "地铁人像美女"
          - generic [ref=e400]: View Details
        - generic [ref=e402]:
          - generic [ref=e403]: 地铁人像美女
          - generic [ref=e404]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e405] [cursor=pointer]:
        - generic [ref=e406]: "1260"
        - generic [ref=e407]:
          - img "高质感 3D 半写实风格"
          - generic [ref=e409]: View Details
        - generic [ref=e411]:
          - generic [ref=e412]: 高质感 3D 半写实风格
          - generic [ref=e413]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
      - generic [ref=e414] [cursor=pointer]:
        - generic [ref=e415]: "1255"
        - generic [ref=e416]:
          - img "浏览器通知知识卡"
          - generic [ref=e418]: View Details
        - generic [ref=e420]:
          - generic [ref=e421]: 浏览器通知知识卡
          - generic [ref=e422]: 1周前
        - generic:
          - button "📋"
          - button "🔍"
  - generic [ref=e423]:
    - generic [ref=e424]: 共 105 条
    - button "‹ 上一页" [disabled] [ref=e425]
    - button "1" [ref=e426] [cursor=pointer]
    - button "2" [ref=e427] [cursor=pointer]
    - button "3" [ref=e428] [cursor=pointer]
    - button "下一页 ›" [ref=e429] [cursor=pointer]
    - generic [ref=e430]:
      - spinbutton [ref=e431]: "1"
      - button "GO" [ref=e432] [cursor=pointer]
  - button "↑"
  - contentinfo [ref=e433]:
    - generic [ref=e434]:
      - generic [ref=e435]:
        - heading "ZrhAiprompt" [level=3] [ref=e436]:
          - emphasis [ref=e437]: Zr
          - text: hAiprompt
        - paragraph [ref=e438]: AI 提示词库，AI 绘画提示词，视频提示词，文本提示词
        - paragraph [ref=e439]: 欢迎来到 ZrhAiprompt，您获取最佳免费 AI 绘画提示词的终极来源。
        - button "编辑页脚" [ref=e440] [cursor=pointer]
      - generic [ref=e441]:
        - heading "全能Ai大模型推荐" [level=4] [ref=e442]
        - link "Midjourney" [ref=e443] [cursor=pointer]:
          - /url: https://zrh.lk888.ai/
        - link "🍌香蕉pro" [ref=e444] [cursor=pointer]:
          - /url: https://zrh.lk888.ai/
        - link "🍌香蕉2" [ref=e445] [cursor=pointer]:
          - /url: https://zrh.lk888.ai/
        - link "Gpt-img2" [ref=e446] [cursor=pointer]:
          - /url: https://zrh.lk888.ai/
      - generic [ref=e447]:
        - heading "语言大模型推荐" [level=4] [ref=e448]
        - link "Gpt" [ref=e449] [cursor=pointer]:
          - /url: https://zrh.lk888.ai/
        - link "Claude" [ref=e450] [cursor=pointer]:
          - /url: https://zrh.lk888.ai/
        - link "Gemini" [ref=e451] [cursor=pointer]:
          - /url: https://zrh.lk888.ai/
        - link "国产模型" [ref=e452] [cursor=pointer]:
          - /url: https://zrh.lk888.ai/
```

# Test source

```ts
  1   | const fs = require('fs');
  2   | const path = require('path');
  3   | const { test, expect } = require('@playwright/test');
  4   | 
  5   | const TEST_ROOT = path.resolve(__dirname, '..');
  6   | const EVIDENCE_DIR = path.join(TEST_ROOT, 'reports', 'e2e-evidence');
  7   | 
  8   | const accounts = {
  9   |   user: {
  10  |     username: process.env.INDEX_TEST_USER || 'zrh006',
  11  |     password: process.env.INDEX_TEST_PASSWORD || '123456'
  12  |   },
  13  |   admin: {
  14  |     username: process.env.INDEX_TEST_ADMIN_USER || 'zrh',
  15  |     password: process.env.INDEX_TEST_ADMIN_PASSWORD || 'zrh001'
  16  |   }
  17  | };
  18  | 
  19  | function ensureEvidenceDir() {
  20  |   fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
  21  | }
  22  | 
  23  | function safeName(name) {
  24  |   return name.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
  25  | }
  26  | 
  27  | async function saveEvidence(page, name) {
  28  |   ensureEvidenceDir();
  29  |   await page.screenshot({
  30  |     path: path.join(EVIDENCE_DIR, `${safeName(name)}.png`),
  31  |     fullPage: true
  32  |   });
  33  | }
  34  | 
  35  | async function loginAndOpenIndex(page, role = 'admin') {
  36  |   const account = accounts[role];
  37  |   await page.goto('/login.html', { waitUntil: 'domcontentloaded' });
  38  |   await page.locator('#loginUsername').fill(account.username);
  39  |   await page.locator('#loginPassword').fill(account.password);
  40  |   await Promise.all([
  41  |     page.waitForURL(/(?:index|IndexView)\.html/, { timeout: 15000 }).catch(() => null),
  42  |     page.locator('#loginForm button[type="submit"]').click()
  43  |   ]);
  44  |   await page.goto('/IndexView.html', { waitUntil: 'commit' });
  45  |   await waitForCards(page);
  46  | }
  47  | 
  48  | async function waitForCards(page) {
> 49  |   await expect(page.locator('#si')).toBeVisible();
      |                                     ^ Error: expect(locator).toBeVisible() failed
  50  |   await expect(page.locator('.cd').first()).toBeVisible({ timeout: 15000 });
  51  |   await page.waitForFunction(() => document.querySelectorAll('.cd').length > 0);
  52  | }
  53  | 
  54  | async function measureHorizontalOverflow(page) {
  55  |   return page.evaluate(() => ({
  56  |     innerWidth: window.innerWidth,
  57  |     scrollWidth: document.documentElement.scrollWidth,
  58  |     bodyScrollWidth: document.body.scrollWidth,
  59  |     overflow: document.documentElement.scrollWidth > window.innerWidth + 1 || document.body.scrollWidth > window.innerWidth + 1
  60  |   }));
  61  | }
  62  | 
  63  | async function cleanupPrompt(page, index) {
  64  |   if (!index) return;
  65  |   await page.evaluate(async (promptIndex) => {
  66  |     const token = localStorage.getItem('auth_token') || '';
  67  |     const headers = {
  68  |       Authorization: `Bearer ${token}`,
  69  |       'Content-Type': 'application/json'
  70  |     };
  71  |     await fetch('/api/recycle-bin/prompts', {
  72  |       method: 'POST',
  73  |       headers,
  74  |       body: JSON.stringify({ indexes: [promptIndex] })
  75  |     }).catch(() => null);
  76  |     await fetch(`/api/recycle-bin/prompts/${promptIndex}`, {
  77  |       method: 'DELETE',
  78  |       headers
  79  |     }).catch(() => null);
  80  |   }, index);
  81  | }
  82  | 
  83  | test.describe('IndexView 功能测试', () => {
  84  |   test('登录后首屏、桌面和移动端布局可用', async ({ page }) => {
  85  |     const consoleErrors = [];
  86  |     page.on('console', (msg) => {
  87  |       if (msg.type() === 'error') consoleErrors.push(msg.text());
  88  |     });
  89  | 
  90  |     await loginAndOpenIndex(page, 'admin');
  91  |     await expect(page.locator('#wf .wf-col')).not.toHaveCount(0);
  92  |     await expect(page.locator('#pg')).toBeVisible();
  93  |     await saveEvidence(page, '01-indexview-smoke-desktop');
  94  | 
  95  |     const desktop = await measureHorizontalOverflow(page);
  96  |     expect(desktop.overflow, JSON.stringify(desktop)).toBe(false);
  97  | 
  98  |     await page.setViewportSize({ width: 390, height: 844 });
  99  |     await page.waitForTimeout(400);
  100 |     const mobile = await measureHorizontalOverflow(page);
  101 |     expect(mobile.overflow, JSON.stringify(mobile)).toBe(false);
  102 |     await saveEvidence(page, '02-indexview-smoke-mobile');
  103 | 
  104 |     expect(consoleErrors).toEqual([]);
  105 |   });
  106 | 
  107 |   test('搜索关键词会刷新卡片列表', async ({ page }) => {
  108 |     await loginAndOpenIndex(page, 'admin');
  109 |     await page.locator('#si').fill('KFC');
  110 |     await page.waitForTimeout(900);
  111 | 
  112 |     const cardCount = await page.locator('.cd').count();
  113 |     expect(cardCount).toBeGreaterThan(0);
  114 |     await expect(page.locator('.cd').first()).toContainText(/KFC/i);
  115 |     await saveEvidence(page, '03-search-kfc');
  116 |   });
  117 | 
  118 |   test('标签筛选和视图切换可用', async ({ page }) => {
  119 |     await loginAndOpenIndex(page, 'admin');
  120 | 
  121 |     const selectedTag = await page.evaluate(() => {
  122 |       const buttons = Array.from(document.querySelectorAll('#tb .tbn'));
  123 |       const candidate = buttons.find((btn) => btn.textContent.trim() && !btn.classList.contains('a'));
  124 |       if (!candidate) return '';
  125 |       candidate.click();
  126 |       return candidate.textContent.trim();
  127 |     });
  128 |     expect(selectedTag).not.toBe('');
  129 |     await page.waitForTimeout(900);
  130 |     await expect(page.locator('#tb .tbn.a')).toContainText(selectedTag);
  131 |     await expect(page.locator('#wf')).toBeVisible();
  132 | 
  133 |     await page.locator('.view-btn[data-v="3"]').click();
  134 |     await expect(page.locator('#wf')).toHaveClass(/v3/);
  135 |     await saveEvidence(page, '04-tag-filter-and-view-mode');
  136 |   });
  137 | 
  138 |   test('卡片详情弹窗可以打开和关闭', async ({ page }) => {
  139 |     await loginAndOpenIndex(page, 'admin');
  140 |     await page.locator('.cd').first().click();
  141 | 
  142 |     await expect(page.locator('#mo')).toHaveClass(/open/);
  143 |     await expect(page.locator('#mContent')).toBeVisible();
  144 |     await saveEvidence(page, '05-detail-modal');
  145 | 
  146 |     await page.keyboard.press('Escape');
  147 |     await expect(page.locator('#mo')).not.toHaveClass(/open/);
  148 |   });
  149 | 
```