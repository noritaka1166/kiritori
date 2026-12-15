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

export function draggedPosition(start, bounds, x, y, snap = false) {
  const { dx, dy } = bounds;
  const next = {
    x: dx ? clamp(start.x + x / dx, 1) : start.x,
    y: dy ? clamp(start.y + y / dy, 1) : start.y
  };
  if (snap && Math.min(next.x, 1 - next.x) * dx < 24) next.x = Math.round(next.x);
  return next;
}

export function attachFloatingTools(panel) {
  const header = document.querySelector(".header");
  const rail = panel.querySelector("#tool-rail");
  const grip = panel.querySelector("#move-tools");
  const bird = panel.querySelector("#expand-tools");
  const settings = panel.querySelector("#tool-settings");
  const close = panel.querySelector("#close-settings");
  const active = () => rail.querySelector('[data-tool][aria-pressed="true"]');
  const key = "editorToolbarPosition";
  let position = { x: 0, y: 0.5 };
  let moved = false;
  let context = null;
  let dismissed = false;

  function layout() {
    const headerHeight = header.getBoundingClientRect().bottom;
    const available = Math.max(80, innerHeight - headerHeight - 16);
    panel.style.setProperty("--room", available + "px");
    panel.classList.toggle("compact", available < 630);
    const width = document.documentElement.clientWidth;
    const rect = toolbarPosition(position, width, innerHeight, headerHeight, panel.offsetWidth, panel.offsetHeight);
    panel.style.left = rect.left + "px";
    panel.style.top = rect.top + "px";
    if (!settings.hidden) {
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
    chrome.storage.local.set({ [key]: position }).catch(() => {});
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
    tip.hidden = false;
    const box = button.getBoundingClientRect();
    const left = box.right + 12 + tip.offsetWidth < innerWidth ? box.right + 12 : box.left - tip.offsetWidth - 12;
    tip.style.left = Math.max(4, left) + "px";
    tip.style.top = Math.max(4, box.top + (box.height - tip.offsetHeight) / 2) + "px";
  }
  rail.addEventListener("pointerover", showTip);
  rail.addEventListener("focusin", showTip);
  for (const type of ["pointerout", "focusout", "click", "scroll"]) rail.addEventListener(type, hideTip);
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
      position = draggedPosition(drag.start, drag.bounds, x, y);
      layout();
    });
    handle.addEventListener("lostpointercapture", event => {
      if (drag?.id !== event.pointerId) return;
      if (dragged) {
        position = draggedPosition(position, drag.bounds, 0, 0, true);
        layout();
        save();
      }
      drag = null;
    });
    handle.addEventListener("click", event => {
      if (dragged && event.detail) return;
      if (handle === bird) return minimize(false);
      position.x = position.x < .5 ? 1 : 0;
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
