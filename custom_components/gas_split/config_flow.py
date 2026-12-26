"""Setup and options of Gas Split."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import (
    CONF_CORRECTION,
    CONF_KWH_PER_M3,
    CONF_SOURCES,
    CONF_VAT,
    DEFAULT_CORRECTION,
    DEFAULT_KWH_PER_M3,
    DEFAULT_VAT,
    DOMAIN,
)
from .manager import async_find_sources


def _number(low: float, high: float, unit: str | None = None) -> selector.NumberSelector:
    config = selector.NumberSelectorConfig(
        min=low, max=high, step=0.001, mode=selector.NumberSelectorMode.BOX
    )
    if unit:
        config["unit_of_measurement"] = unit
    return selector.NumberSelector(config)


def _schema(values: dict[str, Any]) -> vol.Schema:
    return vol.Schema(
        {
            vol.Required(CONF_KWH_PER_M3, default=values[CONF_KWH_PER_M3]): _number(
                5, 15, "kWh/m³"
            ),
            vol.Required(CONF_VAT, default=values.get(CONF_VAT, DEFAULT_VAT)): _number(
                0, 50, "%"
            ),
            vol.Required(CONF_CORRECTION, default=values[CONF_CORRECTION]): _number(0.5, 2),
            vol.Required(
                CONF_SOURCES, default=values[CONF_SOURCES]
            ): selector.StatisticSelector(selector.StatisticSelectorConfig(multiple=True)),
        }
    )


class GasSplitConfigFlow(ConfigFlow, domain=DOMAIN):
    """Setup."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for everything on one page."""
        errors = {}
        if user_input is not None:
            if user_input[CONF_SOURCES]:
                return self.async_create_entry(title="Gas Split", data=user_input)
            errors[CONF_SOURCES] = "no_source"
        values = user_input or {
            CONF_KWH_PER_M3: DEFAULT_KWH_PER_M3,
            CONF_CORRECTION: DEFAULT_CORRECTION,
            CONF_SOURCES: await async_find_sources(self.hass),
        }
        return self.async_show_form(
            step_id="user", data_schema=_schema(values), errors=errors
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the options."""
        return GasSplitOptionsFlow()


class GasSplitOptionsFlow(OptionsFlow):
    """Options."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Change the same values later."""
        errors = {}
        if user_input is not None:
            if user_input[CONF_SOURCES]:
                return self.async_create_entry(data=user_input)
            errors[CONF_SOURCES] = "no_source"
        values = user_input or {**self.config_entry.data, **self.config_entry.options}
        return self.async_show_form(
            step_id="init", data_schema=_schema(values), errors=errors
        )
