# 環景圖：規格、提示詞、生成與檢查

## 規格

- 橫幅圖，寬高比約 1.5～1.7（〈張釋之執法〉用 1536×945、1536×862、1536×905；`panorama()` 的 `aspect` 填 寬/高）。
- **左右邊緣要有相似的連續內容**（房子＋天空），因為遊戲裡會左右鏡像接合。
- 下三分之一是前景帶（房屋、矮牆、樹，連續不斷），上半是天空，中間遠景（山、皇城）。
- 不要有人、文字、浮水印。畫風：柔和手繪插畫、圓潤玩具感、溫暖飽和度適中。
- JPG、約 250～500 KB。

## 生成

用會畫圖的 AI 產生，尺寸選橫式。生成後**用看圖確認**：左右邊緣內容相近、沒有文字、前景帶連續。不合格只重生那一張。

## 提示詞（原專案實際使用）

### 書房外（民宅與商店＋遠處皇城）
```
A very wide horizontal panoramic backdrop for a cozy, healing "toy town" 3D game set in Han-dynasty Chang'an, seen at eye level from inside a courtyard house, used wrapped around the scene.
Foreground band (bottom third): a continuous row of ordinary townspeople's houses and small shops with grey-blue tiled roofs, white plaster walls, wooden shop fronts, cloth shop banners without readable text, red lanterns, small round trees between them — no gaps, the row runs from the left edge to the right edge.
Background: on a gentle hill far away, the imperial palace city (皇城) with long red walls, gate towers and layered golden-ridged roofs, spread across the whole width.
Sky (top half): soft blue sky with rounded fluffy clouds, evenly filling the whole top, no empty corners.
The left and right edges must contain similar continuous content (houses + sky) so it can tile horizontally without a visible break.
Style: soft painterly illustration, warm morning light, rounded toy-like shapes, gentle saturated colors. No people, no text, no letters, no watermark.
```

### 官署庭院（廷尉府外；少用紅色）
```
A very wide horizontal panoramic backdrop for a cozy, healing "toy town" 3D game set in Han-dynasty Chang'an, seen at eye level from inside the courtyard of a government office compound (廷尉府), used wrapped around the scene.
Foreground band (bottom third): continuous low courtyard walls with grey-blue tiled caps, rounded trimmed trees, potted flowering shrubs, stone lanterns, small side halls with tiled roofs, running unbroken from the left edge to the right edge.
Background: rooftops of the city and, far away, the imperial palace towers, spread across the whole width.
Sky (top half): soft blue sky with rounded fluffy clouds, evenly filling the whole top, no empty corners.
The left and right edges must contain similar continuous content so it can tile horizontally without a visible break.
Style: soft painterly illustration, bright gentle daylight, rounded toy-like shapes, calm colors (not too much red). No people, no text, no letters, no watermark.
```

### 換主題的方法
只改「Foreground band」「Background」「視角地點」三處，其餘（左右連續、天空佈滿、風格句、不要人與文字）原樣保留。例：皇宮前殿庭院＝前景改成白色欄杆與石燈、遠景改成層層宮殿屋頂與金色脊飾。
