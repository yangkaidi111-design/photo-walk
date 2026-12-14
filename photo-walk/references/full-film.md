# 渲染一条完整展示片

默认一起交付完整有声 MP4 和本地单文件互动 HTML。这里只验收成片，另按[互动网页验收](interaction.md)打开最终 HTML 测试。只要网页时跳过视频导出和混音，只要视频时无需另交网页。不得把选镜页、渲染专用页面或嵌入 MP4 的播放器当成互动成品。

## 本地依赖

先按[本机安装和实际试跑](setup.md)选检查模式。做正式渲染前按输出范围复查。

使用 Node.js 18+、Playwright 或 playwright-core、Chromium、FFmpeg、ffprobe。使用模板混音需要 Python 3.10+ 和 numpy、scipy、soundfile。用 `node scripts/check_setup.cjs` 自检现有运行时。自检不安装软件。请在本机核对实际启动和试编码效果。可用环境变量 NODE_PATH、CHROME_PATH、PYTHON、FFMPEG_PATH、FFPROBE_PATH 指向本机路径。网页渲染时离线运行，必须支持 WebGL 2。Mac 默认用 Metal。软件渲染可用 SOFTWARE_GL=1，编码可用 SOFTWARE_HEVC=1。确保中文字体正确显示。

## 准备拍摄素材

由制作助手完成本节，用户只要提供照片、地点与可选视频。先按 [公开资料检索](location-research.md) 核对地点，在工作区保存核对依据和推演范围。不要把私密地名或照片嵌入分享版 Skill。

每个需要进入的场景单独整理。新片用同一地点至少 3 张、建议 3–5 张不同角度的清晰照片。定制场景在 HTML 旁写 `materials.json`，也可用 `--materials` 指定。雪谷模板直接用它自己的 [场景清单](winter-use.md)。相对路径从清单所在目录算起。

```json
{
  "place": "城市和公共景点名称",
  "entry": "photos/front.jpg",
  "extras": ["photos/left.jpg", "photos/right.jpg", "photos/behind.jpg"],
  "videos": ["video/walk.mp4"]
}
```

- 选镜前只追问尚缺的城市或地区、具体景点、站位和朝向。公开地点主动查证。用户不知或不便提供时，place 可写「地点未提供，按画面作艺术演绎」，仅使用有依据的视角，跳过地名检索，勿把占位说明当作真实地名显示。私人场景只用获准的信息。
- entry 是主视角照片，选回相册片尾时返回同一张。extras 放不同观察角度。素材较多时由助手选取最有帮助的几张。仅继续旧工程才可设置布尔值 `existingProject: true` 沿用少量素材，不能用它跳过新片要求。
- 无视频就删掉 videos 字段。视频条目只检查文件可读且非空。用 ffprobe 核实片长、画幅与旋转方向后，按镜头变化在本地查看首尾和中间关键帧，检查同一地点、真实运动和遮挡顺序。用户的剪辑参考另行分析，不能当成该地点的空间证据。
- 原件保留，工作副本使用转正的 JPEG、PNG 或 WebP。遇到 HEIC 或超大图由助手先在本地转为兼容副本。运行 `node scripts/check_inputs.cjs /project/materials.json`。渲染器也会调用同一检查。去除元数据后内容相同的副本会被拒绝，另行识别重编码、裁切和相似连拍。自检和离线导出不发起搜索。公开资料由助手在渲染前检索。

## 雪谷场景示例

只对符合构图的雪谷照片，在工作区写好 [渲染清单](winter-use.md)。下列示意路径按项目实际位置替换，脚本从当前工作目录或 Skill 的依赖解析模块。

```sh
node scripts/make_film.cjs /project/scene.json /project/proof.mp4 --width 540 --proof --work /project/frames-test
node scripts/make_film.cjs /project/scene.json /project/full-4k.mp4 --width 2160 --work /project/render-4k
ffmpeg -n -i /project/full-4k.mp4 -vf scale=1080:1920:flags=lanczos -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a copy -movflags +faststart /project/full.mp4
```

