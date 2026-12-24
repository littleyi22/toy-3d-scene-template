# 給 AI 助手的指南

這個 Repo 用現成的玩具風素材搭 3D 場景。使用者說想要什麼場景，你負責寫 `scene.json`、檢查，再看過畫面。

請用使用者的語言回答。使用者可能不會寫程式，說明時用平常的話，不要貼大段程式碼。

## 先記住

- 一般的場景只改 `scene.json`。`kit/`、`editor/`、`models/`、`assets.json` 不用動。
- 素材清單裡沒有的東西，先找外形接近的代替。真的沒有，才在 `my-props.js` 捏一個。
- 寫完一定要執行檢查，也要看過畫面，再告訴使用者完成了。
- 引用古文或課文要逐字正確，不確定就查證，或改用白話。人物說的話要符合原文的意思，也要是那個人說的。
- 課本的注釋、翻譯，還有仍在著作權保護期的文章，不要整段放進公開的場景。
- 保留畫面左下角的素材出處。素材採用 CC BY-NC-SA 4.0：不能營利，改作要用同樣的條款分享。

## 步驟

1. 讀 `examples/` 裡和需求最接近的一個，看它怎麼擺。
2. 想好五件事：在哪裡（地面、遠景）、什麼時候（光線）、誰在場、誰說什麼話、畫面的重點放在哪裡。
3. 寫 `scene.json`。
4. 執行 `node tools/check-scene.mjs`，把列出來的問題修好。
5. 執行 `node tools/screenshot.mjs scene.json preview.png`，打開圖片看。沒辦法截圖時，執行 `node tools/serve.mjs`，請使用者打開 <http://localhost:8000>。
6. 看圖時檢查這幾件事，有問題就回到第 3 步：
   - 主角有沒有被擋住，大小看不看得清楚。
   - 名牌和對話有沒有擠在一起。
   - 有沒有東西陷進別的東西裡，或浮在半空中。
   - 後面和兩側會不會太空，前面會不會太擠。
7. 告訴使用者做了什麼、怎麼看。要放上網，照 `README.md` 的「做成自己的網站」。

## scene.json

```json
{
 "title": "桃花源",
 "text": "給觀眾看的說明或原文，可以用 \n 換行",
 "ground": "river",
 "backdrop": "hills",
 "light": "day",
 "music": "forest",
 "bubbles": "always",
 "camera": { "from": [2.5, 2.8, 9], "to": [0, 1.2, -1] },
 "items": [
  { "id": "villager", "x": -1, "z": 3, "turn": 160, "action": "talk", "name": "漁人", "say": "這裡怎麼有一大片桃花林？", "mood": "shock" },
  { "id": "peach_tree", "x": 3, "z": -5, "size": 1.2 }
 ]
}
```

| 欄位 | 說明 |
|---|---|
| `title` | 場景名稱，40 字以內 |
| `text` | 說明或原文，300 字以內 |
| `ground` | `stone` 石板地、`wood` 木地板、`earth` 黃土地、`grass` 草地、`road` 鄉間小路、`river` 水岸 |
| `backdrop` | `hills` 遠山、`town` 民宅街景、`court` 官署庭院、`palace` 皇宮庭院、`city` 長安城、`room` 室內、`none` 只有天空 |
| `light` | `day` 晴天、`soft` 柔和、`sunset` 夕陽、`night` 夜晚 |
| `music` | `moonlit_market_streets` Moonlit Market Streets、`flight_of_the_jade_spirit` Flight of the Jade Spirit、`where_the_clouds_descend` Where the Clouds Descend、`blade_beneath_the_clouds` Blade Beneath the Clouds、`escape` 逃跑、`under_the_bridge` 橋下、`forest` 森林、`legend` 傳說。不需要就不寫 |
| `bubbles` | `always` 一直顯示對話（預設）、`click` 點人物才出現。說話的人超過 4 個時，建議用 `click` |
| `camera` | 開始的視角。`from` 是眼睛的位置，`to` 是看著哪裡，都是 [x, y, z]。不寫的話會自動抓 |
| `items` | 場景裡的東西，最多 150 件 |

