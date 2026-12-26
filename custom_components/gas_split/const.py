"""Constants for Gas Split."""

DOMAIN = "gas_split"
VERSION = "1.4.0"

CONF_KWH_PER_M3 = "kwh_per_m3"
CONF_CORRECTION = "correction"
CONF_SOURCES = "sources"

DEFAULT_KWH_PER_M3 = 10.6
DEFAULT_CORRECTION = 1.0
CONF_VAT = "vat"
DEFAULT_VAT = 22.0
# "Pretvorbeni faktor v Nm3", used until a bill says otherwise
DEFAULT_Z = 0.92993
# Suggested gross calorific value, kWh/Nm3. With DEFAULT_Z it gives DEFAULT_KWH_PER_M3.
DEFAULT_CALORIFIC = 11.398

# More gas per hour than two household boilers can burn: almost certainly a typo
MAX_M3_PER_HOUR = 10
# Vaillant's cloud delivers its numbers late, so a new reading stays provisional this long
SETTLE_HOURS = 24

# The company closes the entry after the last day of the month and then estimates the usage
# itself, so the reminder starts this many days before. A value read in the first days of a
# month still belongs to the month before.
REMIND_DAYS_BEFORE = 4
REPORT_GRACE_DAYS = 5

# With less Vaillant data than this, a period is not split. Above it, the missing part is
# estimated from the average of the rest.
MIN_COVERAGE = 0.5
# Reading Vaillant's history: not more often than this, and only days that are surely complete
HISTORY_PAUSE_HOURS = 20
HISTORY_SETTLE_DAYS = 2
