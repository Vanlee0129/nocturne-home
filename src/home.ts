import { isFiniteNumber, stateFor } from "./home-assistant.js";
import type { AreaEntry, DeviceEntry, EntityEntry, EntityId, EntityState, EntityStates, HistoryState, HomeAssistant, ToggleService } from "./home-assistant.js";

const roomOrder = ["living", "bedroom", "study", "kitchen", "laundry", "entry"] as const;
type RoomKind = (typeof roomOrder)[number];

export interface Room {
  id: string;
  name: string;
  kind?: RoomKind;
  icon: string;
  devices: Device[];
}

export interface Device {
  id: string;
  deviceId?: string;
  name: string;
  model?: string | null;
  room: Room;
  kind: string;
  icon: string;
  entities: EntityEntry[];
  primary: EntityEntry;
  climate?: EntityEntry;
  player?: EntityEntry;
  commands: Partial<Record<RemoteAction["key"], EntityEntry>>;
}

export type MediaDevice = Device & { player: EntityEntry };
export function hasMedia(device: Device): device is MediaDevice {
  return device.player !== undefined;
}

export interface Home {
  rooms: Room[];
  devices: Device[];
  air: Device[];
}

const roomAliases: Record<RoomKind, readonly string[]> = {
  living: ["living_room", "lounge", "ke_ting", "客厅"],
  bedroom: ["bedroom", "main_bedroom", "master_bedroom", "zhu_wo", "主卧"],
  study: ["study", "office", "home_office", "shu_fang", "书房"],
  kitchen: ["kitchen", "chu_fang", "厨房"],
  laundry: ["laundry", "laundry_room", "utility_room", "sheng_huo_yang_tai", "生活阳台"],
  entry: ["entry", "entryway", "front_door", "da_men", "大门"],
};

const roomIcons = {
  living: "mdi:sofa-outline",
  bedroom: "mdi:bed-outline",
  study: "mdi:desk",
  kitchen: "mdi:stove",
  laundry: "mdi:washing-machine",
  entry: "mdi:door",
  unassigned: "mdi:devices",
};

export const remoteActions = [
  { key: "on", label: "Power on", icon: "mdi:power", suffix: /_turn_on_a_/ },
  { key: "off", label: "Power off", icon: "mdi:power-off", suffix: /_turn_off_a_/ },
  { key: "cooler", label: "Temp down", icon: "mdi:minus", suffix: /_temperature_down_a_/ },
  { key: "warmer", label: "Temp up", icon: "mdi:plus", suffix: /_temperature_up_a_/ },
  { key: "slower", label: "Fan down", icon: "mdi:minus", suffix: /_fan_speed_down_a_/ },
  { key: "faster", label: "Fan up", icon: "mdi:plus", suffix: /_fan_speed_up_a_/ },
] as const;
export type RemoteAction = (typeof remoteActions)[number];

const statusSpecs = [
  { kind: "water", label: "Water quality", field: /_tds_out_p_/, detail: "Outlet TDS", icon: "mdi:water-outline" },
  { kind: "lock", label: "Entry security", field: /_battery_level_p_/, detail: "Lock battery", icon: "mdi:lock-outline" },
];

const kindSpecs = [
  [/^miir\.aircondition\./, "ac", "mdi:air-conditioner"],
  [/\.tv\./, "media", "mdi:television"],
  [/\.wifispeaker\./, "media", "mdi:speaker"],
  [/\.dry\./, "dryer", "mdi:tumble-dryer"],
  [/\.washer\./, "washer", "mdi:washing-machine"],
  [/\.waterpuri\./, "water", "mdi:water-outline"],
  [/\.lock\./, "lock", "mdi:lock-outline"],
  [/\.fridge\./, "other", "mdi:fridge-outline"],
  [/\.microwave\./, "other", "mdi:microwave"],
  [/\.router\./, "other", "mdi:router-wireless"],
  [/\.mic\./, "other", "mdi:microphone-outline"],
  [/\.scales\./, "other", "mdi:scale-bathroom"],
] as const;

