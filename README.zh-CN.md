<p align="center">
  <img src="assets/nocturne-logo.webp" alt="Nocturne Home 标志" width="88" height="88">
</p>

<h1 align="center">Nocturne Home</h1>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=Vanlee0129&amp;repository=nocturne-home&amp;category=plugin"><img alt="HACS 自定义仓库" src="https://img.shields.io/badge/HACS-custom-orange"></a>
  <a href="https://github.com/Vanlee0129/nocturne-home/releases/latest"><img alt="最新版本" src="https://img.shields.io/github/v/release/Vanlee0129/nocturne-home"></a>
  <a href="https://github.com/Vanlee0129/nocturne-home/releases"><img alt="发布包下载量" src="https://img.shields.io/github/downloads/Vanlee0129/nocturne-home/total"></a>
  <a href="https://github.com/Vanlee0129/nocturne-home/actions/workflows/build.yml"><img alt="构建状态" src="https://img.shields.io/github/actions/workflow/status/Vanlee0129/nocturne-home/build.yml?branch=main&amp;label=build"></a>
  <a href="tsconfig.json"><img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-blue?logo=typescript"></a>
</p>

<p align="center">
  Nocturne Home 是一套支持手机和桌面的 Home Assistant 控制面板。按房间查看设备，把日常操作集中在一个界面。
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="https://github.com/Vanlee0129/nocturne-home/releases/latest">下载最新版本</a>
</p>

## 面板组件

点选组件可查看它展示的内容，以及使用哪些 Home Assistant 实体。

- 🏠 [总览](#总览)
- 🌡️ [温控](#温控)
- 📺 [影音](#影音)
- 💡 [灯光与开关](#灯光与开关)
- 🧺 [洗烘](#洗烘)
- 🚪 [房间与设备目录](#房间与设备目录)
- 📊 [实体详情](#实体详情)

### 总览

当客厅有对应传感器时，首页会显示室内温度和湿度。这里也集中展示温控、影音和房间入口。检测到兼容的洗烘设备时会显示洗烘卡片，否则显示常用设备和快捷操作。

![展示温控、影音、洗烘和房间的英文桌面总览](docs/images/desktop-overview.webp)

### 温控

支持在 `climate` 实体提供相应功能时切换运行模式和调整目标温度，也可以通过房间标签切换设备。兼容的单向红外遥控支持电源、温度和风速指令。没有温度读数时显示横线。

![含房间标签、当前温度、目标温度和模式选择器的温控卡片](docs/images/components/climate.webp)

### 影音

支持对 `media_player` 实体执行播放、暂停、静音和音量调节。房间页和设备详情会根据实体能力提供更多控件。

![含电源、播放、音量和设备详情入口的电视控件](docs/images/components/media.webp)

### 灯光与开关

设备列表中的快捷按钮可以开关 `light` 和 `switch` 实体。点选实体行可打开 Home Assistant 提供的完整控件。

![分别带有电源按钮的灯光与开关实体列表](docs/images/components/lights-switches.webp)

### 洗烘

设备集成提供相关数据时，可查看当前阶段、剩余时间和近期完成记录。兼容设备还支持电源、启动、暂停、停止和程序选择。手机上的设备与程序选择器从底部打开。

![展示剩余 42 分钟、运行阶段和程序控件的烘干机详情](docs/images/components/laundry.webp)

### 房间与设备目录

按照 Home Assistant 的区域配置浏览设备，可用名称、所在房间或型号搜索。目录也会列出独立实体。

![带配图和设备数量的房间卡片](docs/images/components/rooms.webp)

![筛选出书房设备的设备目录](docs/images/components/device-directory.webp)

### 实体详情

窗帘、风扇和门锁等设备的更多控件可从 Home Assistant 的实体弹窗打开。洗烘传感器详情会显示 Home Assistant 已记录的近期状态。使用键盘时，可用方向键在面板控件间移动。

![显示当前状态和近期活动的远程控制传感器弹窗](docs/images/components/entity-details.webp)

## 手机预览

| 总览 | 洗烘设备选择 | 烘干机详情 |
| --- | --- | --- |
| ![英文手机总览](docs/images/phone-overview.webp) | ![英文洗烘设备选择抽屉](docs/images/phone-device-picker.webp) | ![英文烘干机详情，包含倒计时、阶段和操作按钮](docs/images/phone-dryer.webp) |

截图使用英文界面和演示设备数据。

## 安装

### 通过 HACS 安装

1. [在 HACS 中打开 Nocturne Home](https://my.home-assistant.io/redirect/hacs_repository/?owner=Vanlee0129&repository=nocturne-home&category=plugin)。也可以在 HACS 的 **自定义仓库** 菜单中添加 `Vanlee0129/nocturne-home`，类型选择 **仪表盘（Dashboard）**。
2. 下载 Nocturne Home，然后按下文添加侧栏入口。

### 手动安装

从[最新版本](https://github.com/Vanlee0129/nocturne-home/releases/latest)下载 `nocturne-home.zip`，将内含的 `nocturne-home` 文件夹解压到 Home Assistant 配置目录的 `www` 下。模块路径为 `<config>/www/nocturne-home/nocturne-home.js`。配置侧栏入口时，将 `module_url` 设置为 `/local/nocturne-home/nocturne-home.js?v=1.2.0`。

### 添加侧栏入口

在 `configuration.yaml` 中添加以下配置。已有 `panel_custom` 时，将列表项追加到原有配置下。切换安装方式时可以沿用现有的 `url_path`，并替换原来的面板条目。

```yaml
panel_custom:
  - name: nocturne-home
    sidebar_title: Nocturne Home
    sidebar_icon: mdi:home-variant-outline
    url_path: nocturne-home
    module_url: /hacsfiles/nocturne-home/nocturne-home.js
    require_admin: true
```

检查配置并重启 Home Assistant，然后在侧栏打开 **Nocturne Home**。[Home Assistant 自定义面板文档](https://www.home-assistant.io/integrations/panel_custom/)

## 使用

- 在 Home Assistant 中为设备或独立实体指定区域。面板中的名称和状态来自 Home Assistant。
- 面板可读取不同集成提供的标准实体。兼容的红外遥控和洗烘设备能显示额外控件，具体取决于对应集成提供的实体和操作。
- 红外空调可以接收指令，但部分机型不会回传温度。没有读数时，面板显示横线。

## 开发

在仓库根目录使用 Node.js 22 或更高版本运行以下命令。

```sh
npm ci
npm run typecheck
npm run build
```

源码位于 `src/`，使用 TypeScript 严格模式检查。构建产物为 `dist/nocturne-home.js`，其中包含配图。修改源码后应重新构建该文件。测试本地构建时，按安装章节的目录结构将该文件复制到 `<config>/www/nocturne-home/`。

## 常见问题

- **设备或按钮没有出现。** 检查实体是否已启用并在 Home Assistant 中可用，再确认其区域和支持的操作。
- **页面仍是旧版。** 通过 HACS 安装时，下载更新后重新加载面板。手动安装时，将 `module_url` 中的版本号改为当前发布版本，再重启 Home Assistant。

## 致谢

README 结构参考 Mushroom。房间插图使用 Google Stitch 生成，截图图标来自 Pictogrammers 的 Material Design Icons。[Mushroom](https://github.com/piitaya/lovelace-mushroom) · [Material Design Icons](https://pictogrammers.com/library/mdi/) · [第三方声明](THIRD_PARTY_NOTICES.md)

## 许可证

项目采用 [MIT 许可证](LICENSE)。[第三方声明](THIRD_PARTY_NOTICES.md)列出了依赖项的许可信息。