- 先抽帧预演再输出。第一条带 --proof 只生成供检查的帧和事件表。它不会输出视频。第二条才会实际渲染完整 1500 帧。宽度可用 540、720、1080、1440、2160。2160 输出 HEVC Main10，其他宽度输出 H.264，立体声 AAC。失败时保留工作目录供诊断。
- 输出与 --work 指向尚不存在的路径。完整 4K 中间帧需要数 GB。指定 --work 会保留抽帧与事件记录，正式导出另存编码结果和报告。模板生成的 HTML、自动生成的混音也会随工作目录保存。不指定时成功后清理本次临时渲染目录。
- 模板按真实落脚与界面事件生成声音。36 条合成音轨包括风、飞行、钢琴、雪地软硬脚步和操作声。手动混音用 `python3 scripts/mix_film.py events.json mix.wav 50`。如使用 --audio，则替换整个混音，须先把动作声和配乐合成同长音轨。

## 输出尺寸与超采样

`--width` 指定成片宽度，`--supersample` 指定宽高各自的渲染倍率，默认 1，可选 1.5、2。先按 [画质怎么调](quality.md) 做对照。倍率 1.5 和 2 分别绘制 2.25 倍和 4 倍的像素，需预留显存、内存、临时磁盘和时间。仅有足够资源时才启用。以下示例中的文件名是工作区占位符。

| 成片宽度 | 雪谷清单最高倍率 | 定制 HTML 最高倍率 |
| --- | --- | --- |
| 540、720、1080 | 2 | 2 |
| 1440 | 1.5 | 2 |
| 2160 | 1 | 1.5 |

```sh
node scripts/make_film.cjs scene.html preview.mp4 --width 1080 --supersample 2 --proof --work check-2x
node scripts/make_film.cjs scene.html film.mp4 --width 1080 --supersample 2 --audio mix.wav --work render-2x
node scripts/make_film.cjs scene.html master.mp4 --width 2160 --supersample 1.5 --audio mix.wav --work render-4k
```

第一条保留 2160 × 3840 的原始抽帧。第二条按相同内部尺寸绘制，在编码时用 Lanczos 缩回 1080 × 1920。第三条实际绘制 3240 × 5760，输出 2160 × 3840。雪谷内部宽度上限为 2160，定制场景上限为 3240。若浏览器丢失 WebGL 上下文或显存不足，改用较低倍率在新目录重试，交付时写明实际倍率。

逐张核对保存的 JPEG 宽高。预演和正式导出在工作目录生成 `sampling.json`，包含倍率、内部尺寸、目标尺寸和核验帧数。超采样时 `webglBuffer: true` 表示曾观察到主线程 WebGL 缓冲区达到目标内部尺寸。若观察到的缓冲区都偏小则报错。值为 `null` 表示未启用该检查或未观察到缓冲区。主线程检查无法覆盖工作线程、每个离屏目标或贴图来源，仍需逐项核实。保留 `--work` 后可在正式导出的 `report.json` 中复核同一组参数及编码结果。

## 完整展示片默认片头

默认保留[相册操作与本地点建模](directing.md)，全程标注「动画示意」。纯航拍、只走路、无 FPV、参考片和定制路线均保留。只有用户明确要求无片头、纯净直入等才省略。互动 HTML 普通打开可直接操作。

固定模板已含片头。定制路线可在工作区制作 `intro.json`，相对路径从清单目录算起。使用与本片一致的主图、补图、公开标题、提示词和输出宽度。新片选 2–4 张补图，脚本允许旧工程最低 1 张补图。宽度可选 540、720、1080、1440、2160。以下从 Skill 根目录执行，清单和输出参数换成私有工作区的实际路径。

```json
{
  "entry": "photos/front.jpg",
  "extras": ["photos/left.jpg", "photos/right.jpg"],
  "title": "海岸旅行",
  "subtitle": "风起时",
  "prompt": "带我飞过这片海岸。",
  "width": 1080
}
```

```sh
node scripts/render_intro.cjs --config intro.json --out 新目录
```

先看 `proof.jpg`，再播放 `intro.mp4`。它覆盖前 4.3 秒，即 30 fps 的第 0–128 帧。第 129 帧起由本项目接同一张主图铺满、线框沿本地轮廓展开及所选场景。把片头纳入整片绝对时间线，匹配宽高与帧率，片头已有操作声，合入全长音轨时避免重复。已有完整片头时不要重复拼接。

标准内置片头会抽查前 4.3 秒画面。旧工程若先导出正片、稍后外接片头，仅在中间版本同时写 `intro:false, introPending:true`。这表示待拼接，不能把它当成最终成片。拼接并完成混音后，逐版运行以下检查。

```sh
node scripts/render_intro.cjs --check 完整成片.mp4 --out 新验片目录
```

