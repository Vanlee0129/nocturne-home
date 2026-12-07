<p align="center">
  <img src="assets/nocturne-logo.webp" alt="Nocturne Home logo" width="88" height="88">
</p>

<h1 align="center">Nocturne Home</h1>

<p align="center">
  <a href="https://my.home-assistant.io/redirect/hacs_repository/?owner=Vanlee0129&amp;repository=nocturne-home&amp;category=plugin"><img alt="HACS custom repository" src="https://img.shields.io/badge/HACS-custom-orange"></a>
  <a href="https://github.com/Vanlee0129/nocturne-home/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Vanlee0129/nocturne-home"></a>
  <a href="https://github.com/Vanlee0129/nocturne-home/releases"><img alt="Release downloads" src="https://img.shields.io/github/downloads/Vanlee0129/nocturne-home/total"></a>
  <a href="https://github.com/Vanlee0129/nocturne-home/actions/workflows/build.yml"><img alt="Build status" src="https://img.shields.io/github/actions/workflow/status/Vanlee0129/nocturne-home/build.yml?branch=main&amp;label=build"></a>
  <a href="tsconfig.json"><img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-blue?logo=typescript"></a>
</p>

<p align="center">
  A responsive control panel for Home Assistant. Browse your home by room and keep everyday controls within reach on mobile or desktop.
</p>

<p align="center">
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="https://github.com/Vanlee0129/nocturne-home/releases/latest">Download the latest release</a>
</p>

## Panel components

Choose a component below to see what it displays and which Home Assistant entities it uses.

- 🏠 [Overview](#overview)
- 🌡️ [Climate](#climate)
- 📺 [Media](#media)
- 💡 [Lights and switches](#lights-and-switches)
- 🧺 [Laundry](#laundry)
- 🚪 [Rooms and device directory](#rooms-and-device-directory)
- 📊 [Entity details](#entity-details)

### Overview

See indoor temperature and humidity when the living room has matching sensors. The page also includes climate and media controls and quick access to rooms. It shows a laundry card when a compatible appliance is found, or a device shortlist with common controls.

![English desktop overview showing climate, media, laundry and rooms](docs/images/desktop-overview.webp)

### Climate

Control a `climate` entity's HVAC mode and target temperature where supported. Change rooms with the room tabs. Compatible one-way infrared controllers expose power, temperature and fan commands. A dash appears when there is no temperature reading.

![Climate card with room tabs, current temperature, target temperature and the mode picker](docs/images/components/climate.webp)

### Media

Play, pause, mute and adjust volume on supported `media_player` entities. Room and device views expose additional controls according to the entity's capabilities.

![TV controls with power, playback, volume and a device details link](docs/images/components/media.webp)

### Lights and switches

Turn `light` and `switch` entities on or off from device lists that show quick controls. Open the entity row for the full Home Assistant controls.

![Entity list with a light and a switch, each with a power button](docs/images/components/lights-switches.webp)

### Laundry

See cycle stage, remaining time and recent completed cycles when the appliance integration exposes the relevant data. Compatible devices can also expose power, start, pause, stop and program controls. The device and program pickers open as bottom sheets on phones.

![Dryer detail with a 42-minute countdown, cycle stages and program controls](docs/images/components/laundry.webp)

### Rooms and device directory

Browse devices using your Home Assistant area assignments. Search the directory by device name, room or model. Standalone entities can appear in the directory too.

![Room cards with artwork and device counts](docs/images/components/rooms.webp)

![Device directory filtered to devices in the study](docs/images/components/device-directory.webp)

### Entity details

Open Home Assistant's entity dialog for more controls, including covers, fans and locks. Laundry sensor details show recent history when Home Assistant has recorded it. On a keyboard, use the arrow keys to move between panel controls.

![Remote control sensor dialog with its current state and recent activity](docs/images/components/entity-details.webp)

## Mobile preview

| Overview | Laundry picker | Dryer details |
| --- | --- | --- |
| ![Phone overview in English](docs/images/phone-overview.webp) | ![English bottom sheet for choosing a washer or dryer](docs/images/phone-device-picker.webp) | ![English dryer details with time remaining, cycle phases, and actions](docs/images/phone-dryer.webp) |

All screenshots use sample devices and readings.

## Installation

### Install with HACS

1. [Open Nocturne Home in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=Vanlee0129&repository=nocturne-home&category=plugin). You can also add `Vanlee0129/nocturne-home` through the HACS **Custom repositories** menu and select **Dashboard**.
2. Download Nocturne Home, then add the sidebar entry below.

### Install manually

Download `nocturne-home.zip` from the [latest release](https://github.com/Vanlee0129/nocturne-home/releases/latest). Extract the included `nocturne-home` folder into your Home Assistant configuration directory's `www` folder. The module should be at `<config>/www/nocturne-home/nocturne-home.js`. Use `/local/nocturne-home/nocturne-home.js?v=1.2.0` as the `module_url` in the sidebar setup below.

### Add the sidebar entry

Add this entry to `configuration.yaml`. If the file already contains a `panel_custom` section, append the list item under it. When switching installation methods, replace the existing entry and keep its `url_path` to retain the sidebar URL.

```yaml
panel_custom:
  - name: nocturne-home
    sidebar_title: Nocturne Home
    sidebar_icon: mdi:home-variant-outline
    url_path: nocturne-home
    module_url: /hacsfiles/nocturne-home/nocturne-home.js
    require_admin: true
```

Check the configuration and restart Home Assistant. Open **Nocturne Home** in the sidebar. [Home Assistant custom panel documentation](https://www.home-assistant.io/integrations/panel_custom/)

## Usage

- Assign devices or individual entities to Home Assistant areas. Their names and states come from Home Assistant.
- Nocturne Home discovers standard entities across integrations. Extra controls for compatible IR remotes and laundry appliances depend on the entities and actions that the integration exposes.
- IR air conditioner controls can send commands without receiving a temperature reading back. The panel shows a dash for an unavailable reading.

## Development

Run these commands in the repository with Node.js 22 or newer.

```sh
npm ci
npm run typecheck
npm run build
```

The source is in `src/`. Type checking uses TypeScript strict mode. The build writes `dist/nocturne-home.js` with the artwork embedded. Regenerate it after changing the source. To install a development build, copy that file into `<config>/www/nocturne-home/` using the layout above.

## Troubleshooting

- **A device or action is missing.** Check that the entity is enabled and available in Home Assistant, then confirm its area assignment and supported actions.
- **The panel still shows an older version.** After updating through HACS, reload the panel. For manual installations, update the version query in `module_url` to match the release, then restart Home Assistant.

## Credits

The README structure takes inspiration from Mushroom. Room artwork was created with Google Stitch. The example screenshots use Material Design Icons from Pictogrammers. [Mushroom](https://github.com/piitaya/lovelace-mushroom) · [Material Design Icons](https://pictogrammers.com/library/mdi/) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## License

Nocturne Home is available under the [MIT License](LICENSE). See the [third-party notices](THIRD_PARTY_NOTICES.md) for bundled dependencies.
