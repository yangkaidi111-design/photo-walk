# 雪谷经典全流程模板

先按[地点核对](location-research.md)确认山下村落、雪林和山上观景点的位置，结合照片推荐拍法。按[选择流程](selection.md)确认后才制作。**只有构图符合、且用户选定完整经典路线时才使用固定模板**。全程含相册片头、村落上空俯瞰、FPV 俯冲与近景穿越、拉升到观景点落地回望、雪地步行互动和光景切换。

纯航拍、只俯冲拉平、不落地、取消 FPV、只步行或要求省去片头或光景等选择，均按[三维镜头设计](scene-direction.md)定制。不能用固定模板强加未选动作。模板中的 GPT-6.3 Astra 和 ∞ 滑杆是动画示意。远景来自底图，雪村、树林、脚印和飞行由 Three.js 模拟。说明实拍与推演范围，勿称为实地航拍或测绘还原。

## 场景清单

路径相对于清单文件。以下示例的地点和文案须换成本次场景内容，无对应底图时删掉相关可选字段。

```json
{
  "title": "冬日雪谷",
  "subtitle": "初雪之后，松林之上",
  "place": "拍摄城市及具体公共景点",
  "displayPlace": "冬日雪谷",
  "prompt": "带我走进这张照片。",
  "ending": "signature",
  "wordmark": "SNOW VALLEY",
  "question": "Is this real?",
  "reveal": "I can still hear the snow.",
  "entry": "photos/cover.jpg",
  "dawn": "photos/valley.jpg",
  "day": "photos/day.jpg",
  "night": "photos/night.jpg",
  "aurora": "photos/aurora.jpg",
  "extras": ["photos/trail.jpg", "photos/side.jpg", "photos/behind.jpg"]
}
```

- `place` 只用于本地核对，不写入 HTML 或自动生成片尾。地点未知或不便透露可填「地点未提供，按画面作艺术演绎」。只在获准显示时填写公开的 `displayPlace`（相册）和 `wordmark`（片尾）。标题、提示词也会随网页发出，不要填私人位置。
- 新片必填 `place`、`entry`、`extras` 和 `dawn`。主图 `entry` 用于片头选图和拖入附件。`extras` 放 2–4 张同地点不同角度的补图，合计 3–5 张。仅修订旧工程可用布尔值 `existingProject: true` 沿用较少照片。可在 `videos` 填同地短视频的相对路径数组，本地查看，不嵌入相册。
- `dawn` 须为 3∶2 横图，建议 1536 × 1024 以上。上三分之一天空，中段雪山，村落集中在图高约 65% 至 84%，底部为树林。核实观景点两侧和背后无建筑。主图适用时 `entry` 和 `dawn` 可相同，仍需另外两张不同视角。仅有竖图或构图不符时另建场景。
- `day`、`night`、`aurora` 均可省略。有图时须与底图同尺寸、同机位、像素对齐，不能充当补图。缺图自动收起相应选项。仅有底图时提供原景与模拟雾，柔粉是有夜图时的混合调色。不要把处理过的画面说成另一时段的实拍。
- 使用已转正、清除隐私信息的 sRGB 静态 PNG、JPEG 或 WebP。避免私人相册截图。HTML 内嵌照片，分享前确认授权。

## 片尾与预览

默认 `ending` 为 `signature`。最后约 5.7 秒保持最后一幅纯景，先单独显示 `question`「Is this real?」，再用 `reveal` 写一句贴合该地的简短英文。等第二句清晰后才显示白色山形标，配 `wordmark` 大写英文地点名，下方署名「CODEX + THREE.JS」，持续到最后淡出。地点名与片名 `title`、检索地名 `place` 分开填写。只有用户选回相册才用 `album`，返回同一张 `entry`，原 `credit` 字段只用于这个版本。选纯净才用 `clean`，无字无标志。详见[片尾](ending.md)。

网页和短片默认一起交付。浏览器打开时应能直接操作和复位，按[互动验收](interaction.md)核对多档拖动和真实画面。若预设控件与用户选择不符，先按选择调整再交付。

单独预览运行 `node assets/winter/make.cjs work/winter.json work/winter.html`，使用 Node.js 18+，不联网。启用 WebGL 2，导出参数用 `?render=1&w=1080`。等待 `window.albumReady` 后按 30 fps 递增调用 `window.albumFrame(i / 30)` 获取 JPEG base64，全长 50 秒，1500 帧。检查入村、回望、光景与片尾。网页声音为本地合成，完整成片按[制作与验收](full-film.md)使用 `scripts/make_film.cjs`，依据事件表混音。
