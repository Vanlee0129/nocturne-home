<p align="center">
  <img src="assets/nocturne-logo.webp" alt="Nocturne Home logo" width="88" height="88">
</p>

<h1 align="center">Nocturne Home</h1>

<p align="center">
  A dark, responsive Home Assistant sidebar panel for Xiaomi Home devices. See what's running, reach common controls, and browse devices by room from a phone or desktop.
</p>

<p align="center">
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="https://github.com/Vanlee0129/nocturne-home/releases/latest">Download the latest release</a>
</p>

![Nocturne Home desktop overview in English with climate, media and laundry controls](docs/images/desktop-overview.webp)

## Features

- **Overview** shows climate remotes, media controls, laundry timers, water quality, and door lock battery readings where available.
- **Rooms and devices** follow Home Assistant's area assignments. The device list supports search by name, room, or model.
- **Laundry details** show the current cycle, time remaining, and available program and remote controls. Phone-sized layouts use a shared bottom sheet for device and program selection.
- **Keyboard navigation** supports arrow-key movement between common controls and keyboard selection in menus.

## Mobile preview

| Overview | Laundry picker | Dryer details |
| --- | --- | --- |
| ![Phone overview in English](docs/images/phone-overview.webp) | ![English bottom sheet for choosing a washer or dryer](docs/images/phone-device-picker.webp) | ![English dryer details with time remaining, cycle phases, and actions](docs/images/phone-dryer.webp) |

All screenshots use sample devices and readings.

## Installation

1. Set up Xiaomi Home in Home Assistant, confirm your devices appear, and assign them to areas. [Xiaomi Home integration](https://github.com/XiaoMi/ha_xiaomi_home)
2. Download `nocturne-home.zip` from the [latest release](https://github.com/Vanlee0129/nocturne-home/releases/latest). Extract the included `cinema-home-panel` folder into your Home Assistant configuration directory's `www` folder. The module should be at `<config>/www/cinema-home-panel/cinema-home-panel.js`, with the `assets` folder beside it.
3. Add this entry to `configuration.yaml`. If the file already contains a `panel_custom` section, append the list item under it.

   ```yaml
   panel_custom:
     - name: cinema-home-panel
       sidebar_title: Nocturne Home
       sidebar_icon: mdi:home-variant-outline
       url_path: cinema-home
       module_url: /local/cinema-home-panel/cinema-home-panel.js?v=1.0.2
       require_admin: true
   ```

4. Check the configuration and restart Home Assistant. Open **Nocturne Home** in the sidebar. [Home Assistant custom panel documentation](https://www.home-assistant.io/integrations/panel_custom/)

**Upgrading an existing installation?** Replace the existing panel files with the archive contents, then update the sidebar title and version query using the configuration above.

## Usage

- Assign Xiaomi Home devices to areas to make them appear under the right rooms. Area and device names come from your registry.
- The panel discovers compatible Xiaomi Home entities and shows the controls each device exposes. Laundry actions also depend on the cycle state and the device's remote-control availability.
- IR air conditioner controls can send commands without receiving a temperature reading back. The panel shows a dash for an unavailable reading.

## Development

Run these commands in the repository with Node.js 22 or newer.

```sh
npm ci
npm run build
```

The build writes `dist/cinema-home-panel.js`. To install a development build, copy that file and the `assets/` folder into `<config>/www/cinema-home-panel/` using the layout above.

## Troubleshooting

- **A device or action is missing.** Check the Xiaomi Home integration and area assignment, then verify the corresponding entity is available in Home Assistant.
- **The panel has no artwork.** Check that `www/cinema-home-panel/assets/` is beside the JavaScript module.
- **The panel still shows an older version.** Update the version query in `module_url` to match the release, restart Home Assistant, and reload the panel.

## Credits

The README structure takes inspiration from Mushroom. Room artwork was created with Google Stitch. The example screenshots use Material Design Icons from Pictogrammers. [Mushroom](https://github.com/piitaya/lovelace-mushroom) · [Material Design Icons](https://pictogrammers.com/library/mdi/) · [Third-party notices](THIRD_PARTY_NOTICES.md)
