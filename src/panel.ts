import { LitElement, html, nothing, unsafeCSS } from "lit";
import type { PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { climateTarget, displayHistoryState, displayState, domain, entityIcon, entityLabel, hasMedia, homeStatus, indoorConditions, laundryEntities, laundryStatus, organize, quickToggle, remoteActions, usable, weatherNow } from "./home.js";
import type { Device, Home, LaundryConfig, LaundryStatus, MediaDevice, RemoteAction, Room } from "./home.js";
import { isFiniteNumber, stateFor } from "./home-assistant.js";
import type { EntityEntry, EntityId, HistoryState, HomeAssistant, MediaCommand, Registry, ServiceCommand, Unsubscribe } from "./home-assistant.js";
import { moveDirectionalFocus } from "./directional-focus.js";
import { panelSelect } from "./panel-select.js";
import css from "./panel.css";
import tokens from "./tokens.css";
import bedroomArt from "../assets/bedroom.webp";
import kitchenArt from "../assets/kitchen.webp";
import livingCover from "../assets/living-cover.webp";
import mobileLivingCover from "../assets/mobile-living-cover.webp";
import logo from "../assets/nocturne-logo.webp";
import studyArt from "../assets/study.webp";

const icon = (name: string) => html`<ha-icon .icon=${name} aria-hidden="true"></ha-icon>`;
const roomUrl = (room: Room) => `#room/${encodeURIComponent(room.id)}`;
const deviceUrl = (device: Device) => `#device/${encodeURIComponent(device.id)}`;
const countDevices = (count: number) => `${count} ${count === 1 ? "device" : "devices"}`;
const navigation = [
  ["overview", "Overview"],
  ["rooms", "Rooms"],
  ["devices", "Devices"],
];

const features = { pause: 1, volume: 4, mute: 8, previous: 16, next: 32, on: 128, off: 256, play: 16384 };
const roomArt: Partial<Record<NonNullable<Room["kind"]>, string>> = {
  living: livingCover, bedroom: bedroomArt, study: studyArt, kitchen: kitchenArt,
};
const art = (url: string, property = "--room-art") => `${property}:url("${url}")`;
const phoneLivingArt = art(mobileLivingCover, "--phone-room-art");
const pageSize = 80;
const eventTime = new Intl.DateTimeFormat("en-US", {
  month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
});
const finishTime = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit" });
const clock = (minutes?: number) => minutes === undefined ? "—:—" :
  [Math.floor(minutes / 60), minutes % 60].map(part => String(part).padStart(2, "0")).join(":");

interface ActionOptions {
  symbol?: string;
  style?: string;
  disabled?: boolean;
  run?: () => void;
  iconOnly?: boolean;
}

interface CycleHistory {
  entity: EntityId;
  cycles?: HistoryState[];
  failed?: boolean;
}

interface Inspection {
  entity: EntityEntry;
  states?: HistoryState[];
  failed?: boolean;
}

type LaundryDevice = [device: Device, config: LaundryConfig];

const registries: readonly Registry[] = ["area", "device", "entity"];

class NocturneHomePanel extends LitElement {
  static override styles = [unsafeCSS(tokens), unsafeCSS(css)];

  static override properties = {
    hass: { attribute: false },
    narrow: { type: Boolean },
    home: { state: true },
    locationState: { state: true },
    loading: { state: true },
    failed: { state: true },
    selection: { state: true },
    search: { state: true },
    visibleDevices: { state: true },
    busy: { state: true },
    feedback: { state: true },
    inspection: { state: true },
    activeLaundry: { state: true },
    activeMedia: { state: true },
    cycleHistory: { state: true },
  };

  declare hass: HomeAssistant;
  declare narrow: boolean | undefined;
  declare private home: Home | undefined;
  declare private locationState: { page: string; id: string };
  declare private loading: boolean;
  declare private failed: boolean;
  declare private selection: string | undefined;
  declare private search: string;
  declare private visibleDevices: number;
  declare private busy: EntityId | undefined;
  declare private feedback: { message: string; failed: boolean } | undefined;
  declare private inspection: Inspection | undefined;
  declare private activeLaundry: string | undefined;
  declare private activeMedia: string | undefined;
  declare private cycleHistory: CycleHistory | undefined;

  private focusPage = false;
  private feedbackTimer?: ReturnType<typeof setTimeout>;
  private reloadTimer?: ReturnType<typeof setTimeout>;
  private cycleRequest?: { entity: EntityId };
  private historyRequest?: { entity: EntityEntry };
  private watchedConnection?: HomeAssistant["connection"];
  private readonly unsubscribe: Unsubscribe[] = [];

  private readonly handleHash = () => {
    this.locationState = this.readLocation();
    this.shadowRoot?.querySelector(".screen")?.scrollTo(0, 0);
  };

  constructor() {
    super();
    this.locationState = this.readLocation();
    this.search = "";
    this.visibleDevices = pageSize;
    this.loading = false;
    this.failed = false;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.handleHash();
    window.addEventListener("hashchange", this.handleHash);
    window.addEventListener("popstate", this.handleHash);
    window.addEventListener("location-changed", this.handleHash);
    if (this.hass?.connected) this.observeRegistry();
  }

  override disconnectedCallback() {
    window.removeEventListener("hashchange", this.handleHash);
    window.removeEventListener("popstate", this.handleHash);
    window.removeEventListener("location-changed", this.handleHash);
    clearTimeout(this.feedbackTimer);
    clearTimeout(this.reloadTimer);
    for (const unsubscribe of this.unsubscribe.splice(0)) unsubscribe();
    this.watchedConnection = undefined;
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues) {
    if (changed.has("locationState") && this.focusPage) {
      this.focusPage = false;
      this.shadowRoot?.querySelector("main")?.focus({preventScroll:true});
    }
    if (changed.has("home") || changed.has("locationState") || changed.has("hass")) this.loadCycleHistory();
    if (!changed.has("hass") || !this.hass?.connected) return;
    if (!this.home && !this.failed && !this.loading) void this.loadDevices();
    this.observeRegistry();
  }

  observeRegistry() {
    const connection = this.hass?.connection;
    if (!connection?.subscribeEvents || this.watchedConnection === connection) return;
    for (const unsubscribe of this.unsubscribe.splice(0)) unsubscribe();
    this.watchedConnection = connection;
    for (const registry of registries) {
      connection.subscribeEvents(() => {
        clearTimeout(this.reloadTimer);
        this.reloadTimer = setTimeout(() => void this.loadDevices(), 400);
      }, `${registry}_registry_updated`).then(unsubscribe => {
        if (this.isConnected && this.watchedConnection === connection) this.unsubscribe.push(unsubscribe);
        else unsubscribe();
      }).catch(error => console.debug("Nocturne Home could not subscribe to registry updates", error));
    }
  }

  readLocation() {
    const [page, encoded] = window.location.hash.slice(1).split("/");
    try {
      return { page: page || "overview", id: encoded ? decodeURIComponent(encoded) : "" };
    } catch {
      return { page: "overview", id: "" };
    }
  }

  handlePanelLink(event: MouseEvent) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.composedPath().find(node => node instanceof HTMLAnchorElement);
    const href = anchor?.getAttribute("href");
    if (!href?.startsWith("#")) return;
    event.preventDefault();
    if (window.location.hash !== href) {
      this.focusPage = event.detail === 0;
      window.location.hash = href;
    }
  }

  async loadDevices() {
    const hass = this.hass;
    if (!hass?.connected || this.loading) return;
    this.loading = true;
    this.failed = false;
    try {
      const [areas, devices, entities] = await Promise.all([
        hass.callWS({type: "config/area_registry/list"}),
        hass.callWS({type: "config/device_registry/list"}),
        hass.callWS({type: "config/entity_registry/list"}),
      ]);
      this.home = organize(areas, devices, entities, this.hass.states);
    } catch (error) {
      this.failed = true;
      console.warn("Nocturne Home could not read the device registry", error);
    } finally {
      this.loading = false;
    }
  }

  notify(message: string, failed = false) {
    this.feedback = { message, failed };
    clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => { this.feedback = undefined; }, 3600);
  }

  async invoke(target: EntityId | undefined, label: string, ...[domain, service, data]: ServiceCommand) {
    if (!this.hass?.connected || this.busy || !target) return;
    this.busy = target;
    try {
      await this.hass.callService(domain, service, data ?? {}, { entity_id: target });
      this.notify(`${label} command sent.`);
    } catch (error) {
      this.notify("The command failed. Check the device connection and try again.", true);
      console.warn("Nocturne Home device command failed", error);
    } finally {
      this.busy = undefined;
    }
  }

  moreInfo(entityId: EntityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId }, bubbles: true, composed: true,
    }));
  }

  action(label: string, { symbol, style = "", disabled = false, run, iconOnly = false }: ActionOptions = {}) {
    return html`<button type="button" class="action ${style}" aria-label=${label}
      title=${iconOnly ? label : nothing} ?disabled=${disabled} @click=${run}>
      <span class="action-content">${symbol ? icon(symbol) : nothing}${iconOnly ? nothing : html`<span>${label}</span>`}</span>
    </button>`;
  }

  endpoint(entity?: EntityId) {
    const state = stateFor(this.hass, entity)?.state;
    return Boolean(this.hass.connected && !this.busy && state && state !== "unavailable");
  }

  async loadCycleHistory() {
    const {page,id} = this.locationState;
    const device = page === "device" && this.home?.devices.find(device => device.id === id);
    const entity = device && laundryEntities(device)?.state_entity;
    if (!entity || !this.hass?.connected) {
      if (!entity) this.cycleRequest = undefined;
      return;
    }
    if (this.cycleRequest?.entity === entity) return;
    const request = {entity};
    this.cycleRequest = request;
    this.cycleHistory = {entity};
    const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const query = new URLSearchParams({filter_entity_id:entity, end_time:new Date().toISOString(), no_attributes:"", minimal_response:"", skip_initial_state:""});
    try {
      const [states = []] = await this.hass.callApi("GET", `history/period/${from}?${query}`);
      if (this.cycleRequest === request) {
        this.cycleHistory = {entity, cycles:states.filter(s => /完成|^(done|completed?|finished)$/i.test(s.state)).slice(-2).reverse()};
      }
    } catch {
      if (this.cycleRequest === request) this.cycleHistory = {entity, failed:true};
    }
  }

  async inspectSensor(entity: EntityEntry) {
    const dialog = this.shadowRoot?.querySelector<HTMLDialogElement>(".sensor-dialog");
    if (!dialog) return;
    const request = { entity };
    this.historyRequest = request;
    this.inspection = request;
    dialog.showModal();
    const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const query = new URLSearchParams({
      filter_entity_id: entity.entity_id, no_attributes:"", minimal_response:"",
    });
    try {
      const [states = []] = await this.hass.callApi("GET", `history/period/${from}?${query}`);
      if (this.historyRequest === request) this.inspection = {entity, states:states.slice(-12).reverse()};
    } catch {
      if (this.historyRequest === request) this.inspection = {entity, failed:true};
    }
  }

  renderInspection() {
    const result = this.inspection;
    const entity = result?.entity;
    const current = stateFor(this.hass, entity?.entity_id);
    return html`
      <dialog class="sensor-dialog" aria-labelledby="sensor-title" @close=${() => {
        this.historyRequest = undefined;
        this.inspection = undefined;
      }} @click=${(event: MouseEvent) => {
        if (event.currentTarget instanceof HTMLDialogElement && event.target === event.currentTarget) event.currentTarget.close();
      }}>
        <article class="sensor-sheet">
          <header>
            <div><p>Device status</p><h2 id="sensor-title">${entity ? entityLabel(entity) : ""}</h2></div>
            <form method="dialog"><button class="icon-button" aria-label="Close details" autofocus>${icon("mdi:close")}</button></form>
          </header>
          <div class="reading">${displayState(this.hass, current)}</div>
          <h3>Last 24 hours</h3>
          ${result?.failed ? html`<p class="empty">History is temporarily unavailable.</p>` :
            !result?.states ? html`<p class="empty" role="status">Loading history…</p>` :
            !result.states.length ? html`<p class="empty">No recent history.</p>` :
            html`<ul class="activity">${result.states.map(state => {
              const timestamp = state.last_changed ?? state.last_updated;
              const date = timestamp ? new Date(timestamp) : undefined;
              return html`<li><span>${displayHistoryState(this.hass, result.entity.entity_id, state)}</span>
                ${date && isFiniteNumber(date.getTime()) ? html`<time datetime=${timestamp}>${eventTime.format(date)}</time>` : nothing}</li>`;
            })}</ul>`}
        </article>
      </dialog>`;
  }

  protected override render() {
    const { page, id } = this.locationState;
    const active = page === "room" ? "rooms" : page === "device" ? "devices" : page;
    const weather = this.hass?.connected ? weatherNow(this.hass) : null;
    return html`
      <div class="screen" @click=${this.handlePanelLink}
        @keydown=${(event: KeyboardEvent) => moveDirectionalFocus(event, this.shadowRoot)}>
        <header class="topbar">
          <div class="shell bar">
            ${this.narrow ? html`<button class="menu" aria-label="Open the Home Assistant sidebar"
              @click=${() => this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles:true, composed:true }))}>
              ${icon("mdi:menu")}
            </button>` : nothing}
            <a class="brand" href="#overview">
              <img src=${logo} alt="" width="26" height="26">
              <span>Nocturne Home</span>
            </a>
            <nav aria-label="Panel navigation">
              ${navigation.map(([key, label]) => html`
                <a href="#${key}" aria-current=${key === active ? "page" : nothing}>${label}</a>`)}
            </nav>
            ${weather ? html`<div class="weather">${icon("mdi:weather-partly-cloudy")}
              <strong>${weather.temperature}</strong><span>${weather.state}</span></div>` : nothing}
          </div>
        </header>
        <main class="shell content page-${page}" tabindex="-1">
          ${!this.hass?.connected && this.home ? html`<p class="notice" role="status">Reconnecting to Home Assistant. Controls are temporarily unavailable.</p>` : nothing}
          ${this.renderPage(page, id)}
        </main>
        ${this.renderInspection()}
        ${this.feedback ? html`<div class="feedback" role=${this.feedback.failed ? "alert" : "status"}>
          ${icon(this.feedback.failed ? "mdi:alert-circle-outline" : "mdi:check-circle-outline")}
          ${this.feedback.message}</div>` : nothing}
      </div>`;
  }

  renderPage(page: string, id: string) {
    if (this.failed && !this.home) return html`<div class="message"><h1>Could not load devices</h1>
      <button class="text-button" @click=${() => void this.loadDevices()}>Retry</button></div>`;
    if (!this.home) return html`<div class="message" role="status"><h1>Loading devices</h1>
      <div class="placeholder" aria-hidden="true"></div></div>`;
    if (page === "rooms") return this.renderRooms(this.home);
    if (page === "devices") return this.renderDevices(this.home);
    if (page === "room") return this.renderRoom(this.home, this.home.rooms.find(room => room.id === id));
    if (page === "device") return this.renderDevice(this.home, this.home.devices.find(device => device.id === id));
    return this.renderOverview(this.home);
  }

  renderOverview(home: Home) {
    const selected = home.air.find(device => device.id === this.selection) ?? home.air[0];
    const metrics = homeStatus(home, this.hass);
    const laundry = home.devices.flatMap<LaundryDevice>(device => {
      const config = laundryEntities(device);
      return config ? [[device, config]] : [];
    });
    const selectedLaundry = laundry.find(([device]) => device.id === this.activeLaundry) ??
      laundry.find(([,config]) => {
        const {mode} = laundryStatus(this.hass, config);
        return mode === "running" || mode === "paused";
      }) ?? laundry[0];
    const players = home.devices.filter(hasMedia);
    const featured = players.filter(device => device.room.kind === "living");
    const indoor = indoorConditions(home, this.hass);
    return html`
      <section class="feature" style=${`${art(livingCover)};${phoneLivingArt}`} aria-labelledby="overview-title">
        <header class="feature-heading">
          <div><p>Smart home</p><h1 id="overview-title">Home overview</h1></div>
          <div class="indoor" title="Indoor readings from the living room">${icon("mdi:home-outline")}
            <span>Indoor ${indoor.temperature} · Humidity ${indoor.humidity}</span></div>
        </header>
        <div class="control-grid">
          ${this.renderRemote(selected, true)}
          ${this.renderOverviewMedia(featured.length ? featured : players)}
          ${selectedLaundry ? this.renderQuickLaundry(selectedLaundry, laundry) : this.renderQuickDevices(home)}
        </div>
      </section>
      ${this.renderRooms(home, true)}
      ${metrics.length ? html`<section class="metrics" aria-label="Water quality and door lock">
        ${metrics.map(item => html`<a class="status-row" href=${deviceUrl(item.device)}>
          <span class="status-icon">${icon(item.icon)}</span>
          <span class="row-name"><small>${item.label}</small>${item.detail} ${item.value}</span>
          <span class="state-chip">${item.available ? "Reported" : "Unavailable"}</span>
        </a>`)}
      </section>` : nothing}
    `;
  }

  renderClimateSwitcher(device: Device) {
    return html`<div class="segments" role="group" aria-label="Choose climate device">
      ${this.home?.air.map(item => html`<button class="action" type="button" aria-pressed=${item.id === device.id}
        title=${item.name} @click=${() => { this.selection = item.id; }}>
        <span class="action-content">${item.room.name}</span>
      </button>`)}
    </div>`;
  }

  renderRemote(device: Device | undefined, showRooms = false, showDeviceLink = false) {
    if (device?.climate) return this.renderClimate(device, device.climate, showRooms, showDeviceLink);
    const roomTitle = device?.name;
    return html`
      <section class="remote ${showRooms ? "overview-remote" : "room-remote"}" aria-label="Air conditioner remote">
        <header class="remote-heading">
          <div class="remote-title">${icon("mdi:snowflake")}<div>
            <h2>${showRooms ? "Climate" : roomTitle ?? "Climate"}</h2>
            ${showRooms ? nothing : html`<p>One-way infrared remote</p>`}
          </div></div>
          ${showRooms && device ? this.renderClimateSwitcher(device) :
            showRooms ? nothing : html`<span class="state-chip">IR remote</span>`}
        </header>
        ${device ? html`
          <div class="air-summary">
            ${showRooms ? html`<div><div class="telemetry">—°C</div><p class="remote-note">${device.room.name} · IR remote</p></div>` : nothing}
            <div class="power">
              ${this.renderRemoteButton(device, remoteActions[0], "primary", true)}
              ${this.renderRemoteButton(device, remoteActions[1], "", true)}
            </div>
          </div>
          ${showRooms ? html`<div class="adjustments">
            ${this.renderStepper(device, "Temp", 2)}
            ${this.renderStepper(device, "Fan", 4)}
          </div>` : html`
            <div class="room-adjustments">
              ${remoteActions.slice(2).map(action => this.renderRemoteButton(device, action, "", true))}
            </div>
            <div class="adjustments room-phone-adjustments">
              ${this.renderStepper(device, "Temp", 2)}
              ${this.renderStepper(device, "Fan", 4)}
            </div>`}
          ${showDeviceLink ? html`<a class="action device-details" href=${deviceUrl(device)}>
            <span class="action-content">${icon("mdi:tune-variant")}Air conditioner details</span></a>` : nothing}
        ` : html`<p class="remote-empty">No climate entities found.</p>`}
      </section>`;
  }

  renderClimate(device: Device, climate: EntityEntry, showRooms: boolean, showDeviceLink: boolean) {
    const id = climate.entity_id;
    const state = this.hass.states[id];
    const data = state?.attributes;
    const enabled = usable(state) && this.endpoint(id);
    const modes = Array.isArray(data?.hvac_modes) ? data.hvac_modes : [];
    const modeLabel = (mode: string) => mode.replaceAll("_", " ").replace(/^./, char => char.toUpperCase());
    const unit = this.hass.config?.unit_system?.temperature ?? "°C";
    const setpoint = isFiniteNumber(data?.temperature) ? `${data.temperature}${unit}` : "—";
    const current = isFiniteNumber(data?.current_temperature) ? `${data.current_temperature}${unit}` : "—";
    const adjust = (change: -1 | 1, label: string, symbol: string) => {
      const temperature = climateTarget(state, change);
      return this.action(label, {
        symbol, iconOnly:true, disabled:!enabled || temperature === undefined,
        run:temperature === undefined ? undefined : () => void this.invoke(id, label, "climate", "set_temperature", {temperature}),
      });
    };
    return html`<section class="remote ${showRooms ? "overview-remote" : "room-remote"}" aria-label="Climate controls">
      <header class="remote-heading">
        <div class="remote-title">${icon("mdi:thermostat")}<h2>${showRooms ? "Climate" : device.name}</h2></div>
        ${showRooms ? this.renderClimateSwitcher(device) : html`<span class="state-chip">${displayState(this.hass, state)}</span>`}
      </header>
      <div class="air-summary">
        <div><div class="telemetry">${current}</div><p class="remote-note">${device.room.name} · ${displayState(this.hass, state)}</p></div>
        ${modes.length && state ? panelSelect({
          id:`climate-mode-${device.id}`, label:"Climate mode", value:state.state, disabled:!enabled,
          options:modes.map(mode => ({value:mode,label:modeLabel(mode)})),
          onChange:hvac_mode => void this.invoke(id, "Climate mode", "climate", "set_hvac_mode", {hvac_mode}),
        }) : nothing}
      </div>
      <div class="climate-setpoint" role="group" aria-label="Target temperature">
        ${adjust(-1, "Temp down", "mdi:minus")}
        <span><small>Target</small><strong>${setpoint}</strong></span>
        ${adjust(1, "Temp up", "mdi:plus")}
      </div>
      ${showDeviceLink ? html`<a class="action device-details" href=${deviceUrl(device)}>
        <span class="action-content">Device details</span></a>` : nothing}
    </section>`;
  }

  renderStepper(device: Device, label: string, start: 2 | 4) {
    return html`<div class="stepper" role="group" aria-label=${`Adjust ${label}`}>
      <span class="step-label">${label}</span>
      ${this.renderRemoteButton(device, remoteActions[start], "step", true, true)}
      ${this.renderRemoteButton(device, remoteActions[start === 2 ? 3 : 5], "step", true, true)}
    </div>`;
  }

  renderRemoteButton(device: Device, action: RemoteAction, style: string, showIcon: boolean, iconOnly = false) {
    const id = device.commands[action.key]?.entity_id;
    return this.action(action.label, {
      symbol:showIcon ? action.icon : undefined, style, iconOnly, disabled:!this.endpoint(id),
      run:() => void this.invoke(id, action.label, "button", "press"),
    });
  }

  renderQuickDevices(home: Home) {
    const entries = home.devices.flatMap(device =>
      device.entities.filter(entity => ["light","switch","fan","cover","lock"].includes(domain(entity))));
    const visible = entries.sort((a, b) => Number(["light","switch"].includes(domain(b))) -
      Number(["light","switch"].includes(domain(a)))).slice(0, 3);
    return html`<section class="quick-entities" aria-labelledby="quick-entities-heading">
      <h2 id="quick-entities-heading">${icon("mdi:devices")}Devices</h2>
      ${visible.length ? this.renderEntityList(visible) :
        html`<a class="quiet-link" href="#devices">Browse devices ${icon("mdi:chevron-right")}</a>`}
    </section>`;
  }

  renderQuickLaundry([device, config]: LaundryDevice, devices: LaundryDevice[]) {
    const status = laundryStatus(this.hass, config);
    return html`<section class="quick-laundry" aria-labelledby="laundry-heading">
      <header class="module-heading">
        <h2 id="laundry-heading">${icon("mdi:washing-machine")}Laundry</h2>
        <span class="state-chip ${status.mode === "running" ? "live" : ""}">${status.phase ?? status.label}</span>
      </header>
        <div class="washer-clock">
          <div class="washer-label">
            <span>Time remaining</span>
            ${devices.length > 1 ? panelSelect({
              id:"laundry-options", label:"Choose laundry device", value:device.id,
              options:devices.map(([item, settings]) => ({value:item.id, label:settings.name})),
              onChange:value => { this.activeLaundry = value; },
            }) : nothing}
          </div>
          <a class="telemetry" href=${deviceUrl(device)} aria-label=${`View ${config.name} details`}>${clock(status.minutes)}</a>
        </div>
        ${this.renderLaundryActions(config, status)}
    </section>`;
  }

  renderLaundryActions(config: LaundryConfig, status: LaundryStatus, detail = false) {
    const power = stateFor(this.hass, config.toggle_entity);
    const powered = power?.state === "on";
    const continuing = status.mode === "running" || status.mode === "paused" || status.mode === "delayed";
    const start = config.start_entity;
    const canStart = powered && (status.mode === "idle" || status.mode === "paused" || status.mode === "done") &&
      stateFor(this.hass, config.remote_entity)?.state !== "off";
    const stateAction = (label: string, symbol: string, entity: EntityId | undefined, enabled: boolean, style = "") =>
      this.action(label, {symbol, style, disabled:!enabled || !this.endpoint(entity),
        run:() => void this.invoke(entity, label, "button", "press")});
    const begin = status.mode === "running"
      ? stateAction("Pause", "mdi:pause", config.pause_entity, true, "primary")
      : stateAction(status.mode === "paused" ? "Resume" : "Start", "mdi:play", start, canStart, "primary");
    const stop = stateAction("Stop", "mdi:stop", config.stop_entity, continuing);
    const toggle = this.action("Power", {symbol:"mdi:power", disabled:!usable(power) || !this.endpoint(config.toggle_entity),
      run:() => void this.invoke(config.toggle_entity, "Power", "switch", powered ? "turn_off" : "turn_on")});
    return detail ? html`<div class="laundry-actions detail-actions">
      ${begin}<div>${status.mode === "running" ? stateAction("Start", "mdi:play", start, false, "secondary-dryer-action") :
        stateAction("Pause", "mdi:pause", config.pause_entity, false, "secondary-dryer-action")}${stop}</div>${toggle}
    </div>` : html`<div class="laundry-actions">${begin}${stop}${toggle}</div>`;
  }

  renderRooms(home: Home, compact = false) {
    return html`<section class=${compact ? "rooms overview-rooms" : "rooms"}>
      ${compact ? html`<header class="section-heading"><h2>Rooms</h2><a class="quiet-link" href="#rooms">${home.rooms.length} spaces</a></header>` :
        html`<header class="page-heading"><div><h1>Rooms</h1><p>${home.rooms.length} areas</p></div></header>`}
      ${home.rooms.length ? html`<div class="room-grid">
        ${repeat(home.rooms, room => room.id, room => {
          const cover = room.kind ? roomArt[room.kind] : undefined;
          return html`<a class="room-card ${cover ? "with-art" : ""} ${room.kind === "living" ? "featured-room" : ""}" href=${roomUrl(room)}
              style=${cover ? art(cover) : nothing}>
              <span class="room-icon">${icon(room.icon)}</span>
              <strong>${room.name}</strong><small>${countDevices(room.devices.length)}</small>
            </a>`;
        })}
      </div>` : html`<p class="empty">No devices found.</p>`}
    </section>`;
  }

  back(href: string, label: string) {
    return html`<a href=${href} class="back">${icon("mdi:arrow-left")}${label}</a>`;
  }

  renderRoom(home: Home, room: Room | undefined) {
    if (!room) return this.notFound("Room not found", "#rooms", "Back to rooms");
    const air = home.air.filter(device => device.room === room);
    const players = room.devices.filter(hasMedia);
    const other = room.devices.filter(device => !air.includes(device) && !device.player);
    const roomShortcuts = home.rooms.slice(0, 5);
    const cover = room.kind ? roomArt[room.kind] : undefined;
    if (!roomShortcuts.includes(room)) roomShortcuts[4] = room;
    return html`
      <header class="room-cover ${cover ? "with-art" : ""}"
        style=${room.kind === "living" ? `${art(livingCover)};${phoneLivingArt}` :
          cover ? art(cover) : nothing}>
        <p>${icon("mdi:circle-small")} ${countDevices(room.devices.length)}</p>
        <div class="room-cover-bottom"><h1>${room.name}</h1>
          <nav class="room-switch" aria-label="Switch rooms">${repeat(roomShortcuts, item => item.id, item => html`
            <a href=${roomUrl(item)} aria-current=${item.id === room.id ? "page" : nothing}>${item.name}</a>`)}</nav>
        </div>
      </header>
      ${air.length || players.length ? html`<div class="room-controls">
        ${air.map(device => this.renderRemote(device, false, true))}
        ${[...players].sort((a,b) => Number(/\.tv\./.test(b.model ?? "")) - Number(/\.tv\./.test(a.model ?? ""))).map(device => this.renderRoomMedia(device))}
      </div>` : nothing}
      ${other.length ? html`<section class="status room-devices" aria-label="Room devices">
        ${repeat(other, device => device.id, device => {
          const laundry = laundryEntities(device);
          const state = laundry ? laundryStatus(this.hass, laundry).label :
            displayState(this.hass, this.hass.states[device.primary.entity_id]);
          return html`<a class="room-device" href=${deviceUrl(device)}>${icon(device.icon)}
            <span>${laundry?.name ?? device.name}</span><small>${state}</small></a>`;
        })}
      </section>` : nothing}`;
  }

  renderDevices(home: Home) {
    const needle = this.search.trim().toLocaleLowerCase("en-US");
    const devices = home.devices.filter(device => !needle ||
      `${device.name} ${device.room.name} ${device.model ?? ""}`.toLocaleLowerCase("en-US").includes(needle));
    const deviceStatuses = new Map(homeStatus(home, this.hass).map(status => [status.device.id, status]));
    const order = new Map(devices.slice(0, this.visibleDevices).map((device, index) => [device.id, index]));
    return html`
      <header class="page-heading device-directory-heading">
        <div><h1>Devices</h1><p>${countDevices(devices.length)}</p></div>
        <label class="search">${icon("mdi:magnify")}<input type="search" aria-label="Search devices"
          placeholder="Search devices or rooms…" .value=${this.search} @input=${(event: Event) => {
            if (!(event.target instanceof HTMLInputElement)) return;
            this.search = event.target.value;
            this.visibleDevices = pageSize;
          }}></label>
      </header>
      <div class="device-directory">${devices.length ? this.renderDeviceList(home.rooms, order, deviceStatuses) :
        html`<p class="empty">No devices match your search.</p>`}</div>
      ${devices.length > this.visibleDevices ? this.action("Show more devices", {
        style:"show-more", run:() => { this.visibleDevices += pageSize; },
      }) : nothing}`;
  }

  renderDeviceList(rooms: Room[], order: Map<string, number>, deviceStatuses: Map<string, ReturnType<typeof homeStatus>[number]>) {
    return html`<div class="directory-groups">
      ${repeat(rooms.filter(room => room.devices.some(device => order.has(device.id))), room => room.id, room => html`
        <section class="directory-group">
          <h2>${room.name}</h2>
          ${repeat(room.devices.filter(device => order.has(device.id)), device => device.id, device => {
        const state = this.hass.states[device.primary.entity_id];
        const laundry = laundryEntities(device);
        const laundryReading = laundry && laundryStatus(this.hass, laundry);
        const reading = deviceStatuses.get(device.id);
        const description = laundryReading ? [laundryReading.phase ?? laundryReading.label,
          laundryReading.minutes === undefined ? null : `${laundryReading.minutes} min left`].filter(Boolean).join(" · ") :
          device.kind === "ac" && !device.climate ? "IR remote" :
          reading ? `${reading.detail} ${reading.value}` : displayState(this.hass, state);
        return html`<a class="status-row device-row" href=${deviceUrl(device)} style=${`--device-order:${order.get(device.id)}`}>
          <span class="status-icon">${icon(device.icon)}</span>
          <span class="row-name">${device.name}<small>${device.room.name}</small></span>
          ${description ? html`<span class="row-value">${description}</span>` : nothing}
          ${icon("mdi:chevron-right")}
        </a>`;
      })}</section>`)}
    </div>`;
  }

  renderDevice(home: Home, device: Device | undefined) {
    if (!device) return this.notFound("Device not found", "#devices", "Back to devices");
    const laundry = laundryEntities(device);
    if (laundry) return this.renderLaundryDetail(device, laundry,
      device.entities.filter(entity => ["sensor","binary_sensor"].includes(domain(entity))));
    const air = home.air.includes(device);
    const entities = device.entities.filter(entity => entity !== device.climate && entity !== device.player &&
      (!air || !Object.values(device.commands).includes(entity)));
    return html`
      ${this.back(roomUrl(device.room), device.room.name)}
      <header class="page-heading subheading">
        <div><h1>${device.name}</h1><p>${device.room.name}</p></div>
        ${this.hass.user?.is_admin && device.deviceId ? html`<a class="quiet-link" href="/config/devices/device/${device.deviceId}">Device settings${icon("mdi:chevron-right")}</a>` : nothing}
      </header>
      ${air ? html`<div class="detail-remote">${this.renderRemote(device)}</div>` : nothing}
      ${hasMedia(device) ? this.renderMedia(device) : nothing}
      ${entities.length ? html`<section class="status detail-status"><header class="section-heading"><h2>Entities</h2></header>
        ${this.renderEntityList(entities)}</section>` : nothing}
    `;
  }

  renderEntityList(entities: EntityEntry[]) {
    return html`<div class="status-list">
      ${repeat(entities, entity => entity.entity_id, entity => {
        const id = entity.entity_id;
        const state = this.hass.states[id];
        const toggle = quickToggle(state, entity);
        const name = entityLabel(entity, state);
        const label = toggle?.service === "turn_on" ? "Turn on" : "Turn off";
        return html`<div class="entity-row">
          <button type="button" class="status-row device-row" @click=${() => this.moreInfo(id)}>
            <span class="status-icon">${icon(entityIcon(entity))}</span>
            <span class="row-name">${name}<small>${displayState(this.hass, state)}</small></span>
            ${icon("mdi:chevron-right")}
          </button>
          ${toggle ? this.action(`${label} ${name}`, {symbol:"mdi:power", iconOnly:true,
            style:state?.state === "on" ? "primary" : "", disabled:!this.endpoint(id),
            run:() => void this.invoke(id, label, toggle.domain, toggle.service)}) : nothing}
        </div>`;
      })}
    </div>`;
  }

  renderSensorList(sensors: EntityEntry[]) {
    return html`<div class="status-list">
      ${repeat(sensors, entity => entity.entity_id, entity => html`
        <button class="status-row sensor-row" @click=${() => void this.inspectSensor(entity)}>
          <span class="row-name">${entityLabel(entity)}</span>
          <strong>${displayState(this.hass, this.hass.states[entity.entity_id])}</strong>
          ${icon("mdi:chevron-right")}
        </button>`)}
    </div>`;
  }

  renderLaundryDetail(device: Device, config: LaundryConfig, sensors: EntityEntry[]) {
    const status = laundryStatus(this.hass, config);
    const {label, phase, minutes, mode} = status;
    const program = stateFor(this.hass, config.program_entity);
    const stages = device.kind === "dryer" ? ["Preheat", "Drying", "Cooling", "Done"] : ["Wash", "Rinse", "Spin", "Done"];
    const phaseIndex = mode === "done" ? stages.length - 1 :
      stages.findIndex(stage => phase?.toLowerCase().includes(stage.toLowerCase()));
    const finish = minutes !== undefined && mode === "running" ?
      finishTime.format(Date.now() + minutes * 60000) : "—";
    const history = this.cycleHistory?.entity === config.state_entity ? this.cycleHistory : undefined;
    const maintenance = sensors.filter(e => /door|filter|tank|fault/.test(e.entity_id)).slice(0, 3);
    const scheduling = device.entities.filter(e =>
      e.entity_id === config.remote_entity || /reservation_left_time/.test(e.entity_id)).slice(0, 2);
    return html`
      <header class="laundry-heading">
        <div><a href=${roomUrl(device.room)} class="quiet-link laundry-crumb">Devices · ${config.name}</a>
          <a href=${roomUrl(device.room)} class="back laundry-phone-back">${icon("mdi:arrow-left")}Back to ${device.room.name}</a>
          <h1>${config.name}<span class="laundry-heading-room"> · ${device.room.name}</span></h1>
          <p class="laundry-location">${device.room.name}</p>
        </div>
        <span class="state-chip">${icon("mdi:circle-small")}${label}${usable(program) ? ` · ${displayState(this.hass, program)}` : ""}</span>
      </header>
      <div class="laundry-detail">
        <section class="laundry-readout" aria-label="Laundry status">
          <header><div><p>Estimated time remaining</p><div class="countdown">${minutes ?? "—"}<span>min</span></div></div>
            <span class="state-chip">${icon("mdi:sync")}${label}</span>
          </header>
          <ol class="cycle-stages" aria-label="Cycle stages">
            ${stages.map((stage,index) => html`<li class=${index === phaseIndex ? "current" : index < phaseIndex ? "completed" : ""}
              aria-current=${index === phaseIndex ? "step" : nothing}>${stage}</li>`)}
          </ol>
          <div class="laundry-readings">
            <div>${icon("mdi:thermometer")}<span><small>Current phase</small>${phase ?? label}</span></div>
            <div>${icon("mdi:clock-outline")}<span><small>Estimated end</small>${finish}</span></div>
          </div>
        </section>
        <section class="status laundry-control">
          <header class=${stateFor(this.hass, config.remote_entity)?.state === "off" ? "needs-remote" : ""}>
            <h2>Controls</h2><p>${stateFor(this.hass, config.remote_entity)?.state === "off" ? "Safe remote control is off" : "Use touch or arrow keys"}</p>
          </header>
          ${this.renderLaundryActions(config, status, true)}
          ${usable(program) && program.attributes.options?.length ? html`<div class="program-control">
            <span>Program</span>
            ${panelSelect({
              id:"program-options", label:"Program", value:program.state, mobilePrefix:true,
              disabled:!this.endpoint(config.program_entity),
              options:program.attributes.options.map(option => ({value:option, label:option})),
              onChange:option => void this.invoke(config.program_entity, "Program", "select", "select_option", {option}),
            })}
          </div>` : nothing}
        </section>
      </div>
      <div class="laundry-summary">
        <section class="status"><h3>${icon("mdi:history")}Recent cycles</h3>
          ${history?.cycles?.length ? history.cycles.map(entry => {
            const timestamp = entry.last_changed ?? entry.last_updated;
            const date = timestamp ? new Date(timestamp) : undefined;
            return html`<div class="summary-row"><span>${displayHistoryState(this.hass, config.state_entity, entry)}</span>
              <small>${date && isFiniteNumber(date.getTime()) ? eventTime.format(date) : ""}</small></div>`;
          }) : html`<p>${history?.failed ? "History is temporarily unavailable" : history?.cycles ? "No completed cycles in the last 7 days" : "Loading cycle history…"}</p>`}
        </section>
        <section class="status"><h3>${icon("mdi:wrench-outline")}Maintenance</h3>
          ${maintenance.length ? this.renderSummarySensors(maintenance, config.name) : html`<p>No maintenance status reported</p>`}
        </section>
        <section class="status"><h3>${icon("mdi:calendar-clock")}Remote access and queue</h3>
          ${scheduling.length ? this.renderSummarySensors(scheduling, config.name) : html`<p>No schedule reported</p>`}
        </section>
      </div>
      <details class="status all-sensors"><summary>All device states</summary>${this.renderSensorList(sensors)}</details>
    `;
  }

  renderSummarySensors(entities: EntityEntry[], name: string) {
    return entities.map(entity => html`<button type="button" class="summary-row"
      @click=${() => void this.inspectSensor(entity)}>
      <span>${entityLabel(entity).replace(name, "").trim()}</span><small>${displayState(this.hass, this.hass.states[entity.entity_id])}</small>
    </button>`);
  }

  mediaAction(device: MediaDevice, flag: number, label: string,
    options: Pick<ActionOptions, "symbol" | "style" | "iconOnly">, ...command: MediaCommand) {
    const id = device.player.entity_id;
    const state = this.hass.states[id];
    return this.action(label, {...options,
      disabled:!this.endpoint(id) || !usable(state) || !((state.attributes.supported_features ?? 0) & flag),
      run:() => void this.invoke(id, label, "media_player", ...command)});
  }

  mediaPlay(device: MediaDevice, style: string, iconOnly = true) {
    const playing = this.hass.states[device.player.entity_id]?.state === "playing";
    return this.mediaAction(device, playing ? features.pause : features.play, playing ? "Pause" : "Play",
      {symbol:playing ? "mdi:pause" : "mdi:play", style, iconOnly}, playing ? "media_pause" : "media_play");
  }

  mediaVolume(device: MediaDevice, change: number) {
    const value = this.hass.states[device.player.entity_id]?.attributes.volume_level;
    const label = change > 0 ? "Volume up" : "Volume down";
    const symbol = change > 0 ? "mdi:volume-high" : "mdi:volume-medium";
    if (!isFiniteNumber(value)) return this.action(label, {symbol, iconOnly:true, disabled:true});
    const target = Math.max(0, Math.min(1, Math.round((value + change) * 100) / 100));
    return this.mediaAction(device, features.volume, label, {symbol, iconOnly:true}, "volume_set", {volume_level:target});
  }

  setVolume(id: EntityId, event: Event) {
    if (event.currentTarget instanceof HTMLInputElement) {
      void this.invoke(id, "Volume", "media_player", "volume_set", {volume_level:event.currentTarget.valueAsNumber / 100});
    }
  }

  renderOverviewMedia(devices: MediaDevice[]) {
    const device = devices.find(item => item.id === this.activeMedia) ??
      devices.find(item => this.hass.states[item.player.entity_id]?.state === "playing") ?? devices[0];
    const state = stateFor(this.hass, device?.player.entity_id);
    const level = state?.attributes.volume_level;
    return html`<section class="quick-media" aria-labelledby="media-heading">
      <div>
        <header class="module-heading"><h2 id="media-heading">${icon("mdi:television")}Media</h2>
          ${state ? html`<span class="state-chip live">${displayState(this.hass, state)}</span>` : nothing}
        </header>
        <p class="media-note">Quick controls for your TV and speakers</p>
      </div>
      ${device ? html`
        <div class="now-playing">
          <div class="media-current"><div class="media-select" role="group" aria-label="Choose media device">
            ${devices.slice(0,2).map(item => html`<button type="button" aria-pressed=${item.id === device.id}
              @click=${() => { this.activeMedia = item.id; }}>${item.name}</button>`)}
          </div>
          <p>Volume ${isFiniteNumber(level) ? `${Math.round(level * 100)}%` : "—"}</p></div>
          ${this.mediaPlay(device, "primary desktop-play")}
        </div>
        <div class="media-quick-actions">
          ${this.mediaPlay(device, "primary mobile-play")}
          ${this.mediaVolume(device, -.05)}
          ${this.mediaVolume(device, .05)}
          ${this.mediaAction(device, features.mute, state?.attributes.is_volume_muted ? "Unmute" : "Mute",
            {symbol:"mdi:volume-off", iconOnly:true}, "volume_mute", {is_volume_muted:!state?.attributes.is_volume_muted})}
        </div>` : html`<p class="empty">No compatible media players found.</p>`}
    </section>`;
  }

  renderRoomMedia(device: MediaDevice) {
    const id = device.player.entity_id;
    const state = this.hass.states[id];
    const tv = /\.tv\./.test(device.model ?? "");
    const level = state?.attributes.volume_level;
    const playing = state?.state === "playing";
    const offline = !usable(state);
    const off = state?.state === "off";
    return html`<section class="room-media ${tv ? "room-tv" : "room-speaker"}">
      <header class="module-heading">
        <div class="remote-title">${icon(device.icon)}<div>
          <h2><a href=${deviceUrl(device)}>${tv ? "TV" : device.name}</a></h2>
          <p>${state?.attributes.media_title ?? displayState(this.hass, state)}</p>
        </div></div>
        <span class="state-chip ${playing ? "live" : ""}">${offline ? "Offline" : "Online"}</span>
      </header>
      ${offline ? html`<div class="media-offline">${icon("mdi:television-off")}Device unavailable</div>` :
        tv ? html`<div class="room-tv-actions">
          ${this.mediaAction(device, off ? features.on : features.off, off ? "Power on" : "Power off",
            {symbol:"mdi:power", style:off ? "primary" : ""}, off ? "turn_on" : "turn_off")}
          ${this.mediaPlay(device, "primary", false)}
        </div>` : html`<div class="speaker-actions">
          ${this.mediaAction(device, features.previous, "Previous", {symbol:"mdi:skip-previous", iconOnly:true}, "media_previous_track")}
          ${this.mediaPlay(device, "primary")}
          ${this.mediaAction(device, features.next, "Next", {symbol:"mdi:skip-next", iconOnly:true}, "media_next_track")}
        </div>`}
      ${!offline && isFiniteNumber(level) ? html`<label class="volume room-volume">
        <span>Volume</span><strong>${Math.round(level * 100)}%</strong>
        <input type="range" min="0" max="100" aria-label="Volume" ?disabled=${!this.endpoint(id) || !((state.attributes.supported_features ?? 0) & features.volume)}
          .value=${String(Math.round(level * 100))}
          @change=${(event: Event) => this.setVolume(id, event)}>
      </label>` : nothing}
      ${tv ? html`<a class="action device-details" href=${deviceUrl(device)}><span class="action-content">${icon("mdi:television")}Device details</span></a>` :
        html`<div class="room-volume-buttons">${this.mediaVolume(device,-.05)}${this.mediaVolume(device,.05)}</div>`}
    </section>`;
  }

  renderMedia(device: MediaDevice) {
    const id = device.player.entity_id;
    const state = this.hass.states[id];
    const supports = state?.attributes.supported_features ?? 0;
    const enabled = usable(state) && this.hass.connected && !this.busy;
    const level = state?.attributes.volume_level;
    const buttons = [
      [state?.state === "off" ? features.on : features.off, state?.state === "off" ? "turn_on" : "turn_off", state?.state === "off" ? "Power on" : "Power off", "mdi:power"],
      [state?.state === "playing" ? features.pause : features.play, state?.state === "playing" ? "media_pause" : "media_play", state?.state === "playing" ? "Pause" : "Play", state?.state === "playing" ? "mdi:pause" : "mdi:play"],
    ] as const;
    const title = device.name;
    return html`<section class="status detail-status media-tile">
      <header class="section-heading">
        <h3><a href=${deviceUrl(device)}>${icon(device.icon)}${title}</a></h3>
        <span>${displayState(this.hass, state)}</span>
      </header>
      <div class="media-controls">
        ${buttons.filter(([flag]) => supports & flag).map(([flag,service,label,symbol]) =>
          this.mediaAction(device, flag, label, {symbol}, service))}
        ${supports & features.volume && isFiniteNumber(level)
          ? html`<label class="volume">${icon("mdi:volume-high")}Volume
            <input type="range" min="0" max="100" aria-label="Volume" ?disabled=${!enabled}
              .value=${String(Math.round(level * 100))}
              @change=${(event: Event) => this.setVolume(id, event)}>
            </label>` : nothing}
        ${this.action("Media details", {run:() => this.moreInfo(id)})}
      </div>
    </section>`;
  }

  notFound(title: string, href: string, label: string) {
    return html`<div class="message"><h1>${title}</h1>${this.back(href, label)}</div>`;
  }
}

if (!customElements.get("nocturne-home")) {
  customElements.define("nocturne-home", NocturneHomePanel);
}
if (!customElements.get("cinema-home-panel")) {
  customElements.define("cinema-home-panel", class extends NocturneHomePanel {});
}
