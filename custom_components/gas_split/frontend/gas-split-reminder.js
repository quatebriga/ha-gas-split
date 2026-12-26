// Opomnik ob vsakem odprtju Home Assistanta, dokler stanje plinomera za ta mesec ni vpisano.
(() => {
  if (window.gasSplitReminder) return;
  window.gasSplitReminder = true;
  // V telefonu ostane stran odprta v ozadju. Vrnitev po tem času šteje kot novo odprtje.
  const AWAY_MS = 30 * 60 * 1000;
  let box = null;
  let hiddenAt = 0;

  const text = ({ days_left: left, last_day }) => {
    const [year, month, day] = last_day.split("-").map(Number);
    const rest = left === 0 ? "<b>Danes je zadnji dan.</b>" : left === 1 ? "Ostane še <b>1 dan</b>." : `Ostanejo še <b>${left} dnevi</b>.`;
    return `Rok za sporočanje stanja je <b>${day}. ${month}. ${year}</b>. ${left === 2 ? "Ostaneta še <b>2 dneva</b>." : rest}`;
  };

  function show(reminder) {
    box ??= document.body.appendChild(document.createElement("dialog"));
    if (box.open) return;
    box.innerHTML = `<style>
      dialog.gas-split-reminder{border:0;border-radius:16px;padding:24px;width:min(420px,calc(100vw - 32px));box-sizing:border-box;
        background:var(--card-background-color,#fff);color:var(--primary-text-color,#212121);
        font:16px/1.5 var(--ha-font-family-body,Roboto,sans-serif)}
      dialog.gas-split-reminder::backdrop{background:rgba(0,0,0,.5)}
      .gas-split-reminder h2{font-size:22px;font-weight:500;margin:0 0 8px}
      .gas-split-reminder p{margin:0 0 8px}
      .gas-split-reminder div{display:flex;justify-content:flex-end;gap:12px;margin-top:20px}
      .gas-split-reminder button{font:inherit;font-weight:500;min-height:48px;padding:0 20px;border:0;border-radius:8px;cursor:pointer;
        background:none;color:var(--primary-color,#009ac7)}
      .gas-split-reminder button.go{background:var(--primary-color,#009ac7);color:var(--text-primary-color,#fff)}
      .gas-split-reminder button:focus-visible{outline:2px solid var(--primary-color,#009ac7);outline-offset:2px}
      </style><h2>Odčitaj plinomer</h2><p>${text(reminder)}</p><p>Po roku ponudnik porabo oceni sam.</p>
      <div><button class="later">Pozneje</button><button class="go" autofocus>Vpiši stanje</button></div>`;
    box.className = "gas-split-reminder";
    box.lang = "sl";
    box.querySelector(".later").addEventListener("click", () => box.close());
    box.querySelector(".go").addEventListener("click", () => {
      box.close();
      history.pushState(null, "", "/gas-split");
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
    });
    box.showModal();
  }

  async function check() {
    // Na strani Plin je opomnik že izpisan pod vnosnim poljem
    if (location.pathname.startsWith("/gas-split")) return;
    const hass = document.querySelector("home-assistant")?.hass;
    if (!hass?.user) return void setTimeout(check, 1000);
    if (!hass.user.is_admin) return;
    try {
      const reminder = await hass.callWS({ type: "gas_split/reminder" });
      if (reminder.remind) show(reminder);
      else box?.close();
    } catch (err) {
      // Home Assistant se še zaganja ali pa aplikacija ni nastavljena: poskusi ob naslednjem odprtju
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt >= AWAY_MS) check();
  });
  check();
})();
