/* my-props.js：自己捏的道具放這裡。
 *
 * 左邊的名稱就是 scene.json 裡的 id，例如 { "id": "wood_sign", "x": 2, "z": 1 }。
 * 函式會收到 kit/toy-scene-kit.js 的全部工具，要回傳一個 THREE.Group。
 *
 * 捏的時候記得：
 *   1. 單位是公尺，人物約高 1.4。
 *   2. 正面朝 +z，底部在 y=0，左右置中。
 *   3. 用圓角方塊（rbox）、圓柱（cyl）、圓球（sph）組起來，不要用尖角。
 *   4. 顏色用 toyM(顏色)，選飽和、明亮的顏色。
 * 更多例子在 kit/toy-props.js。寫好以後，製作器會多一個「自己捏的」分類。
 */
export const names = { wood_sign: '木牌' };   // 製作器裡顯示的中文名稱

export default {
  // 木牌：把「桃花村」換成你要的字
  wood_sign: ({ THREE, toyM, rbox, cyl, put, canvasTex }) => {
    const g = new THREE.Group(), wood = toyM(0xb07a48, { rough: .8 }), dark = toyM(0x7a4e30, { rough: .85 });
    const words = canvasTex(512, 224, (x, w, h) => { x.fillStyle = '#e9c48d'; x.fillRect(0, 0, w, h); x.fillStyle = '#4a2c17'; x.font = '700 130px "PingFang TC","Microsoft JhengHei",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('桃花村', w / 2, h / 2 + 8); });
    put(cyl(.06, .07, 1.5, dark, 12), -.5, .75, 0, g); put(cyl(.06, .07, 1.5, dark, 12), .5, .75, 0, g);      // 兩根柱子
    put(rbox(1.5, .72, .12, .05, wood), 0, 1.1, 0, g);                                                       // 牌子
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.32, .56), new THREE.MeshStandardMaterial({ map: words, roughness: .85 })), 0, 1.1, .066, g);   // 字
    return g;
  },
};
