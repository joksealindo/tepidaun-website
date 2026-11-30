(() => {
  const hooks = [
    "Sering bertanya, masih berapa lama sampai puncak?",
    "Cuma 3 meter keluar jalur, sampai bawah malah beda basecamp.",
    "Katanya 15 menit lagi sampai puncak, ternyata masih 1 jam perjalanan."
  ];
  const heading = document.getElementById("hero-hook");
  let index = 0;
  if (heading && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.setInterval(() => {
      heading.classList.add("is-changing");
      window.setTimeout(() => {
        index = (index + 1) % hooks.length;
        heading.textContent = hooks[index];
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