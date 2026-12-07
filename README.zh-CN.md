<p align="center">
  <img src="assets/nocturne-logo.webp" alt="Nocturne Home 标志" width="88" height="88">
</p>

<h1 align="center">Nocturne Home</h1>

<p align="center">
  Nocturne Home 是一套面向小米米家设备的 Home Assistant 深色侧栏面板。手机和桌面都可以查看设备状态、执行常用操作，也可以按房间浏览设备。
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="https://github.com/Vanlee0129/nocturne-home/releases/latest">下载最新版本</a>
</p>

![Nocturne Home 英文桌面总览，展示空调、影音和洗烘控件](docs/images/desktop-overview.webp)

## 功能

- **总览** 集中展示空调遥控、影音、洗烘倒计时，以及设备提供的出水 TDS 和门锁电量。
- **房间与设备** 按 Home Assistant 的区域划分展示设备。设备列表支持按名称、房间或型号搜索。
- **洗烘详情** 展示当前阶段、剩余时间、可用程序及遥控选项。手机上，洗烘设备与程序共用一套底部选择面板。
- **键盘操作** 支持用方向键在常用控件之间移动，也支持通过键盘选择菜单选项。

## 手机预览

| 总览 | 洗烘设备选择 | 烘干机详情 |
| --- | --- | --- |
| ![英文手机总览](docs/images/phone-overview.webp) | ![英文洗烘设备选择抽屉](docs/images/phone-device-picker.webp) | ![英文烘干机详情，包含倒计时、阶段和操作按钮](docs/images/phone-dryer.webp) |

截图使用英文界面和演示设备数据。

## 安装

1. 在 Home Assistant 配置 Xiaomi Home 集成，确认设备已导入，并为设备指定区域。[Xiaomi Home 集成](https://github.com/XiaoMi/ha_xiaomi_home)
2. 从[最新版本](https://github.com/Vanlee0129/nocturne-home/releases/latest)下载 `nocturne-home.zip`。将内含的 `cinema-home-panel` 文件夹解压到 Home Assistant 配置目录的 `www` 下。模块路径应为 `<config>/www/cinema-home-panel/cinema-home-panel.js`，`assets` 文件夹与模块同级。
3. 将以下配置添加到 `configuration.yaml`。已有 `panel_custom` 时，将列表项追加到原有配置下。

   ```yaml
   panel_custom:
     - name: cinema-home-panel
       sidebar_title: Nocturne Home
       sidebar_icon: mdi:home-variant-outline
       url_path: cinema-home
       module_url: /local/cinema-home-panel/cinema-home-panel.js?v=1.0.2
       require_admin: true
   ```

4. 检查配置并重启 Home Assistant，然后在侧栏打开 **Nocturne Home**。[Home Assistant 自定义面板文档](https://www.home-assistant.io/integrations/panel_custom/)

**升级现有面板？** 用安装包内的文件覆盖现有面板，再按上面的配置更新侧栏标题和版本参数。

## 使用

- 将小米设备分配到对应区域。面板中的设备名称和房间名称来自 Home Assistant。
- 面板自动识别兼容的 Xiaomi Home 实体，并显示设备支持的操作。洗烘操作还取决于当前运行阶段及设备的远程控制状态。
- 红外空调可以接收指令，但部分机型不会回传温度。没有读数时，面板显示横线。

## 开发

在仓库根目录使用 Node.js 22 或更高版本运行以下命令。

```sh
npm ci
npm run build
```

构建产物为 `dist/cinema-home-panel.js`。测试本地构建时，按安装章节的目录结构将该文件和 `assets/` 复制到 `<config>/www/cinema-home-panel/`。

## 常见问题

- **设备或按钮没有出现。** 检查 Xiaomi Home 集成、设备区域，以及对应实体在 Home Assistant 中是否可用。
- **页面没有封面图。** 检查 `www/cinema-home-panel/assets/` 是否与 JavaScript 模块同级。
- **页面仍是旧版。** 将 `module_url` 中的版本号改为当前发布版本，然后重启 Home Assistant 并重新加载面板。

## 致谢

README 结构参考 Mushroom。房间插图使用 Google Stitch 生成，截图图标来自 Pictogrammers 的 Material Design Icons。[Mushroom](https://github.com/piitaya/lovelace-mushroom) · [Material Design Icons](https://pictogrammers.com/library/mdi/) · [第三方声明](THIRD_PARTY_NOTICES.md)
