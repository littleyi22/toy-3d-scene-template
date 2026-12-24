/* ai-prompt.js：產生給 ChatGPT、Gemini、Claude 的提示詞。AI 會回一份場景 JSON，貼回製作器就能用。 */
import { GROUNDS, BACKDROPS, LIGHTS, MOODS } from './scene-format.js';
const list = o => Object.entries(o).map(([k, v]) => `${k} ${v}`).join('、');
/** 素材清單：一行一件，AGENTS.md 裡的清單也是用這個產生的 */
export function assetList(catalog) {
  const n = v => +v.toFixed(1), row = a => `${a.id}｜${a.zh}${/寫著?「/.test(a.note) ? `（${a.note.replace(/。$/, '')}）` : ''}｜${a.size.map(n).join('×')}${a.top ? '｜上面可以放東西' : ''}`, groups = new Map(); for (const p of catalog.props) groups.set(p.cat, [...(groups.get(p.cat) || []), row(p)]);
  const people = catalog.characters.map(c => `${row(c)}${c.animations ? '｜動作：' + c.animations.map(a => a.name).join(' ') : '｜固定姿勢，沒有動作'}`);
  return `【人物】代號｜名稱｜寬×高×深\n${people.join('\n')}\n人物可以改名字：例如用 sima_qian 當老師，用 villager 當漁夫。\n\n${[...groups].map(([k, v]) => `【${k}】\n${v.join('\n')}`).join('\n\n')}`;
}
export function makePrompt(catalog, request) {
  return `請幫我設計一個玩具風 3D 場景。只輸出一個 JSON，不要加任何說明。

【我想要的場景】
${request.trim() || '（請寫出課文、故事或畫面）'}

【格式】
{
 "title": "場景名稱，40 字以內",
 "text": "給觀眾看的說明或原文，300 字以內，可以用 \\n 換行",
 "ground": "地面", "backdrop": "遠景", "light": "光線", "music": "配樂，可以不寫",
 "camera": {"from": [2.5, 2.8, 9], "to": [0, 1.2, -1]},
 "items": [
  {"id": "素材代號", "x": 0, "z": 0, "turn": 0, "size": 1, "action": "talk", "name": "名牌", "say": "對話", "mood": "表情"}
 ]
}
- ground：${list(GROUNDS)}
- backdrop：${list(BACKDROPS)}（room 是 16×12 公尺的房間，x 在 -7.5 到 7.5、z 在 -5.5 到 6，請配 ground 的 wood）
- light：${list(LIGHTS)}（night 時燈籠、蠟燭、營火會發光）
- music：${(catalog.music || []).map(m => `${m.id} ${m.zh}`).join('、')}
- mood：${list(MOODS)}
- items 每一件只有 id、x、z 一定要寫，其他用不到就不要寫。

【位置】
- 單位是公尺。x 往右是正，z 往觀眾是正。觀眾站在 z=9 附近，往 -z 的方向看。
- turn 是方向，單位是度：0 面向觀眾，90 面向右邊，-90 面向左邊，180 背對觀眾。兩個人面對面說話時，左邊的人 turn 寫 60，右邊的人寫 -60。
- 要放在桌上、橋上、船上、地毯上時，加 "on": true，高度會自動算好。只有標明「上面可以放東西」的才能這樣用。
- 要讓人物或馬車來回走，加 "to": [x, z]，並把 action 寫成 walk、run 或 gallop。
- ground 是 river 時，河在 z=-2.5 到 2 之間，左右流過。船和鵝放在水面會自己浮起來。圓木橋放在 x=0、z=0 就會跨過河。

【擺放原則】
- 主角放在 z=-2 到 2，彼此距離 1.5 到 3 公尺；桌椅、地毯跟著主角。
- 房子和樹放在 z=-5 到 -9 或左右兩側，不要擋在主角和觀眾之間。
- 看清楚素材的「寬×高×深」，東西不要重疊。建築之間留 0.5 公尺以上。
- 一個場景 12 到 25 件，前面留白，後面和兩側豐富。
- 對話要短，每句 20 字以內，全場 2 到 4 個人說話就好。
- 引用原文要正確，不確定就用白話。人物說的話要符合原文的意思。
- 有些素材上面有字（例如匾額），用之前先看適不適合這個場景。

${assetList(catalog)}
`;
}