`items` 的每一件只有 `id`、`x`、`z` 一定要寫：

| 欄位 | 說明 |
|---|---|
| `id` | 素材代號，見下面的清單，或 `my-props.js` 裡的名稱 |
| `file` | 用自己的模型時寫這個，不寫 `id`。例如 `"models/mine/dog.glb"`，不能用 Draco 壓縮 |
| `x`、`z` | 位置，單位是公尺 |
| `on` | 寫 `true` 會放到下面的桌子、橋、船或地毯上，高度自動算好 |
| `y` | 離地高度。要放在東西上面時用 `on`，不用自己算 |
| `turn` | 方向，單位是度 |
| `size` | 大小的倍數，預設 1，範圍 0.2 到 5 |
| `action` | 動作，只有清單裡寫了動作的人物能用 |
| `to` | [x, z]。會走到那裡再走回來，要配 `walk`、`run` 或 `gallop`。船和鵝也可以用 |
| `name` | 名牌，16 字以內 |
| `say` | 對話，120 字以內，建議 20 字以內 |
| `mood` | 頭上的表情：`shock` 驚嚇、`angry` 生氣、`calm` 安心、`happy` 大笑、`sad` 大哭 |
| `part` | 可以轉動的零件：`cabinet` 開門（0 到 1）、`balance` 傾斜（-1 到 1）、`cat` 搖尾巴（-1 到 1） |

### 位置和方向

- 1 單位是 1 公尺，人物約高 1.4 公尺。所有素材都是同一個比例，通常不用改大小。
- x 往右是正，z 往觀眾是正。觀眾站在 z=9 附近，往 -z 的方向看。
- `turn` 是 0 時面向觀眾，90 面向右邊，-90 面向左邊，180 背對觀眾。
- 兩個人面對面說話時，左邊的人寫 60，右邊的人寫 -60，觀眾才看得到臉。
- `room`（室內）是 16×12 公尺的房間：x 在 -7.5 到 7.5、z 在 -5.5 到 6。配 `ground` 的 `wood`。
- `river`（水岸）的河在 z=-2.5 到 2 之間，左右流過。船和鵝放在水面會自己浮起來。`log_bridge` 放在 x=0、z=0 就會跨過河。
- 遠景是 `town`、`court`、`palace`、`city` 時，東西放在離中心 18 公尺以內；`hills` 和 `none` 是 30 公尺以內。

### 擺放原則

- 主角放在 z=-2 到 2，彼此距離 1.5 到 3 公尺。桌椅、地毯跟著主角。
- 房子和樹放在 z=-5 到 -9，或左右兩側，不要擋在主角和觀眾之間。
- 東西不要重疊，建築之間留 0.5 公尺以上。下面的清單有每件的寬×高×深。
- 一個場景 12 到 25 件。前面留白，後面和兩側豐富。
- 同一種樹轉不同方向、換一點大小，看起來才不會一模一樣。
- 說話的人 2 到 4 個就好，句子要短。
- 有些素材上面有字，例如 `historian_office` 的匾額寫「太史公府」。用之前先看適不適合。
- 夜晚的場景要放燈籠、蠟燭或營火，人物旁邊才會亮。

## 素材清單

### 人物

| 代號 | 名稱 | 寬×高×深 | 動作 |
|---|---|---|---|
| `zhang_shizhi` | 張釋之 | 0.7×1.4×0.6 | idle walk talk bow cheer nod no sit sittalk kneel crouch reach drink chop |
| `han_wendi` | 漢文帝 | 0.7×1.4×0.6 | idle walk talk bow cheer nod no sit sittalk kneel crouch reach drink chop |
| `sima_qian` | 司馬遷 | 0.7×1.4×0.6 | idle walk talk bow cheer nod no sit sittalk kneel crouch reach drink chop |
| `villager` | 縣人 | 0.6×1.4×0.6 | idle walk talk bow cheer nod no sit sittalk kneel crouch reach drink chop fold |
| `guard` | 衛士 | 0.7×1.4×0.5 | idle walk run |
| `cavalry` | 騎兵 | 0.8×2.1×2.2 | idle walk gallop |
| `xiang_yu` | 項羽 | 0.8×1.4×0.5 | 固定姿勢，沒有動作 |
| `liu_bang` | 劉邦 | 0.6×1.4×0.5 | 固定姿勢，沒有動作 |
| `horse` | 馬 | 0.6×1.8×2.1 | idle walk gallop |
| `carriage` | 馬車 | 1.8×2.4×3.8 | idle walk gallop |