**交付前从最终 MP4 的第 0 帧起抽帧并播放前 6 秒。** 逐版核对首屏有本次照片、光标按住后主图随动、拖入 Codex 松手出现同图附件、逐字输入、GPT-6.3 Astra 面板可读、蓝紫额度滑块连续拉满至 ∞、发送后进入本地点建模。听拖放、输入与发送反馈。若黑屏、空附件、错图、缺步骤或界面遮挡，修正后重新验片。不能仅靠事件表或单独的片头样张判定通过。

## 非雪景素材

制作三维场景时可以在工作区复制 assets/winter 的模板作起点。src/album.js 提供相册和拖图，src/ending.js 提供[英文片尾](ending.md)，src/liquid.js 提供滑杆，src/meshflash.js 提供与地形配合的线框示例。移植时一起处理依赖，包括机位、几何、镜头区间、天气、控件名称和音频事件。按素材替换室内、街道、海岸等实物和声音。合适的做法是先匹配原图机位，再建允许后退看见的空间。

导出器接受已审查的离线单文件 HTML。查询参数 `?render=1&w=2160` 中的 `w` 是已乘倍率的内部宽度。将 WebGL 渲染器、主要离屏颜色与深度缓冲区、合成画布同步设为 `w × (w*16/9)`，像素比设为 1，勿再乘倍率。保持相机、视场角、动画时间和控件相对大小不变。禁止把低分辨率画面拉伸到目标画布。

设 window.albumDuration 为总秒数，window.albumReady 为 true 表示可导出，window.albumError 为错误说明。实现 window.albumFrame(t)，按递增秒数返回内部渲染尺寸的 JPEG base64 或 data URL。以固定 1/30 秒步进相机和动作。抽帧时也要补算中间状态。window.albumEvents 累积以秒为单位的 t 和 type。雪地用 step 的 depth、leg、run、backward 参数，光景 mode 用 i。其他材质、室内声场等用自己的 --audio 全长混音。HTML 只作为内部渲染工具。

## 按确认后的分镜验收

由制作助手把用户确认的路线、镜头和片头选择写入定制 HTML。新工程使用 `albumRoute` 和 `albumPlan`，在 `albumReady` 前初始化好。片长按需要设置。镜头范围为整片绝对秒数，含起点、不含终点，按时间排列。视角覆盖充分时优先一镜到底。远眺海岬或隔海看岛缺中间角度时优先分镜。下面是含默认片头的 50 秒纯航拍示例。前 5.6 秒为相册操作与建模，之后全程在空中，无 FPV、落地或步行。

```js
window.albumDuration = 50;
window.albumRoute = "aerial";
window.albumPlan = {
  route: window.albumRoute, fpv: false, intro: true, scenes: ["日光","蓝调","入夜"],
  shots: [
    {kind: "high", start: 5.6, end: 15},
    {kind: "dive", start: 15, end: 23},
    {kind: "orbit", start: 23, end: 32},
    {kind: "light", start: 32, end: 50}
  ]
};
window.albumEvents = [];
// 在真实切换发生时记录每一档，包含第一档。
// window.albumEvents.push({t, type:"light", name:activeName});
```

| 路线 | 允许的镜头和必要记录 |
| --- | --- |
| `aerial` 纯航拍 | 只选 `high`、`top`、`orbit`、`dive`、`fpv` 和 `light`。至少一个飞行镜头，全程留在空中，不得有落地或步行事件。 |
| `indoor` 室内 | 可选 `look`、`walk`、`interact`、`light`。可固定机位只看窗外。仅选择 `interact` 时才要求对应的 `interaction` 事件。 |
| `ground` 地面 | 镜头范围同室内。可以只在原地观察，无需飞行、步行或强制互动。 |
| `mixed` 组合 | 按确认的顺序组合镜头。仅在用户明确选择、且有落点依据时加入 `land`。 |

