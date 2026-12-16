const clamp = (n, max) => Math.max(0, Math.min(n, max));

export function toolbarPosition(position, width, height, header, railWidth, railHeight) {
  const top = header + 8;
  const dx = Math.max(0, width - railWidth - 24);
  const dy = Math.max(0, height - railHeight - top - 8);
  return {
    left: 12 + Math.round(clamp(position.x, 1) * dx),
    top: top + Math.round(clamp(position.y, 1) * dy),
    dx, dy
  };
}

export function draggedPosition(start, bounds, x, y) {
  const { dx, dy } = bounds;
  return {
    x: dx ? clamp(start.x + x / dx, 1) : start.x,
    y: dy ? clamp(start.y + y / dy, 1) : start.y
  };
}

// Use the release point for orientation. A long rail can touch an edge even
// when the user is deliberately dragging its handle through the middle.
export function dockToolbar(position, horizontal, pointer, viewport) {
  const { width, height, header } = viewport;
  const x = clamp(pointer.x, width);
  const y = clamp(pointer.y - header, height - header);
  const side = Math.min(x, width - x);
  const end = Math.min(y, height - header - y);
  if (Math.min(side, end) > 40) return { position, horizontal };
  const across = end === side ? horizontal : end < side;
  if (across) {
    return { horizontal: true, position: { x: horizontal ? position.x : x / width, y: y < (height - header) / 2 ? 0 : 1 } };
  }
  return { horizontal: false, position: { x: x < width / 2 ? 0 : 1, y: horizontal ? y / (height - header) : position.y } };
}

export function horizontalSettings(rect, viewport, panelWidth) {
  const gap = 8;
  const above = rect.top - viewport.header - 2 * gap;
  const below = viewport.height - rect.bottom - 2 * gap;
  return {
    left: gap + clamp((rect.left + rect.right - panelWidth) / 2 - gap, viewport.width - panelWidth - 2 * gap),
    maxHeight: Math.max(80, above, below),
    below: below >= above
  };
}

