"""The arithmetic, kept free of Home Assistant so it can be tested on its own."""

from __future__ import annotations

from calendar import monthrange
from collections.abc import Iterable
from datetime import date, datetime, time, timedelta, tzinfo
from decimal import ROUND_HALF_UP, Decimal

HOUR = 3600.0


def hourly_kwh(rows: Iterable[dict]) -> list[tuple[float, float]]:
    """Turn cumulative statistics rows into (hour start, kWh used in that hour)."""
    result = []
    for row in rows:
        change = row.get("change") or 0.0
        total = row.get("sum") or 0.0
        previous = total - change
        # The counter started again from zero: all of the new total is consumption.
        # A small step down is a late correction by Vaillant and is kept as it is.
        if change < 0 and total < previous / 2:
            change = total
        result.append((float(row["start"]), change))
    return result


def kwh_between(hours: list[tuple[float, float]], start: float, end: float) -> float:
    """Sum the consumption between two moments, splitting the hours at both ends."""
    total = 0.0
    for hour, kwh in hours:
        overlap = min(end, hour + HOUR) - max(start, hour)
        if overlap > 0:
            total += kwh * overlap / HOUR
    return total


def coverage(hours: Iterable[float], start: float, end: float) -> float:
    """Return which part of the period (0..1) has Vaillant data at all."""
    if end <= start:
        return 1.0
    covered = sum(
        max(0.0, min(end, hour + HOUR) - max(start, hour)) for hour in set(hours)
    )
    return min(1.0, covered / (end - start))


def attic_kwh(record: dict, correction: float, min_coverage: float) -> float | None:
    """Return Vaillant's gas for the whole period, or None if too much of it is unknown."""
    known = record.get("coverage") or 0.0
    if record.get("vaillant_kwh") is None or known < min_coverage:
        return None
    return record["vaillant_kwh"] / known * correction


def day_hours(day: date, zone: tzinfo) -> list[float]:
    """Return the start of every hour of a local day (23 to 25 of them)."""
    start = datetime.combine(day, time(), tzinfo=zone).timestamp()
    end = datetime.combine(day + timedelta(days=1), time(), tzinfo=zone).timestamp()
    return [start + HOUR * i for i in range(round((end - start) / HOUR))]


def fill_days(
    hours: dict[float, float], days: dict[str, float | None], zone: tzinfo, prefer_days: bool
) -> None:
    """Use Vaillant's daily total where the hourly statistics do not cover the whole day."""
    for text, kwh in days.items():
        if kwh is None:
            continue
        slots = day_hours(date.fromisoformat(text), zone)
        if prefer_days or any(slot not in hours for slot in slots):
            hours.update(dict.fromkeys(slots, kwh / len(slots)))


