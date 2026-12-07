const directions: Partial<Record<string, { axis: "x" | "y"; sign: 1 | -1 }>> = {
  ArrowLeft: { axis: "x", sign: -1 },
  ArrowRight: { axis: "x", sign: 1 },
  ArrowUp: { axis: "y", sign: -1 },
  ArrowDown: { axis: "y", sign: 1 },
};

function center(rect: Pick<DOMRectReadOnly, "left" | "top" | "width" | "height">) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function closestInDirection<T extends { rect: DOMRectReadOnly }>(origin: DOMRectReadOnly, candidates: readonly T[], key: string) {
  const direction = directions[key];
  if (!direction) return undefined;
  const {axis, sign} = direction;
  const other = axis === "x" ? "y" : "x";
  const from = center(origin);
  let next;
  let distance = Infinity;
  for (const candidate of candidates) {
    const rect = candidate.rect;
    const point = center(rect);
    const forward = (point[axis] - from[axis]) * sign;
    if (forward < 2) continue;
    const across = Math.abs(point[other] - from[other]);
    const score = forward + across * 2.5;
    if (score < distance) {
      next = candidate;
      distance = score;
    }
  }
  return next;
}

export function moveDirectionalFocus(event: KeyboardEvent, root: ShadowRoot | null) {
  if (!directions[event.key] || event.defaultPrevented || event.ctrlKey ||
      event.metaKey || event.altKey || event.shiftKey || event.isComposing) return;
  const current = root?.activeElement;
  if (!root || !current || !current.matches("a[href], button:not(:disabled)")) return;
  const choices = [...root.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)")]
    .filter(element => element !== current && element.tabIndex >= 0 &&
      !element.closest("[hidden], [inert]") && element.getClientRects().length > 0)
    .map(element => ({ element, rect: element.getBoundingClientRect() }));
  const next = closestInDirection(current.getBoundingClientRect(), choices, event.key);
  if (!next) return;
  event.preventDefault();
  next.element.focus({preventScroll:true});
  next.element.scrollIntoView({block:"nearest",inline:"nearest"});
}
