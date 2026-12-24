# 場景做法手冊（來源：〈張釋之執法〉，2026-11-02 快照）

每一節都是 `kit/toy-scene-kit.js` 裡一個實際跑過的函式。規則：**固定的部分不要改**（結構、細分、材質、深度順序），**可調的部分才改**（顏色、範圍、數量）。改了固定的部分，看起來就不一樣了。

## 0. 先決條件

- 頁面要有 importmap：`three`＝`three@0.160.0/build/three.module.js`、`three/addons/`＝`three@0.160.0/examples/jsm/`（與原遊戲相同）。
- 用 `import * as K from './kit/toy-scene-kit.js'`；`K.THREE` 就是同一份 three。
- 地面和遠景實際怎麼用這些函式，見 `kit/toy-grounds.js`。

## 1. 整體畫面 `createLook(renderer, scene, camera, 'study')`　← 最容易漏掉，但味道有一半在這裡

做的事：ACES 色調映射＋柔和陰影（PCFSoft、2048）→ 半球光＋太陽光 → 指數霧 → **天空穹頂**（漸層＋雲＋太陽）→ 用天空算出的**環境反射**（PMREM）→ **後製**：極輕 bloom、頂端柔焦、暖色提亮暗部、暈邊、飽和度 1.14、偏暖。

- 用 `look.render()` 取代 `renderer.render()`；視窗改變時 `look.resize(w,h)`；換光線 `look.set('sunset')`。
- 預設有 `study`（晴天）、`city`、`court`、`palace`、`sunset`；要新的就在 `LOOKS` 加一組 hz/zn/cloud/sunC/sunI/sunD/hemiS/hemiG/hemiI/fog/fogD/exp。
- 少了後製，畫面會比較暗、冷、硬；少了環境反射，霧面材質會偏平。

## 2. 滾動地平線 `installRollingWorld()`

離鏡頭超過 8 公尺的幾何會往下沉（距離平方 × 0.0045），世界像一顆小小圓圓的星球。**一定要在建立任何材質之前呼叫**；陰影深度階段不套用。不想要時不呼叫即可（但遠處地面與環景銜接的樣子會不同）。

## 3. 環景 `panorama(parent, src, {r, cx, cz, y0, tiles, aspect})`

- 貼圖貼在圓柱**內側**，水平方向 `MirroredRepeatWrapping`、重複 `tiles`(4) 次，所以左右鏡像接合，景物不中斷。
- 不透明、不吃霧、不做色調映射（`MeshBasicMaterial`），否則遠景會被霧洗白。
- 圓柱高度 `H = 2πr / tiles / aspect`，底邊在 `y0=-0.4`（剛好在地面下），頂端留在視線外。**`aspect` 要填圖片的 寬/高**（例：1536/945）。
- 圖片規格與生成提示詞見 `docs/panorama-prompts.md`。現成的環景圖在 `images/panorama/`。
- 已用過：書房（r26、cz1）、廷尉府（r24）、皇宮（r26）。

## 4. 石板地 `outdoorStone({size, cells, repeat, tint, y})`

預設：200×200、切成 **50×50 格**、貼圖重複 50 次、色調 `0xd9cfbf`、`y=-0.32`、`MeshLambertMaterial`。

| 固定（不要改） | 可調 |
|---|---|
| 一定切細格（cells≥50） | `tint` 顏色（例：偏灰 `0xcfcfcf`、偏暖 `0xe0cfb0`） |
| Lambert 材質（不用 Standard，遠處石板才不會被太陽反光洗白） | `size` 範圍、`repeat` 磚的大小 |
| `y` 要低於其他貼片（-0.32） | 磚紋本身用 `stoneTex()`，要換花紋就改這個函式 |
| 環景底邊與地面同色調接上（地面不能有空白帶） | |

**石板地照做步驟**：複製 kit → `scene.add(K.outdoorStone())` → 加環景 → 用 `createLook` → 往遠處看，地面一路接到環景底邊、沒有空白或斷面才算完成。

## 5. 草地與土路 `meadowTex()` / `dirtPathTex()`

