# Gas Split za Home Assistant

Skupni plinomer, dve stanovanji in mesečni računi. Mansardo izračuna iz podatkov myVAILLANT,
vse ostalo na plinomeru je stanovanje.

## Zahteve
- Home Assistant 2026.11 ali novejši z vgrajenim Marketplace. Preizkušeno na različici 2026.12.3.
- Integracija [myVAILLANT](https://github.com/signalkraft/mypyllant-component) 0.9.17 ali novejša.

## Namestitev
1. Odpri **Nastavitve > Marketplace** in zgoraj desno izberi **Dodaj preko povezave**.
2. Pri **Povezava do GitHuba** vpiši `https://github.com/quatebriga/ha-gas-split` in izberi
   **Dodaj**. Če te Home Assistant pozove, najprej poveži GitHub.
3. Na strani **Gas Split** izberi **Namesti**, preveri različico in potrdi. Nato znova zaženi
   Home Assistant.
4. Nastavitve > Naprave in storitve > Dodaj integracijo > **Gas Split**. Vira iz myVAILLANT naj
   imata oznako »(hourly)«.
5. V stranski vrstici odpri **Plin**.

V angleškem vmesniku sta to **Add from link** in **Install**.

Nove različice se pokažejo pod **Nastavitve > Posodobitve**. Po posodobitvi znova zaženi Home Assistant in osveži stran.
Shranjeni odčitki in računi ostanejo.

## Nastavitve ob namestitvi

### Energija v 1 m³ plina (kWh/m³)
Pove, koliko kWh energije da en kubični meter plina. Plinomer meri prostornino v m³, ponudnik pa
obračuna energijo v kWh.

**Izračun z računa:**

> pretvorbeni faktor × mesečna povprečna zgornja kurilnost = kWh na m³

| Podatek | Kje je na računu | Primer |
|---|---|---|
| Pretvorbeni faktor v Nm³ | Podatki o porabi zemeljskega plina | 0,93 |
| Mesečna povprečna zgornja kurilnost (kWh/Nm³) | Preračun iz volumskih enot v kWh | 11,4 |
| **kWh na m³** | 0,93 × 11,4 | **10,6** |

**Preverjanje:** obračunana količina v kWh, deljena s porabljenimi m³ (stolpec »Razlika«, vse
vrstice skupaj), mora dati skoraj enako število. Primer: 1.060 kWh ÷ 100 m³ = 10,6.

**Kaj pomenita faktorja**
- *Pretvorbeni faktor* preračuna izmerjene m³ v normalne kubične metre (Nm³), ker je prostornina
  plina odvisna od tlaka in temperature. Za isto odjemno mesto se redko spremeni.
- *Kurilnost* pove, koliko energije vsebuje en Nm³. Spreminja se vsak mesec.

**Kdaj se vrednost uporablja**
- Dokler pri nobenem mesecu ni vnesena mesečna kurilnost. Potem velja vrednost s tistega računa,
  za novejše mesece pa zadnja znana.
- Pri »Vnesi leto« samo za preračun med kWh in m³. Vpisani kWh in zneski ostanejo točni.

Običajno je med 10 in 11. Če dobiš precej drugačno število, preveri, ali si uporabil m³ in ne Nm³.

### Ostala polja
- **DDV:** prišteje se znesku računa brez DDV. Privzeto 22 %.
- **Popravek podatkov Vaillanta:** pusti 1. Spremeni ga le, če si Vaillantovo porabo primerjal s
  plinomerom v času, ko je plin rabil samo Vaillant: kWh s plinomera ÷ kWh, ki jih kaže Vaillant.
- **Poraba plina iz myVAILLANT:** izpolni se samodejno z dvema viroma, za ogrevanje in toplo vodo.

Vse to lahko pozneje spremeniš v Nastavitve > Naprave in storitve > Gas Split > Nastavi.

## Vsak mesec
1. V zadnjih dneh meseca odčitaj plinomer, vpiši stanje in pusti kljukico, da ga sporočaš ponudniku.
2. Ko pride račun, pri mesecu izberi **Vnesi račun** in prepiši končno stanje, mesečno kurilnost
   in znesek brez DDV. Pretvorbeni faktor vpiši samo, če se spremeni.

Pri prvem sporočenem mesecu te aplikacija vpraša še za začetno stanje. To je končno stanje s
prejšnjega računa.

## Računi za nazaj
**Vnesi leto** odpre tabelo za celo leto. Za vsak mesec prepiši »Količina v kWh« in »Skupaj
obračunano brez DDV«. Porabo lahko vpišeš tudi v m³. Stolpec iz preglednice lahko prilepiš v
prvo polje. DDV in delitev med stanovanji se izračunata sama.

## Podatki Vaillanta
- Aplikacija sama prebere mesečne seštevke za tekoče leto prek integracije myVAILLANT. Prvič
  približno 90 sekund po zagonu, potem samo, kadar kaj manjka, in največ enkrat na dan.
- Za celo leto sta potrebni dve zahtevi. Dnevne vrednosti bere samo za luknje med odčitki.
- Podatki obstajajo šele od takrat, ko je bil internetni modul povezan z Vaillantom.
- Če podatki pokrivajo vsaj polovico meseca, je preostanek ocenjen po povprečju (oznaka ≈).
  Pri manjšem deležu mesec ni razdeljen.

## Opomnik
- Začne se 4 dni pred zadnjim dnem v mesecu in se ponovi ob vsakem odprtju Home Assistanta.
- Ugasne, ko shraniš stanje s kljukico »To stanje sporočam ponudniku«, ali ko rok poteče.
- Okno vidijo samo skrbniki. Obvestilo pod Obvestila vidijo vsi uporabniki.
- Število dni je v `const.py` kot `REMIND_DAYS_BEFORE`.

## Kako računa
- Obračunano = (končno - začetno stanje) × pretvorbeni faktor × mesečna kurilnost
- Ocena = končno stanje na računu - tvoj odčitek
- Poraba po stanovanjih je izmerjena med dvema odčitkoma, brez ocene
- Stanovanje = poraba - Vaillant (Riello in morebitna druga plinska trošila)
- Račun z DDV se razdeli po deležu porabljenih kWh

Odčitek od 1. do 5. dne v mesecu se šteje k prejšnjemu mesecu.

## Dobro je vedeti
- Vsak mesec in odčitek lahko kadar koli urediš ali izbrišeš.
- Ob menjavi plinomera nižjega novega stanja ni mogoče vpisati.
- Podatki so v `/config/.storage/gas_split` in so del varnostnih kopij Home Assistanta.

## Zasebnost
Odčitki in računi so shranjeni samo v tvojem Home Assistantu. V ta repozitorij ne nalagaj računov,
gesel ali posnetkov z osebnimi podatki, tudi ne ob prijavi napake.

## Licenca
MIT. Projekt ni povezan s podjetjem Vaillant.
