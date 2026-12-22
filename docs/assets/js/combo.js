// Searchable dropdowns for every select in a filter bar. The select stays in the page and keeps its value, so the
// page's own filter code is unchanged; a button and a list with a search field are drawn over it. A select with
// `multiple` picks several values: its first option, with the value "", means "every" and clears the rest.
// Setting the select's value from code (Clear, a saved link) updates the button too.
(() => {
  const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  let count = 0;

  const chosen = (select) => [...select.selectedOptions].map((option) => option.value).filter(Boolean);

  // Every option shows an icon: its own data-icon, else its select's, else a plain list mark (sprite: icons.js).
  const glyphOf = (select, option) => option?.dataset.icon || select.dataset.icon || "list";
  const useIcon = (name) => `<svg class="ci" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  // A logo (data-image) stands in for the icon; one that cannot load leaves the icon.
  const leadOf = (select, option) => {
    const holder = document.createElement("span");
    holder.innerHTML = useIcon(glyphOf(select, option));
    const icon = holder.firstChild;
    if (!option?.dataset.image) return icon;
    const image = Object.assign(new Image(16, 16), { src: option.dataset.image, alt: "", className: "ci" });
    image.addEventListener("error", () => image.replaceWith(icon), { once: true });
    return image;
  };

  function build(select) {
    if (select.closest(".combo")) return;
    const id = `combo-${++count}`;
    const many = select.multiple;
    const name = select.getAttribute("aria-label") || "";
    const wrap = document.createElement("span");
    const button = document.createElement("button");
    const pop = document.createElement("div");
    const find = document.createElement("input");
    const list = document.createElement("ul");
    // An action menu (data-action) runs a choice and resets: no search, no placeholder row. A short list needs no search.
    const action = select.hasAttribute("data-action");
    wrap.className = `combo${action ? " action" : ""}${action || select.options.length <= 7 ? " short" : ""}`;
    select.replaceWith(wrap);
    wrap.append(select, button, pop);
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");
    button.type = "button";
    button.className = "combo-btn";
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", name);
    const testid = select.dataset.testid || select.getAttribute("data-testid");
    if (testid) button.dataset.testid = `${testid}-button`;
    find.type = "search";
    find.className = "combo-find";
    find.placeholder = "Type to search";
    find.autocomplete = "off";
    find.spellcheck = false;
    find.setAttribute("role", "combobox");
    find.setAttribute("aria-controls", id);
    find.setAttribute("aria-expanded", "true");
    find.setAttribute("aria-label", `Search ${name.toLowerCase()}`);
    list.id = id;
    list.className = "combo-list";
    list.setAttribute("role", "listbox");
    if (many) list.setAttribute("aria-multiselectable", "true");
    pop.className = "combo-pop";
    pop.hidden = true;
    pop.append(find, list);
    let active = -1;
    let shown = [];

    const label = () => {
      const values = chosen(select);
      const every = select.options[0]?.textContent || "";
      let text = select.selectedOptions[0]?.textContent || every;
      if (many) {
        const first = [...select.options].find((option) => option.value === values[0]);
        text = !values.length ? every : values.length === 1 ? first?.textContent || "" : `${first?.textContent || ""} +${values.length - 1}`;
      }
      const lead = many && values.length !== 1 ? null : select.selectedOptions[0];
      button.innerHTML = `<span></span>${many && values.length > 1 ? `<b class="combo-count">${values.length}</b>` : ""}${CHEVRON}`;
      button.querySelector("span").textContent = text;
      button.prepend(leadOf(select, lead));
      button.classList.toggle("set", many ? values.length > 0 : Boolean(select.value) && select.value !== select.options[0]?.value);
    };
    Object.defineProperty(select, "value", {
      get() { return native.get.call(this); },
      set(next) { native.set.call(this, next); label(); },
    });
    select.addEventListener("refresh", label);

    const mark = (index) => {
      active = index;
      shown.forEach((item, place) => item.classList.toggle("on", place === index));
      const item = shown[index];
      if (!item) return;
      find.setAttribute("aria-activedescendant", item.id);
      item.scrollIntoView({ block: "nearest" });
    };
    const selected = (option) => (many ? (option.value ? option.selected : chosen(select).length === 0) : option.value === select.value);
    const fill = () => {
      const query = find.value.trim().toLowerCase();
      list.replaceChildren();
      shown = [...select.options].filter((option) => !(action && !option.value) && (!query || option.textContent.toLowerCase().includes(query))).map((option, place) => {
        const item = document.createElement("li");
        item.id = `${id}-${place}`;
        item.setAttribute("role", "option");
        const name = document.createElement("span");
        name.textContent = option.textContent;
        item.append(leadOf(select, option), name);
        if (option.dataset.count) {
          const total = document.createElement("small");
          total.textContent = option.dataset.count;
          item.append(total);
        }
        item.dataset.value = option.value;
        item.setAttribute("aria-selected", String(selected(option)));
        item.addEventListener("pointerdown", (event) => { event.preventDefault(); pick(option.value); });
        list.append(item);
        return item;
      });
      if (!shown.length) {
        const none = document.createElement("li");
        none.className = "none";
        none.textContent = "No match";
        list.append(none);
      }
      if (active < 0 || active >= shown.length) mark(Math.max(0, shown.findIndex((item) => item.getAttribute("aria-selected") === "true")));
      else mark(active);
    };
    const close = (focus) => {
      if (pop.hidden) return;
      pop.hidden = true;
      button.setAttribute("aria-expanded", "false");
      if (focus) button.focus();
    };
    const open = () => {
      document.querySelectorAll(".combo-pop:not([hidden])").forEach((other) => other.parentElement.close?.());
      find.value = "";
      active = -1;
      fill();
      pop.hidden = false;
      button.setAttribute("aria-expanded", "true");
      wrap.classList.toggle("end", wrap.getBoundingClientRect().left + 260 > innerWidth);
      find.focus({ preventScroll: true });
    };
    const pick = (next) => {
      if (many) {
        for (const option of select.options) {
          if (!next) option.selected = !option.value;
          else if (option.value === next) option.selected = !option.selected;
          else if (!option.value) option.selected = false;
        }
        if (!chosen(select).length && select.options[0]) select.options[0].selected = true;
        label();
        fill();
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      const changed = next !== select.value;
      select.value = next;
      close(true);
      if (changed) select.dispatchEvent(new Event("change", { bubbles: true }));
    };
    wrap.close = () => close(false);
    button.addEventListener("click", () => (pop.hidden ? open() : close(true)));
    button.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      open();
    });
    find.addEventListener("input", () => { active = -1; fill(); });
    find.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (shown.length) mark((active + (event.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (shown[active]) pick(shown[active].dataset.value);
      } else if (event.key === "Escape") {
        event.preventDefault();
        close(true);
      } else if (event.key === "Tab") {
        close(false);
      }
    });
    label();
    return wrap;
  }

  // One listener for every combo, so lists rebuilt with the page leave nothing behind.
  document.addEventListener("pointerdown", (event) => {
    document.querySelectorAll(".combo-pop:not([hidden])").forEach((pop) => {
      // The path is taken at dispatch: a ticked row is redrawn before this runs, so contains() would miss it.
      if (!event.composedPath().includes(pop.parentElement)) pop.parentElement.close?.();
    });
  });
  window.combo = build;
  window.comboValues = chosen;
  document.querySelectorAll(".tools select, select[data-combo]").forEach(build);
})();