export function attachFloatingTools(panel) {
  const header = document.querySelector(".header");
  const rail = panel.querySelector("#tool-rail");
  const grip = panel.querySelector("#move-tools");
  const rotate = panel.querySelector("#rotate-tools");
  const bird = panel.querySelector("#expand-tools");
  const settings = panel.querySelector("#tool-settings");
  const close = panel.querySelector("#close-settings");
  const active = () => rail.querySelector('[data-tool][aria-pressed="true"]');
  const key = "editorToolbarPosition";
  let position = { x: 0, y: 0.5 };
  let horizontal = false;
  let moved = false;
  let context = null;
  let dismissed = false;

  function orient(across, animate = true) {
    if (horizontal === across) return;
    horizontal = across;
    panel.classList.toggle("horizontal", across);
    rotate.title = kiriT(across ? "ツールバーを縦向きにする" : "ツールバーを横向きにする");
    rotate.setAttribute("aria-label", rotate.title);
    grip.title = kiriT(across ? "ドラッグまたは矢印キーで移動・クリックで上下切替" : "ドラッグまたは矢印キーで移動・クリックで左右切替");
    grip.setAttribute("aria-label", grip.title);
    rail.scrollTop = 0;
    if (animate && !rail.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      rail.animate([
        { opacity: .6, transform: across ? "scaleX(.84)" : "scaleY(.84)" },
        { opacity: 1, transform: "scale(1)" }
      ], { duration: 170, easing: "ease-out" });
    }
  }

  rotate.addEventListener("click", () => {
    if (!horizontal && (position.x === 0 || position.x === 1)) position = { x: .5, y: 1 };
    else if (horizontal && (position.y === 0 || position.y === 1)) position = { x: 0, y: .5 };
    orient(!horizontal);
    layout();
    save();
  });

  function layout() {
    const headerHeight = header.getBoundingClientRect().bottom;
    const available = Math.max(80, innerHeight - headerHeight - 16);
    panel.style.setProperty("--room", available + "px");
    panel.classList.toggle("compact", !horizontal && available < 664);
    const width = document.documentElement.clientWidth;
    const rect = toolbarPosition(position, width, innerHeight, headerHeight, panel.offsetWidth, panel.offsetHeight);
    panel.style.left = rect.left + "px";
    panel.style.top = rect.top + "px";
    if (!settings.hidden && horizontal) {
      const anchor = horizontalSettings({
        ...rect, right: rect.left + panel.offsetWidth, bottom: rect.top + panel.offsetHeight
      }, { width, height: innerHeight, header: headerHeight }, settings.offsetWidth);
      settings.style.maxHeight = anchor.maxHeight + "px";
      settings.style.left = anchor.left + "px";
      const y = anchor.below ? rect.top + panel.offsetHeight + 8 : rect.top - settings.offsetHeight - 8;
      settings.style.top = Math.max(headerHeight + 8, Math.min(y, innerHeight - settings.offsetHeight - 8)) + "px";
    } else if (!settings.hidden) {
      settings.style.maxHeight = "";
      const gap = 8;
      const right = rect.left + panel.offsetWidth + gap;
      const left = rect.left - settings.offsetWidth - gap;
      const x = right + settings.offsetWidth <= width - gap ? right :
        left >= gap ? left : position.x < .5 ? width - settings.offsetWidth - gap : gap;
      settings.style.left = x + "px";
      settings.style.top = Math.min(rect.top, innerHeight - settings.offsetHeight - gap) + "px";
    }
    return rect;
  }

  function save() {
    moved = true;
    chrome.storage.local.set({ [key]: { ...position, horizontal } }).catch(() => {});
  }

  function update() {
    settings.hidden = rail.hidden || !context || dismissed;
    for (const button of rail.querySelectorAll("[data-tool]")) {
      if (context && button === active()) {
        button.setAttribute("aria-controls", settings.id);
        button.setAttribute("aria-expanded", String(!settings.hidden));
      } else {
        button.removeAttribute("aria-controls");
        button.removeAttribute("aria-expanded");
      }
    }
    layout();
  }

  function minimize(value) {
    rail.hidden = value;
    bird.hidden = !value;
    update();
    (value ? bird : active() || grip).focus({ preventScroll: true });
  }

  function dismiss() {
    dismissed = true;
    update();
    active()?.focus({ preventScroll: true });
  }
  close.addEventListener("click", dismiss);
  settings.addEventListener("keydown", event => {
    if (event.key === "Escape" && !event.isComposing) {
      event.stopPropagation();
      dismiss();
    }
  });
  panel.querySelector("#collapse-tools").addEventListener("click", () => minimize(true));
  const tip = panel.querySelector("#tool-tip");
  function hideTip() { tip.hidden = true; }
  function showTip(event) {
    const button = event.target.closest(".toolbar button");
    if (!button || button.disabled) return;
    tip.textContent = button.textContent.trim();
    const key = button.dataset.tool && button.getAttribute("aria-keyshortcuts");
    if (key) {
      const shortcut = document.createElement("span");
      shortcut.textContent = kiriT("ショートカット");
      const badge = document.createElement("kbd");
      badge.textContent = key;
      shortcut.append(badge);
      tip.append(shortcut);
    }
    if (settings.hidden && button === active()) {
      const guide = document.createElement("div");
      guide.textContent = settings.querySelector("#tool-guide").textContent;
      tip.append(guide);
    }
    tip.hidden = false;
    const box = button.getBoundingClientRect();
    if (horizontal) {
      const top = box.top - tip.offsetHeight - 8;
      tip.style.left = 4 + clamp(box.left + (box.width - tip.offsetWidth) / 2 - 4, innerWidth - tip.offsetWidth - 8) + "px";
      tip.style.top = (top >= header.getBoundingClientRect().bottom ? top : box.bottom + 8) + "px";
      return;
    }
    const left = box.right + 12 + tip.offsetWidth < innerWidth ? box.right + 12 : box.left - tip.offsetWidth - 12;
    tip.style.left = Math.max(4, left) + "px";
    tip.style.top = Math.min(innerHeight - tip.offsetHeight - 4, Math.max(4, box.top + (box.height - tip.offsetHeight) / 2)) + "px";
  }
  rail.addEventListener("pointerover", showTip);
  rail.addEventListener("focusin", showTip);
  rail.addEventListener("click", event => {
    hideTip();
    if (!context && event.target.closest("[data-tool]")) showTip(event);
  });
  for (const type of ["pointerout", "focusout", "scroll"]) rail.addEventListener(type, hideTip);
  rail.addEventListener("keydown", event => { if (event.key === "Escape") hideTip(); });

  for (const handle of [grip, bird]) {
    let drag;
    let dragged = false;
    handle.addEventListener("pointerdown", event => {
      if (event.button !== 0 || !event.isPrimary) return;
      dragged = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: position, bounds: layout() };
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener("pointermove", event => {
      if (drag?.id !== event.pointerId) return;
      const x = event.clientX - drag.x;
      const y = event.clientY - drag.y;
      if (!dragged && Math.hypot(x, y) < 4) return;
      dragged = true;
      drag.pointer = { x: event.clientX, y: event.clientY };
      position = draggedPosition(drag.start, drag.bounds, x, y);
      layout();
    });
    handle.addEventListener("lostpointercapture", event => {
      if (drag?.id !== event.pointerId) return;
      if (dragged) {
        const dock = dockToolbar(position, horizontal, drag.pointer, {
          width: document.documentElement.clientWidth, height: innerHeight, header: header.getBoundingClientRect().bottom
        });
        position = dock.position;
        orient(dock.horizontal);
        layout();
        save();
      }
      drag = null;
    });
    handle.addEventListener("click", event => {
      if (dragged && event.detail) return;
      if (handle === bird) return minimize(false);
      if (horizontal) position.y = position.y < .5 ? 1 : 0;
      else position.x = position.x < .5 ? 1 : 0;
      layout();
      save();
    });
    handle.addEventListener("keydown", event => {
      const step = event.shiftKey ? 48 : 12;
      const shifts = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (!Object.hasOwn(shifts, event.key)) return;
      event.preventDefault();
      const [x, y] = shifts[event.key];
      position = draggedPosition(position, layout(), x, y);
      layout();
      save();
    });
  }

  const observer = new ResizeObserver(layout);
  for (const node of [header, panel, settings]) observer.observe(node);
  window.addEventListener("resize", layout);
  layout();
  chrome.storage.local.get(key).then(data => {
    const saved = data[key];
    if (!moved && Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) {
      orient(saved.horizontal === true, false);
      position = { x: clamp(saved.x, 1), y: clamp(saved.y, 1) };
      layout();
    }
  }).catch(() => {});

  return {
    show(next, force = false) {
      if (context === next && !force) return;
      context = next;
      dismissed = false;
      update();
    }
  };
}