export const domain = (entity: EntityEntry) => entity.entity_id.slice(0, entity.entity_id.indexOf("."));

const entityIcons: Partial<Record<string, string>> = {
  light: "mdi:lightbulb-outline", switch: "mdi:toggle-switch-outline",
  fan: "mdi:fan", cover: "mdi:blinds", lock: "mdi:lock-outline",
  climate: "mdi:thermostat", media_player: "mdi:speaker",
  sensor: "mdi:gauge", binary_sensor: "mdi:checkbox-marked-circle-outline",
  vacuum: "mdi:robot-vacuum", water_heater: "mdi:water-boiler",
  humidifier: "mdi:air-humidifier", button: "mdi:gesture-tap-button",
  select: "mdi:format-list-bulleted", number: "mdi:numeric",
};

const entityPriority = ["climate", "media_player", "light", "switch", "fan", "cover", "lock", "vacuum",
  "water_heater", "humidifier", "sensor", "binary_sensor", "button", "select", "number"];
export const entityIcon = (entity: EntityEntry) => entity.icon || entityIcons[domain(entity)] || "mdi:devices";
const withoutAccount = (name: string) => name.replace(/^\d+的/, "").trim();
const order = (room: Room) => room.kind ? roomOrder.indexOf(room.kind) : roomOrder.length;
const normalized = (value: string) => value.trim().toLowerCase().replace(/[\s-]+/g, "_");
const roomKind = (area: AreaEntry) => roomOrder.find(kind =>
  roomAliases[kind].includes(normalized(area.area_id)) || roomAliases[kind].includes(normalized(area.name)));

export function organize(
  areas: AreaEntry[], devices: DeviceEntry[], registry: EntityEntry[], states: EntityStates = {},
): Home {
  const rooms: Room[] = areas.map(area => {
    const kind = roomKind(area);
    return { id:area.area_id, name:area.name, kind, icon:area.icon || (kind ? roomIcons[kind] : "mdi:floor-plan"), devices:[] };
  });
  const unassigned: Room = {id: "unassigned", name: "Unassigned", icon: roomIcons.unassigned, devices: []};
  rooms.push(unassigned);
  const byRoom = new Map(rooms.map(room => [room.id, room]));
  const devicesById = new Map(devices.map(device => [device.id, device]));
  const groups = new Map<string, { id: string; device?: DeviceEntry; room: Room; entities: EntityEntry[] }>();
  for (const entity of registry) {
    if (entity.disabled_by || entity.hidden_by || !Object.hasOwn(entityIcons, domain(entity))) continue;
    const device = entity.device_id ? devicesById.get(entity.device_id) : undefined;
    if (device?.disabled_by) continue;
    const area = entity.area_id ?? device?.area_id;
    const room = (area ? byRoom.get(area) : undefined) ?? unassigned;
    const defaultRoom = (device?.area_id ? byRoom.get(device.area_id) : undefined) ?? unassigned;
    const id = device ? (room === defaultRoom ? device.id : `${device.id}@${room.id}`) : entity.entity_id;
    const group = groups.get(id);
    if (group) group.entities.push(entity);
    else groups.set(id, {id, device, room, entities:[entity]});
  }
  const items: Device[] = [];
  for (const {id, device, room, entities} of groups.values()) {
    const primary = entityPriority.map(type => entities.find(entity => domain(entity) === type)).find(entity => entity !== undefined);
    if (!primary) continue;
    const [ , kind, icon ] = kindSpecs.find(([pattern]) => pattern.test(device?.model ?? "")) ??
      [null, domain(primary), entityIcon(primary)];
    const entry: Device = {
      id,
      deviceId: device?.id,
      name: withoutAccount(device?.name_by_user || device?.name || entityLabel(primary, states[primary.entity_id])),
      model: device?.model,
      room,
      kind,
      icon,
      entities,
      primary,
      climate: entities.find(entity => domain(entity) === "climate"),
      player: entities.find(entity => domain(entity) === "media_player"),
      commands: Object.fromEntries<EntityEntry | undefined>(remoteActions.map(action => [
        action.key,
        entities.find(entity => domain(entity) === "button" && action.suffix.test(entity.entity_id)),
      ])),
    };
    room.devices.push(entry);
    items.push(entry);
  }
  const ordered = rooms.filter(room => room.devices.length > 0)
    .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name, "en"));
  const air = items.filter(item => item.climate || item.kind === "ac" && (item.commands.on || item.commands.off))
    .sort((a, b) => order(a.room) - order(b.room));
  return { rooms: ordered, devices: items, air };
}