- 草地貼圖：淺綠底＋大色塊＋900 根短草線，**畫的時候九宮格複製，所以重複時沒有接縫**。
- 土路貼圖：一塊貼圖＝一段路，邊緣用整數個正弦週期，**上下接起來不會有縫**，加淡色斑塊與碎石。
- 郊外跑道做法（原專案）：地面分成一格一格 tile 往鏡頭捲動，每個 tile 上放草地平面（60 寬）＋土路平面（4.6 寬）；底下的大草地要壓到 `y=-0.3`，否則會蓋住土路。

## 6. 自然水岸 `makeShoreline()`＋`riverBanks()`＋`shoreDecor()`

1. `makeShoreline(spec)`：岸線＝基準＋三個正弦波；z>0 的 `p` 岸與 z<0 的 `m` 岸各一條。**同一份參數同時產生 JS 與 GLSL**，所以地形、水面浪花、裝飾對得上。換一條河只改 `SHORE_SPEC` 的數字。
2. `riverBanks(parent, shore, opts)`：
   - 地形是**一張網格**，格子沿岸最細（0.15），草地在岸上 0.7 公尺內緩降到水面，水裡再斜沉；近水頂點有 `wet` 屬性，著色器把草地混成濕沙（`wetColor`）。
   - 水面是半透明平面：中間深藍綠（`deep`）、近岸淺而透（`shallow`）、岸邊有白色浪花、流動波光。每格呼叫 `update(秒)`。
3. `shoreDecor(parent, shore, {clear})`：草叢（沿岸加密）、野花（10 朵一叢）、灌木、岸上與**半泡水**的石頭、卵石、荷葉與荷花。`clear(x,z)` 回傳 true 的地方不放（留給橋下、路徑）。數量用 `n:{tuft,stone,…}` 調。

固定：網格細分、wet 混色、水面著色結構。可調：岸線數字、`deep/shallow/wetColor` 顏色、數量。

## 7. 圓木橋 `logBridge(parent, BRIDGE)`

橫鋪圓木橋面（每根顏色、位置、旋轉都微微不同）＋兩根圓木樑＋圓木欄杆（上欄 0.45、中欄 0.86）＋立柱（頂端有年輪色圓片）＋橋墩（程序木紋）＋橋墩上的橫圓木。**沒有紅漆、沒有金屬。**
`BRIDGE={deckY:2.3, half:8.5, ramp:4.8, w:4.6}`：橋沿 z 軸，中央平橋長 2·half，兩端斜坡 ramp，寬 w，最高 deckY。回傳 `deckY(z)` 函式，角色走上橋時用來算高度。

## 8. 農舍 `cottage(parent, x, z, rot, w, d)`

石台基＋階石、米白牆、四角木柱、木門、直櫺窗（木框＋深色底＋木條）、灰綠瓦片兩坡屋頂（每片屋頂加凸起瓦稜）、屋脊圓柱＋兩端圓球、山牆三角。寬深可調（預設 3.4×2.6）。

## 9. 驗證

- **與原遊戲比對**（2026-11-02 做過）：同一台攝影機（0,2.2,9.6）看向（0,0,24）、palace 打光，遊戲與 demo 的石板地平均顏色差在 5 以內（左 139,112,72 ↔ 138,109,70；右 142,115,76 ↔ 140,111,71；遠處 141,113,73 ↔ 140,111,71），圖案與透視相同。
- 新專案套用後也要截圖看：地面接到環景、水岸不穿幫、橋墩落在水裡。

## 10. 踩過的坑

- **大平面消失**：只有兩個三角形的超大 `PlaneGeometry` 在某些顯示卡的遠處會被丟掉，地面出現空白帶或斷面。一律切細格。
- **蓋住貼片**：大地面與路徑貼片在同一高度會互相搶深度；大地面壓低（-0.3 或更低）。
- **環景接縫**：圖必須左右內容相近；圓柱要不透明（半透明會露出後面的天空）。
- **後製與色調**：用 `OutputPass` 做色調映射，別再讓 `ShaderMaterial` 自己做一次。
- **Lambert vs Standard**：遠處石板用 Standard 會被太陽反光洗成白色。
- **onBeforeCompile 的著色器**：水面與地形都靠它；three 版本升級時要重新測。
