# Gas Split for Home Assistant

One shared gas meter, two apartments, one monthly bill. The attic's gas use comes from myVAILLANT
data. Everything else on the meter belongs to the flat.

The app itself is in Slovenian. This guide shows its labels in **bold**, with the English meaning in
brackets where needed. Home Assistant menus are given in English.

## What it looks like
All pictures come from the real app, version 1.4.0, in a test Home Assistant. The readings and
amounts are made up.

<img src="https://raw.githubusercontent.com/quatebriga/ha-gas-split/main/docs/images/overview.png" width="900" alt="The Plin page on a computer: meter reading field, monthly chart and the list of bills">

From top to bottom:
- **Stanje plinomera** (meter reading): type the value from the meter and select **Shrani** (Save).
- **Poraba po mesecih** (use by month): **Stanovanje** (flat) is blue, **Mansarda** (attic) is
  orange. Switch between kWh, m³ and €.
- **Računi** (bills): each month's use and amount, split between the apartments. Open a month to see
  the same steps as on the bill.

On a phone:

<p>
  <img src="https://raw.githubusercontent.com/quatebriga/ha-gas-split/main/docs/images/phone-overview.png" width="300" alt="The Plin page on a phone: meter reading field and monthly chart">
  <img src="https://raw.githubusercontent.com/quatebriga/ha-gas-split/main/docs/images/phone-bills.png" width="300" alt="The list of bills on a phone, with November open">
</p>

