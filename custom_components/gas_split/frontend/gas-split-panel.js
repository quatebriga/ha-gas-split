// Gas Split: skupni plinomer, dve stanovanji in mesečni računi. Brez zunanjih knjižnic.
const SHOWN = 12; // vrstic oziroma stolpcev, preden je treba pritisniti "Prikaži vse"
const UNITS = { kwh: "kWh", m3: "m³", eur: "€" };
const STYLE = `
:host{--flat:#257de0;--attic:#f47230;--none:#9a9a9a;display:block;min-height:100vh;
  background:var(--primary-background-color);color:var(--primary-text-color);
  font-family:var(--ha-font-family-body,Roboto,sans-serif);font-size:14px;line-height:1.45}
:host([dark]){--flat:#338ced;--attic:#e76624;--none:#7d7d7d}
*{box-sizing:border-box}
[hidden]{display:none!important}
header{display:flex;align-items:center;gap:8px;height:56px;padding:0 12px;
  background:var(--app-header-background-color,var(--primary-color));color:var(--app-header-text-color,#fff);font-size:20px}
main{max-width:1080px;margin:0 auto;padding:16px;display:grid;gap:16px}
#content{display:contents}
section{background:var(--card-background-color,#fff);border-radius:12px;padding:16px;
  border:1px solid var(--divider-color,#e0e0e0);min-width:0}
h2{font-size:18px;font-weight:500;margin:0}
.head{display:flex;justify-content:space-between;align-items:center;gap:8px 16px;flex-wrap:wrap;margin-bottom:12px}
.muted,small{color:var(--secondary-text-color)}
form{display:flex;gap:14px;flex-wrap:wrap;align-items:end}
label{flex:1 1 200px;display:grid;gap:4px;color:var(--secondary-text-color);min-width:0}
input:not([type=checkbox]){font:inherit;font-size:18px;height:48px;padding:0 12px;border-radius:8px;width:100%;min-width:0;
  border:1px solid var(--secondary-text-color);background:transparent;color:var(--primary-text-color);color-scheme:light}
:host([dark]) input:not([type=checkbox]){color-scheme:dark}
main input:not([type=checkbox]){font-size:22px;height:52px}
.date{position:relative;display:block}
.date input[name=date]{padding-right:52px}
.date button{position:absolute;right:2px;top:2px;width:44px;height:44px;padding:0;background:none;color:var(--primary-text-color)}
.date svg{display:block;margin:auto;width:22px;height:22px;fill:currentColor}
.date input[type=date]{position:absolute;right:2px;bottom:0;width:44px;height:1px;padding:0;border:0;opacity:0;pointer-events:none}
.preset{flex:1 1 100%;margin:-6px 0 0;font-size:13px}
::placeholder{color:var(--secondary-text-color);opacity:.75}
.check{flex:1 1 100%;display:flex;align-items:center;gap:10px;color:var(--primary-text-color);cursor:pointer;min-height:32px}
.check input{width:20px;height:20px;margin:0;accent-color:var(--primary-color);flex:none}
button{font:inherit;cursor:pointer;border-radius:8px;border:0;color:inherit}
button:focus-visible,input:focus-visible,summary:focus-visible,.bar:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}
button:disabled{opacity:.5;cursor:default}
.main{min-height:48px;padding:0 28px;font-size:16px;font-weight:500;background:var(--primary-color);color:var(--text-primary-color,#fff)}
main .main{min-height:52px}
.link{background:none;color:var(--primary-color);padding:8px;margin:-8px}
.links{display:flex;gap:28px}
.more{margin:8px -8px 0}
.hint{margin:10px 0 0}
.tip-day{margin:12px 0 0;padding:10px 12px;border-radius:8px;background:color-mix(in srgb,var(--primary-color) 12%,transparent)}
.error{color:var(--error-color,#db4437);margin:10px 0 0}
.error:empty,.hint:empty,.tip-day:empty{display:none}
.units{display:flex;border:1px solid var(--divider-color,#e0e0e0);border-radius:8px;overflow:hidden}
.units button{background:none;border-radius:0;min-height:36px;padding:0 16px}
.units button[aria-pressed=true]{background:var(--primary-color);color:var(--text-primary-color,#fff)}
.totals{display:flex;gap:12px 40px;flex-wrap:wrap;margin-bottom:20px}
.totals b{display:block;font-size:26px;font-weight:500;line-height:1.3}
.key{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}
.flat{background:var(--flat)}.attic{background:var(--attic)}.none{background:var(--none)}
.plot{position:relative;height:240px;margin:0 0 0 44px}
.grid{position:absolute;left:0;right:0;border-top:1px solid var(--divider-color,#e0e0e0)}
.grid span{position:absolute;right:100%;margin-right:8px;transform:translateY(-50%);white-space:nowrap}
.bars{position:absolute;inset:0;display:flex}
.bar{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px;border-radius:4px}
.bar:hover,.bar.on{background:color-mix(in srgb,var(--primary-text-color) 6%,transparent)}
.bar i{display:block;width:min(24px,62%);flex:none}
.bar i:first-of-type{border-radius:4px 4px 0 0}
.bar.open i{opacity:.55}
.bar span{font-size:12px;margin-bottom:2px;white-space:nowrap}
.names{display:flex;margin:6px 0 0 44px}
.names span{flex:1;min-width:0;text-align:center;font-size:12px;line-height:1.25}
.tip{margin-top:12px;min-height:21px}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{padding:9px 10px;text-align:right;border-bottom:1px solid var(--divider-color,#e0e0e0);white-space:nowrap;vertical-align:top}
th{font-weight:500;color:var(--secondary-text-color)}
th:first-child,td:first-child{text-align:left;padding-left:0}
th:last-child,td:last-child{padding-right:0}
td small{display:block;font-size:13px}
td b{font-weight:500}
.toggle{background:none;padding:0;text-align:left;font-weight:500;display:flex;gap:6px;align-items:start}
.toggle::before{content:"";flex:none;width:7px;height:7px;margin:6px 4px 0 2px;border:solid var(--secondary-text-color);border-width:0 2px 2px 0;transform:rotate(-45deg);transition:transform .15s}
.toggle[aria-expanded=true]::before{transform:rotate(45deg);margin-top:4px}
.toggle small{font-weight:400}
.detail td{padding:0 0 14px;white-space:normal;text-align:left}
.lines{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:4px 40px;margin:0;padding:12px 16px;border-radius:8px;
  background:color-mix(in srgb,var(--primary-text-color) 5%,transparent)}
.lines div{display:flex;justify-content:space-between;gap:16px;font-variant-numeric:tabular-nums}
.lines dt{color:var(--secondary-text-color)}.lines dd{margin:0;text-align:right}
.detail p{margin:8px 0 0}
.notes{margin:12px 0 0;padding:0;list-style:none;display:grid;gap:4px}
summary{cursor:pointer;font-size:18px;font-weight:500}
details[open] summary{margin-bottom:12px}
dialog{border:0;border-radius:16px;padding:20px;width:min(580px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;
  background:var(--card-background-color,#fff);color:var(--primary-text-color)}
dialog::backdrop{background:rgba(0,0,0,.5)}
dialog h2{font-size:22px;margin-bottom:14px}
h3{flex:1 1 100%;font-size:15px;font-weight:500;margin:6px 0 -4px;padding-top:14px;border-top:1px solid var(--divider-color,#e0e0e0)}
.pair{flex:1 1 100%;display:grid;grid-template-columns:1fr 1fr;gap:14px 12px;align-items:end}
.calc{flex:1 1 100%;margin:0;padding:10px 14px;border-radius:8px;display:grid;gap:2px;font-variant-numeric:tabular-nums;
  background:color-mix(in srgb,var(--primary-text-color) 6%,transparent)}
dialog .error{flex:1 1 100%;margin:0}
.year-help{margin:-6px 0 12px}
.year{margin-bottom:4px}
.year td{vertical-align:middle;padding:3px 8px}.year th{vertical-align:bottom;padding:4px 8px 8px}
.year td,.year th{white-space:nowrap}.year th:first-child,.year td:first-child{padding-left:0}
.year td:first-child{text-transform:capitalize}.year tr{height:46px}.year input:not([type=checkbox]){height:38px;font-size:16px;text-align:right;max-width:130px}
.year .units{display:inline-flex}.year .units button{min-height:32px;padding:0 12px}
.year tfoot td{border-bottom:0;font-weight:500}
form:has(.year){display:block}form:has(.year) .error{margin:8px 0}
.actions{flex:1 1 100%;display:flex;gap:20px;align-items:center;justify-content:flex-end}
.actions .delete{margin-right:auto;color:var(--error-color,#db4437)}
@media(max-width:700px){
  .date input[name=date]:not([type=checkbox]){font-size:16px;padding:0 40px 0 10px}.date button{width:38px}
  .year td,.year th{padding:3px 5px}.year input:not([type=checkbox]){padding:0 6px;font-size:15px}.year .units button{padding:0 8px}
  main{padding:8px;gap:8px}section{padding:12px}
  .plot,.names{margin-left:36px}.totals{gap:10px 24px}.totals b{font-size:21px}
  .bars.many .bar span{display:none}
  th,td{padding:8px 6px}.meter{display:none}
  .months thead{display:none}.months,.months tbody,.months tr,.months td{display:block}
  .months tr{padding:10px 0;border-bottom:1px solid var(--divider-color,#e0e0e0)}.months tr:last-child{border:0}
  .months tr.detail{padding-top:0;margin-top:-1px}.months tr.opened{border:0}
  .months td{display:flex;justify-content:space-between;gap:16px;border:0;padding:3px 0;white-space:normal}
  .months td small{display:inline;margin-left:8px}.months td .toggle small{display:block;margin:0}
  .months td[data-label]::before{content:attr(data-label);color:var(--secondary-text-color)}
  .months td:first-child{font-size:16px}.months .detail td{display:block;font-size:14px}.lines{grid-template-columns:1fr}
}
`;
const NOTES = {
  "*": "* Delitev je začasna 24 ur, ker Vaillant zadnje ure sporoči z zamikom. Popravi se sama.",
  "≈": "≈ Podatki Vaillanta ne pokrivajo celega obdobja. Manjkajoči del je ocenjen po povprečju preostalih dni.",
  "?": "? Vaillant je sporočil več plina, kot ga je nameril plinomer. Obdobje je prekratko ali pa je treba v nastavitvah prilagoditi popravek.",
  "–": "– Za to obdobje ni podatkov Vaillanta, zato porabe ni mogoče razdeliti.",
};

