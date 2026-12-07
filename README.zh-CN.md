<p align="center">
  <img src="assets/nocturne-logo.webp" alt="Nocturne Home 标志" width="88" height="88">
</p>

<h1 align="center">Nocturne Home</h1>

<p align="center">
  Nocturne Home 是一套支持手机和桌面的 Home Assistant 控制面板。按房间查看设备，把日常操作集中在一个界面。
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="https://github.com/Vanlee0129/nocturne-home/releases/latest">下载最新版本</a>
</p>

![Nocturne Home 英文桌面总览，展示空调、影音和洗烘控件](docs/images/desktop-overview.webp)

## 功能

- **总览** 集中展示温控、影音、常用设备操作和传感器读数。
- **标准实体** 支持温控模式和目标温度、灯光和开关、影音播放和音量。窗帘、风扇、门锁等设备的更多操作可从实体详情打开。
- **房间与设备** 按 Home Assistant 的区域划分展示设备。设备列表支持按名称、房间或型号搜索。
- **洗烘详情** 在兼容设备上展示阶段、剩余时间和程序控制。手机上的选择器从底部打开。
- **键盘操作** 支持用方向键在常用控件之间移动，也支持通过键盘选择菜单选项。

## 手机预览

| 总览 | 洗烘设备选择 | 烘干机详情 |
| --- | --- | --- |
| ![英文手机总览](docs/images/phone-overview.webp) | ![英文洗烘设备选择抽屉](docs/images/phone-device-picker.webp) | ![英文烘干机详情，包含倒计时、阶段和操作按钮](docs/images/phone-dryer.webp) |

截图使用英文界面和演示设备数据。

## 安装

1. 在 Home Assistant 中通过你使用的集成接入设备，并为设备指定区域。面板也会列出独立实体。
2. 从[最新版本](https://github.com/Vanlee0129/nocturne-home/releases/latest)下载 `nocturne-home.zip`。将内含的 `nocturne-home` 文件夹解压到 Home Assistant 配置目录的 `www` 下。模块路径应为 `<config>/www/nocturne-home/nocturne-home.js`，`assets` 文件夹与模块同级。
3. 将以下配置添加到 `configuration.yaml`。已有 `panel_custom` 时，将列表项追加到原有配置下。

   ```yaml
   panel_custom:
     - name: nocturne-home
       sidebar_title: Nocturne Home
       sidebar_icon: mdi:home-variant-outline
       url_path: cinema-home
       module_url: /local/nocturne-home/nocturne-home.js?v=1.1.0
       require_admin: true
   ```

4. 检查配置并重启 Home Assistant，然后在侧栏打开 **Nocturne Home**。[Home Assistant 自定义面板文档](https://www.home-assistant.io/integrations/panel_custom/)

**升级现有面板？** 解压新版文件夹，用上面的 YAML 替换现有 Nocturne Home 配置项。想保留原来的侧栏网址，可以沿用当前的 `url_path`。

## 使用

- 在 Home Assistant 中为设备或独立实体指定区域。面板中的名称和状态来自 Home Assistant。
- 面板可读取不同集成提供的标准实体。兼容的红外遥控和洗烘设备能显示额外控件，具体取决于对应集成提供的实体和操作。
- 红外空调可以接收指令，但部分机型不会回传温度。没有读数时，面板显示横线。

## 开发

在仓库根目录使用 Node.js 22 或更高版本运行以下命令。

```sh
npm ci
npm run build
```

构建产物为 `dist/nocturne-home.js`。测试本地构建时，按安装章节的目录结构将该文件和 `assets/` 复制到 `<config>/www/nocturne-home/`。

## 常见问题

- **设备或按钮没有出现。** 检查实体是否已启用并在 Home Assistant 中可用，再确认其区域和支持的操作。
- **页面没有封面图。** 检查 `www/nocturne-home/assets/` 是否与 JavaScript 模块同级。
- **页面仍是旧版。** 将 `module_url` 中的版本号改为当前发布版本，然后重启 Home Assistant 并重新加载面板。

## 致谢

README 结构参考 Mushroom。房间插图使用 Google Stitch 生成，截图图标来自 Pictogrammers 的 Material Design Icons。[Mushroom](https://github.com/piitaya/lovelace-mushroom) · [Material Design Icons](https://pictogrammers.com/library/mdi/) · [第三方声明](THIRD_PARTY_NOTICES.md)
