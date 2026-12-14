# 仅用于相册页或指定片段的离线导出

完整展示成片优先使用 [完整渲染](full-film.md) 和 make_film.cjs。以下脚本只导出页面本身或片段。

先检查 Node.js 18+、FFmpeg 的 libx264、Playwright 与 Chromium。脚本从当前工程或已装模块中解析 Playwright。必要时配置 NODE_PATH、CHROME_PATH、FFMPEG_PATH。导出时浏览器离线运行。只渲染已检查的可信页面。

```sh
node scripts/render_album.cjs album.html check.mp4 --width 540 --seconds 2
node scripts/render_album.cjs album.html album.mp4 --audio assets/music.mp3
node scripts/render_album.cjs winter.html flight.mp4 --from 5.5 --seconds 10 --audio assets/music.mp3
```

- 默认 1080 × 1920、30 fps、H.264。宽度须为 18 的倍数，2160 输出为 4K 竖屏。先用低分辨率检查一小段。雪谷使用 WebGL 2，建议用硬件加速。无可用 GPU 时可设 SOFTWARE_GL=1 尝试软件渲染，速度较慢。
- 相册片长等于照片数乘以 seconds。网页中的播放按钮会播放内嵌音乐，导出视频则必须显式传入 --audio ，否则无声。内置钢琴曲约 50 秒，短于影片时余下补静音。若需无缝衔接，先在外部准备全长带淡出的混音。--from 会同时裁切图像和所传音轨。
- 单独的雪谷模板可从第 0 秒顺序渲染至 50 秒。画面前段为模拟操作、建模和飞行。网页中的风、脚步及界面声音不会随画布自动录下。精细混音可读取模板中的 window.albumEvents 与 window.albumClips，按事件时间合成，再将整条音轨交给导出器。
- 制作含漫游的合辑时，先出相册，再从独立场景出目标片段。按同尺寸同帧率在目标页后拼接，给原照留出对照时间。用 FFmpeg 的 trim、setpts、concat 处理视频并重铺完整配乐。不要把单拍相册的导出称作已包含漫游。
- 自建场景可支持查询参数 ?render=1&w=1080，等待资源齐后令 window.albumReady 为 true，给 window.albumDuration 写入总秒数。提供异步 window.albumFrame(t)，返回该秒的 JPEG base64 或 data URL。发生错误时设置 window.albumError。
- 用 ffprobe 核对时长、像素、编码、帧率和音轨。再看片头、中段、尾帧，听每处切换的音量与时机。依赖不足时先交互验收 HTML 并说明视频是否已生成。