def month_bounds(month: str, zone: tzinfo) -> tuple[datetime, datetime]:
    """Return the first moment of a month and of the next one."""
    year, number = map(int, month.split("-"))
    start = datetime(year, number, 1, tzinfo=zone)
    return start, datetime(year + number // 12, number % 12 + 1, 1, tzinfo=zone)


def report_month(day: date, grace_days: int) -> str:
    """Return the billing month (YYYY-MM) a reading taken on this day belongs to."""
    if day.day <= grace_days:
        day = day.replace(day=1) - timedelta(days=1)
    return f"{day.year:04d}-{day.month:02d}"


def days_left(today: date) -> int:
    """Return the days until the last day of the month, 0 on that day."""
    return monthrange(today.year, today.month)[1] - today.day


def conversion(readings: list[dict], default_z: float) -> list[dict]:
    """Return the two conversion factors that apply to the gas up to every reading.

    All readings up to a monthly report use that month's bill. Until the bill is there, the
    last known values are used.
    """
    result: list[dict] = []
    known: dict = {"z": default_z, "calorific": None}
    waiting = 0
    for reading in readings:
        waiting += 1
        if reading.get("monthly"):
            known = {
                "z": reading.get("z") or known["z"],
                "calorific": reading.get("calorific") or known["calorific"],
            }
            result += [known] * waiting
            waiting = 0
    return result + [known] * waiting


def kwh_per_m3(factors: dict, default: float) -> float:
    """Return kWh per metered m3."""
    return factors["z"] * factors["calorific"] if factors["calorific"] else default


def half_up(value: float, digits: int) -> float:
    """Round the way invoices do."""
    step = Decimal(1).scaleb(-digits)
    return float(Decimal(str(round(value, 9))).quantize(step, ROUND_HALF_UP))


def build_periods(
    readings: list[dict],
    factors: list[float],
    correction: float,
    now: datetime,
    settle: timedelta,
    min_coverage: float,
) -> list[dict]:
    """Split the gas between every two meter readings into attic and flat."""
    periods = []
    for previous, reading, factor in zip(readings, readings[1:], factors[1:], strict=False):
        start = datetime.fromisoformat(previous["at"])
        end = datetime.fromisoformat(reading["at"])
        total = (reading["m3"] - previous["m3"]) * factor
        period = {
            "start": previous["at"],
            "end": reading["at"],
            "days": (end - start).total_seconds() / 86400,
            "total": _both(total, factor),
            "attic": None,
            "flat": None,
            "coverage": reading.get("coverage") or 0.0,
            "known_kwh": (reading.get("vaillant_kwh") or 0.0) * correction,
            "provisional": now - end < settle,
        }
        attic = attic_kwh(reading, correction, min_coverage)
        if attic is not None:
            period["attic"] = _both(attic, factor)
            period["flat"] = _both(total - attic, factor)
        periods.append(period)
    return periods


def build_months(
    readings: list[dict],
    periods: list[dict],
    conversions: list[dict],
    factors: list[float],
    months_of: list[str],
    vat: float,
    min_coverage: float,
) -> tuple[list[dict], dict | None]:
    """Return one row per month (oldest first) and the month that is still running.

    Usage per apartment is measured: from reading to reading. The bill is separate: it runs
    from the end value of the previous bill to its own end value, estimate included.
    """
    rows: list[dict] = []
    previous: int | None = None
    previous_end = None
    for index, reading in enumerate(readings):
        if not reading.get("monthly"):
            continue
        row = _measured(readings, periods, factors, previous, index, min_coverage)
        row |= {
            "at": reading["at"],
            "month": months_of[index],
            "m3": reading["m3"],
            "z": conversions[index]["z"],
            "z_entered": reading.get("z"),
            "calorific": conversions[index]["calorific"],
            "calorific_entered": reading.get("calorific"),
            "start_m3": previous_end,
            "end_m3": reading.get("end_m3"),
            "net": reading.get("net"),
            "source": "reading",
            "delta_kwh": None,
            "estimate_m3": None,
            "billed_m3": None,
            "billed_kwh": None,
            "gross": None,
            "flat_eur": None,
            "attic_eur": None,
        }
        end = reading["m3"] if row["end_m3"] is None else row["end_m3"]
        if previous_end is not None:
            row["estimate_m3"] = round(end - reading["m3"], 3)
            row["billed_m3"] = round(end - previous_end, 3)
            if reading.get("calorific"):
                # Both lines of the bill are converted and rounded separately
                normal = half_up((reading["m3"] - previous_end) * row["z"], 3)
                normal += half_up((end - reading["m3"]) * row["z"], 3)
                row["billed_kwh"] = half_up(normal * row["calorific"], 0)
        _add_costs(row, vat)
        rows.append(row)
        previous, previous_end = index, end
    running = None
    last = len(readings) - 1
    if last > (0 if previous is None else previous):
        running = _measured(readings, periods, factors, previous or 0, last, min_coverage)
        running |= {
            "at": readings[last]["at"],
            "since": readings[previous or 0]["at"],
            "month": months_of[last],
        }
    return rows, running


def _add_costs(row: dict, vat: float) -> None:
    if row["net"] is None:
        return
    row["gross"] = half_up(row["net"] * (1 + vat / 100), 2)
    if row["flat"] and row["used"]["kwh"] > 0:
        share = min(1.0, max(0.0, row["flat"]["kwh"] / row["used"]["kwh"]))
        row["flat_eur"] = half_up(row["gross"] * share, 2)
        row["attic_eur"] = half_up(row["gross"] - row["flat_eur"], 2)


def add_bills(
    rows: list[dict],
    bills: dict[str, dict],
    default_factor: float,
    correction: float,
    min_coverage: float,
    vat: float,
    zone: tzinfo,
) -> list[dict]:
    """Add the months known only from the bill and compare every month with the one before.

    A month with usage between two readings is more exact and stays as it is.
    """
    result = {row["month"]: row for row in rows}
    factors = {
        row["month"]: row["z"] * row["calorific"] for row in rows if row["calorific_entered"]
    }
    for month, bill in bills.items():
        if month in result and result[month]["used"]:
            continue
        later = [m for m in sorted(factors) if m >= month]
        factor = factors[later[0]] if later else default_factor
        if not later and factors:
            factor = factors[max(factors)]
        kwh = bill.get("kwh")
        if kwh is None and bill.get("m3") is not None:
            kwh = bill["m3"] * factor
        start, end = month_bounds(month, zone)
        row: dict = {
            "source": "bill",
            "at": None,
            "month": month,
            "days": round((end - start).total_seconds() / 86400),
            "used": None,
            "attic": None,
            "flat": None,
            "coverage": bill.get("coverage") or 0.0,
            "provisional": False,
            "exact": "kwh" if bill.get("kwh") is not None else "m3",
            "net": bill.get("net"),
            "billed_kwh": half_up(kwh, 0) if kwh is not None else None,
            "delta_kwh": None,
            "gross": None,
            "flat_eur": None,
            "attic_eur": None,
        }
        if kwh is not None:
            row["used"] = _both(kwh, factor)
            attic = attic_kwh(bill, correction, min_coverage)
            if attic is not None:
                row["attic"] = _both(attic, factor)
                row["flat"] = _both(kwh - attic, factor)
        _add_costs(row, vat)
        result[month] = row
    ordered = [result[month] for month in sorted(result)]
    for before, row in zip(ordered, ordered[1:], strict=False):
        year, number = map(int, before["month"].split("-"))
        follows = row["month"] == f"{year + number // 12:04d}-{number % 12 + 1:02d}"
        if follows and before["used"] and row["used"]:
            row["delta_kwh"] = round(row["used"]["kwh"] - before["used"]["kwh"], 3)
    return ordered


def _measured(
    readings: list[dict],
    periods: list[dict],
    factors: list[float],
    first: int | None,
    last: int,
    min_coverage: float,
) -> dict:
    row: dict = {
        "days": None,
        "used": None,
        "attic": None,
        "flat": None,
        "coverage": 1.0,
        "provisional": False,
    }
    if first is None:
        return row
    parts = periods[first:last]
    factor = factors[last]
    row["days"] = sum(p["days"] for p in parts)
    row["used"] = _both((readings[last]["m3"] - readings[first]["m3"]) * factor, factor)
    row["provisional"] = any(p["provisional"] for p in parts)
    # Taken together, so a last reading without data yet does not hide the whole month
    if row["days"]:
        row["coverage"] = sum(p["coverage"] * p["days"] for p in parts) / row["days"]
        if row["coverage"] >= min_coverage:
            attic = sum(p["known_kwh"] for p in parts) / row["coverage"]
            row["attic"] = _both(attic, factor)
            row["flat"] = _both(row["used"]["kwh"] - attic, factor)
    return row


def _both(kwh: float, factor: float) -> dict[str, float]:
    return {"kwh": round(kwh, 3), "m3": round(kwh / factor, 3)}
