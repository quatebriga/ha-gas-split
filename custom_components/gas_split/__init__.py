"""Gas Split: one shared gas meter, two apartments."""

from __future__ import annotations

from datetime import timedelta
from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.components import (
    frontend,
    panel_custom,
    persistent_notification,
    websocket_api,
)
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import (
    async_call_later,
    async_track_time_change,
    async_track_time_interval,
)
from homeassistant.helpers.typing import ConfigType

from .const import DOMAIN, VERSION
from .manager import GasSplitManager, ReadingError

# Seconds, so that myVAILLANT has logged in
HISTORY_START_DELAY = 90

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


def _optional(low: float, high: float) -> vol.Any:
    return vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=low, max=high)))


PANEL_FILE = "/gas_split_static/gas-split-panel.js"
REMINDER_FILE = "/gas_split_static/gas-split-reminder.js"
REMINDER_URL = f"{REMINDER_FILE}?v={VERSION}"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register what only has to be registered once."""
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(
                url, str(Path(__file__).parent / "frontend" / url.rsplit("/", 1)[1]), False
            )
            for url in (PANEL_FILE, REMINDER_FILE)
        ]
    )
    websocket_api.async_register_command(hass, ws_get)
    websocket_api.async_register_command(hass, ws_reminder)
    websocket_api.async_register_command(hass, ws_save_year)
    websocket_api.async_register_command(hass, ws_history)
    websocket_api.async_register_command(hass, ws_save)
    websocket_api.async_register_command(hass, ws_delete)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up the app and its page in the sidebar."""
    manager = GasSplitManager(hass, entry)
    await manager.async_load()
    entry.runtime_data = manager
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path="gas-split",
        webcomponent_name="gas-split-panel",
        sidebar_title="Plin",
        sidebar_icon="mdi:fire",
        module_url=f"{PANEL_FILE}?v={VERSION}",
    )
    entry.async_on_unload(
        async_track_time_change(
            hass, manager.async_update_notification, hour=0, minute=0, second=5
        )
    )
    manager.async_update_notification()

    # Only looks whether something is missing. Vaillant is asked at most once a day.
    async def read_history(_now: Any) -> None:
        await manager.async_read_cloud()

    entry.async_on_unload(
        async_track_time_interval(hass, read_history, timedelta(hours=1))
    )
    entry.async_on_unload(async_call_later(hass, HISTORY_START_DELAY, read_history))
    # Loaded with every start of the Home Assistant page: shows the reminder window
    frontend.add_extra_js_url(hass, REMINDER_URL)
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    return True


async def _async_reload(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove the page. The readings stay stored."""
    frontend.async_remove_panel(hass, "gas-split")
    frontend.remove_extra_js_url(hass, REMINDER_URL)
    persistent_notification.async_dismiss(hass, DOMAIN)
    return True


@callback
def _manager(hass: HomeAssistant) -> GasSplitManager:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        raise ReadingError("not_loaded", "Gas Split ni nastavljen.")
    return entries[0].runtime_data


async def _reply(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any], action
) -> None:
    try:
        manager = _manager(hass)
        await action(manager)
        connection.send_result(msg["id"], await manager.async_overview())
    except ReadingError as err:
        connection.send_error(msg["id"], err.code, str(err))


@websocket_api.websocket_command({vol.Required("type"): "gas_split/get"})
@websocket_api.async_response
async def ws_get(hass, connection, msg) -> None:
    """Return everything."""

    async def nothing(manager):
        return None

    await _reply(hass, connection, msg, nothing)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "gas_split/save_year",
        vol.Required("months"): {
            vol.Match(r"^20\d\d-(0[1-9]|1[0-2])$"): {
                vol.Optional("used"): _optional(0, 999999),
                vol.Optional("unit", default="kwh"): vol.In(["kwh", "m3"]),
                vol.Optional("net"): _optional(-999999, 999999),
            }
        },
    }
)
@websocket_api.async_response
async def ws_save_year(hass, connection, msg) -> None:
    """Save usage and amounts of a whole year."""
    await _reply(
        hass, connection, msg, lambda m: m.async_save_year(msg["months"])
    )


@websocket_api.websocket_command({vol.Required("type"): "gas_split/history"})
@websocket_api.async_response
async def ws_history(hass, connection, msg) -> None:
    """Try again to read Vaillant's history."""
    await _reply(hass, connection, msg, lambda m: m.async_read_cloud(force=True))


@websocket_api.websocket_command({vol.Required("type"): "gas_split/reminder"})
@callback
def ws_reminder(hass, connection, msg) -> None:
    """Tell the page whether to show the reminder window."""
    try:
        connection.send_result(msg["id"], _manager(hass).async_reminder())
    except ReadingError as err:
        connection.send_error(msg["id"], err.code, str(err))


@websocket_api.websocket_command(
    {
        vol.Required("type"): "gas_split/save",
        vol.Optional("at"): str,
        vol.Optional("date"): cv.date,
        vol.Required("m3"): vol.All(vol.Coerce(float), vol.Range(min=0, max=9999999)),
        vol.Optional("monthly", default=False): bool,
        vol.Optional("start_m3"): _optional(0, 9999999),
        vol.Optional("end_m3"): _optional(0, 9999999),
        vol.Optional("calorific"): _optional(8, 15),
        vol.Optional("z"): _optional(0.5, 1.5),
        vol.Optional("net"): _optional(-999999, 999999),
        vol.Optional("force", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_save(hass, connection, msg) -> None:
    """Add or change a reading."""
    await _reply(hass, connection, msg, lambda m: m.async_save_reading(msg))


@websocket_api.websocket_command(
    {vol.Required("type"): "gas_split/delete", vol.Required("at"): str}
)
@websocket_api.async_response
async def ws_delete(hass, connection, msg) -> None:
    """Delete a reading."""
    await _reply(hass, connection, msg, lambda m: m.async_delete(msg["at"]))