- `land` 只适用于 mixed。按 30 fps 记录相机离地高度 clearance，平地可用 y。起点比结束至少高 0.5 米，末段 20% 的平均单帧高度变化不超过全段峰值的 80%，结束高度大于 0.1 米且不超过 2.5 米。在段内记录 land、landing 或 touchdown。用户明确选择切镜到地面时不需要落地段，在地面段开头标明 `cutBefore: true`。所有落地、互动和光景事件须落在对应时段内，光景名称和顺序按全片核对。
- 新做的完整片在 scenes 写入确认的光景名称及顺序。开启光景时将每档实际生效的时间与 name 记录在 light 或 mode 事件，首档也记录。若用户明确不要切换，省略 scenes 和 light 段。旧项目不声明 scenes 时保留兼容。
- `dive` 表示从高处下降后抬头拉平。它和穿越镜头 `fpv` 独立。仅当选择了 FPV 才填 `fpv: true` 并安排相应时段。`intro` 默认填 `true`。仅当用户明确省去片头时同时填 `intro:false, introOptOut:true`，切勿用 `introPending` 表示用户取消。必须人工复查最终开场。
- 事件在动作发生时写入 `window.albumEvents`。例如开灯时加入 `{t: 2.1, type: "interaction"}`。每个 `interact` 镜头内必须有 `interaction`，每个 `walk` 有 `step`，每个 `light` 有 `light` 或 `mode`。走路、FPV 事件必须在对应时段内。纯航拍禁止 `land`、`landing`、`touchdown`。全片混音由制作助手另做，正式导出传 `--audio`，预演可省略。新路线不调用雪谷混音。
- 所有连续分镜及中间间隙按 30 fps 从 `window.albumCamera()` 读取真实相机，包含静止观察、互动和换光。静止时照实记录相同位置。独立单段的静止观察或互动可省略读数。飞行、落地和步行始终记录。只在平坦地表或海面设为 Y=0 时可省略 `clearance`，脚本会以 y 估算并提示。其余情况提供相机离当前地表或水面的高度，单位米。参考下方相机函数，加入 `clearance: p.y - surfaceY(p.x, p.z)`，其中 `surfaceY` 与场景地形及浪面共用。
- 这些是动画检查值。高空斜俯拍和顶视至少半段分别向下看 15° 和 65°，余高至少 3 米，位移至少 0.25 米。环绕检查水平弧线，穿越检查水平位移。俯冲从至少 3 米余高开始，垂直下降至少 1.5 米。保留加速前的入段，取全段前 12% 的平均下降速度作起点，前 80% 内最快同长窗口至少再快 10%。末段 20% 平均下降速度降至该峰值的 80% 以下，抬头至少 10° 并拉平。飞行帧余高须大于 0.1 米。只有选了步行才检查落脚和水平移动。脚本不能判定真实地形、障碍物、拍摄安全、画面遮挡、实际混音或交互效果。

```sh
node scripts/make_film.cjs /project/scene.html /project/test.mp4 --width 540 --proof --work /project/check
node scripts/check_shots.cjs /project/check/plan.json /project/check/camera.json /project/check/events.json 50
node scripts/make_film.cjs /project/scene.html /project/film.mp4 --audio /project/mix.wav --width 2160 --work /project/full
```

预演仍按时间顺序推进整条动画，防止漏记短暂事件。每镜保留首尾和中间抽帧，交界处额外保留相邻帧，另存 `plan.json`、`camera.json`、`events.json`、`shots-check.json`。上述第二条可独立复查，末尾 50 换成实际片长。逐段看片，核对主体是否清晰、转向和切镜是否合意、互动是否产生结果。核对纯航拍音轨中没有混入脚步。

## 连续路径和分镜切换的验收

- 每个连续段沿同一相机路径运动，速度、姿态、视场角在边界连续。时间留白也需补算真实相机。只有用户明确同意该处切镜或另起地点章节时，才在后一段填写 `{kind:"look",start:12,end:16,cutBefore:true}`。仅这一处断开检查，不能给首段加切镜。默认不填。片头和片尾图文可在三维路径外。
- 视角依据有限时在计划填 `viewSupport:"limited"`，各航拍镜头用 `plateId` 记录实际底图或模型编号。例如 `{kind:"high",start:5.6,end:12,plateId:"oblique"}` 后接 `{kind:"top",start:12,end:18,plateId:"overhead",cutBefore:true}`。正俯必须独立，换底图时标切镜。覆盖充分可用 `continuous`，旧计划可省略。脚本只校验声明。按[画质检查](quality.md)核实真实比例、运动方向、水面和声音。
- 检查报告的 `joins` 列出每个交界、获准切镜标记及连续交界的测量值。检查前后各三帧及中间所有帧。按世界四元数比较朝向，绕过 ±180° 不应误报。每帧转动上限 5°，视场角变化上限 1.5°。交界处旋转增量和视场角增量的变化分别以 0.5° 和 0.25° 为基础容差，再加相邻较大增量的 10%。
- 位置检查会参考前后各四帧的典型步长和速度变化。逐帧比较三维位移向量，区分持续高速俯冲、平滑起停与孤立瞬移。高空还参考局部余高。脚本只能检查提交的相机读数。实际回放每处交界前后各半秒，检查同一地标、地平线、光向、尺度、背景和遮挡。严禁用不同画面叠化掩盖断点。

