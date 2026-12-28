# KiriTori

[![从 Chrome 应用商店安装 KiriTori](https://img.shields.io/badge/Chrome_Web_Store-KiriTori-4285F4?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/kiritori-%E2%80%94-screenshot-ann/aiibdpdkfncgjcmimiedhcchdpgpfcgb)
[![Chrome 应用商店用户数](https://img.shields.io/chrome-web-store/users/aiibdpdkfncgjcmimiedhcchdpgpfcgb?label=Chrome%20users)](https://chromewebstore.google.com/detail/kiritori-%E2%80%94-screenshot-ann/aiibdpdkfncgjcmimiedhcchdpgpfcgb)
[![CI](https://github.com/noritaka1166/kiritori/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/noritaka1166/kiritori/actions/workflows/ci.yml)
[![最新版本](https://img.shields.io/github/v/release/noritaka1166/kiritori)](https://github.com/noritaka1166/kiritori/releases/latest)
[![MIT 许可证](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

*轻松截取，自由编辑，留在本地。*

![KiriTori](docs/images/marquee-1400x560.png)

[English](README.md) | [日本語](README.ja.md) | 简体中文 | [繁體中文](README.zh-TW.md)

KiriTori 是一款基于 Chrome Manifest V3 的本地截图扩展。截图与图像处理均在浏览器内完成，不会将页面内容上传至外部服务。

界面跟随 Chrome 显示语言，支持英语、日语、简体中文和繁体中文；其他语言默认使用英语。更改 Chrome 显示语言后，如有需要请重启 Chrome。

## 安装

**[从 Chrome 应用商店安装 KiriTori](https://chromewebstore.google.com/detail/kiritori-%E2%80%94-screenshot-ann/aiibdpdkfncgjcmimiedhcchdpgpfcgb)**

### 通过 ZIP 文件手动安装

**[下载最新版本](https://github.com/noritaka1166/kiritori/releases/latest)**

在 **Assets** 中选择 `KiriTori-<版本号>.zip`。如果没有此文件，可使用 **Source code (zip)**。

<details>
<summary>解压前验证 SHA-256（可选）</summary>

仅适用于打包发布的 ZIP。将同版本的 `.zip.sha256` 文件保存到同一文件夹，在该文件夹中运行以下命令。请将 `0.3.1` 替换为下载的版本号。

**macOS**

```sh
shasum -a 256 -c KiriTori-0.3.1.zip.sha256
```

**Linux**

```sh
sha256sum -c KiriTori-0.3.1.zip.sha256
```

**Windows (PowerShell)**

```powershell
$zip = 'KiriTori-0.3.1.zip'
$expected = (Get-Content "$zip.sha256" -Raw -ErrorAction Stop).Split(' ')[0]
(Get-FileHash $zip -Algorithm SHA256 -ErrorAction Stop).Hash -eq $expected -and $expected -match '^[a-f0-9]{64}$'
```

仅当结果为 `OK` 或 `True` 时才继续解压。

</details>

在 Chrome 116 或更高版本中手动安装：

1. 解压 ZIP 文件，找到包含 `manifest.json` 的文件夹。
2. 打开 `chrome://extensions` 并启用「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择上面的文件夹。
4. 在普通网页中打开 KiriTori，选择「可见区域」，点击「截图并输出」。默认会打开预览。

## 截图示例

[查看带标注的编辑界面](docs/images/zh-CN/01-editor.png)

<p>
  <a href="docs/images/zh-CN/02-capture.png"><img src="docs/images/zh-CN/02-capture.png" width="49%" alt="选择截图范围"></a>
  <a href="docs/images/zh-CN/03-privacy.png"><img src="docs/images/zh-CN/03-privacy.png" width="49%" alt="自动遮盖个人信息"></a>
</p>
<p>
  <a href="docs/images/zh-CN/04-export.png"><img src="docs/images/zh-CN/04-export.png" width="49%" alt="图片与 PDF 保存设置"></a>
  <a href="docs/images/zh-CN/05-shortcuts.png"><img src="docs/images/zh-CN/05-shortcuts.png" width="49%" alt="键盘快捷键"></a>
</p>

## 截图与输出

<details>
<summary>观看演示（日文界面） · 选择元素并扩大截图范围</summary>

![选择元素并扩大截图范围](docs/zenn/images/kiritori/element.gif)

</details>

截图范围有「可见区域」「选取范围」「页面元素」「整个页面」「可滚动区域」和「翻页截图」六种。使用「选取范围」时，在页面上拖动即可。支持 PNG、JPEG 和 PDF；文件可保存到 Downloads 下的子文件夹。也可将图片以 PNG 格式复制到剪贴板，PDF 仅支持保存为文件。

选择「可滚动区域」，点击表格或列表，再点击「截取此区域」。KiriTori 会从上到下拍摄并拼接当前可见宽度的内容，并在结束或取消后恢复原有滚动位置。区域必须完整显示在视口中。区域内的固定表头仅保留在第一屏，以避免重复；水平滚动隐藏的内容和其他框架内的滚动区域不包含在内。

可立即截图、延迟 3 秒或 5 秒，也可自定义 1～999 秒的延迟。等待时，页面和扩展图标会显示倒计时；可以在此期间打开菜单或工具提示。区域选择和隐藏元素选择会在等待结束后开始。右键菜单、快捷键和网站设置也会使用该等待时间。

选择「页面元素」后指向图片或卡片，点击或按 Enter 截取屏幕内的矩形区域，包括遮挡内容。按 ↑ 选择父元素，↓ 返回，Esc 取消。

关闭预览后，保存或复制成功会在原页面底部显示提示，默认持续 3 秒。选择「保存并复制」时，两项操作都完成后才会提示。

复制时请保持截图页面或编辑器处于活动状态。如果截图页面不支持剪贴板 API，即使关闭预览也会打开编辑器，此时不会保存草稿。

## 翻页截图

<details>
<summary>观看演示（日文界面） · 连续截取三页并在保存 PDF 前预览</summary>

![连续截取三页并在保存 PDF 前预览](docs/zenn/images/kiritori/pages.gif)

</details>

选择「翻页截图」，指定每页的截图范围，再点击网页上的「下一页」按钮。如果只需截取可滚动区域，请先选好该区域。翻页后若无法确认该区域，程序会停止并保存已截取的页面。KiriTori 会依次拍摄各页：PNG、JPEG 保存为编号图片，PDF 保存为一个多页文件。可设置页数上限（1～50 页，默认 20 页）以及翻页后的等待时间（500～10000 毫秒，默认 1500 毫秒），并可在进度界面取消。

如果按钮被禁用或隐藏、页面重复、无法确认按钮或页面没有发生变化，拍摄会停止，并保留已拍摄的页面。加载较慢时可延长等待时间。拍摄期间请保持标签页处于激活状态，且不要改变窗口尺寸。跨来源链接、打开新标签页的链接和部分网站的特殊翻页方式不受支持；总图片尺寸限制同样适用。

启用预览后，可在保存前逐张查看或纵向排列查看所有页面。此模式的预览不支持编辑图片，也不支持复制到剪贴板、隐藏广告或手动隐藏元素。

## 文件名与长页面

文件名可选择页面名、日期和网站名的排列顺序；日期使用本地时间，网站名使用域名。保存位置为 Downloads 下的相对路径，例如 `Screenshots/Research`。可在 Chrome 设置中更改 Downloads 的实际位置。

拍摄整个页面或滚动区域时，可按屏幕高度拆分保存：PNG、JPEG 输出编号文件，PDF 输出多页文件。复制时仍使用完整图片。滚动截图的上限可设置为 1～200 屏，默认 80 屏；达到上限时输出已拍摄的部分。拆分输出仍受总计 8000 万像素、任一边不超过 32000 像素的限制，文字或图片也可能恰好被拆分位置截断。

滚动后的额外等待时间可选择快速（200 毫秒）、标准（600 毫秒）、缓慢（1500 毫秒）或自定义（0～10000 毫秒）。等待滚动稳定及 Chrome 的截图频率限制可能使实际间隔更长。

## 自动遮盖个人信息

<details>
<summary>观看演示（日文界面） · 遮盖邮箱地址和员工编号</summary>

![遮盖邮箱地址和员工编号](docs/zenn/images/kiritori/mask.gif)

</details>

开启自动遮盖后可单独选择邮箱、日本电话号码、疑似卡号、IPv4 和密码框，默认全选。匹配的普通输入框会整框遮盖。

在自定义规则中输入名称和正则表达式（如员工编号 `EMP-\d{6}`）。规则保存在本地，可按网站设置。按原文区分大小写，使用 JavaScript Unicode 模式，不含两侧斜杠，最多200个字符。不支持空字符串匹配、反向引用或重复分组。

开启自动遮盖时会强制预览，不保存编辑草稿。请在输出前检查是否有遗漏。图片中的文字不在检测范围内。如果截图尺寸变化导致无法确认遮盖位置，截图会停止。

每次截图前在本地检测。框架内、跨元素或移动的文字可能遗漏。自动遮盖无法撤销，标题、网址和文件名不会被遮盖。

## 隐藏广告和其他元素

「截图时隐藏广告」默认关闭。启用后，扩展会在拍摄期间暂时隐藏符合常见广告标签、ID、类名或已知广告网络 iframe 特征的元素，拍摄后恢复。它可能遗漏广告，也可能误隐藏其他元素。

还可在拍摄前手动点击选择要隐藏的元素。支持选择多个元素、撤销上一次选择、使用上下方向键切换父子元素，以及完成或取消。拍摄结束或取消后元素会恢复。隐藏元素可能改变页面布局；无法单独选择 iframe 内元素时，可选择整个 iframe。

## 预览与编辑

<details>
<summary>观看演示（日文界面） · 添加红框、箭头和编号</summary>

![添加红框、箭头和编号](docs/zenn/images/kiritori/edit.gif)

</details>

浮动工具栏在滚动时保持可见。点击点状手柄旁的按钮可切换方向。拖动手柄至左右边缘时纵向吸附，至上下边缘时横向吸附，在中间松开则保持当前方向。位置与方向保存在本机。点击手柄可切换左右或上下位置，也可用方向键移动。横向工具栏的设置面板根据空间在上方或下方展开。点击减号最小化，点击小鸟恢复。关闭设置后可再次选择同一工具打开。

「输出前预览和编辑」默认开启。普通截图会打开编辑页，可裁剪并添加箭头、文字、矩形、椭圆、直线、编号标记、马赛克、不透明填充和半透明高亮。关闭预览后通常直接输出。自动遮盖开启时仍会打开预览。

文字可直接点击图片输入；在「选择和调整」中可移动、修改，并拖动白色手柄调整大小、拖动蓝色手柄旋转。箭头、直线和图形也可调整或删除。可从基本色或调色板选择颜色，最多在本机保存 12 个自定义颜色。编号标记按顺序添加，下一编号为现有最大编号加一。

支持撤销、重做和重置；Mac 可使用 `⌘Z` / `⌘⇧Z`，Windows 可使用 `Ctrl+Z` / `Ctrl+Shift+Z` 或 `Ctrl+Y`。马赛克颗粒大小可设置为 2～160 像素，数值越小颗粒越细。马赛克后的文字仍可能被辨认；分享前请检查。填充为不透明矩形，高亮为半透明，不能用于隐藏内容。

预览中的「重新截取」会返回原标签页，可确认或更改上次的设置后再截图。如果设置未自动打开，请点击扩展图标。如需选择区域或手动隐藏元素，须重新选择。原标签页已关闭或已切换至其他页面时无法重新拍摄，恢复的草稿也不能重新拍摄。

## 编辑快捷键

按 `?` 查看当前快捷键。点击键盘图标，选中工具对应的输入框，直接按下想用的键。按 Delete 或 Backspace 清除，然后保存。常用浏览器快捷键和截图快捷键不能分配给工具。系统可能会拦截 Fn 等按键。

| 默认按键 | 工具 |
| --- | --- |
| V / C | 选择和调整 / 裁剪 |
| A / R / O / L | 箭头 / 矩形 / 椭圆 / 直线 |
| N / T | 数字标记 / 文字 |
| B / F / M | 模糊 / 填充遮盖 / 标记 |

用方向键移动选中的标注或调整裁剪位置，每次 1 像素，按住 Shift 时每次 10 像素。按 Delete 或 Backspace 删除选中的标注，按 Esc 取消选择。

## 本地编辑草稿

在弹出窗口的「编辑草稿」中，可设置不保存草稿，或保存 1、7、30 天，默认 7 天。草稿包含原始图片和编辑内容，保存在本机；可从弹出窗口恢复、逐个删除或全部删除。输出后草稿仍保留至过期或被删除，过期草稿在下次打开 KiriTori 时清理。原图包含填充遮盖前的内容，不再需要时请删除草稿。保存期限的变更适用于之后打开的编辑页。

## 截图预设

点击「保存与管理」为当前截图、输出和遮盖设置命名并保存在本机。选择预设后，若已启用网站设置，则仅应用于当前网站，否则应用于共用设置。需要更新时，在「保存与管理」中选择已有预设并点击「覆盖保存」。删除预设不会改变当前设置。

## 网站设置、快捷键与进度

在「高级设置」中启用「保存此网站的设置」后，截图范围、格式、保存位置等设置按主机名保存在本机，重新打开弹出窗口和使用快捷键时自动应用。右键菜单只覆盖截图范围，其余使用网站设置。子域名分别保存；关闭该选项可删除当前网站设置并返回共用设置。

截图开始时弹出窗口会自动关闭。再次点击工具栏图标即可查看进度或取消支持取消的操作。

在弹出窗口中使用 Tab 和方向键选择截图范围与格式，在文本框和下拉框外按 Ctrl+Enter（Mac 为 ⌘+Enter）截图。在编辑工具按钮上按左右键或 Home/End 移动焦点，按 Enter 或空格选择。单页预览时可用左右键翻页。

网页右键菜单提供截图命令，包括翻页截图。默认快捷键为 Windows 的 `Ctrl+Shift+8` 或 Mac 的 `Command+Shift+8`，可在 `chrome://extensions/shortcuts` 中修改。长页面和翻页截图可查看进度并取消；输出开始后不能取消。

弹出窗口在本机保存最近最多 10 条失败记录，包括时间、范围、阶段和可用的原因及处理建议；不记录截图、页面 URL、标题或原始错误信息，可手动清除。如果输出中途失败，部分文件或剪贴板内容可能已经生成。

## 使用指南和设置

在弹出窗口底部点击「使用指南」或「新功能」，可再次查看首次使用指南和更新说明。点击截图按钮上方的摘要，可确认输出位置和遮盖对象。

在「高级设置」中，打开「外观」可选择跟随系统（默认）、浅色或深色。「保存和复制完成通知」可设为 2、3、5 或 10 秒。关闭通知后仍会显示错误。

- 「导出或导入设置」会打开新标签页。请妥善保管包含网站名称和自定义规则的 JSON 文件。只导入自己导出的文件，检查内容后再点击「替换设置」。这会覆盖当前设置和预设。图片、编辑草稿、失败记录和 Chrome 的截图快捷键不在迁移范围内。
- 「重置设置」会清除网站设置和自定义规则，关闭自动遮盖，并将草稿保留期恢复为 7 天。只有勾选「同时删除截图预设」才会删除预设。现有草稿、失败记录和下载的文件都会保留。

## 限制与权限

如需截取本地文件，请在扩展程序的详情页面允许访问文件网址。

Chrome 内部页面、Chrome 网上应用店及其他扩展无法访问的页面无法拍摄。整页和滚动区域截图仅沿垂直方向拼接；固定或粘性元素会在全页拍摄期间暂时隐藏，以避免重复。返回顶部按钮和广告的识别基于常见特征，不保证覆盖所有网站。

- `activeTab`：访问用户调用扩展的标签页。
- `scripting`：显示选择界面并控制页面滚动。
- `downloads`：将文件保存到 Downloads 下。
- `offscreen`：拼接和转换图片。
- `clipboardWrite`：在用户选择时复制图片。
- `contextMenus`：提供网页右键截图命令。
- `storage`：在本机保存并共享截图设置。

[隐私政策（日语、英语）](PRIVACY.md)

## 社区与支持

[提问](https://github.com/noritaka1166/kiritori/discussions/categories/q-a) · [讨论想法](https://github.com/noritaka1166/kiritori/discussions/categories/ideas) · [报告问题与功能请求](https://github.com/noritaka1166/kiritori/issues/new/choose)

[参与开发](CONTRIBUTING.md) · [私下报告安全漏洞](SECURITY.md) · [更新日志](CHANGELOG.md)
