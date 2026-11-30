(() => {
  const hooks = [
    [
      "Sering bertanya,",
      "Berapa lama lagi",
      "sampai puncak?"
    ],
    [
      "Cuma 3 meter keluar jalur,",
      "Eh sampai bawah",
      "malah beda basecamp"
    ],
    [
      "Katanya 15mnt lg sampai puncak",
      "Ternyata msh 1 jam",
      "Perjalanan panjang"
    ]
  ];
  const heading = document.getElementById("hero-hook");
  let index = 0;
  const renderHook = lines => {
    if (!heading) return;
    const first = document.createElement("span");
    first.className = "hook-light";
    first.textContent = lines[0];

    const second = document.createElement("strong");
    second.className = "hook-bold";
    second.textContent = lines[1];

    const third = document.createElement("strong");
    third.className = "hook-bold";
    third.textContent = lines[2];

    heading.replaceChildren(first, second, third);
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