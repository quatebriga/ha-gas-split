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
