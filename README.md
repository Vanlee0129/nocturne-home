<p align="center">
  <img src="assets/nocturne-logo.webp" alt="Nocturne Home logo" width="88" height="88">
</p>

<h1 align="center">Nocturne Home</h1>

<p align="center">
  A responsive control panel for Home Assistant. Browse your home by room and keep everyday controls within reach on mobile or desktop.
</p>

<p align="center">
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="https://github.com/Vanlee0129/nocturne-home/releases/latest">Download the latest release</a>
</p>

![Nocturne Home desktop overview in English with climate, media and laundry controls](docs/images/desktop-overview.webp)

## Features

- **Overview** brings together climate, media, quick device controls, and selected sensor readings.
- **Standard entities** provide climate modes and setpoints, light and switch toggles, and media playback and volume. Open a device's entity details for additional controls, including covers, fans, and locks.
- **Rooms and devices** follow Home Assistant's area assignments. The device list supports search by name, room, or model.
- **Laundry details** show the cycle, time remaining, and program controls on supported appliances. On phones, selectors open in a bottom sheet.
- **Keyboard navigation** supports arrow-key movement between common controls and keyboard selection in menus.

## Mobile preview

| Overview | Laundry picker | Dryer details |
| --- | --- | --- |
| ![Phone overview in English](docs/images/phone-overview.webp) | ![English bottom sheet for choosing a washer or dryer](docs/images/phone-device-picker.webp) | ![English dryer details with time remaining, cycle phases, and actions](docs/images/phone-dryer.webp) |

All screenshots use sample devices and readings.

## Installation

1. Add devices through the integrations you use in Home Assistant, then assign them to areas. The panel also lists standalone entities.
2. Download `nocturne-home.zip` from the [latest release](https://github.com/Vanlee0129/nocturne-home/releases/latest). Extract the included `nocturne-home` folder into your Home Assistant configuration directory's `www` folder. The module should be at `<config>/www/nocturne-home/nocturne-home.js`, with the `assets` folder beside it.
3. Add this entry to `configuration.yaml`. If the file already contains a `panel_custom` section, append the list item under it.

   ```yaml
   panel_custom:
     - name: nocturne-home
       sidebar_title: Nocturne Home
       sidebar_icon: mdi:home-variant-outline
       url_path: cinema-home
       module_url: /local/nocturne-home/nocturne-home.js?v=1.1.0
       require_admin: true
   ```

4. Check the configuration and restart Home Assistant. Open **Nocturne Home** in the sidebar. [Home Assistant custom panel documentation](https://www.home-assistant.io/integrations/panel_custom/)

**Upgrading an existing installation?** Extract the new folder and replace your existing Nocturne Home entry with the YAML above. Use your current `url_path` if you want to keep the same sidebar URL.

## Usage

- Assign devices or individual entities to Home Assistant areas. Their names and states come from Home Assistant.
- Nocturne Home discovers standard entities across integrations. Extra controls for compatible IR remotes and laundry appliances depend on the entities and actions that the integration exposes.
- IR air conditioner controls can send commands without receiving a temperature reading back. The panel shows a dash for an unavailable reading.

## Development

Run these commands in the repository with Node.js 22 or newer.

```sh
npm ci
npm run build
```

The build writes `dist/nocturne-home.js`. To install a development build, copy that file and the `assets/` folder into `<config>/www/nocturne-home/` using the layout above.

## Troubleshooting

- **A device or action is missing.** Check that the entity is enabled and available in Home Assistant, then confirm its area assignment and supported actions.
- **The panel has no artwork.** Check that `www/nocturne-home/assets/` is beside the JavaScript module.
- **The panel still shows an older version.** Update the version query in `module_url` to match the release, restart Home Assistant, and reload the panel.

## Credits

The README structure takes inspiration from Mushroom. Room artwork was created with Google Stitch. The example screenshots use Material Design Icons from Pictogrammers. [Mushroom](https://github.com/piitaya/lovelace-mushroom) · [Material Design Icons](https://pictogrammers.com/library/mdi/) · [Third-party notices](THIRD_PARTY_NOTICES.md)
