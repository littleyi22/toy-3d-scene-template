# 玩具風 3D 場景範本

由 [奕鈞老師](https://ijun-ai.com/) 製作 | [ijun-ai.com](https://ijun-ai.com/)

人物、房子、樹、地面和配樂都準備好了，挑一挑、擺一擺，就能搭出自己的玩具風 3D 場景。不會寫程式也可以做。

![用這個範本搭出來的八個場景](docs/cover.webp)

- [打開場景製作器](https://littleyi22.github.io/toy-3d-scene-template/editor/)
- [看所有素材](https://littleyi22.github.io/toy-3d-scene-template/gallery.html)
- [看一個完成的場景](https://littleyi22.github.io/toy-3d-scene-template/)

## 三種做法

### 1. 用製作器，不寫程式

1. 打開[場景製作器](https://littleyi22.github.io/toy-3d-scene-template/editor/)，挑一個範例來改，或從空白開始。
2. 點素材就會加進畫面，拖曳可以換位置。人物可以換動作、寫名牌和對話。
3. 按「分享」，把連結傳給別人，或下載成網頁檔。

### 2. 做成自己的網站

1. 在這個 Repo 按「Use this template」→「Create a new repository」，建立自己的 Repo。
2. 在製作器做好場景，按「分享」→「下載存檔」。把檔名改成 `scene.json`，上傳到你的 Repo，取代原本的檔案。
3. 到「Settings」→「Pages」，「Source」選「Deploy from a branch」，「Branch」選「main」，按「Save」。
4. 等一兩分鐘，網址就是 `https://你的帳號.github.io/你的Repo名稱/`。

你的 Repo 裡也有一份製作器，網址後面加 `editor/` 就能打開。

### 3. 請 AI 助手做

用 Claude Code、Codex 或 Antigravity 打開你的 Repo，直接告訴它：

> 請讀 AGENTS.md，幫我做〈愛蓮說〉的場景。周敦頤站在荷花池邊，旁邊有涼亭和柳樹，朋友問他為什麼喜歡蓮花。

AI 助手會寫好 `scene.json`、檢查，再看過畫面。

沒有這些工具也沒關係。在製作器按「請 AI 幫忙」，把提示詞貼給 ChatGPT、Gemini 或 Claude，再把回答貼回來，場景就會擺好。

## 有哪些素材

| 種類 | 內容 |
|---|---|
| 人物和車馬 | 10 個。張釋之、漢文帝、司馬遷和縣人有走路、說話、行禮、坐下等動作 |
| 道具和建築 | 71 件，分成建築、街道、書房、公堂、部落、自然、田園 |
| 地面 | 石板地、木地板、黃土地、草地、鄉間小路、水岸 |
| 遠景 | 遠山、民宅街景、官署庭院、皇宮庭院、長安城、室內、只有天空 |
| 光線 | 晴天、柔和、夕陽、夜晚。夜晚的燈籠、蠟燭和營火會發光 |
| 配樂 | 8 首 |
| 範例場景 | 渭橋驚馬、天子與廷尉、長安市集、太史公書房、桃花源、歸園田居、鴻門宴、承天寺夜遊 |

人物可以改名字，例如用司馬遷當老師，用縣人當漁夫。

## 放進自己的網頁

最簡單的方法是嵌入，把 `src` 換成你的分享連結：

```html
<iframe src="https://littleyi22.github.io/toy-3d-scene-template/?scene=examples/peach.json" width="100%" height="480" style="border:0" allowfullscreen></iframe>
```

也可以用程式放進網頁裡的某個區塊：

```html
<div id="scene" style="height:480px"></div>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
<script type="module">
  import { play } from 'https://cdn.jsdelivr.net/gh/littleyi22/toy-3d-scene-template@1.0.0/kit/player.js';
  const base = 'https://cdn.jsdelivr.net/gh/littleyi22/toy-3d-scene-template@1.0.0/';
  const scene = await (await fetch(base + 'examples/peach.json')).json();
  play(document.getElementById('scene'), { base, scene });
</script>
```

網址裡的 `1.0.0` 是版本。這裡以後更新，也不會影響你已經做好的網頁。

## 捏新的道具

清單裡沒有的東西，可以用程式捏一個。`my-props.js` 裡有一塊木牌當範例，照著寫就會出現在製作器的「自己捏的」分類。`kit/toy-props.js` 有 17 個例子，從桃花樹、水井到涼亭都有。

也可以請 AI 助手捏：

> 請讀 AGENTS.md，在 my-props.js 捏一個石磨，放到場景右邊。

## 在自己的電腦上看

瀏覽器不能直接讀電腦裡的 3D 檔，所以要先開一個小伺服器。裝好 [Node.js](https://nodejs.org/) 後，在這個資料夾執行：

```bash
node tools/serve.mjs
```

再打開 <http://localhost:8000>。Three.js 從網路載入，所以要連上網路。

另外兩個工具：

```bash
node tools/check-scene.mjs
```

檢查 `scene.json` 有沒有寫錯，東西有沒有卡在一起。

```bash
node tools/screenshot.mjs scene.json preview.png
```

拍一張場景的畫面，需要 Node 22 以上和 Chrome。

## 檔案

| 檔案 | 用途 |
|---|---|
| `scene.json` | 你的場景。平常只改這個檔案 |
| `index.html` | 播放場景的網頁 |
| `editor/` | 場景製作器 |
| `gallery.html` | 素材預覽，可以轉動模型、看動作、聽配樂 |
| `examples/` | 八個範例場景 |
| `my-props.js` | 自己捏的道具 |
| `kit/` | 場景程式：地面、遠景、光線、人物走動、對話框 |
| `models/`、`images/`、`music/`、`thumbs/` | 模型、圖片、配樂和縮圖 |
| `assets.json` | 每件素材的代號、尺寸和動作 |
| `AGENTS.md` | 給 AI 助手的指南，也是 `scene.json` 的完整說明 |
| `docs/` | 地面、水岸、圓木橋、環景圖的做法 |

## 常見問題

**可以放自己的模型嗎？**
可以。把 GLB 檔放進 Repo，在 `scene.json` 寫 `{ "file": "models/mine/dog.glb", "x": 1, "z": 0 }`。檔案不能用 Draco 壓縮。

**場景存在哪裡？**
分享連結把整個場景寫在網址裡，沒有上傳到任何地方，所以連結會很長。改過場景以後，要重新複製一次連結。

**手機可以用嗎？**
可以。製作器和播放頁都有手機版。

**畫面跑得慢怎麼辦？**
程式會自動調低畫質。如果還是慢，減少場景裡的東西，或改用面數少的樹（`tree_round`）。

## 授權

模型、圖片、配樂和程式碼採用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hant)（姓名標示－非商業性－相同方式分享）。

- 可以自由使用、修改和轉傳，也可以用在教學。
- 要標示出處。可以這樣寫：`素材：奕鈞老師「玩具風 3D 素材」，CC BY-NC-SA 4.0`。播放頁左下角已經有標示，請保留。
- 不能用來營利。
- 改過的作品如果要公開，要用同樣的條款分享。

有兩個部分照原本的條款：四位人物的多數動作來自 Quaternius（CC0），預覽頁的標題字型是 jf open 粉圓（SIL OFL 1.1）。每一項的來源見 [CREDITS.md](CREDITS.md)。