export function quickToggle(state: EntityState | undefined, entity: EntityEntry): {
  domain: "light" | "switch";
  service: ToggleService;
} | null {
  const type = domain(entity);
  if ((type !== "light" && type !== "switch") || (state?.state !== "on" && state?.state !== "off")) return null;
  return {domain: type, service: state.state === "on" ? "turn_off" : "turn_on"};
}

export function climateTarget(state: EntityState | undefined, direction: -1 | 1) {
  const {temperature, min_temp, max_temp, target_temp_step, supported_features} = state?.attributes ?? {};
  if (!usable(state) || !((supported_features ?? 0) & 1) || !isFiniteNumber(temperature)) return;
  const step = isFiniteNumber(target_temp_step) && target_temp_step > 0 ? target_temp_step : 1;
  const target = Number(Math.max(min_temp ?? -Infinity, Math.min(max_temp ?? Infinity, temperature + step * direction)).toFixed(3));
  return target !== temperature ? target : undefined;
}

export function entityLabel(entity: EntityEntry, state?: EntityState) {
  return (entity.name || entity.original_name || state?.attributes.friendly_name || entity.entity_id)
    .trim().replace(/^\*\s*/, "");
}

export function usable(state: EntityState | undefined): state is EntityState {
  return state !== undefined && !["unknown", "unavailable"].includes(state.state);
}

export function displayState(hass: HomeAssistant | undefined, state: EntityState | undefined) {
  if (!state || state.state === "unavailable") return "Unavailable";
  if (state.state === "unknown") return "Unknown";
  return stateAliases[state.state] ?? hass?.formatEntityState?.(state) ?? state.state;
}

export function displayHistoryState(hass: HomeAssistant, entityId: EntityId, state: HistoryState) {
  return displayState(hass, {entity_id: entityId, attributes: hass.states[entityId]?.attributes ?? {}, ...state});
}

export function homeStatus(home: Home, hass: HomeAssistant) {
  return statusSpecs.map(spec => {
    const candidates = home.devices.filter(device => device.kind === spec.kind ||
      spec.kind === "lock" && device.entities.some(entity => domain(entity) === "lock"));
    const matchField = (device: Device) => device.entities.find(entity => domain(entity) === "sensor" &&
      (spec.field.test(entity.entity_id) ||
      spec.kind === "lock" && hass.states[entity.entity_id]?.attributes.device_class === "battery"));
    const device = candidates.find(candidate => usable(stateFor(hass, matchField(candidate)?.entity_id))) ??
      candidates.find(matchField);
    if (!device) return null;
    const state = stateFor(hass, matchField(device)?.entity_id);
    return {
      ...spec,
      device,
      value: displayState(hass, state),
      available: usable(state),
    };
  }).filter(status => status !== null);
}

export function laundryEntities(device: Device) {
  if (!["washer", "dryer"].includes(device.kind)) return null;
  const find = (type: string, pattern: RegExp) => device.entities.find(entity =>
    domain(entity) === type && pattern.test(entity.entity_id))?.entity_id;
  const state = find("sensor", /_status_p_2_2$/);
  if (!state) return null;
  return {
    name: device.kind === "washer" ? "Washer" : "Dryer",
    state_entity: state,
    phase_entity: find("sensor", /_run_status_p_2_/),
    remaining_time_entity: find("sensor", /(?<!reservation)_left_time_p_2_\d+$/),
    toggle_entity: find("switch", /_on_p_2_1$/),
    start_entity: find("button", /_start_(?:wash(?:ing)?|dry(?:ing)?)_a_2_/),
    pause_entity: find("button", /_pause_a_2_/),
    stop_entity: find("button", /_stop_(?:wash(?:ing)?|dry(?:ing)?)_a_2_/),
    program_entity: find("select", /_mode_p_2_3$/),
    remote_entity: find("binary_sensor", /_child_protected_status_p_2_/),
  };
}