人物可以改名字：例如用 sima_qian 當老師，用 villager 當漁夫。

### 建築

| 代號 | 名稱 | 寬×高×深 | 上面可以放東西 |
|---|---|---|---|
| `house_1` | 民宅（藍灰瓦） | 3.4×2.6×2.9 |  |
| `house_2` | 民宅（綠瓦） | 3.8×2.6×3.1 |  |
| `house_3` | 民宅（紅瓦） | 3×2.6×2.7 |  |
| `house_4` | 民宅（褐瓦） | 3.5×2.6×3 |  |
| `house_5` | 民宅（淡藍牆） | 3.3×2.6×3.3 |  |
| `cottage` | 農舍 | 4.5×3.1×3.8 | 可以 |
| `historian_office` | 官署（匾額寫「太史公府」） | 6.1×3.6×4.5 |  |
| `palace` | 宮殿 | 12×5.9×9 | 可以 |
| `city_gate` | 城門 | 8.1×6.8×4.1 | 可以 |
| `city_wall` | 城牆 | 6×2.9×1.2 | 可以 |
| `log_bridge` | 圓木橋 | 5.1×4.3×26.7 | 可以 |

### 街道與戶外

| 代號 | 名稱 | 寬×高×深 | 上面可以放東西 |
|---|---|---|---|
| `market_stall_red` | 攤販（紅棚） | 1.5×1.7×0.7 | 可以 |
| `market_stall_blue` | 攤販（藍棚） | 1.5×1.7×0.7 | 可以 |
| `market_stall_green` | 攤販（綠棚） | 1.5×1.7×0.7 | 可以 |
| `market_stall_yellow` | 攤販（黃棚） | 1.5×1.7×0.7 | 可以 |
| `cart` | 推車 | 1.2×0.9×1.3 | 可以 |
| `street_lantern` | 路燈 | 0.4×2.6×0.4 |  |
| `lantern_stand` | 立燈 | 0.7×2.5×0.7 |  |
| `lantern` | 燈籠 | 0.4×0.7×0.4 |  |
| `tree_leafy` | 樹（葉叢） | 2.5×3×2.4 |  |
| `tree_round` | 樹（圓球） | 2.2×3.6×2.2 |  |
| `stone_lion` | 石獅 | 0.7×1.3×1 |  |
| `cat` | 睡著的貓 | 0.9×0.5×1 |  |

### 書房

| 代號 | 名稱 | 寬×高×深 | 上面可以放東西 |
|---|---|---|---|
| `writing_desk` | 書案 | 4.6×1.1×1.9 | 可以 |
| `bookshelf` | 竹簡書架 | 9.3×3.3×0.8 | 可以 |
| `cabinet` | 書櫃 | 1.1×1.6×0.7 | 可以 |
| `folding_screen` | 山水屏風 | 2×1.2×0.3 |  |
| `hanging_scroll` | 掛軸（寫著「成一家之言」） | 0.7×1.9×0.1 |  |
| `xiangqi_board` | 象棋盤 | 3×0.2×2.8 | 可以 |
| `book` | 線裝書 | 0.6×0.2×0.4 | 可以 |
| `book_stack` | 一疊書 | 0.6×0.9×0.5 | 可以 |
| `bamboo_slip` | 竹簡 | 0.7×1.4×0.3 |  |
| `wooden_box` | 木盒 | 0.6×0.4×0.4 | 可以 |
| `candle` | 蠟燭 | 0.3×0.6×0.3 |  |
| `candlestick` | 燭臺 | 0.5×1.6×0.5 |  |
| `rug_orange` | 地毯（橘） | 5.8×0×2.6 | 可以 |
| `rug_green` | 地毯（綠） | 2.4×0×1.3 | 可以 |
| `travel_bag` | 行囊 | 0.6×0.7×0.5 |  |
| `celadon_vase` | 青瓷瓶 | 0.5×0.8×0.5 |  |

