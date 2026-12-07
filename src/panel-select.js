import { html } from "lit";
import { repeat } from "lit/directives/repeat.js";

const typeAhead = new WeakMap();
const isSheet = picker => getComputedStyle(picker).getPropertyValue("--picker-presentation").trim() === "sheet";

function placePicker(trigger, picker) {
  const anchor = trigger.getBoundingClientRect();
  const viewport = window.visualViewport;
  const leftEdge = viewport?.offsetLeft ?? 0;
  const topEdge = viewport?.offsetTop ?? 0;
  const rightEdge = leftEdge + (viewport?.width ?? document.documentElement.clientWidth);
  const bottomEdge = topEdge + (viewport?.height ?? document.documentElement.clientHeight);
  const inset = 8;
  const gap = 6;
  const width = Math.min(Math.max(anchor.width, picker.offsetWidth), rightEdge - leftEdge - inset * 2);
  const left = Math.max(leftEdge + inset, Math.min(anchor.right - width, rightEdge - inset - width));
  const below = bottomEdge - anchor.bottom - inset - gap;
  const above = anchor.top - topEdge - inset - gap;
  const maxHeight = Math.min(288, Math.max(above, below));
  const opensAbove = below < Math.min(picker.scrollHeight + 2, maxHeight) && above > below;
  const height = Math.min(picker.scrollHeight + 2, maxHeight);
  const top = opensAbove ? anchor.top - gap - height : anchor.bottom + gap;
  Object.assign(picker.style, {
    width: `${width}px`, maxHeight: `${maxHeight}px`, top: `${top}px`, left: `${left}px`,
  });
}

function focusOption(option) {
  const list = option.parentElement;
  const last = list.querySelector('[tabindex="0"]');
  if (last) last.tabIndex = -1;
  option.tabIndex = 0;
  option.focus({preventScroll:true});
  option.scrollIntoView({block:"nearest",inline:"nearest"});
}

function openPicker(trigger) {
  const picker = trigger.nextElementSibling;
  if (picker.open || trigger.disabled) return;
  trigger.focus({preventScroll:true});
  picker.removeAttribute("style");
  picker.showModal();
  trigger.setAttribute("aria-expanded", "true");
  if (!isSheet(picker)) placePicker(trigger, picker);
  const option = picker.querySelector('[aria-selected="true"]') ?? picker.querySelector('[role="option"]');
  if (option) focusOption(option);
}

function navigateOptions(event) {
  const picker = event.currentTarget;
  if (event.key === "Tab") {
    if (!isSheet(picker)) picker.close();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  const options = [...picker.querySelectorAll('[role="option"]')];
  const current = options.indexOf(event.target);
  let next;
  switch (event.key) {
    case "ArrowDown": next = options[Math.min(current + 1, options.length - 1)]; break;
    case "ArrowUp": next = options[Math.max(current - 1, 0)]; break;
    case "Home": next = options[0]; break;
    case "End": next = options.at(-1); break;
    default: {
      if (event.key.length !== 1 || event.key === " ") return;
      const prior = typeAhead.get(picker);
      const char = event.key.toLocaleLowerCase();
      const prefix = prior && event.timeStamp - prior.time < 650 ? prior.prefix + char : char;
      typeAhead.set(picker, {prefix, time:event.timeStamp});
      const cycle = [...options.slice(current + 1), ...options.slice(0, current + 1)];
      next = cycle.find(option => option.textContent.trim().toLocaleLowerCase().startsWith(prefix));
    }
  }
  event.preventDefault();
  if (next) focusOption(next);
}

export function panelSelect({id, label, options, value, disabled = false, mobilePrefix = false, onChange}) {
  const selected = options.find(option => option.value === value);
  const currentLabel = selected?.label ?? value;
  return html`
    <div class="panel-select">
      <button type="button" class="panel-select-trigger" aria-label=${`${label}: ${currentLabel}`}
        aria-haspopup="dialog" aria-expanded="false" aria-controls=${id} ?disabled=${disabled}
        @click=${event => openPicker(event.currentTarget)}
        @keydown=${event => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openPicker(event.currentTarget);
          }
        }}>
        <span>${mobilePrefix ? html`<span class="panel-select-prefix">${label}: </span>` : ""}${currentLabel}</span>
        <ha-icon .icon=${"mdi:chevron-down"} aria-hidden="true"></ha-icon>
      </button>
      <dialog class="panel-select-popup" id=${id} aria-label=${label} @keydown=${navigateOptions}
        @close=${event => {
          const picker = event.currentTarget;
          typeAhead.delete(picker);
          if (!picker.open) picker.previousElementSibling.setAttribute("aria-expanded", "false");
        }}
        @click=${event => {
          const picker = event.currentTarget;
          if (event.target !== picker) return;
          const box = picker.getBoundingClientRect();
          if (event.clientX < box.left || event.clientX >= box.right ||
              event.clientY < box.top || event.clientY >= box.bottom) picker.close();
        }}>
        <div class="panel-select-header">
          <h2>${label}</h2>
          <button type="button" class="icon-button" aria-label="Close picker"
            @click=${event => event.currentTarget.closest("dialog").close()}>
            <ha-icon .icon=${"mdi:close"} aria-hidden="true"></ha-icon>
          </button>
        </div>
        <div class="panel-select-list" role="listbox" aria-label=${label}>
          ${repeat(options, option => option.value, option => html`
            <button type="button" class="panel-select-option" role="option" aria-selected=${option === selected}
              tabindex=${option === (selected ?? options[0]) ? 0 : -1}
              @click=${event => {
                event.currentTarget.closest("dialog").close();
                if (!disabled && option.value !== value) onChange(option.value);
              }}>
              <span>${option.label}</span><ha-icon .icon=${"mdi:check"} aria-hidden="true"></ha-icon>
            </button>`)}
        </div>
      </dialog>
    </div>`;
}
