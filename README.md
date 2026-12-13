# 几何风格动态天气壁纸

基于 Canvas 2D 的几何风格动态天气 Web 壁纸，可离线运行，并适配 Wallpaper Engine。

[v1.1.0](VERSION) · 2026-12-13 · [更新日志](CHANGELOG.md) · [Steam 创意工坊](https://steamcommunity.com/sharedfiles/filedetails/?id=3642026954)

![动态天气效果预览](Wallpaper%20Engine/preview.gif)

## 功能概览

- 共 27 种场景，支持晴、多云、阴、雾、霾、雨、雨夹雪、雪、冰雹、雷、雷暴、风、极光、日出、日落、月亮、太阳雨、彩虹、日食、樱花、萤火虫、枫叶、涟漪、行星、银河、龙卷风和沙尘暴。
- 支持白天/夜晚、自动昼夜、随机昼夜与自动天气切换。
- 支持粒子密度、动画速度、云层漂移、闪电、鼠标倾斜、FPS、DPR 等参数配置。
- 纯静态资源运行，无需构建，适合导入 Wallpaper Engine。
- 默认隐藏调试 UI，可通过 URL 参数开启本地预览控制面板。

### 固定配色的天象

昼夜仍只有白天和晚上。以下十种效果都在“天气”中选择，也能加入自动天气范围。切换昼夜不会重置这些效果。切回原有天气时会使用当前昼夜设置。

| 天气 | `mode` | 画面 | 密度控制 |
|---|---|---|---|
| 极光 | `aurora` | 星空中的青绿与蓝紫光带 | 星点、流星 |
| 日出 | `sunrise` | 浅蓝和杏色天空，左侧朝阳 | 漂浮光点 |
| 日落 | `sunset` | 紫红和橙色天空，右侧夕阳 | 漂浮光点 |
| 月亮 | `moon` | 带光晕的圆月、星空和淡色云层 | 星点、流星 |
| 太阳雨 | `sunshower` | 晴天的旋转光晕与细雨，支持太阳位置设置 | 雨滴 |
| 彩虹 | `rainbow` | 柔和的七色光谱，两端渐隐在缓慢飘动的云层中 | 漂浮光点 |
| 日食 | `eclipse` | 暗色圆盘、旋转日冕与钻石环 | 星点、流星 |
| 萤火虫 | `firefly` | 在夜色中游动的黄绿色光点，开启鼠标倾斜后会避让指针 | 萤火虫 |
| 行星 | `planet` | 带有弧形云纹的行星、倾斜光环与绕行卫星 | 星点、流星 |
| 银河 | `galaxy` | 缓慢转动的蓝紫色星带、星云、闪烁星群和流星 | 星点、流星 |

例如打开 `index.html?debug=1&mode=sunrise` 即可预览。日出、日落是两个可单独选择的动画，自动昼夜中的日出时间和日落时间仍只决定白天和晚上的分界。

### 龙卷风与沙尘暴

- 龙卷风（`tornado`）由低垂的云层、旋转的漏斗云和地面扬尘组成。粒子密度控制绕漏斗上升的碎屑数量。
- 沙尘暴（`sandstorm`）由阵风推动多层沙墙，白天可见朦胧的太阳，夜晚可见暖色月亮。粒子密度控制近处和远处的沙粒数量。

两种天气都支持昼夜切换、动画速度和鼠标倾斜。密度设为 0 时仍保留主体动画。用 `index.html?mode=tornado&time=day` 或 `index.html?mode=sandstorm&time=night` 可直接预览。

### 四季与水面

樱花（`sakura`）和枫叶（`maple`）随风翻转飘落，夜晚会出现月亮。涟漪（`ripple`）有浅青色和深蓝色两种水面，雨点落下时会产生多圈渐淡的波纹。这三种效果跟随原有昼夜设置，密度分别控制花瓣、枫叶和水波数量。

可在浏览器打开 `index.html?mode=galaxy&debug=1` 直接预览银河，或使用 `window.WeatherBG.setMode("galaxy")` 切换。已自定义自动切换范围的用户可以在“自动范围”中勾选新增的场景。

## 项目缘起

我以前很喜欢 [几何天气](https://github.com/WangDaYeeeeee/GeometricWeather) 的动态天气效果，也长期把它作为手机动态壁纸使用。后来这个项目维护变少，新的开发者 Fork 版本 [微风天气](https://github.com/breezy-weather/breezy-weather) 仍在持续维护。

因为 Wallpaper Engine 支持 Web 壁纸，我用 AI 辅助把微风天气中的动态天气效果迁移到了 Web 版，于是有了这个项目。

## 使用方式

### Wallpaper Engine

在 Wallpaper Engine 中创建或导入 Web 壁纸，入口文件选择：

```text
Wallpaper Engine/index.html
```

项目资源均为本地相对路径，导入后无需网络请求。

### 浏览器本地预览

可以直接打开：

```text
Wallpaper Engine/index.html
```

也可以在项目根目录启动静态服务器：

```bash
python3 -m http.server 8080
```

然后访问：

```text
http://localhost:8080/Wallpaper%20Engine/
```

常用预览示例：

```text
http://localhost:8080/Wallpaper%20Engine/?mode=rain&time=night&debug=1
```

## 常用配置

| 配置 | 说明 | 常用值 |
| --- | --- | --- |
| `mode` | 天气模式 | `clear` / `cloud` / `cloudy` / `rain` / `snow` / `thunderstorm` 等 |
| `timeofday` | 昼夜模式 | `day` / `night` |
| `particledensity` | 当前天气粒子密度 | `0 ~ 2` |
| `speed` | 当前天气动画速度 | `0.25 ~ 5` |
| `fpslimit` | 帧率上限 | `0` 跟随 Wallpaper Engine 全局 FPS，手动档优先使用所选帧率 |
| `dprlevel` | 渲染像素密度 | `auto` 最高质量；固定档位可降显存和填充压力 |
| `transitionms` | 场景切换过渡时间 | `0 ~ 4000` 毫秒 |
| `showfps` | 显示 FPS 叠层 | `true` / `false` |

天气模式兼容两套命名：

| 外部推荐名 | 当前实现兼容名 | 说明 |
| --- | --- | --- |
| `partly_cloudy` | `cloud` | 多云 |
| `overcast` | `cloudy` | 阴 |

## Wallpaper Engine 属性清单与映射

在 Wallpaper Engine 的“壁纸设置 > 属性”中添加以下用户属性。字段名需与表格一致，建议统一小写。

| WE 字段名 | 类型 | 建议范围/枚举 | 默认值 | 说明 | Config 字段 |
| --- | --- | --- | --- | --- | --- |
| `mode` | 选项 | `clear` / `cloud(partly_cloudy)` / `cloudy(overcast)` / `fog` / `haze` / `rain` / `sleet` / `snow` / `hail` / `thunder` / `thunderstorm` / `wind` / `aurora` / `sunrise` / `sunset` / `moon` / `sunshower` / `rainbow` / `eclipse` / `sakura` / `firefly` / `maple` / `ripple` / `planet` / `galaxy` / `tornado` / `sandstorm` | `clear` | 天气模式；括号内为外部 API 兼容别名 | `weather` |
| `timeofday` | 选项 | `day` / `night` | `day` | 昼夜模式 | `time` |
| `autotime` | 开关 | `true` / `false` | `false` | 自动昼夜切换，使用日出/日落时间 | `autoTime` |
| `randomtime` | 开关 | `true` / `false` | `false` | 自动切换天气时随机切换昼夜 | `randomTime` |
| `sunrisetime` | 文本 | `HH:MM` | `06:00` | 日出时间 | `sunriseTime` |
| `sunsettime` | 文本 | `HH:MM` | `18:00` | 日落时间 | `sunsetTime` |
| `autoweather` | 开关 | `true` / `false` | `false` | 自动切换天气 | `autoWeather` |
| `autoweatherinterval` | 选项 | `0.5` / `1` / `5` / `10` / `15` / `30` / `60` | `5` | 自动切换间隔，单位分钟 | `autoWeatherInterval` |
| `autoweatherrange` | 文本 | 逗号分隔的天气列表 | 全部天气 | 自动切换天气范围 | `autoWeatherRange` |
| `autoweatherclear` | 开关 | `true` / `false` | `true` | 自动切换范围：晴 | `autoWeatherRange` |
| `autoweathercloud` | 开关 | `true` / `false` | `true` | 自动切换范围：多云 | `autoWeatherRange` |
| `autoweathercloudy` | 开关 | `true` / `false` | `true` | 自动切换范围：阴 | `autoWeatherRange` |
| `autoweatherfog` | 开关 | `true` / `false` | `true` | 自动切换范围：雾 | `autoWeatherRange` |
| `autoweatherhaze` | 开关 | `true` / `false` | `true` | 自动切换范围：霾 | `autoWeatherRange` |
| `autoweatherrain` | 开关 | `true` / `false` | `true` | 自动切换范围：雨 | `autoWeatherRange` |
| `autoweathersleet` | 开关 | `true` / `false` | `true` | 自动切换范围：雨夹雪 | `autoWeatherRange` |
| `autoweathersnow` | 开关 | `true` / `false` | `true` | 自动切换范围：雪 | `autoWeatherRange` |
| `autoweatherhail` | 开关 | `true` / `false` | `true` | 自动切换范围：冰雹 | `autoWeatherRange` |
| `autoweatherthunder` | 开关 | `true` / `false` | `true` | 自动切换范围：雷 | `autoWeatherRange` |
| `autoweatherthunderstorm` | 开关 | `true` / `false` | `true` | 自动切换范围：雷暴 | `autoWeatherRange` |
| `autoweatherwind` | 开关 | `true` / `false` | `true` | 自动切换范围：风 | `autoWeatherRange` |
| `autoweatheraurora` | 开关 | `true` / `false` | `true` | 自动切换范围（极光） | `autoWeatherRange` |
| `autoweathersunrise` | 开关 | `true` / `false` | `true` | 自动切换范围（日出） | `autoWeatherRange` |
| `autoweathersunset` | 开关 | `true` / `false` | `true` | 自动切换范围（日落） | `autoWeatherRange` |
| `autoweathermoon` | 开关 | `true` / `false` | `true` | 自动切换范围（月亮） | `autoWeatherRange` |
| `autoweathersunshower` | 开关 | `true` / `false` | `true` | 自动切换范围（太阳雨） | `autoWeatherRange` |
| `autoweatherrainbow` | 开关 | `true` / `false` | `true` | 自动切换范围（彩虹） | `autoWeatherRange` |
| `autoweathereclipse` | 开关 | `true` / `false` | `true` | 自动切换范围（日食） | `autoWeatherRange` |
| `autoweathersakura` | 开关 | `true` / `false` | `true` | 自动切换范围（樱花） | `autoWeatherRange` |
| `autoweatherfirefly` | 开关 | `true` / `false` | `true` | 自动切换范围（萤火虫） | `autoWeatherRange` |
| `autoweathermaple` | 开关 | `true` / `false` | `true` | 自动切换范围（枫叶） | `autoWeatherRange` |
| `autoweatherripple` | 开关 | `true` / `false` | `true` | 自动切换范围（涟漪） | `autoWeatherRange` |
| `autoweatherplanet` | 开关 | `true` / `false` | `true` | 自动切换范围（行星） | `autoWeatherRange` |
| `autoweathergalaxy` | 开关 | `true` / `false` | `true` | 自动切换范围（银河） | `autoWeatherRange` |
| `autoweathertornado` | 开关 | `true` / `false` | `true` | 自动切换范围（龙卷风） | `autoWeatherRange` |
| `autoweathersandstorm` | 开关 | `true` / `false` | `true` | 自动切换范围（沙尘暴） | `autoWeatherRange` |
| `animate` | 开关 | `true` / `false` | `true` | 当前天气动画开关 | `perWeather.<weather>.animate` |
| `particledensity` | 滑块 | `0 ~ 2` | `1` | 当前天气粒子密度 | `perWeather.<weather>.density` |
| `speed` | 滑块 | `0.25 ~ 5` | `1` | 当前天气速度缩放 | `perWeather.<weather>.speed` |
| `clouddrift` | 开关 | `true` / `false` | `true` | 当前天气云层移动 | `perWeather.<weather>.cloudDrift` |
| `clouddriftdirection` | 选项 | `left` / `right` / `random` | `random` | 当前天气云层移动方向 | `perWeather.<weather>.cloudDriftDirection` |
| `clouddriftspeed` | 滑块 | `0 ~ 10` | `1` | 当前天气云层移动速度 | `perWeather.<weather>.cloudDriftSpeed` |
| `flash` | 开关 | `true` / `false` | `true` | 当前天气闪电闪屏，仅雷/雷暴有效 | `perWeather.<weather>.flash` |
| `sunpos` | 选项 | `left` / `center` / `right` | `right` | 太阳位置（晴、太阳雨） | `sunPos` |
| `tilt` | 开关 | `true` / `false` | `false` | 鼠标倾斜 | `tilt` |
| `tiltx` | 滑块 | `0 ~ 2` | `1` | 左右倾斜强度 | `tiltX` |
| `tilty` | 滑块 | `0 ~ 2` | `1` | 上下倾斜强度 | `tiltY` |
| `resetstorage` | 开关 | `true` / `false` | `false` | 清除本地 `localStorage`，一次性触发 | - |
| `fpslimit` | 选项 | `0` / `30` / `45` / `60` / `90` / `120` / `144` | `0` | 帧率上限；`0` 跟随 WE 全局 FPS | `fpsLimit` |
| `dprlevel` | 选项 | `auto` / `2` / `1.5` / `1.25` / `1` / `0.75` / `0.5` | `auto` | DPR 档位；`auto` 跟随设备 DPR 追求最高质量，固定档位作为上限/降档 | `dprLevel` |
| `transitionms` | 滑块 | `0 ~ 4000` | `800` | 场景切换过渡时间，单位毫秒 | `transitionMs` |
| `showfps` | 开关 | `true` / `false` | `false` | 是否显示 FPS | `showFps` |

Wallpaper Engine 还会通过 `applyGeneralProperties` 下发全局 FPS：

| WE 字段 | Config 字段 | 说明 |
| --- | --- | --- |
| `fps` | `fpsLimit` | 仅自动档（`fpslimit=0`）使用全局帧率，手动档保留所选帧率 |

## 全局设置与天气设置

全局设置会影响所有天气：

- `mode`
- `timeofday`
- `autotime`
- `randomtime`
- `sunrisetime`
- `sunsettime`
- `sunpos`
- `autoweather`
- `autoweatherinterval`
- `autoweather*`
- `tilt`
- `tiltx`
- `tilty`
- `fpslimit`
- `showfps`
- `dprlevel`
- `transitionms`
- `resetstorage`

天气设置只影响当前天气：

- `animate`
- `particledensity`
- `speed`
- `clouddrift`：仅云/阴/雾/霾/雷有效
- `clouddriftdirection`：仅云/阴/雾/霾/雷有效
- `clouddriftspeed`：仅云/阴/雾/霾/雷有效
- `flash`：仅雷/雷暴有效

## URL 参数

URL 参数主要用于浏览器预览和调试：

| 参数 | 说明 |
| --- | --- |
| `mode` | 天气模式，支持 `clear` / `cloud` / `cloudy` / `fog` / `haze` / `rain` / `sleet` / `snow` / `hail` / `thunder` / `thunderstorm` / `wind` / `aurora` / `sunrise` / `sunset` / `moon` / `sunshower` / `rainbow` / `eclipse` / `sakura` / `firefly` / `maple` / `ripple` / `planet` / `galaxy` / `tornado` / `sandstorm`，也兼容 `partly_cloudy` / `overcast` |
| `time` | `day` 或 `night` |
| `autoTime` | `1` 或 `true` 开启自动昼夜 |
| `dpr` | DPR 档位，支持 `auto` / `2` / `1.5` / `1.25` / `1` / `0.75` / `0.5` |
| `particleDensity` | 当前天气粒子密度，范围 `0 ~ 2` |
| `transition` | 切换过渡时间，单位毫秒 |
| `autoWeatherRange` | 自动切换天气范围，逗号分隔 |
| `debug` | `1` 显示调试 UI |
| `fps` | 帧率上限，`0` 表示自动 |
| `showFps` | `1` 显示 FPS 叠层 |

## Web 内部 API

项目会在全局暴露 `window.WeatherBG`：

```js
window.WeatherBG.setMode("rain", 800);
window.WeatherBG.setTimeOfDay("night");
window.WeatherBG.setIntensity(1.2);
window.WeatherBG.setWind(2);
window.WeatherBG.setQuality("1");
```

| API | 说明 |
| --- | --- |
| `setMode(mode, transitionMs = 800)` | 切换天气；`partly_cloudy` 会兼容为 `cloud`，`overcast` 会兼容为 `cloudy` |
| `setTimeOfDay('day'|'night')` | 切换昼夜 |
| `setAutoTime(enabled)` | 开启或关闭自动昼夜 |
| `setIntensity(x)` | 设置当前天气粒子密度，范围 `0 ~ 2` |
| `setWind(x)` | 设置风天气的速度强度，范围 `0.25 ~ 5` |
| `setDprLevel(level)` | 设置 DPR 档位 |
| `setQuality(level)` | 设置 DPR 档位，等同于 `setDprLevel(level)` |
| `getState()` | 读取当前配置与画布状态 |
| `destroy()` | 停止渲染和计时器、解绑事件、释放画布，重新加载页面可再次启动 |

## 调试与性能说明

- `debug=1` 会显示调试 UI；默认运行时不显示控制面板。
- `showfps=true` 会显示 FPS 与 DT，便于判断限帧是否生效。
- 帧率限制只减少更新/渲染次数，动画速度由时间步长决定，不会随帧率变化而变慢。
- `dprlevel=auto` 会跟随设备 DPR，画质最高；固定 DPR 档位会限制渲染像素密度，降低显存与填充压力。
- `resetstorage` 为一次性触发：清空本地配置后恢复默认值，等待 Wallpaper Engine 下发新配置再覆盖。
- 自动昼夜不读取系统位置，请手动配置 `sunrisetime` / `sunsettime`。

### 渲染与休眠

- 关闭动画后，当前过渡和倾斜平滑结束时停止请求帧。调整设置、移动鼠标（开启倾斜时）、自动切换天气或昼夜都能唤醒画面。此时 FPS 显示为 0 属于正常行为。
- 页面隐藏时暂停绘制，恢复时使用最新配置。仅失去焦点不会暂停。拖动窗口时画布随窗口铺满，尺寸稳定 80 毫秒后重新分配缓冲区。
- `WeatherBG.getState().effectiveFps` 是当前生效的帧率上限，0 表示跟随浏览器刷新。`fpsLimit` 保留选定值。例如全局设为 30 时，壁纸手动选 90 会以 90 FPS 为目标，切回自动后立即跟随最新全局值。实际帧率还受宿主调度、显示器刷新率和渲染性能影响。
- 调整密度时分层复用粒子，容量受密度上限约束。连续修改配置时每 150 毫秒合并一次存储写入，隐藏页面或销毁前刷新待保存的数据。

### 开发回归测试

在可加载 Playwright 和 Chromium 的 Node.js 环境下，从仓库根目录运行 `node tests/render.cjs`。使用本机 Chrome 时可设置环境变量 `CHROME_PATH` 指向可执行文件。脚本使用离线浏览器与模拟时钟，验证限帧、休眠、昼夜切换、粒子复用和资源释放。脚本及测试依赖无需导入 Wallpaper Engine。

如有优化前的壁纸副本，运行 `node tests/compare.cjs "稳定版壁纸目录"`。该目录应包含原来的 `index.html` 和 `src/`。脚本在两个隔离的测试页面中使用相同随机序列和模拟时钟，按基线版本的场景顺序对比昼夜、过渡、默认及双倍密度，每种天气共 6 组画布像素。实际显示帧率仍需在 Wallpaper Engine 中确认。

## 版本与发布

在 Wallpaper Engine 中选中壁纸，滚动到属性面板底部的“关于壁纸”即可查看版本号和更新日期。桌面画面不会显示版本信息。

仓库根目录的 `VERSION` 记录发布版本号，`CHANGELOG.md` 按时间倒序记录更新。更新版本时，同步修改本页、`Wallpaper Engine/project.json` 的介绍和各语言的“关于壁纸”文字。保留项目顶层的数值字段 `version`。运行 `node tests/version.cjs` 可检查版本和日期是否一致。

发布时打开已关联原创意工坊条目的本地项目，保留其 `workshopid`、`workshopurl` 和可见性设置。确认编辑器显示“发布更新”，再提交。仓库的更新日志不会自动同步到 Steam。

## 目录结构

```text
.
├── README.md
├── VERSION
├── CHANGELOG.md
├── tests/
├── Wallpaper Engine/
│   ├── index.html
│   ├── preview.gif
│   ├── project.json
│   └── src/
└── ui-weather-view/
```

关键目录说明：

- `Wallpaper Engine/index.html`：Wallpaper Engine Web 壁纸入口。
- `Wallpaper Engine/src/`：天气效果、配置、UI 与 WE 适配代码。
- `Wallpaper Engine/src/we-adapter.js`：Wallpaper Engine 属性监听与 `window.WeatherBG` API。
- `ui-weather-view/`：微风天气动态天气效果代码备份。

## 特别鸣谢

- [几何天气](https://github.com/WangDaYeeeeee/GeometricWeather)
- [微风天气](https://github.com/breezy-weather/breezy-weather)
