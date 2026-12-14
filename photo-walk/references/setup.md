# 第一次使用和缺少软件时怎么做

把 ZIP 交给电脑端 Codex 时可以直接说

> 请检查并安装 photo-walk。先看看我的电脑已经有什么，只告诉我缺哪些软件、为什么需要、怎样安装。能用现有环境就直接用。补齐后试着画一帧、编一小段视频，不用我的照片，先别做正片。

**只是看片或打开成品网页**　MP4 用播放器看。把 HTML 保存到本机，用支持 WebGL 2 的浏览器打开。手机聊天软件内预览可能禁止脚本，可换电脑上的现代浏览器。无需为观看安装 Skill、Python、FFmpeg 或 3D 软件。只咨询拍法、准备素材，也不用安装渲染软件。

## 给制作助手的检查顺序

1. 先确认操作系统和交付范围。初次安装或开始制作时检查。识别已有 Node、可用工作区运行时、浏览器和媒体工具，优先复用。始终在可信项目目录运行。不加载陌生相册脚本进行环境测试。
2. **先检查能否运行 Node。** 在 macOS 或 Linux 执行 `command -v node`，Windows PowerShell 用 `Get-Command node -ErrorAction SilentlyContinue`。找到后执行 `node --version`。脚本最低 18，新装请选 [Node.js 官网](https://nodejs.org/en/download) 的受支持 LTS 版，带 npm。若系统找不到，先找已提供的工作区运行时。两处都没有才提示安装。安装后重开终端，核对 `node --version` 与 `npm --version`。
3. 按下表选择一条命令。示例从 Skill 根目录运行。若工具装在独立制作目录，则从那里调用 Skill 脚本的绝对路径。静态检查可去掉 `--test`。试跑只对生成的颜色、静音做离线测试，浏览器可能写临时缓存。
4. 检查失败时，用中文只列本次缺的项目、影响、对应本机的一种修复方式和复查结果。先区分路径未找到、浏览器无启动权限、硬件加速不可用、依赖未安装。不要反复安装已有软件。**没有授权时不下载安装或改系统设置。** 已有授权范围内可代为补装，优先项目内安装，避开全局包、管理员权限、系统 Python 和用户原有工程。若需用户登录或操作安装器，给出官网、具体一步和接下来的检查。不得把素材上传去做诊断。
5. 修复后由助手在相同环境重新执行原命令，报告实际通过项和仍有的限制。只看安装列表不能称为试渲通过。就算环境暂时不齐，仍可先做素材评估、位置核对和选镜。有现成网站或成片可先交，说明未完成部分。

| 实际任务 | 自检命令 |
| --- | --- |
| 制作互动页，或只做抽帧预演 | `node scripts/check_setup.cjs --web --test` |
| 正式导出，已有完整混音 | `node scripts/check_setup.cjs --audio --test` |
| 正式导出，用内置自动混音 | `node scripts/check_setup.cjs --test` |

`--web` 仅用于网页制作和浏览器验收。自检的 `--audio` 是模式开关，实际导出要传 `--audio mix.wav`。4K 是可选项，缺 HEVC 时仍可交付 1080p。只缺 Python 混音环境且已有成品音轨时，不必为导出补装 Python。

## 只补缺项

**浏览器渲染**　先复用系统 Chrome、Chromium 或 Windows Edge。可用 `CHROME_PATH` 指向实际可执行文件，macOS 应选应用包内的程序。已有 Playwright 但缺浏览器且无可用系统程序时，在装有该模块的独立工程内运行第二条。新建空的制作工具目录时才运行第一条。

```sh
npm install --save-dev playwright
npx playwright install chromium
```

浏览器安装需要联网。Linux 若提示系统库缺失，按 [Playwright 浏览器安装指南](https://playwright.dev/docs/browsers) 核对支持的系统和缺失库，只有获准安装系统依赖时才使用 `npx playwright install --with-deps chromium`。浏览器能启动而 WebGL 失败时，先检查硬件加速、驱动和本地进程权限。不要关闭浏览器安全隔离。

**视频编码**　需同时找到 `ffmpeg` 和 `ffprobe`。先分别执行 `ffmpeg -version`、`ffprobe -version`。可设 `FFMPEG_PATH`、`FFPROBE_PATH` 指向各自程序。只有一个 ffmpeg 文件无法完成交付校验。

- macOS 已有 Homebrew 时可执行 [`brew install ffmpeg`](https://formulae.brew.sh/formula/ffmpeg)。没有 Homebrew 可从 [FFmpeg 下载页](https://ffmpeg.org/download.html) 的 macOS 构建入口获取两个工具。
- Windows 从 [FFmpeg 下载页](https://ffmpeg.org/download.html) 选择 Windows 构建，解压到个人工具目录，找到 bin 内的 ffmpeg.exe 和 ffprobe.exe。可直接给本次 PowerShell 会话中的两个路径变量赋值，无需永久修改 PATH。
- Debian / Ubuntu 可从系统软件源安装 ffmpeg。其他发行版用其软件管理器。确保带 libx264、AAC 和所需滤镜。

**自动混音**　用 Python 3.10 或更高版本，先检查已有虚拟环境。缺解释器时参考 [Python 下载页](https://www.python.org/downloads/)。在独立的制作工具目录创建[虚拟环境](https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/)。已存在可用环境时跳过创建，只装缺的包。

macOS / Linux

```sh
python3 -m venv .venv
export PYTHON="$PWD/.venv/bin/python"
"$PYTHON" -m pip install numpy scipy soundfile
```

Windows PowerShell

```powershell
py -3 -m venv .venv
$env:PYTHON = (Resolve-Path .\.venv\Scripts\python.exe).Path
& $env:PYTHON -m pip install numpy scipy soundfile
```

若 Windows 没有 py 但已有合适的 python，改用 `python -m venv .venv`。Linux 缺 venv 或 libsndfile 时按发行版提示安装对应组件。再次跑自检确认可读写 24 位 WAV 和 FLAC。

## 交付前再试一次

自检不能代替完整作品测试。先在新的工作目录做 `--proof`，核对光景与机位。按样例帧大小估算整片、音频和两份输出空间。正式导出后解码画面与声音，打开实际交付的 HTML，断网测试鼠标、触屏、复位和各机位。将模拟器与真机结果区分开。不要把 node_modules、.venv、照片、工作目录或系统路径打包给其他人。