## Requirements
- Home Assistant 2026.11 or newer, with the built-in Marketplace. Tested on 2026.12.3.
- The [myVAILLANT](https://github.com/signalkraft/mypyllant-component) integration, 0.9.17 or newer.

## Installation
1. Open **Settings > Marketplace** and select **Add from link** at the top right.
2. In **GitHub link**, enter `https://github.com/quatebriga/ha-gas-split` and select **Add**. If
   Home Assistant asks you to, connect GitHub first.
3. On the **Gas Split** page, select **Install**, check the version and confirm. Then restart Home
   Assistant.
4. Go to **Settings > Devices & services > Add integration > Gas Split**. The fields are explained
   under [Setup fields](#setup-fields).
5. Open **Plin** (Gas) in the sidebar.

New versions appear under **Settings > Updates**. After an update, restart Home Assistant and
refresh the page. Saved readings and bills are kept.

## Setup fields

### Energija v 1 m³ plina (energy in 1 m³ of gas, kWh/m³)
How many kWh of energy one cubic metre of gas gives. The meter measures volume in m³, but the
provider charges for energy in kWh.

**Calculate it from your bill:**

> conversion factor × monthly average gross calorific value = kWh per m³

| Value | Name on the bill | Section of the bill | Example |
|---|---|---|---|
| Conversion factor to Nm³ | Pretvorbeni faktor v Nm³ | Podatki o porabi zemeljskega plina | 0.93 |
| Gross calorific value (kWh/Nm³) | Mesečna povprečna zgornja kurilnost | Preračun iz volumskih enot v kWh | 11.4 |
| **kWh per m³** | not shown | 0.93 × 11.4 | **10.6** |

**Check the result:** divide the billed kWh by the m³ used (the "Razlika" column, all rows added
together). You should get almost the same number. Example: 1,060 kWh ÷ 100 m³ = 10.6.

**What the two factors mean**
- The *conversion factor* turns measured m³ into normal cubic metres (Nm³), because gas volume
  depends on pressure and temperature. It rarely changes for the same metering point.
- The *calorific value* is the energy in one Nm³. It changes every month.

**When the app uses this field**
- Until you enter a monthly calorific value for any month. From then on, each month uses the value
  from its own bill, and newer months use the last known value.
- In **Vnesi leto** (Enter year), only to convert between kWh and m³. The kWh and amounts you type
  stay exact.

The result is usually between 10 and 11. If yours is very different, check that you used m³ and not
Nm³.

### Other fields
| Field | Meaning | What to enter |
|---|---|---|
| **DDV** | VAT, added to the bill amount without VAT | 22 % by default |
| **Popravek podatkov Vaillanta** | Correction of the Vaillant data | Leave it at 1 |
| **Poraba plina iz myVAILLANT** | Gas use from myVAILLANT | Filled in automatically |

- Change the Vaillant correction only after comparing Vaillant with the gas meter over a period when
  only the Vaillant boiler used gas: kWh from the meter ÷ kWh shown by Vaillant.
- The myVAILLANT list should hold two "Consumed Primary Energy" sources, one for heating and one for
  domestic hot water, both marked "(hourly)". Leave the extra empty field blank.

You can change all of this later under **Settings > Devices & services > Gas Split > Configure**.

## Every month
1. In the last days of the month, read the meter and type the value into **Stanje plinomera (m³)**
   (meter reading). Keep **To stanje sporočam ponudniku** (I am reporting this reading to the
   provider) ticked and select **Shrani** (Save). The date is added automatically.
2. When the bill arrives, select **Vnesi račun** (Enter bill) next to the month and copy these
   values:

| Field | Meaning |
|---|---|
| **Končno stanje (m³)** | Final meter value on the bill, including the provider's estimate |
| **Mesečna kurilnost (kWh/Nm³)** | Monthly calorific value, prefilled. Compare it with the bill |
| **Pretvorbeni faktor** | Conversion factor, prefilled. It rarely changes |
| **Znesek brez DDV (€)** | Amount without VAT |

<img src="https://raw.githubusercontent.com/quatebriga/ha-gas-split/main/docs/images/enter-bill.png" width="420" alt="The window for entering a bill, with the calculated kWh and the amount including VAT">

The grey box at the bottom shows the calculated kWh and the amount with VAT, so you can compare them
with the bill before you save.

The two prefilled values come from the last month that has them. Before that, the app suggests 11.398
and 0.92993. The calorific value changes every month, so correct it from each bill. It is saved as
bill data only when you change it or enter the amount.

For the first month you report, the app also asks for **Začetno stanje (m³)** (starting value). This
is the final value on the previous bill. If you skip it, select **Vnesi začetno stanje** (Enter
starting value) in the table.

Dates are shown and entered as DD/MM/YYYY, whatever language your browser uses. You can type
`28112026`, `28/11/2026` or `28.11.2026`, or use the calendar button. The calendar itself follows
your browser's language.

Entering the reading in the app does not send it to your provider. Report it to them as usual.

## Earlier bills
**Vnesi leto** (Enter year) opens a table for the whole year. For each month, copy these two values
from the bill:
- "Količina v kWh" (quantity in kWh). You can switch the unit and enter m³ instead.
- "Skupaj obračunano brez DDV" (total charged without VAT).

You can paste a column from a spreadsheet into the first field. The app calculates VAT and the split
between the apartments.

<img src="https://raw.githubusercontent.com/quatebriga/ha-gas-split/main/docs/images/enter-year.png" width="420" alt="The window for entering a whole year of bills">

## Vaillant data
- The app reads this year's monthly totals through the myVAILLANT integration. The first read is
  about 90 seconds after startup. After that it reads only when something is missing, at most once a
  day.
- A whole year takes two requests. Daily values are read only to fill gaps between readings.
- Data exists only from the time the internet module was connected to Vaillant.
- If the data covers at least half of a month, the rest is estimated from the average and marked ≈.
  With less than that, the month is not split.

## Reminder
- It starts 4 days before the last day of the month and appears every time you open Home Assistant.
- It stops once you save a reading with **To stanje sporočam ponudniku** ticked, or when the
  deadline passes.
- Only administrators see the pop-up window. All users see the message under Notifications.
- The number of days is `REMIND_DAYS_BEFORE` in `const.py`.

<img src="https://raw.githubusercontent.com/quatebriga/ha-gas-split/main/docs/images/reminder.png" width="420" alt="The reminder window: Odčitaj plinomer">

The window **Odčitaj plinomer** (Read the gas meter) shows the deadline and the days left. Select
**Vpiši stanje** (Enter reading) to open the app, or **Pozneje** (Later) to close it.

## How it calculates
- Billed kWh = (final value - starting value) × conversion factor × calorific value
- Estimate = final value on the bill - your reading
- Use per apartment is measured between two readings, without the estimate
- **Mansarda** (attic) = Vaillant
- **Stanovanje** (flat) = total use - Vaillant (the Riello boiler and any other gas appliance)
- The bill including VAT is split by each apartment's share of the kWh used

A reading taken from the 1st to the 5th of a month counts towards the previous month.

## Good to know
- You can edit or delete any month or reading at any time, using **Uredi** (Edit) and **Izbriši**
  (Delete).
- If the gas meter is replaced, a new, lower value cannot be entered.
- Data is stored in `/config/.storage/gas_split` and is included in Home Assistant backups.

## Privacy
Readings and bills are stored only in your Home Assistant. Do not upload bills, passwords or
screenshots with personal data to this repository, including when you report a problem.

## Licence
MIT. This project is not affiliated with Vaillant.
