"""Stores the meter readings and combines them with the myVAILLANT statistics."""

from __future__ import annotations

import asyncio
from datetime import date, datetime, time, timedelta
from functools import partial
from typing import Any

from homeassistant.components import persistent_notification
from homeassistant.components.recorder import get_instance
from homeassistant.components.recorder.statistics import (
    async_list_statistic_ids,
    statistics_during_period,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .calc import (
    add_bills,
    build_months,
    build_periods,
    conversion,
    coverage,
    day_hours,
    days_left,
    fill_days,
    hourly_kwh,
    kwh_between,
    kwh_per_m3,
    month_bounds,
    report_month,
)
from .const import (
    CONF_CORRECTION,
    CONF_KWH_PER_M3,
    CONF_SOURCES,
    CONF_VAT,
    DEFAULT_CALORIFIC,
    DEFAULT_CORRECTION,
    DEFAULT_KWH_PER_M3,
    DEFAULT_VAT,
    DEFAULT_Z,
    DOMAIN,
    HISTORY_PAUSE_HOURS,
    HISTORY_SETTLE_DAYS,
    MAX_M3_PER_HOUR,
    MIN_COVERAGE,
    REMIND_DAYS_BEFORE,
    REPORT_GRACE_DAYS,
    SETTLE_HOURS,
)
from .vaillant import MAX_DAYS, RangeError, VaillantError, async_read

ATTR_MONTHLY = "monthly"
MONTH_FIELDS = ("end_m3", "calorific", "z", "net")


class ReadingError(HomeAssistantError):
    """A reading that can't be saved."""

    def __init__(self, code: str, message: str, neighbour: dict | None = None) -> None:
        if neighbour:
            message += f" ({neighbour['m3']:.3f} m³)."
        super().__init__(message)
        self.code = code


async def async_find_sources(hass: HomeAssistant) -> list[str]:
    """Find the gas statistics of myVAILLANT (heating and hot water).

    The hourly statistics (mypyllant:...) are complete. The sensors are only a fallback:
    they restart at midnight, so gas burnt after the day's last update never reaches them.
    """
    stats = await async_list_statistic_ids(hass, statistic_type="sum")
    hourly = [
        s["statistic_id"]
        for s in stats
        if s["statistic_id"].startswith("mypyllant:")
        and "consumed primary energy" in (s.get("name") or "").lower()
    ]
    if hourly:
        return sorted(hourly)
    registry = er.async_get(hass)
    sensors = []
    for stat in stats:
        entry = registry.async_get(stat["statistic_id"])
        if (
            entry
            and entry.platform == "mypyllant"
            and "consumed primary energy"
            in f"{entry.original_name} {entry.entity_id.replace('_', ' ')}".lower()
        ):
            sensors.append(stat["statistic_id"])
    return sorted(sensors)


class GasSplitManager:
    """Everything behind the panel."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.config: dict[str, Any] = {**entry.data, **entry.options}
        self._store: Store[dict[str, Any]] = Store(hass, 1, DOMAIN)
        self._readings: list[dict[str, Any]] = []
        # Months known only from the bill: {"2026-01": {"kwh" or "m3", "net"}}
        self._bills: dict[str, dict[str, Any]] = {}
        # What Vaillant's cloud says: kWh per day and per month, None where it has nothing
        self._cloud: dict[str, Any] = {"days": {}, "months": {}}
        self._reading_cloud = asyncio.Lock()
        self._lock = asyncio.Lock()

    async def async_load(self) -> None:
        """Load the stored readings."""
        stored = await self._store.async_load() or {}
        self._readings = stored.get("readings", [])
        self._bills = stored.get("bills", {})
        self._cloud = {"days": {}, "months": {}, **stored.get("cloud", {})}
        for previous, reading in zip(self._readings, self._readings[1:], strict=False):
            # Version 1.0 did not note for which period the Vaillant value was read
            if "vaillant_kwh" in reading:
                reading.setdefault("vaillant_from", previous["at"])

    async def _async_save(self) -> None:
        await self._store.async_save(
            {"readings": self._readings, "bills": self._bills, "cloud": self._cloud}
        )

    def _month(self, at: str) -> str:
        local = dt_util.as_local(datetime.fromisoformat(at))
        return report_month(local.date(), REPORT_GRACE_DAYS)

    def _find(self, at: str) -> dict[str, Any]:
        for reading in self._readings:
            if reading["at"] == at:
                return reading
        raise ReadingError("changed", "Ta odčitek se je medtem spremenil. Poglej znova.")

    def _moment(self, day: date | None, others: set[str]) -> str:
        """Return the time to store: now, or noon of an earlier day."""
        now = dt_util.utcnow()
        today = dt_util.as_local(now).date()
        if day is None or day == today:
            moment = now
        elif day > today:
            raise ReadingError("future", "Datum je v prihodnosti.")
        else:
            moment = dt_util.as_utc(
                datetime.combine(day, time(12), tzinfo=dt_util.get_default_time_zone())
            )
        while moment.isoformat() in others:
            moment += timedelta(minutes=1)
        return moment.isoformat()

    def _with_start(self, before: list[dict], new: dict, start_m3: float) -> list[dict]:
        """Turn the bill's start value into the end of the month before.

        With it, the very first bill can be entered without any older reading.
        """
        if any(r.get(ATTR_MONTHLY) for r in before):
            return before
        year, month = map(int, self._month(new["at"]).split("-"))
        first = datetime(year, month, 1, tzinfo=dt_util.get_default_time_zone())
        start = {"at": dt_util.as_utc(first).isoformat(), "m3": start_m3, ATTR_MONTHLY: True}
        older = [r for r in before if datetime.fromisoformat(r["at"]) < first]
        newer = before[len(older) :]
        if older and start_m3 < older[-1]["m3"]:
            raise ReadingError("start", "Začetno stanje je nižje od prejšnjega odčitka", older[-1])
        if start_m3 > (newer or [new])[0]["m3"]:
            raise ReadingError(
                "start", "Začetno stanje je višje od naslednjega odčitka", (newer or [new])[0]
            )
        return [*older, start, *newer]

    async def async_save_reading(self, msg: dict[str, Any]) -> None:
        """Add a reading, or change an existing one if "at" is given."""
        async with self._lock:
            old = self._find(msg["at"]) if msg.get("at") else None
            others = [r for r in self._readings if r is not old]
            day: date | None = msg.get("date")
            if old and (
                day is None
                or day == dt_util.as_local(datetime.fromisoformat(old["at"])).date()
            ):
                at = old["at"]
            else:
                at = self._moment(day, {r["at"] for r in others})

            new: dict[str, Any] = {**(old or {}), "at": at, "m3": msg["m3"]}
            if old and at != old["at"]:
                for key in ("vaillant_kwh", "vaillant_from", "coverage"):
                    new.pop(key, None)
            for key in (ATTR_MONTHLY, *MONTH_FIELDS):
                new.pop(key, None)
            if msg.get(ATTR_MONTHLY):
                new[ATTR_MONTHLY] = True
                new.update({k: msg[k] for k in MONTH_FIELDS if msg.get(k) is not None})
                month = self._month(at)
                if any(r.get(ATTR_MONTHLY) and self._month(r["at"]) == month for r in others):
                    raise ReadingError(
                        "month_exists", "Za ta mesec je odčitek že vpisan. Uredi obstoječega."
                    )

            moment = datetime.fromisoformat(at)
            before = [r for r in others if datetime.fromisoformat(r["at"]) <= moment]
            after = others[len(before) :]
            if before and msg["m3"] < before[-1]["m3"]:
                raise ReadingError(
                    "too_low", "Stanje je nižje od prejšnjega odčitka", before[-1]
                )
            if after and msg["m3"] > after[0]["m3"]:
                raise ReadingError("too_high_next", "Stanje je višje od naslednjega odčitka", after[0])
            if before and not msg["force"]:
                hours = (
                    moment - datetime.fromisoformat(before[-1]["at"])
                ).total_seconds() / 3600
                if msg["m3"] - before[-1]["m3"] > 1 + hours * MAX_M3_PER_HOUR:
                    raise ReadingError("too_high", "Nenavadno visoko stanje", before[-1])

            if new.get("end_m3") is not None and new["end_m3"] < new["m3"] - 1000:
                raise ReadingError("end", "Končno stanje na računu ne ustreza odčitku", new)
            if msg.get("start_m3") is not None and new.get(ATTR_MONTHLY):
                before = self._with_start(before, new, msg["start_m3"])
            self._readings = [*before, new, *after]
            if new.get(ATTR_MONTHLY) and any(r.get(ATTR_MONTHLY) for r in before):
                # Readings are more exact than the bill, only the amount is still needed.
                # The bill stays stored in case the reading is deleted.
                bill = self._bills.get(self._month(at), {})
                if bill.get("net") is not None:
                    new.setdefault("net", bill["net"])
            await self._async_save()
            self.async_update_notification()

    async def async_save_year(self, months: dict[str, dict[str, Any]]) -> None:
        """Save usage and amount of several months at once. An empty month is removed."""
        async with self._lock:
            current = dt_util.as_local(dt_util.utcnow()).strftime("%Y-%m")
            for month, values in months.items():
                if month >= current:
                    raise ReadingError("future", "Ta mesec še ni končan.")
                bill = {k: values[k] for k in ("net",) if values.get(k) is not None}
                if values.get("used") is not None:
                    bill[values["unit"]] = values["used"]
                if not bill:
                    self._bills.pop(month, None)
                    continue
                old = self._bills.get(month, {})
                kept = {k: old[k] for k in ("vaillant_kwh", "coverage") if k in old}
                self._bills[month] = {**kept, **bill}
            await self._async_save()

    async def async_delete(self, at: str) -> None:
        """Delete a reading together with its bill."""
        async with self._lock:
            self._readings.remove(self._find(at))
            await self._async_save()
            self.async_update_notification()

    def _default_calorific(self) -> float:
        """Return the calorific value to suggest until the first bill gives one."""
        if self.config[CONF_KWH_PER_M3] == DEFAULT_KWH_PER_M3:
            return DEFAULT_CALORIFIC
        return round(self.config[CONF_KWH_PER_M3] / DEFAULT_Z, 3)

    async def async_overview(self) -> dict[str, Any]:
        """Return all data for the panel."""
        async with self._lock:
            await self._async_update_vaillant()
            now = dt_util.utcnow()
            vat = self.config.get(CONF_VAT, DEFAULT_VAT)
            conversions = conversion(self._readings, DEFAULT_Z)
            factors = [
                kwh_per_m3(c, self.config[CONF_KWH_PER_M3]) for c in conversions
            ]
            months_of = [self._month(r["at"]) for r in self._readings]
            periods = build_periods(
                self._readings,
                factors,
                self.config.get(CONF_CORRECTION, DEFAULT_CORRECTION),
                now,
                timedelta(hours=SETTLE_HOURS),
                MIN_COVERAGE,
            )
            months, running = build_months(
                self._readings,
                periods,
                conversions,
                factors,
                months_of,
                vat,
                MIN_COVERAGE,
            )
            months = add_bills(
                months,
                self._bills,
                self.config[CONF_KWH_PER_M3],
                self.config.get(CONF_CORRECTION, DEFAULT_CORRECTION),
                MIN_COVERAGE,
                vat,
                dt_util.get_default_time_zone(),
            )
            return {
                "bills": {
                    m: {k: b[k] for k in ("kwh", "m3", "net") if k in b}
                    for m, b in self._bills.items()
                },
                "cloud": {
                    "first": self._cloud.get("first"),
                    "error": self._cloud.get("error"),
                },
                "readings": [
                    {
                        "at": r["at"],
                        "m3": r["m3"],
                        "month": months_of[i] if r.get(ATTR_MONTHLY) else None,
                    }
                    for i, r in enumerate(self._readings)
                ],
                "periods": periods,
                "months": months,
                "running": running,
                "report": self.async_reminder(),
                "factor": factors[-1] if factors else self.config[CONF_KWH_PER_M3],
                "grace_days": REPORT_GRACE_DAYS,
                "today": dt_util.as_local(now).date().isoformat(),
                "vat": vat,
                "default_z": DEFAULT_Z,
                "default_calorific": self._default_calorific(),
                "sensor_fallback": not all(
                    s.startswith("mypyllant:") for s in self.config[CONF_SOURCES]
                ),
            }

    @callback
    def async_reminder(self) -> dict[str, Any]:
        """Return the month to report, its deadline and whether to remind now."""
        today = dt_util.as_local(dt_util.utcnow()).date()
        month = report_month(today, REPORT_GRACE_DAYS)
        left = days_left(today)
        sent = any(
            r.get(ATTR_MONTHLY) and self._month(r["at"]) == month for r in self._readings
        )
        due = left <= REMIND_DAYS_BEFORE
        return {
            "month": month,
            "sent": sent,
            "due": due,
            "remind": due and not sent,
            "days_left": left,
            "last_day": (today + timedelta(days=left)).isoformat(),
        }

    @callback
    def async_update_notification(self, now: datetime | None = None) -> None:
        """Show the notification while the value is missing, remove it otherwise."""
        reminder = self.async_reminder()
        if not reminder["remind"]:
            persistent_notification.async_dismiss(self.hass, DOMAIN)
            return
        last_day = date.fromisoformat(reminder["last_day"])
        persistent_notification.async_create(
            self.hass,
            f"Rok za sporočanje stanja je {last_day:%d/%m/%Y}. "
            "Po roku ponudnik porabo oceni sam. [Vpiši stanje](/gas-split)",
            title="Odčitaj plinomer",
            notification_id=DOMAIN,
        )

    async def _async_hours(self, first: datetime, last: datetime) -> dict[float, float]:
        """Return Vaillant's kWh per hour: Home Assistant's statistics, gaps from the cloud."""
        sources = list(self.config[CONF_SOURCES])
        rows = await get_instance(self.hass).async_add_executor_job(
            partial(
                statistics_during_period,
                self.hass,
                first - timedelta(hours=1),
                last + timedelta(hours=1),
                set(sources),
                "hour",
                {"energy": "kWh"},
                {"change", "sum"},
            )
        )
        hours: dict[float, float] = {}
        for source in sources:
            for start, kwh in hourly_kwh(rows.get(source, [])):
                hours[start] = hours.get(start, 0.0) + kwh
        return hours

    async def _async_update_vaillant(self) -> None:
        """Work out Vaillant's gas for every period and keep a copy with the readings.

        The copy keeps the history intact if the statistics are removed one day.
        """
        zone = dt_util.get_default_time_zone()
        periods = [
            (r, datetime.fromisoformat(p["at"]), datetime.fromisoformat(r["at"]))
            for p, r in zip(self._readings, self._readings[1:], strict=False)
        ]
        bills = [(b, *month_bounds(m, zone)) for m, b in self._bills.items()]
        if not periods and not bills:
            return
        everything = periods + bills
        hours = await self._async_hours(
            min(start for _, start, _ in everything), max(end for *_, end in everything)
        )
        hourly = all(s.startswith("mypyllant:") for s in self.config[CONF_SOURCES])
        fill_days(hours, self._cloud["days"], zone, prefer_days=not hourly)
        series = sorted(hours.items())
        changed = False
        for previous, (reading, start, end) in zip(self._readings, periods, strict=False):
            if reading.get("vaillant_from", previous["at"]) != previous["at"]:
                # A reading in between was added, changed or removed
                for key in ("vaillant_kwh", "vaillant_from", "coverage"):
                    reading.pop(key, None)
                changed = True
            changed |= self._remember(reading, series, start, end, previous["at"])
        for month, (bill, start, end) in zip(self._bills, bills, strict=True):
            total = self._cloud["months"].get(month)
            if total and total["coverage"] >= (bill.get("coverage") or 0) - 0.001:
                if bill.get("vaillant_kwh") != total["kwh"]:
                    bill.update(vaillant_kwh=total["kwh"], coverage=total["coverage"])
                    changed = True
            if not total or total["coverage"] < 0.999:
                changed |= self._remember(bill, series, start, end)
        if changed:
            await self._async_save()

    @staticmethod
    def _remember(
        record: dict[str, Any],
        series: list[tuple[float, float]],
        start: datetime,
        end: datetime,
        since: str | None = None,
    ) -> bool:
        first, last = start.timestamp(), end.timestamp()
        part = coverage((h for h, _ in series), first, last)
        if part == 0 or part < (record.get("coverage") or 0) - 0.001:
            return False
        new = {
            "vaillant_kwh": round(kwh_between(series, first, last), 3),
            "coverage": round(part, 4),
        }
        if since:
            new["vaillant_from"] = since
        if all(record.get(k) == v for k, v in new.items()):
            return False
        record.update(new)
        return True

    # ---- history from Vaillant's cloud

    async def _async_missing(self) -> tuple[list[str], list[date]]:
        """Return the finished months and the days that still have to be read."""
        zone = dt_util.get_default_time_zone()
        today = dt_util.as_local(dt_util.utcnow()).date()
        settled = today - timedelta(days=HISTORY_SETTLE_DAYS)
        known_from = self._cloud.get("first")
        first_day = date.fromisoformat(known_from) if known_from else date.min

        year = min([today.year, *(int(m[:4]) for m in self._bills)])
        months = []
        for number in range((today.year - year) * 12 + today.month - 1):
            month = f"{year + number // 12:04d}-{number % 12 + 1:02d}"
            last = month_bounds(month, zone)[1].date() - timedelta(days=1)
            if month not in self._cloud["months"] and first_day <= last <= settled:
                months.append(month)

        days: list[date] = []
        if len(self._readings) > 1:
            start = datetime.fromisoformat(self._readings[0]["at"])
            end = datetime.fromisoformat(self._readings[-1]["at"])
            hourly = all(s.startswith("mypyllant:") for s in self.config[CONF_SOURCES])
            hours = (
                await self._async_hours(start - timedelta(days=1), end + timedelta(days=1))
                if hourly
                else {}
            )
            day = max(first_day, dt_util.as_local(start).date())
            while day <= min(settled, dt_util.as_local(end).date()):
                if day.isoformat() not in self._cloud["days"] and any(
                    slot not in hours for slot in day_hours(day, zone)
                ):
                    days.append(day)
                day += timedelta(days=1)
        return months, days

    async def async_read_cloud(self, force: bool = False) -> None:
        """Read missing history. Usually two to four requests, and then none for a month."""
        if self._reading_cloud.locked():
            return
        async with self._reading_cloud:
            if force:
                # Ask again for what Vaillant did not have the last time
                for kind in ("days", "months"):
                    self._cloud[kind] = {
                        k: v for k, v in self._cloud[kind].items() if v is not None
                    }
            months, days = await self._async_missing()
            if not months and not days:
                if self._cloud.pop("error", None):
                    await self._async_save()
                return
            now = dt_util.utcnow()
            asked = self._cloud.get("asked")
            pause = timedelta(hours=HISTORY_PAUSE_HOURS)
            if not force and asked and now - datetime.fromisoformat(asked) < pause:
                return
            try:
                if months:
                    await self._async_read_months(months)
                if days:
                    await self._async_read_days(days)
                self._cloud.pop("error", None)
            except VaillantError as err:
                self._cloud["error"] = str(err)
                if not err.asked:
                    return
            self._cloud["asked"] = now.isoformat()
            async with self._lock:
                await self._async_save()

    def _note_first(self, first: datetime | None) -> date:
        if first is None:
            return date.min
        day = dt_util.as_local(first).date()
        self._cloud["first"] = day.isoformat()
        return day

    async def _async_read_months(self, months: list[str]) -> None:
        zone = dt_util.get_default_time_zone()
        start, end = month_bounds(months[0], zone)[0], month_bounds(months[-1], zone)[1]
        try:
            history = await async_read(self.hass, "MONTH", start, end)
        except RangeError:
            history = await async_read(self.hass, "DAY", start, end)
        first = self._note_first(history.first)
        totals: dict[str, float] = {}
        for moment, kwh in history.buckets.items():
            if kwh is not None:
                month = dt_util.as_local(moment).strftime("%Y-%m")
                totals[month] = totals.get(month, 0.0) + kwh
        for month in months:
            begin, until = (moment.date() for moment in month_bounds(month, zone))
            known = (until - max(begin, first)).days / (until - begin).days
            if month in totals and known > 0:
                self._cloud["months"][month] = {
                    "kwh": round(totals[month], 3),
                    "coverage": round(known, 4),
                }
            else:
                self._cloud["months"][month] = None

    async def _async_read_days(self, days: list[date]) -> None:
        zone = dt_util.get_default_time_zone()
        midnight = lambda day: datetime.combine(day, time(), tzinfo=zone)  # noqa: E731
        while days:
            # One request covers up to 59 days, so days close together are read at once
            group = [d for d in days if (d - days[0]).days < MAX_DAYS["DAY"]]
            days = days[len(group) :]
            history = await async_read(
                self.hass, "DAY", midnight(group[0]), midnight(group[-1] + timedelta(days=1))
            )
            first = self._note_first(history.first)
            found = {
                dt_util.as_local(moment).date(): kwh for moment, kwh in history.buckets.items()
            }
            for day in group:
                # The day of the first data is only partly measured
                kwh = found.get(day) if day > first else None
                self._cloud["days"][day.isoformat()] = None if kwh is None else round(kwh, 3)
