(() => {
  const hooks = [
    [
      "Sering bertanya,",
      "Berapa lama lagi",
      "sampai puncak?"
    ],
    [
      "Katanya 15 mnt lg sampai puncak",
      "Udah jalan 1 jam",
      "masih belum nyampai"
    ],
    [
      "Turunnya cuma 3 meter keluar jalur,",
      "eh sampai bawah",
      "malah beda basecamp"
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

  // Floating mountain names, layered above dust and behind hero content.
  const mountainLayer = document.getElementById("mountain-names");
  if (mountainLayer) {
    const mountainNames = [
      "SUMBING", "SINDORO", "PRAU", "SLAMET", "MERBABU",
      "MERAPI", "SEMERU", "RINJANI", "CIREMAI", "GEDE",
      "PANGRANGO", "SALAK", "PAPANDAYAN", "ARJUNO", "LAWU",
      "RAUNG", "WELIRANG", "ARGUPURO", "BROMO", "KERINCI"
    ];
    const reducedNames = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const randName = (min, max) => min + Math.random() * (max - min);
    const createMountainName = () => {
      const el = document.createElement("span");
      el.className = "mountain-name";
      return el;
    };
    const visibleNames = Array.from({ length: window.matchMedia("(max-width: 760px)").matches ? 15 : 12 }, createMountainName);
    mountainLayer.replaceChildren(...visibleNames);
    const placeMountainName = (el, initial = false) => {
      const mobile = window.matchMedia("(max-width: 760px)").matches;
      const name = mountainNames.splice(Math.floor(Math.random() * mountainNames.length), 1)[0];
      el.textContent = name;
      el.style.left = randName(mobile ? 5 : 7, mobile ? 88 : 88) + "%";
      el.style.top = randName(mobile ? 17 : 12, mobile ? 88 : 86) + "%";
      el.style.fontSize = (mobile ? randName(7, 12) : randName(10, 15)) + "px";
      el.style.setProperty("--name-opacity", (mobile ? randName(0.15, 0.30) : randName(0.20, 0.40)).toFixed(2));
      if (mountainNames.length === 0) mountainNames.push(
        "SUMBING", "SINDORO", "PRAU", "SLAMET", "MERBABU",
        "MERAPI", "SEMERU", "RINJANI", "CIREMAI", "GEDE",
        "PANGRANGO", "SALAK", "PAPANDAYAN", "ARJUNO", "LAWU",
        "RAUNG", "WELIRANG", "ARGUPURO", "BROMO", "KERINCI"
      );
      if (initial) el.classList.add("is-visible");
      else {
        el.classList.remove("is-visible");
        window.setTimeout(() => el.classList.add("is-visible"), 80);
      }
    };
    visibleNames.forEach((el, i) => {
      placeMountainName(el, true);
      if (!reducedNames) {
        const cycle = () => {
          window.setTimeout(() => {
            el.classList.remove("is-visible");
            window.setTimeout(() => {
              placeMountainName(el);
              cycle();
            }, 1500);
          }, randName(3500, 6500) + i * 180);
        };
        cycle();
      }
    });
  }

  // Subtle floating dust particles, kept behind hero content.
  const dustCanvas = document.getElementById("dust-canvas");
  if (dustCanvas) {
    const ctx = dustCanvas.getContext("2d", { alpha: true });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let particles = [];
    let width = 0;
    let height = 0;
    let raf = 0;
    let lastTime = 0;
    let visible = true;
    const mobileQuery = window.matchMedia("(max-width: 760px)");
    const rand = (min, max) => min + Math.random() * (max - min);
    const makeParticle = () => {
      const mobile = mobileQuery.matches;
      return {
        x: rand(width * (mobile ? 0.08 : 0.34), width * (mobile ? 0.92 : 0.82)),
        y: rand(height * (mobile ? 0.42 : 0.34), height * 1.02),
        r: rand(0.5, 1),
        alpha: 0,
        target: rand(0.40, 0.70),
        vx: rand(-5, 5),
        vy: rand(-3.5, 2),
        phase: rand(0, Math.PI * 2),
        life: rand(3.5, 8),
        age: rand(0, 8)
      };
    };
    const resizeDust = () => {
      const rect = dustCanvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      dustCanvas.width = Math.round(width * dpr);
      dustCanvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = mobileQuery.matches ? 72 : 96;
      particles = Array.from({ length: count }, makeParticle);
    };
    const drawDust = time => {
      if (!ctx || !visible || reducedMotion) return;
      const dt = Math.min((time - (lastTime || time)) / 1000, 0.04);
      lastTime = time;
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.age += dt;
        p.phase += dt * 0.45;
        p.x += (p.vx + Math.sin(p.phase) * 4) * dt;
        p.y += (p.vy + Math.cos(p.phase * 0.7) * 2) * dt;
        const fade = Math.min(1, p.age / 1.4, (p.life - p.age) / 1.6);
        p.alpha = Math.max(0, p.target * fade);
        if (p.age >= p.life || p.x < -8 || p.x > width + 8 || p.y < -8 || p.y > height + 8) {
          Object.assign(p, makeParticle());
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(38, 40, 36, " + p.alpha.toFixed(3) + ")";
        ctx.fill();
      }
      raf = window.requestAnimationFrame(drawDust);
    };
    const startDust = () => {
      if (reducedMotion || !visible || raf) return;
      lastTime = 0;
      raf = window.requestAnimationFrame(drawDust);
    };
    const stopDust = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };
    resizeDust();
    if (!reducedMotion) {
      if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
          visible = entries[0].isIntersecting;
          if (visible) startDust(); else stopDust();
        });
        observer.observe(dustCanvas);
      } else {
        startDust();
      }
      window.addEventListener("resize", () => {
        resizeDust();
        stopDust();
        startDust();
      }, { passive: true });
    }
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