class GasSplitPanel extends HTMLElement {
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    this.toggleAttribute("dark", !!hass.themes?.darkMode);
    if (this._menu) this._menu.hass = hass;
    if (first) this._start();
  }
  set narrow(value) {
    this._narrow = value;
    if (this._menu) this._menu.narrow = value;
  }

  connectedCallback() {
    // Ob vrnitvi na stran je Vaillant morda že dostavil novejše podatke
    if (this._ready) this._call({ type: "gas_split/get" });
  }

  _start() {
    this._unit = "kwh";
    this._opened = new Set();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${STYLE}</style>
      <header><ha-menu-button></ha-menu-button><span>Plin</span></header>
      <main lang="sl">
        <section>
          <form novalidate>
            <label>Stanje plinomera (m³)<input name="m3" inputmode="decimal" autocomplete="off"></label>
            <button class="main">Shrani</button>
            <label class="check" hidden><input type="checkbox"><span></span></label>
          </form>
          <p class="error" role="alert"></p>
          <p class="hint muted"></p>
          <p class="tip-day"></p>
        </section>
        <div id="content"></div>
      </main>
      <dialog lang="sl"></dialog>`;
    const $ = (selector) => root.querySelector(selector);
    this._menu = $("ha-menu-button");
    this._menu.hass = this._hass;
    this._menu.narrow = this._narrow;
    this._input = $("main input[name=m3]");
    this._check = $("main .check input");
    this._button = $("main form .main");
    this._content = $("#content");
    this._dialog = $("dialog");
    $("main form").addEventListener("submit", (ev) => {
      ev.preventDefault();
      this._save();
    });
    this._ready = true;
    this._call({ type: "gas_split/get" });
  }

  // ---- pogovor s Home Assistantom

  async _call(message) {
    try {
      this._data = await this._hass.callWS(message);
      this._error("");
      this._render();
      return null;
    } catch (err) {
      this._error(this._message(err));
      return err || {};
    }
  }

  _message(err) {
    const text = err?.message || "Home Assistant se ne odziva.";
    return text.replace(/\d+\.\d{3}(?= m³)/, (n) => this._n(Number(n), 3));
  }

  // Shrani in ob nenavadno visoki vrednosti prej vpraša. Vrne napako ali null
  async _store(message) {
    const send = async (force) => {
      try {
        this._data = await this._hass.callWS({ type: "gas_split/save", ...message, force });
        return null;
      } catch (err) {
        return err || {};
      }
    };
    let err = await send(false);
    if (err?.code === "too_high") {
      if (!confirm(`${this._n(message.m3, 3)} m³ je glede na prejšnji odčitek nenavadno veliko. Vseeno shranim?`)) return { message: "Ni shranjeno." };
      err = await send(true);
    }
    if (!err) this._render();
    return err;
  }

  async _save() {
    if (this._button.disabled) return;
    const message = { m3: this._parse(this._input.value) };
    if (message.m3 === null || !(message.m3 >= 0)) return this._error("Vpiši številko s plinomera, na primer 1234 ali 1234,567.");
    if (this._check.checked && !this._check.parentElement.hidden) message.monthly = true;
    this._button.disabled = true;
    const err = await this._store(message);
    this._button.disabled = false;
    this._error(err ? this._message(err) : "");
    if (err) return;
    this._input.value = "";
    // Prvi sporočeni mesec potrebuje še začetno stanje, sicer njegove porabe ni mogoče izračunati
    const month = message.monthly && this._data.months.at(-1);
    if (month && month.source === "reading" && !month.used) this._edit(month.at, "start");
  }

  _error(text) {
    this.shadowRoot.querySelector("main .error").textContent = text;
  }

  // ---- številke in datumi, zapisani tako kot na računu

  // Prazno polje je null, neveljaven zapis NaN. Decimalni znak je lahko vejica ali pika.
  // "1.234" je več kot tisoč, razen pri faktorjih, kjer tisočic ni.
  _parse(text, thousands = true) {
    let t = text.replace(/[\s'’€]/g, "").replace("−", "-");
    if (!t) return null;
    const signs = t.match(/[.,]/g) || [];
    if (thousands && /^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replaceAll(".", "");
    else if (signs.length > 1) {
      const sign = signs.at(-1);
      const whole = t.slice(0, t.lastIndexOf(sign));
      if (!thousands || whole.includes(sign) || !/^-?\d{1,3}([.,]\d{3})+$/.test(whole)) return NaN;
      t = `${whole.replace(/[.,]/g, "")}.${t.slice(t.lastIndexOf(sign) + 1)}`;
    } else t = t.replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  }

  _n(value, digits = 0, least = digits) {
    const options = { minimumFractionDigits: least, maximumFractionDigits: digits, useGrouping: "always" };
    return new Intl.NumberFormat("sl", options).format(Number(value.toFixed(digits)) + 0);
  }

  _meter(value) {
    return this._n(value, 3, 0);
  }

  _plain(value) {
    return value === null || value === undefined ? "" : String(value).replace(".", ",");
  }

  _signed(value) {
    return `${Math.round(value) > 0 ? "+" : ""}${this._n(value)}`;
  }

  _format(iso, options) {
    return new Intl.DateTimeFormat("sl", { ...options, timeZone: this._hass.config?.time_zone }).format(new Date(iso));
  }

  _date(iso) {
    const options = { day: "2-digit", month: "2-digit", year: "numeric", timeZone: this._hass.config?.time_zone };
    return new Intl.DateTimeFormat("en-GB", options).format(new Date(iso));
  }

  // Vpisan datum DD/MM/LLLL v LLLL-MM-DD. Ločilo je lahko tudi pika. Neveljaven datum je null.
  _parseDate(text) {
    const match = text.trim().match(/^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4}|\d{2})\.?$/) || text.trim().match(/^(\d{2})(\d{2})(\d{4})$/);
    if (!match) return null;
    const [day, month, short] = match.slice(1).map(Number);
    const year = short < 100 ? 2000 + short : short;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return date.toISOString().slice(0, 10);
  }

  _days(value) {
    const n = Math.round(value);
    return `${n} ${n === 1 ? "dan" : "dni"}`;
  }

  _month(month, style = "long") {
    const options = style === "long" ? { month: "long", year: "numeric" } : { month: "short" };
    return new Intl.DateTimeFormat("sl", { ...options, timeZone: "UTC" }).format(new Date(`${month}-01T12:00Z`));
  }

  _title(month) {
    const name = this._month(month);
    return name[0].toUpperCase() + name.slice(1);
  }

  // ---- stran

  _render() {
    const { readings, months, report } = this._data;
    const last = readings.at(-1);
    const root = this.shadowRoot;
    root.querySelector(".hint").textContent = last
      ? `Zadnji odčitek: ${this._meter(last.m3)} m³, ${this._date(last.at)}`
      : "Prvi odčitek je začetno stanje. Poraba se pokaže od drugega naprej.";
    const label = this._check.parentElement;
    const key = `${report.month} ${report.sent} ${report.due}`;
    if (this._reportKey !== key) {
      this._reportKey = key;
      label.hidden = report.sent;
      label.querySelector("span").textContent = `To stanje sporočam ponudniku za ${this._month(report.month)}`;
      this._check.checked = report.due && !report.sent;
    }
    root.querySelector(".tip-day").textContent =
      report.remind ? `Rok za sporočanje stanja je ${this._date(`${report.last_day}T12:00Z`)}${report.days_left ? "" : ", torej danes"}. Po roku ponudnik porabo oceni sam.` : "";
    const open = this._content.querySelector("details")?.open;
    this._content.innerHTML = this._chart() + this._table(months) + (last ? this._history(open) : "");
    const on = (selector, handler) =>
      this._content.querySelectorAll(selector).forEach((el) => el.addEventListener("click", () => handler(el.dataset, el)));
    on("[data-unit]", (d) => this._redraw(() => (this._unit = d.unit), `[data-unit=${d.unit}]`));
    on("[data-edit]", (d) => this._edit(d.edit || null, d.field));
    on("[data-year]", (d) => this._year(d.year));
    on("[data-history]", async (d, el) => {
      el.disabled = true;
      el.textContent = "Berem …";
      await this._call({ type: "gas_split/history" });
    });
    on("[data-all]", (d) => this._redraw(() => (this[d.all] = true)));
    on("[data-toggle]", (d) =>
      this._redraw(() => (this._opened.has(d.toggle) ? this._opened.delete(d.toggle) : this._opened.add(d.toggle)), `[data-toggle="${d.toggle}"]`)
    );
    this._content.querySelectorAll(".bar").forEach((bar) => {
      for (const type of ["mouseenter", "focus", "click"]) bar.addEventListener(type, () => this._tip(Number(bar.dataset.i)));
    });
    this._tip((this._bars || []).length - 1);
  }

  _redraw(change, focus) {
    change();
    this._render();
    if (focus) this._content.querySelector(focus)?.focus();
  }

  // ---- stolpci po mesecih

  _value(m, key) {
    if (this._unit === "eur") return key === "used" ? m.gross ?? null : m[`${key}_eur`] ?? null;
    return m[key] ? m[key][this._unit] : null;
  }

  _with(value, digits = this._unit === "eur" ? 2 : 0) {
    return `${this._n(value, digits)} ${UNITS[this._unit]}`;
  }

  _chart() {
    const { months, running } = this._data;
    const all = months.filter((m) => m.used || m.gross !== null).slice(-SHOWN);
    if (running) all.push({ ...running, open: true });
    this._bars = all.slice(-SHOWN);
    if (!all.length) return "";
    const units = Object.entries(UNITS)
      .map(([unit, name]) => `<button data-unit="${unit}" aria-pressed="${unit === this._unit}">${name}</button>`)
      .join("");
    const sum = (key) => this._bars.reduce((total, m) => total + (this._value(m, key) ?? 0), 0);
    const split = this._bars.every((m) => this._value(m, "used") === null || this._value(m, "flat") !== null);
    const card = (key, name) => `<div><span class="muted">${key === "used" ? "" : `<span class="key ${key}"></span>`}${name}</span><b>${this._with(sum(key))}</b></div>`;
    const rest = split ? "" : `<div><span class="muted"><span class="key none"></span>Nerazdeljeno</span><b>${this._with(sum("used") - sum("flat") - sum("attic"))}</b></div>`;

    const height = (m) => Math.max(0, this._value(m, "used") ?? 0);
    const peak = Math.max(...this._bars.map(height), 1);
    const magnitude = 10 ** Math.floor(Math.log10(peak / 3));
    const step = [1, 2, 5, 10].map((s) => s * magnitude).find((s) => peak / s <= 4);
    // Nad najvišjim stolpcem mora ostati prostor za številko
    const top = Math.max(Math.ceil(peak / step) * step, peak * 1.1);
    let grid = "";
    for (let v = 0; v <= top; v += step) grid += `<div class="grid" style="bottom:${(v / top) * 100}%"><span class="muted">${this._n(v, step < 1 ? 1 : 0)}</span></div>`;
    const bars = this._bars
      .map((m, i) => {
        const part = (cls, value) => (value > 0 ? `<i class="${cls}" style="height:${(value / top) * 100}%"></i>` : "");
        const total = this._value(m, "used");
        const flat = this._value(m, "flat");
        const body = flat === null ? part("none", total) : part("flat", Math.min(flat, total)) + part("attic", Math.min(this._value(m, "attic"), total));
        return `<div class="bar ${m.open ? "open" : ""}" tabindex="0" data-i="${i}" aria-label="${this._describe(m)}">${total === null ? "" : `<span>${this._n(total)}</span>`}${body}</div>`;
      })
      .join("");
    const names = this._bars
      .map((m, i) => {
        const year = !i || m.month.slice(0, 4) !== this._bars[i - 1].month.slice(0, 4) ? `<br>${m.month.slice(0, 4)}` : "";
        return `<span class="muted">${this._month(m.month, "short")}${m.open ? "<br>do zdaj" : year}</span>`;
      })
      .join("");
    return `<section><div class="head"><h2>${this._unit === "eur" ? "Računi" : "Poraba"} po mesecih</h2><div class="units" role="group" aria-label="Enota">${units}</div></div>
      <div class="totals">${card("flat", "Stanovanje")}${card("attic", "Mansarda")}${rest}${card("used", "Skupaj")}</div>
      <div class="plot">${grid}<div class="bars ${this._bars.length > 8 ? "many" : ""}">${bars}</div></div><div class="names">${names}</div>
      <div class="tip muted" aria-live="polite"></div></section>`;
  }

  _describe(m) {
    const name = m.open ? `Od ${this._date(m.since)} do ${this._date(m.at)}` : this._title(m.month);
    const total = this._value(m, "used");
    if (total === null) return `${name}: ${m.open ? "računa še ni" : "znesek računa ni vnesen"}`;
    const flat = this._value(m, "flat");
    if (flat === null) return `${name}: skupaj ${this._with(total)}, brez podatkov Vaillanta`;
    const share = total > 0 ? ` (${this._n((flat / total) * 100)} %)` : "";
    return `${name}: stanovanje ${this._with(flat)}${share}, mansarda ${this._with(this._value(m, "attic"))}, skupaj ${this._with(total)}`;
  }

  _tip(i) {
    const tip = this._content.querySelector(".tip");
    if (!tip || i < 0) return;
    tip.textContent = this._describe(this._bars[i]);
    this._content.querySelectorAll(".bar").forEach((bar, n) => bar.classList.toggle("on", n === i));
  }

  // ---- tabela mesecev

  _more(rows, flag) {
    if (this[flag] || rows.length <= SHOWN) return ["", rows];
    return [`<button class="link more" data-all="${flag}">Prikaži vse (${rows.length})</button>`, rows.slice(0, SHOWN)];
  }

  _mark(p, marks) {
    let mark = "";
    if (p?.provisional) mark += "*";
    else if (p?.attic && p.coverage < 0.95) mark += "≈";
    if (p?.flat && p.flat.kwh < 0) mark += "?";
    if (p && !p.attic && !p.provisional) marks.add("–");
    [...mark].forEach((m) => marks.add(m));
    return mark ? ` ${mark}` : "";
  }

  _notes(marks, extra = []) {
    const notes = Object.keys(NOTES).filter((m) => marks.has(m)).map((m) => NOTES[m]).concat(extra);
    return notes.length ? `<ul class="notes muted">${notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : "";
  }

  _table(months) {
    const year = this._data.today.slice(0, 4) - (this._data.today.slice(5, 7) === "01" ? 1 : 0);
    const add = `<div class="links"><button class="link" data-year="${year}">Vnesi leto ${year}</button><button class="link" data-edit="">Dodaj odčitek</button></div>`;
    if (!months.length) {
      return `<section><div class="head"><h2>Računi</h2>${add}</div>
        <span class="muted">Pretekle račune vpiši naenkrat z »Vnesi leto«. Novi meseci se pokažejo, ko shraniš stanje, ki ga sporočiš ponudniku.</span>${this._cloud()}</section>`;
    }
    const marks = new Set();
    const [more, shown] = this._more([...months].reverse(), "_allMonths");
    const rows = shown
      .map((m) => {
        const mark = m.used ? this._mark(m, marks) : "";
        const open = this._opened.has(m.month);
        const bill = m.source === "bill";
        const part = (key) =>
          m[key] ? `<b>${this._n(m[key].kwh)}</b><small>${this._n(m[key].m3)} m³${m[`${key}_eur`] === null ? "" : ` · ${this._n(m[`${key}_eur`], 2)} €`}</small>` : "–";
        const missing = !bill && (m.net === null || !m.calorific_entered);
        const amount = m.gross !== null ? `<b>${this._n(m.gross, 2)} €</b>` : "";
        const enter = missing && m.used ? `<small><button class="link" data-edit="${m.at}" data-field="${m.end_m3 === null ? "end" : m.net === null ? "net" : "calorific"}">Vnesi račun</button></small>` : "";
        const start = !bill && !m.used && months.filter((x) => x.source === "reading").length === 1;
        const used = start ? `<button class="link" data-edit="${m.at}" data-field="start">Vnesi začetno stanje</button>` : "–";
        return `<tr class="${open ? "opened" : ""}">
          <td><button class="toggle" data-toggle="${m.month}" aria-expanded="${open}"><span>${this._title(m.month)}${mark}<small>${m.used ? this._days(m.days) : "začetno stanje"}</small></span></button></td>
          <td data-label="Odčitek"><span>${bill ? `<small>z računa</small>` : `${this._meter(m.m3)} m³<small>${this._date(m.at)}</small>`}</span></td>
          <td data-label="Poraba (kWh)"><span>${m.used ? `<b>${this._n(m.used.kwh)}</b><small>${this._n(m.used.m3)} m³</small>` : used}</span></td>
          <td data-label="Stanovanje (kWh)"><span>${part("flat")}</span></td>
          <td data-label="Mansarda (kWh)"><span>${part("attic")}</span></td>
          <td data-label="Na prejšnji mesec (kWh)"><span>${m.delta_kwh === null ? "–" : this._signed(m.delta_kwh)}</span></td>
          <td data-label="Račun z DDV"><span>${amount}${enter}${amount || enter ? "" : "–"}</span></td>
          <td><button class="link" ${bill ? `data-year="${m.month}"` : `data-edit="${m.at}"`} aria-label="Uredi ${this._month(m.month)}">Uredi</button></td></tr>
          ${open ? `<tr class="detail"><td colspan="8">${this._details(m)}</td></tr>` : ""}`;
      })
      .join("");
    return `<section><div class="head"><h2>Računi</h2>${add}</div><div class="scroll"><table class="months">
      <thead><tr><th>Mesec</th><th>Odčitek</th><th>Poraba<br>kWh</th><th>Stanovanje<br>kWh</th><th>Mansarda<br>kWh</th><th>Na prejšnji<br>mesec, kWh</th><th>Račun<br>z DDV</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>${more}${this._notes(marks)}${this._cloud()}</section>`;
  }

  _cloud() {
    const { first, error } = this._data.cloud;
    if (error) return `<p class="muted hint">Zgodovine iz Vaillanta še ni bilo mogoče prebrati. ${error} <button class="link" data-history>Poskusi znova</button></p>`;
    return first ? `<p class="muted hint">Vaillant hrani podatke od ${this._date(`${first}T12:00Z`)}. Starejših mesecev ni mogoče razdeliti.</p>` : "";
  }

  // Ista pot kot na računu, da se vsaka številka lahko primerja
  _details(m) {
    const line = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
    if (m.source === "bill") {
      const lines = [
        line("Obdobje", "cel mesec"),
        line("Poraba", m.used ? `${m.exact === "kwh" ? "" : "≈ "}${this._n(m.used.kwh)} kWh` : "–"),
        line("Prostornina", m.used ? `${m.exact === "m3" ? "" : "≈ "}${this._n(m.used.m3)} m³` : "–"),
        line("Znesek brez DDV", m.net === null ? "–" : `${this._n(m.net, 2)} €`),
        line("Znesek z DDV", m.gross === null ? "–" : `<b>${this._n(m.gross, 2)} €</b>`),
        line("Povprečna cena z DDV", m.gross === null || !m.billed_kwh ? "–" : `${this._n(m.gross / m.billed_kwh, 4)} €/kWh`),
      ];
      return `<dl class="lines">${lines.join("")}</dl>`;
    }
    if (m.start_m3 === null) return `<dl class="lines">${line("Začetno stanje", `${this._meter(m.end_m3 ?? m.m3)} m³`)}${m.gross !== null ? line("Znesek z DDV", `${this._n(m.gross, 2)} €`) : ""}</dl>`;
    const lines = [
      line("Začetno stanje", `${this._meter(m.start_m3)} m³`),
      line("Poraba do odčitka", `${this._meter(m.m3 - m.start_m3)} m³`),
      line("Ocena do konca meseca", m.end_m3 === null ? "ni vnesena" : `${this._meter(m.estimate_m3)} m³`),
      line("Končno stanje", m.end_m3 === null ? "–" : `${this._meter(m.end_m3)} m³`),
      line("Pretvorbeni faktor", this._n(m.z, 5)),
      line("Mesečna kurilnost", m.calorific_entered ? `${this._n(m.calorific, 3, 3)} kWh/Nm³` : "ni vnesena"),
      line("Obračunano", m.billed_kwh === null ? "–" : `<b>${this._n(m.billed_kwh)} kWh</b>`),
      line("Znesek brez DDV", m.net === null ? "–" : `${this._n(m.net, 2)} €`),
      line("Znesek z DDV", m.gross === null ? "–" : `<b>${this._n(m.gross, 2)} €</b>`),
      line("Povprečna cena z DDV", m.gross === null || !m.billed_kwh ? "–" : `${this._n(m.gross / m.billed_kwh, 4)} €/kWh`),
    ];
    const note = m.end_m3 !== null && m.used && Math.abs(m.billed_m3 - m.used.m3) >= 0.5 ? `<p class="muted">Poraba v tabeli je izmerjena od odčitka do odčitka, račun pa teče do konca meseca in vključuje oceno.</p>` : "";
    return `<dl class="lines">${lines.join("")}</dl>${note}`;
  }

  // ---- vsi odčitki

  _history(open) {
    const { readings, periods, sensor_fallback } = this._data;
    const cell = (v) => (v ? `${this._n(v.m3, 1)} m³<small>${this._n(v.kwh)} kWh</small>` : "–");
    const marks = new Set();
    const [more, shown] = this._more(readings.map((r, i) => ({ r, p: i ? periods[i - 1] : null })).reverse(), "_allReadings");
    const rows = shown
      .map(
        ({ r, p }) => `<tr><td>${this._date(r.at)}${this._mark(p, marks)}<small>${p ? this._days(p.days) : "začetno stanje"}</small></td>
          <td class="meter">${this._meter(r.m3)}</td><td>${cell(p?.flat)}</td><td>${cell(p?.attic)}</td><td>${cell(p?.total)}</td>
          <td><button class="link" data-edit="${r.at}" aria-label="Uredi odčitek ${this._date(r.at)}">Uredi</button></td></tr>`
      )
      .join("");
    const extra = sensor_fallback
      ? ["Urni podatki myVAILLANT niso v uporabi, zato lahko mansardi manjka plin, porabljen pozno zvečer. Posodobi myVAILLANT in v nastavitvah izberi podatke z oznako »(hourly)«."]
      : [];
    return `<section><details ${open ? "open" : ""}><summary>Vsi odčitki (${readings.length})</summary><div class="scroll"><table>
      <thead><tr><th>Datum</th><th class="meter">Stanje (m³)</th><th>Stanovanje</th><th>Mansarda</th><th>Skupaj</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></div>${more}${this._notes(marks, extra)}</details></section>`;
  }

  // ---- okno za celo leto

  _year(target) {
    const { months, bills, today, vat, factor } = this._data;
    const box = this._dialog;
    const thisYear = Number(today.slice(0, 4));
    let year = Number(target.slice(0, 4));
    // Prednost ima enota, v kateri so meseci že vpisani
    let unit = Object.values(bills).some((b) => b.m3 !== undefined) && !Object.values(bills).some((b) => b.kwh !== undefined) ? "m3" : "kwh";
    const draft = {};
    for (const [month, b] of Object.entries(bills)) draft[month] = { used: this._plain(b.kwh ?? b.m3), unit: b.kwh !== undefined ? "kwh" : "m3", net: b.net === undefined ? "" : b.net.toFixed(2).replace(".", ",") };
    const changed = new Set();

    // Druga enota je samo prikaz. Vpisana vrednost ostane taka, kot je bila vpisana.
    const convert = (d) => {
      const typed = this._parse(d.used);
      if (typed === null || Number.isNaN(typed)) return d.used;
      return this._plain(Math.round(d.unit === "kwh" ? typed / factor : typed * factor));
    };

    const draw = (focus) => {
      const rows = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`)
        .map((month) => {
          const name = this._month(month).split(" ")[0];
          const known = months.find((m) => m.month === month && m.source === "reading" && m.used);
          if (known) return `<tr data-known="${month}"><td>${name}</td><td>${this._n(unit === "kwh" ? known.used.kwh : known.used.m3)}</td><td>${known.net === null ? "–" : this._n(known.net, 2)}</td><td>${known.gross === null ? "–" : this._n(known.gross, 2)}</td></tr>`;
          if (month >= today.slice(0, 7)) return `<tr class="muted"><td>${name}</td><td colspan="3">${month === today.slice(0, 7) ? "mesec še teče" : ""}</td></tr>`;
          const d = draft[month] || {};
          const value = { used: d.unit && d.unit !== unit ? convert(d) : d.used ?? "", net: d.net ?? "" };
          const field = (key, label) => `<td><input data-month="${month}" data-key="${key}" inputmode="decimal" autocomplete="off" aria-label="${name}, ${label}" value="${value[key]}"></td>`;
          return `<tr><td>${name}</td>${field("used", "poraba")}${field("net", "znesek brez DDV")}<td data-gross="${month}"></td></tr>`;
        })
        .join("");
      box.innerHTML = `<div class="head"><h2>Računi za leto ${year}</h2><div class="links">
          <button type="button" class="link" data-go="-1">‹ ${year - 1}</button>${year < thisYear ? `<button type="button" class="link" data-go="1">${year + 1} ›</button>` : ""}</div></div>
        <p class="muted year-help">Z računa prepiši »Količina v kWh« in »Skupaj obračunano brez DDV«. Mesec brez računa pusti prazen.</p>
        <form novalidate><div class="scroll"><table class="year">
          <thead><tr><th>Mesec</th><th><div class="units" role="group" aria-label="Enota porabe"><button type="button" data-u="kwh" aria-pressed="${unit === "kwh"}">kWh</button><button type="button" data-u="m3" aria-pressed="${unit === "m3"}">m³</button></div></th><th>Brez DDV<br>€</th><th>Z DDV<br>€</th></tr></thead>
          <tbody>${rows}</tbody><tfoot><tr><td>Skupaj</td><td data-sum="used"></td><td data-sum="net"></td><td data-sum="gross"></td></tr></tfoot></table></div>
          <p class="error" role="alert"></p>
          <div class="actions"><button type="button" class="link cancel">Prekliči</button><button class="main">Shrani</button></div></form>`;
      const count = () => {
        const sum = { used: 0, net: 0, gross: 0 };
        for (const row of box.querySelectorAll("[data-known]")) {
          const m = months.find((x) => x.month === row.dataset.known);
          sum.used += unit === "kwh" ? m.used.kwh : m.used.m3;
          sum.net += m.net || 0;
          sum.gross += m.gross || 0;
        }
        for (const cell of box.querySelectorAll("[data-gross]")) {
          const value = (key) => this._parse(box.querySelector(`[data-month="${cell.dataset.gross}"][data-key=${key}]`).value);
          const net = value("net");
          const gross = net === null || Number.isNaN(net) ? null : Math.round((net * (1 + vat / 100) + Number.EPSILON) * 100) / 100;
          cell.textContent = gross === null ? "–" : this._n(gross, 2);
          sum.used += value("used") || 0;
          sum.net += net || 0;
          sum.gross += gross || 0;
        }
        box.querySelector("[data-sum=used]").textContent = this._n(sum.used);
        box.querySelector("[data-sum=net]").textContent = this._n(sum.net, 2);
        box.querySelector("[data-sum=gross]").textContent = this._n(sum.gross, 2);
      };
      const error = (text) => (box.querySelector(".error").textContent = text);
      const fields = [...box.querySelectorAll("[data-month]")];
      const keep = (input) => {
        const { month, key } = input.dataset;
        const d = (draft[month] ??= {});
        d[key] = input.value;
        if (key === "used") d.unit = unit;
        changed.add(month);
      };
      for (const input of fields) {
        input.addEventListener("input", () => {
          keep(input);
          error("");
          count();
        });
        // Stolpec, kopiran iz preglednice, se razporedi po mesecih navzdol
        input.addEventListener("paste", (ev) => {
          const lines = ev.clipboardData.getData("text").trim().split(/\r?\n/);
          if (lines.length < 2) return;
          ev.preventDefault();
          const inputs = (key) => fields.filter((f) => f.dataset.key === key && f.dataset.month >= input.dataset.month);
          lines.forEach((line, i) => {
            line.split("\t").slice(0, input.dataset.key === "used" ? 2 : 1).forEach((value, column) => {
              const cell = inputs(column || input.dataset.key === "net" ? "net" : "used")[i];
              if (!cell) return;
              cell.value = value.trim();
              keep(cell);
            });
          });
          count();
        });
      }
      box.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => ((year += Number(b.dataset.go)), draw())));
      box.querySelectorAll("[data-u]").forEach((b) => b.addEventListener("click", () => ((unit = b.dataset.u), draw())));
      box.querySelector(".cancel").addEventListener("click", () => box.close());
      box.querySelector("form").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const button = box.querySelector(".main");
        if (button.disabled) return;
        const result = {};
        for (const month of changed) {
          const d = draft[month];
          const used = this._parse(d.used ?? "");
          const net = this._parse(d.net ?? "");
          const name = this._month(month);
          if (Number.isNaN(used) || used < 0) return error(`${name}: poraba ni veljavna številka.`);
          if (Number.isNaN(net)) return error(`${name}: znesek ni veljavna številka.`);
          result[month] = { used, net, unit: d.unit || unit };
        }
        button.disabled = true;
        const err = await this._call({ type: "gas_split/save_year", months: result });
        button.disabled = false;
        err ? error(this._message(err)) : box.close();
      });
      count();
      (focus && box.querySelector(`[data-month="${focus}"]`) || fields[0])?.focus();
    };
    draw(target.length > 4 ? target : null);
    if (!box.open) box.showModal();
    if (target.length > 4) box.querySelector(`[data-month="${target}"]`)?.focus();
  }

  // ---- okno za mesec ali odčitek

  _edit(at, field) {
    const { readings, months, today } = this._data;
    const reading = at ? readings.find((r) => r.at === at) : null;
    const month = at ? months.find((m) => m.at === at) : null;
    const box = this._dialog;
    const input = (name, label, value) => `<label data-name="${name}">${label}<input name="${name}" inputmode="decimal" autocomplete="off" value="${this._plain(value)}"></label>`;
    box.innerHTML = `<h2></h2><form novalidate>
      <div class="pair"><label>Datum odčitka<span class="date"><input name="date" inputmode="numeric" autocomplete="off" placeholder="DD/MM/LLLL" value="${reading ? this._date(at) : ""}"><button type="button" aria-label="Odpri koledar"><svg viewBox="0 0 24 24"><path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 16H5V10h14zm0-12H5V6h14z"/></svg></button><input type="date" tabindex="-1" aria-hidden="true" max="${today}"></span></label>
        ${input("m3", "Stanje plinomera (m³)", reading?.m3)}</div>
      <label class="check"><input type="checkbox" name="monthly" ${!reading || month ? "checked" : ""}><span></span></label>
      <h3 class="bill">Z računa</h3>
      <div class="pair bill">
        ${input("start", "Začetno stanje (m³)", null)}
        ${input("end", "Končno stanje (m³)", month?.end_m3)}
        ${input("calorific", "Mesečna kurilnost (kWh/Nm³)", month?.calorific_entered)}
        ${input("z", "Pretvorbeni faktor", month?.z_entered)}
        ${input("net", "Znesek brez DDV (€)", month?.net)}</div>
      <p class="preset bill muted">Kurilnost in faktor sta prednastavljena. Kurilnost se vsak mesec spremeni, zato jo primerjaj z računom.</p>
      <div class="calc bill" aria-live="polite"></div>
      <p class="error" role="alert"></p>
      <div class="actions">${reading ? `<button type="button" class="link delete">Izbriši</button>` : ""}
        <button type="button" class="link cancel">Prekliči</button><button class="main">Shrani</button></div></form>`;
    const form = box.querySelector("form");
    const f = form.elements;
    const error = (text) => (box.querySelector(".error").textContent = text);
    this._dateField(f.date, box.querySelector(".date button"), box.querySelector(".date input[type=date]"));
    // Prednastavljena vrednost ostane označena, dokler je ne spremeniš
    for (const field of [f.calorific, f.z]) {
      field.dataset.preset = field.value ? "" : "1";
      field.addEventListener("input", () => (field.dataset.preset = ""));
      field.addEventListener("change", () => {
        if (!field.value.trim()) field.dataset.preset = "1";
        this._preview(box, f, at);
      });
    }
    form.addEventListener("input", () => {
      error("");
      this._preview(box, f, at);
    });
    box.querySelector(".cancel").addEventListener("click", () => box.close());
    box.querySelector(".delete")?.addEventListener("click", async () => {
      if (!confirm(`Izbrišem odčitek ${this._meter(reading.m3)} m³ z dne ${this._date(at)}${month ? " skupaj z računom" : ""}?`)) return;
      const err = await this._call({ type: "gas_split/delete", at });
      err ? error(this._message(err)) : box.close();
    });
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const button = box.querySelector(".main");
      if (button.disabled) return;
      const v = this._preview(box, f, at);
      const date = this._parseDate(f.date.value);
      if (!date) return error("Datum vpiši kot DD/MM/LLLL, na primer 28/11/2026.");
      if (date > today) return error("Datum je v prihodnosti.");
      if (v.m3 === null || !(v.m3 >= 0)) return error("Vpiši številko s plinomera, na primer 1234.");
      const message = { m3: v.m3, date, monthly: f.monthly.checked };
      if (at) message.at = at;
      if (message.monthly) {
        if (Number.isNaN(v.typedStart) || v.typedStart < 0) return error("Začetno stanje ni veljavna številka.");
        if (Number.isNaN(v.end) || (v.end !== null && v.start !== null && v.end < v.start)) return error("Končno stanje ne sme biti nižje od začetnega.");
        if (v.calorific !== null && !f.calorific.dataset.preset && !(v.calorific >= 8 && v.calorific <= 15)) return error("Mesečna kurilnost je številka okoli 11,4.");
        if (v.z !== null && !(v.z >= 0.5 && v.z <= 1.5)) return error("Pretvorbeni faktor je številka okoli 0,93.");
        if (Number.isNaN(v.net)) return error("Znesek ni veljavna številka.");
        Object.assign(message, { start_m3: v.typedStart, end_m3: v.end, z: v.z === v.known_z ? null : v.z, net: v.net });
        // Dokler ni zneska, računa še ni. Prednastavljena kurilnost se zato ne shrani kot podatek z računa.
        message.calorific = f.calorific.dataset.preset && v.net === null ? null : v.calorific;
      } else if (month && (month.net !== null || month.end_m3 !== null || month.calorific_entered)) {
        if (!confirm(`S tem odstraniš podatke računa za ${this._month(month.month)}. Nadaljujem?`)) return;
      }
      button.disabled = true;
      const err = await this._store(message);
      button.disabled = false;
      err ? error(this._message(err)) : box.close();
    });
    this._preview(box, f, at);
    box.showModal();
    const target = f[field || (at ? "m3" : "date")];
    target.focus();
    if (target.type === "text") target.select();
  }

  // Brskalnik bi datum pokazal po svojem jeziku, zato je polje besedilo, koledar pa samo za izbiro
  _dateField(field, button, picker) {
    const show = (iso) => iso.split("-").reverse().join("/");
    field.addEventListener("input", (ev) => {
      let text = field.value.replace(/\/{2,}/g, "/");
      if (ev.inputType?.startsWith("insert") && field.selectionStart === field.value.length && /^\d{2}(\/\d{2})?$/.test(text)) text += "/";
      if (text !== field.value) field.value = text;
    });
    field.addEventListener("change", () => {
      const date = this._parseDate(field.value);
      if (date) field.value = show(date);
    });
    picker.addEventListener("input", () => {
      if (picker.value) field.value = show(picker.value);
    });
    button.addEventListener("click", () => {
      picker.value = this._parseDate(field.value) ?? this._data.today;
      try {
        picker.showPicker();
      } catch (err) {
        field.focus(); // starejši brskalnik: datum se vpiše
      }
    });
  }

  // Med tipkanjem računa tako kot račun in vrne prebrane vrednosti
  _preview(box, f, at) {
    const { months, grace_days, vat, default_z, default_calorific } = this._data;
    let month = null;
    const date = this._parseDate(f.date.value);
    if (date) {
      const [y, m, d] = date.split("-").map(Number);
      month = new Date(Date.UTC(y, m - 1 - (d <= grace_days ? 1 : 0), 1)).toISOString().slice(0, 7);
    }
    const monthly = f.monthly.checked;
    box.querySelector("h2").textContent = monthly ? (month ? this._title(month) : "Dodaj odčitek") : "Odčitek";
    box.querySelector(".check span").textContent = month ? `Sporočeno ponudniku za ${this._month(month)}` : "Sporočeno ponudniku";
    box.querySelectorAll(".bill").forEach((el) => (el.hidden = !monthly));

    const before = months.filter((m) => m.source === "reading" && m.at !== at && month && m.month < month);
    const previous = before.at(-1);
    box.querySelector("[data-name=start]").hidden = !!previous;
    const known = before.findLast((m) => m.z_entered)?.z_entered ?? default_z;
    if (f.z.dataset.preset) f.z.value = this._plain(known);
    if (f.calorific.dataset.preset) f.calorific.value = this._plain(before.findLast((m) => m.calorific_entered)?.calorific_entered ?? default_calorific);

    const v = {
      m3: this._parse(f.m3.value),
      typedStart: previous ? null : this._parse(f.start.value),
      end: this._parse(f.end.value),
      calorific: this._parse(f.calorific.value, false),
      z: this._parse(f.z.value, false),
      net: this._parse(f.net.value),
      known_z: known,
    };
    v.start = previous ? previous.end_m3 ?? previous.m3 : v.typedStart;
    const ok = (x) => x !== null && !Number.isNaN(x);
    const lines = [];
    if (ok(v.start) && ok(v.m3)) {
      const end = ok(v.end) ? v.end : v.m3;
      const total = end - v.start;
      lines.push(`Odčitek ${this._meter(v.m3 - v.start)} m³${ok(v.end) ? ` + ocena ${this._meter(v.end - v.m3)} m³ = ${this._meter(total)} m³` : ` (od začetnega stanja ${this._meter(v.start)})`}`);
      const z = ok(v.z) ? v.z : known;
      const round3 = (x) => Math.round((x + Number.EPSILON) * 1000) / 1000;
      if (ok(v.calorific)) lines.push(`× ${this._n(z, 5)} × ${this._n(v.calorific, 5, 3)} = <b>${this._n(Math.round((round3((v.m3 - v.start) * z) + round3((end - v.m3) * z)) * v.calorific))} kWh</b>`);
    } else if (!previous) lines.push("Za izračun porabe vpiši še začetno stanje. To je končno stanje s prejšnjega računa.");
    if (ok(v.net)) lines.push(`${this._n(v.net, 2)} € + ${this._n(vat, 1, 0)} % DDV = <b>${this._n(v.net * (1 + vat / 100), 2)} €</b>`);
    if (lines.length > 1 && ok(v.calorific)) lines.push(`<small>Primerjaj s številkami na računu.</small>`);
    const calc = box.querySelector(".calc");
    calc.innerHTML = lines.map((line) => `<span>${line}</span>`).join("");
    calc.hidden = !monthly || !lines.length;
    return v;
  }
}

if (!customElements.get("gas-split-panel")) customElements.define("gas-split-panel", GasSplitPanel);