### 公堂與宮殿

| 代號 | 名稱 | 寬×高×深 | 上面可以放東西 |
|---|---|---|---|
| `judge_desk` | 公案 | 3.4×1×2.1 | 可以 |
| `scroll_rack` | 律令書架（牌子寫「漢律」） | 3.1×3.3×0.7 | 可以 |
| `weapon_rack` | 戟架 | 2.6×3×0.5 |  |
| `drum` | 大鼓 | 1.4×1.5×0.6 |  |
| `xiezhi_screen` | 獬豸屏風（上方牌子寫「廷尉府」） | 5.4×4.2×0.9 |  |
| `landscape_screen` | 山水大屏風 | 5.2×3.2×0.3 |  |
| `throne` | 寶座 | 2.3×2×1.2 | 可以 |
| `round_fan` | 儀仗圓扇 | 1.8×4.3×0.1 |  |
| `banner` | 旗幡 | 0.8×2.4×0.1 |  |
| `pillar` | 紅漆柱 | 0.8×3.9×0.8 |  |
| `balance` | 天平 | 3.6×2.8×1.8 |  |
| `bronze_ding` | 青銅方鼎 | 0.8×0.9×0.5 |  |

### 部落

| 代號 | 名稱 | 寬×高×深 | 上面可以放東西 |
|---|---|---|---|
| `hunting_hut` | 獵寮 | 4.3×2.5×3.8 | 可以 |
| `slate_house` | 石板屋 | 4.1×1.8×3.5 |  |
| `woven_basket` | 背簍 | 0.5×0.8×0.6 |  |

### 自然

| 代號 | 名稱 | 寬×高×深 | 上面可以放東西 |
|---|---|---|---|
| `peach_tree` | 桃花樹 | 2.5×3.1×2.3 |  |
| `willow` | 柳樹 | 2.5×3.3×2.6 |  |
| `pine` | 松樹 | 3.2×3.5×1.5 |  |
| `bamboo` | 竹叢 | 1.8×3.3×1.6 |  |
| `rocks` | 石頭 | 1.9×0.7×1.2 | 可以 |
| `flower_bush` | 花叢 | 1.5×0.7×1 |  |
| `lotus_pond` | 荷花池 | 3.4×1.1×3.4 |  |
| `goose` | 白鵝 | 0.4×0.8×0.8 |  |

### 田園與生活

| 代號 | 名稱 | 寬×高×深 | 上面可以放東西 |
|---|---|---|---|
| `vegetable_field` | 菜園 | 3×0.4×2.1 |  |
| `bamboo_fence` | 竹籬笆 | 3×0.9×0.1 |  |
| `well` | 水井 | 1.9×2×1.3 |  |
| `boat` | 小船 | 2×1.1×4 | 可以 |
| `pavilion` | 涼亭 | 5.1×4.1×4.5 | 可以 |
| `banquet_table` | 矮桌和坐墊 | 1.5×0.8×1.3 | 可以 |
| `stone_table` | 石桌石凳 | 1.9×0.8×1.9 | 可以 |
| `tent` | 營帳 | 3.7×3.3×3.7 |  |
| `campfire` | 營火 | 1.1×0.8×1.1 |  |

## 捏新的道具

寫在 `my-props.js`。左邊的名稱就是 `scene.json` 的 `id`，函式收到 `kit/toy-scene-kit.js` 的全部工具，回傳一個 `THREE.Group`：

