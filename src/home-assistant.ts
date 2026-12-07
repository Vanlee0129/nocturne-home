export type EntityId = `${string}.${string}`;

export interface EntityAttributes {
  [key: string]: unknown;
  friendly_name?: string;
  device_class?: string;
  temperature?: number | null;
  current_temperature?: number | null;
  temperature_unit?: string;
  min_temp?: number;
  max_temp?: number;
  target_temp_step?: number;
  supported_features?: number;
  hvac_modes?: string[];
  volume_level?: number | null;
  is_volume_muted?: boolean;
  media_title?: string;
  options?: string[];
}

export interface HistoryState {
  state: string;
  last_changed?: string;
  last_updated?: string;
}

export interface EntityState extends HistoryState {
  entity_id: EntityId;
  attributes: EntityAttributes;
}

export type EntityStates = Partial<Record<EntityId, EntityState>>;

export interface AreaEntry {
  area_id: string;
  name: string;
  icon?: string | null;
}

export interface DeviceEntry {
  id: string;
  name?: string | null;
  name_by_user?: string | null;
  model?: string | null;
  area_id?: string | null;
  disabled_by?: string | null;
}

export interface EntityEntry {
  entity_id: EntityId;
  name?: string | null;
  original_name?: string | null;
  icon?: string | null;
  area_id?: string | null;
  device_id?: string | null;
  disabled_by?: string | null;
  hidden_by?: string | null;
}

export type Registry = "area" | "device" | "entity";
export type Unsubscribe = () => void;

interface RegistryResponses {
  "config/area_registry/list": AreaEntry[];
  "config/device_registry/list": DeviceEntry[];
  "config/entity_registry/list": EntityEntry[];
}

export type ToggleService = "turn_on" | "turn_off";
export type MediaCommand =
  | [service: ToggleService | "media_play" | "media_pause" | "media_previous_track" | "media_next_track"]
  | [service: "volume_set", data: { volume_level: number }]
  | [service: "volume_mute", data: { is_volume_muted: boolean }];

export type ServiceCommand =
  | [domain: "light" | "switch", service: ToggleService]
  | [domain: "button", service: "press"]
  | [domain: "climate", service: "set_temperature", data: { temperature: number }]
  | [domain: "climate", service: "set_hvac_mode", data: { hvac_mode: string }]
  | [domain: "select", service: "select_option", data: { option: string }]
  | [domain: "media_player", ...command: MediaCommand];

export interface HomeAssistant {
  connected: boolean;
  states: EntityStates;
  user?: { is_admin: boolean } | null;
  config?: { unit_system?: { temperature?: string } };
  connection?: {
    subscribeEvents(onEvent: () => void, type: `${Registry}_registry_updated`): Promise<Unsubscribe>;
  };
  callWS<K extends keyof RegistryResponses>(message: { type: K }): Promise<RegistryResponses[K]>;
  callApi(method: "GET", path: `history/period/${string}`): Promise<HistoryState[][]>;
  callService(
    domain: ServiceCommand[0],
    service: ServiceCommand[1],
    data: NonNullable<ServiceCommand[2]> | Record<string, never>,
    target: { entity_id: EntityId },
  ): Promise<unknown>;
  formatEntityState?(entity: EntityState): string;
}

export function stateFor(hass: HomeAssistant | undefined, entityId: EntityId | undefined) {
  return entityId ? hass?.states[entityId] : undefined;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
