(() => {
  const hooks = [
    "Sering bertanya, masih berapa lama sampai puncak?",
    "Cuma 3 meter keluar jalur, sampai bawah malah beda basecamp.",
    "Katanya 15 menit lagi sampai puncak, ternyata masih 1 jam perjalanan."
  ];
  const heading = document.getElementById("hero-hook");
  let index = 0;
  const renderHook = text => {
    if (!heading) return;
    const comma = text.indexOf(",");
    const first = document.createElement("span");
    const second = document.createElement("strong");
    first.className = "hook-light";
    second.className = "hook-bold";
    if (comma < 0) {
      second.textContent = text;
      heading.replaceChildren(second);
      return;
    }
    first.textContent = text.slice(0, comma + 1);
    second.textContent = text.slice(comma + 1).trim();
    heading.replaceChildren(first, document.createTextNode(" "), second);
  };
  renderHook(hooks[0]);
  if (heading && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.setInterval(() => {
      heading.classList.add("is-changing");
      window.setTimeout(() => {
        index = (index + 1) % hooks.length;
        renderHook(hooks[index]);
        heading.classList.remove("is-changing");
      }, 350);
    }, 6500);
  }
  const toggle = document.getElementById("menu-toggle");
  const menu = document.getElementById("nav-menu");
  if (toggle && menu) {
    toggle.addEventListener("click", () => {
      const open = menu.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", event => {
      if (!menu.contains(event.target) && !toggle.contains(event.target)) {
        menu.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();