## 相机接口

在 `albumFrame(t)` 渲染后提供真实相机读数，世界坐标单位为米，Y 向上，角度为度，俯看为负。示例中的 camera 是本帧参与渲染的透视相机。若有父节点，先取世界变换。

```js
window.albumCamera = () => {
  const p = camera.getWorldPosition(new THREE.Vector3());
  const q = camera.getWorldQuaternion(new THREE.Quaternion());
  const e = new THREE.Euler().setFromQuaternion(q, "YXZ");
  return {x:p.x, y:p.y, z:p.z, pitch:e.x*180/Math.PI,
          yaw:e.y*180/Math.PI, roll:e.z*180/Math.PI, fov:camera.fov};
};
```

## 旧工程和雪谷模板

已有 `albumPlan` 的旧片沿用连续路径检查。若用户明确要求保留原有剪辑，逐处复核后在相应后段补 `cutBefore: true`。未标记时默认连续。旧相机记录整段缺少 yaw 时，仍核对已知姿态并提示水平转向未完整验证。尽量从原相机重新导出。无计划的历史模板不会自动做新分镜交界检查，另行回看确认。

旧工程有清单时继续用原素材，确属重制可设 `existingProject: true`。只有可信的自包含历史渲染 HTML 时先检查代码并确认有 albumFrame、albumReady 和 albumDuration，可替换命令中的 --materials 及其参数为 `--reuse-html`。明确说明未重新核验原片素材和站位。普通互动页缺少导出接口时先恢复时间线。手里只有 MP4 可直接剪辑、调色或替换音轨，不能恢复实景几何，需换机位再补原工程或多角度素材。自定 HTML 正式导出一律提供同长 --audio，防止误套默认雪地声音。

以下只适用于无 `albumPlan` 的历史工程和原版雪谷模板。独立 HTML 默认按 `outdoor` 处理，也兼容原来的 `indoor` 和 `custom`。原版标准片的输入框和展开面板分别用 Canvas 2D 的 `fillText` 绘制 GPT-6.3 Astra，保留动画示意。程序检测两处绘制调用，不能证明文字无遮挡。

```sh
node scripts/make_film.cjs /project/scene.html /project/test.mp4 --materials /project/materials.json --proof --width 540 --work /project/check
node scripts/check_flight.cjs /project/check/camera.json
node scripts/make_film.cjs /project/scene.html /project/film.mp4 --materials /project/materials.json --audio /project/mix.wav --width 2160 --work /project/full
```

- 标准片预演和整片导出都在 5.6–15 秒逐帧采样，保存 camera.json 和 flight-check.json。检查连续俯视、明显下降、水平移动、姿态变化和落地减速。仅拉焦、轻微平移或写入 fly 事件不能通过。失败时按具体提示修正轨迹，核实世界单位和相机坐标。不要伪造数据。
- 从 6、8、10、12、14.5 秒附近抽帧连看。确认主体在俯视画面里，雾能穿过，近景产生遮挡，拉起时不穿墙、不擦地，落点与原照同侧。脚本无法判断地形或景物身份。另听风声与脚步是否在落地时自然衔接。
- 旧版 `indoor` 不做航拍检测，旧版 `custom` 和非 50 秒片不套用标准片时间窗。新片按已定分镜填写计划，不要删除计划来绕过校验。

## 交付前

片中黑色白边鼠标按住滑块后连续拖动，在每档停顿，末档停稳才松开。核对滑块与光景同步，不能用逐点点击代替。默认[片尾](ending.md)先单独出第一句英文，换成第二句后再依次出现山形标与地点名、工具署名。按[互动网页验收](interaction.md)断网测试交付网页，两份作品分别验收。

按[选择结果](selection.md)确认光景组内的每个名称、切换顺序和实际光照变化。短片至少逐一检查两种光景，用户明确取消时除外。按用户确认的内容检查开场、镜头交界、互动、光景切换与最后一秒。仅有落地动作时检查落地前后半秒。跟踪同一地标和近远遮挡，核对声画同步。以 ffprobe 核实音视频时长、帧率及尺寸。从最终 MP4 重新抽帧并完整解码，关闭播放器循环确认收尾。任何缩减版均须明确标记。
