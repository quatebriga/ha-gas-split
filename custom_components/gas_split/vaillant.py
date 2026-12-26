"""Reads daily and monthly gas totals from Vaillant's cloud.

It uses the session of the installed myVAILLANT integration, so there is no second login.
Every request returns one energy type for a whole period, whatever the resolution. The cloud
allows at most 60 days per request for daily values, and energy data has a small quota.
"""

from __future__ import annotations

from contextlib import suppress
from copy import copy
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

from aiohttp import ClientError, ClientResponseError

from homeassistant.core import HomeAssistant

GAS = "CONSUMED_PRIMARY_ENERGY"
MAX_DAYS = {"DAY": 59, "MONTH": 366}


class VaillantError(Exception):
    """The history could not be read. asked: whether the cloud was contacted at all."""

    def __init__(self, message: str, asked: bool = True) -> None:
        super().__init__(message)
        self.asked = asked


class RangeError(VaillantError):
    """The cloud does not accept such a long period."""


@dataclass
class History:
    """Gas per bucket start, summed over heating and hot water."""

    first: datetime | None = None
    buckets: dict[datetime, float | None] = field(default_factory=dict)


def _is_gas(data: Any) -> bool:
    return GAS in (getattr(data, "value_type", None), getattr(data, "energy_type", None))


async def async_read(
    hass: HomeAssistant, resolution: str, start: datetime, end: datetime
) -> History:
    """Read gas totals between two local midnights."""
    history = History()
    found = False
    for data in list(hass.data.get("mypyllant", {}).values()):
        if not isinstance(data, dict):
            continue
        coordinator = data.get("daily_data_coordinator")
        systems = getattr(data.get("system_coordinator"), "data", None)
        if coordinator is None or not systems:
            continue
        for system in systems:
            for device in system.devices:
                gas = [copy(d) for d in device.data if _is_gas(d)]
                if not gas:
                    continue
                found = True
                for item in gas:
                    item.skip_data_update = False
                known = [d.data_from for d in gas if d.data_from]
                if known:
                    history.first = min([*known, *([history.first] if history.first else [])])
                boiler = copy(device)
                boiler.data = gas
                await _async_read_device(coordinator, boiler, resolution, start, end, history)
    if not found:
        raise VaillantError("Integracija myVAILLANT še ni pripravljena.", asked=False)
    return history


async def _async_read_device(
    coordinator: Any,
    device: Any,
    resolution: str,
    start: datetime,
    end: datetime,
    history: History,
) -> None:
    from myPyllant.enums import DeviceDataBucketResolution  # noqa: PLC0415

    try:
        # Respect a running quota block instead of making it longer
        coordinator._raise_if_quota_hit()  # noqa: SLF001
        await coordinator._refresh_session()  # noqa: SLF001
    except Exception as err:
        raise VaillantError("Vaillant trenutno ne sprejema zahtev.", asked=False) from err
    begin = start
    while begin < end:
        until = min(end, _plus_days(begin, MAX_DAYS[resolution]))
        try:
            async for result in coordinator.api.get_data_by_device(
                device, DeviceDataBucketResolution(resolution), begin, until
            ):
                for bucket in result.data:
                    if bucket.value is None:
                        history.buckets.setdefault(bucket.start_date, None)
                    else:
                        history.buckets[bucket.start_date] = (
                            history.buckets.get(bucket.start_date) or 0.0
                        ) + bucket.value / 1000
        except ClientResponseError as err:
            if err.status == 416:
                raise RangeError("Obdobje je predolgo.") from err
            with suppress(Exception):
                # Lets the integration pause too, if this was the quota
                coordinator._set_quota_and_raise(err)  # noqa: SLF001
            if err.status in (403, 429):
                raise VaillantError("Presežena je Vaillantova omejitev števila zahtev.") from err
            raise VaillantError(f"Vaillant je vrnil napako {err.status}.") from err
        except (ClientError, TimeoutError) as err:
            raise VaillantError("Vaillant se ne odziva.") from err
        begin = until


def _plus_days(moment: datetime, days: int) -> datetime:
    """Add days on the local clock, so midnight stays midnight when the clock changes."""
    return (moment.replace(tzinfo=None) + timedelta(days=days)).replace(tzinfo=moment.tzinfo)