export type LaundryConfig = NonNullable<ReturnType<typeof laundryEntities>>;
export type LaundryStatus = ReturnType<typeof laundryStatus>;
type LaundryMode = "running" | "paused" | "delayed" | "done" | "off" | "idle";

const laundryStates: Partial<Record<string, LaundryMode>> = {
  "工作中": "running", "运行中": "running", "暂停": "paused", "暂停中": "paused",
  "已暂停": "paused", "预约中": "delayed", "已完成": "done", "工作完成": "done",
  "洗涤完成": "done", "洗液槽清理完成": "done", "已关机": "off", "待机中": "idle",
  running: "running", paused: "paused", idle: "idle", off: "off", done: "done",
  drying: "running", washing: "running", completed: "done", finished: "done", scheduled: "delayed",
};

const stateAliases: Partial<Record<string, string>> = {
  "工作中": "Running", "运行中": "Running", "暂停": "Paused", "暂停中": "Paused",
  "已暂停": "Paused", "预约中": "Scheduled", "已完成": "Completed", "工作完成": "Completed",
  "洗涤完成": "Completed", "洗液槽清理完成": "Cleaning completed", "已关机": "Off", "待机中": "Idle",
  "预热": "Preheat", "烘干中": "Drying", "冷却": "Cooling", "完成": "Done",
  "洗涤": "Washing", "漂洗": "Rinsing", "脱水": "Spinning",
};

export function laundryStatus(hass: HomeAssistant, config: LaundryConfig) {
  const state = hass.states[config.state_entity];
  const phase = stateFor(hass, config.phase_entity);
  const remaining = stateFor(hass, config.remaining_time_entity);
  const minutes = usable(remaining) && remaining.state.trim() ? Number(remaining.state) : NaN;
  const mode = state ? laundryStates[state.state.toLowerCase()] : undefined;
  const active = mode === "running" || mode === "paused" || mode === "delayed";
  return {
    mode,
    label: displayState(hass, state),
    phase: active && usable(phase) ? displayState(hass, phase) : undefined,
    minutes: active && Number.isFinite(minutes) && minutes >= 0 ? Math.ceil(minutes) : undefined,
  };
}

export function indoorConditions(home: Home, hass: HomeAssistant) {
  const room = home.rooms.find(area => area.kind === "living");
  const ids = room?.devices.flatMap(device => device.entities) ?? [];
  const reading = (type: "temperature" | "humidity") => ids.map(entity => hass.states[entity.entity_id]).find(state =>
    usable(state) && state.entity_id.startsWith("sensor.") && state.attributes.device_class === type &&
    !/target|water|coil|outdoor|outlet/.test(state.entity_id));
  const temperature = reading("temperature");
  const humidity = reading("humidity");
  return {
    temperature: temperature ? displayState(hass, temperature) : "—°C",
    humidity: humidity ? displayState(hass, humidity) : "—%",
  };
}

export function weatherNow(hass: HomeAssistant) {
  const all = hass.states;
  const state = Object.values(all).find(item => usable(item) && item.entity_id.startsWith("weather."));
  if (!usable(state)) return null;
  const { temperature, temperature_unit: unit } = state.attributes;
  const celsius = isFiniteNumber(temperature) ? unit === "°F" ? (temperature - 32) * 5 / 9 : temperature : null;
  return {
    state: displayState(hass, state),
    temperature: celsius !== null ? `${Math.round(celsius)}°C` : null,
  };
}