```js
export default {
  stone_mill: ({ THREE, toyM, rbox, cyl, sph, put }) => {
    const g = new THREE.Group(), stone = toyM(0xb9b4a8, { rough: .9 }), dark = toyM(0x8f897c, { rough: .9 }), wood = toyM(0xa8743f);
    put(cyl(.55, .6, .5, dark, 28), 0, .25, 0, g);          // 底座：上半徑、下半徑、高、材質、邊數
    put(cyl(.45, .45, .28, stone, 28), 0, .64, 0, g);       // 上面的磨盤
    put(rbox(.7, .08, .08, .03, wood), .55, .7, 0, g);      // 推桿：寬、高、深、圓角、材質
    put(sph(.07, wood), .9, .7, 0, g);                      // 握把：半徑、材質
    return g;
  },
};
```

玩具風的規則：

- 單位是公尺，人物高 1.4。底部放在 y=0，左右置中，正面朝 +z。
- 只用圓角方塊 `rbox`、圓柱 `cyl`、圓球 `sph` 這些簡單的形狀。邊角都要圓，比例寧可胖一點、短一點。
- 材質用 `toyM(顏色, { rough })`，`rough` 在 0.6 到 0.9 之間。不要做成發亮或金屬。
- 顏色選飽和、明亮的。同一種東西用兩三個相近的顏色，才不會死板。
- 要寫字時用 `canvasTex(寬, 高, x => { … })`，見 `my-props.js` 的木牌。
- 一件控制在 15,000 個三角形以內。大量重複的小東西用 `THREE.InstancedMesh`。
- 隨機的變化要用固定的種子，每次打開才會一樣。

先看 `kit/toy-props.js` 裡最像的一個，照著改。捏完要截圖，和旁邊的人物比大小。

## 改地面、遠景和光線

- 地面、遠景、夜空在 `kit/toy-grounds.js`，光線的數值也在那裡的 `LOOK`。
- `kit/toy-scene-kit.js` 是石板地、水岸、圓木橋、農舍和整體調色的程式庫，做法寫在 `docs/recipes.md`。
- 要自己的環景圖，提示詞寫在 `docs/panorama-prompts.md`。
- 改了 `GROUNDS`、`BACKDROPS` 或 `LIGHTS`（在 `kit/scene-format.js`），製作器會自動多一個選項。小圖放在 `thumbs/scene/`，檔名是 `ground_名稱.webp`、`backdrop_名稱.webp`、`light_名稱.webp`。

## 用場景做遊戲

想要點人物觸發劇情、答題或闖關時，直接用 `kit/toy-scene.js`，不要改 `player.js`：

```js
import { createToyScene } from './kit/toy-scene.js';

const toy = await createToyScene(document.getElementById('scene'), { base: './' });
await toy.load(await (await fetch('scene.json')).json());

toy.on('tap', it => {                       // 點到東西時。點到空的地方是 null
  if (it?.d.name !== '漁人') return;
  toy.update(it, { say: '跟我來！', action: 'walk', to: [4, 3] });
});
toy.tick = dt => { /* 每一格執行一次，dt 是秒 */ };
```

| 用法 | 說明 |
|---|---|
| `toy.items` | 場景裡的東西。`it.d` 是 `scene.json` 的內容，`it.root` 是 Three.js 的物件 |
| `toy.add({ id, x, z, … })` | 加一件，回傳 `it` |
| `toy.update(it, { … })` | 改一件的內容，例如動作、對話、位置 |
| `toy.remove(it)` | 拿掉一件 |
| `toy.talk(it)` | 打開或收起對話（`bubbles` 是 `click` 時） |
| `toy.setCamera({ from, to })` | 換視角 |
| `toy.setGround(名稱)`、`toy.setBackdrop(名稱)`、`toy.setLight(名稱)` | 換地面、遠景、光線 |
| `toy.groundAt(x, y)`、`toy.pick(x, y)` | 畫面上這一點對到的地面位置，或點到的東西 |
| `toy.scene`、`toy.camera`、`toy.controls`、`toy.K.THREE` | Three.js 的場景、鏡頭、操作和函式庫 |

注意：遠處的東西會往下沉，看起來像站在圓圓的星球上。要換算畫面位置時，先用 `toy.shown(位置)` 補上這段下沉，再投影。

頁面一定要有 importmap（見 `index.html`），Three.js 固定用 0.160.0。
