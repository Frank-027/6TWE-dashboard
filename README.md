# Energy Management System – dashboard (6TWE)

Voorbeeldcode bij de cursus **EMS Systeem v2.0** van Don Bosco Haacht.
Elke sprint is een zelfstandig, cumulatief lesvoorbeeld, geen aparte
SolarEdge-client. De browser leest de lokale Energy Server REST API.

## Starten

1. Kies de map van je sprint.
2. Kopieer in die map `js/config.js.example` naar `js/config.js`.
3. Vul je eigen API-key en het adres van de Energy Server in (inclusief poort 5000).
4. Open `index.html` met een lokale webserver (bijv. Live Server / Live Preview).
5. Controleer in DevTools de console en Network. Grafieken laden Chart.js via CDN.

Commit nooit je persoonlijke `config.js`. Controleer vóór een commit bijvoorbeeld
`git check-ignore -v sprint-6/js/config.js`. Een key in browser-JavaScript
is wel zichtbaar voor de gebruiker van die browser; .gitignore voorkomt
enkel dat de lokale configuratie per ongeluk in Git terechtkomt.

## Sprints

| Sprint | Onderwerp | API |
|---|---|---|
| 0 | Eerste fetch, JSON en configuratie | `/api/energie/actueel` |
| 1 | Actuele energiestromen, W en meetdatum | `/api/energie/actueel` |
| 2 | Energie voor één dag, in kWh | `/api/energie/dag/<datum>` |
| 3 | Energie per dag, grafieken | `/api/energie/perdag/<start>/<eind>` |
| 4 | Actuele batterij en twee historische grafieken | `/api/batterij/actueel`, `/api/batterij/perdag/<start>/<eind>` |
| 5 | Geïntegreerd dashboard, aparte JS-bestanden | Bovenstaande endpoints |
| 6 | Robuustheid, gedeelde API-functie, timeout en 60 s verversing | Bovenstaande endpoints |
| 7 | Eigen afwerking, peer review, regressietesten en oplevering | Geen nieuwe endpoints |

Sprint 7 vertrekt van Sprint 6: er is bewust geen nieuw voorbeeldproject
dat de eigen afwerking van de leerling voorschrijft.

## SolarEdge V2: interpretatie van gegevens

- Het dashboard gebruikt de **laatste opgeslagen meting**, geen realtime
  omvormerdata. De V2-collector verzamelt kwartierwaarden normaliter om de
  twee uur; aanvullende batterijtelemetrie wordt ongeveer om de zes uur
  bijgewerkt. De dashboardverversing van 60 seconden gebruikt de lokale
  API, niet rechtstreeks SolarEdge.
- `null` betekent onbekend. `0` is een geldige waarde. Gebruik
  `Number.isFinite()` voordat je getallen afrondt of berekent; toon
  onbekende waarden als `--` en behoud `null` in grafieken.
- Batterijvermogen: positief = LADEN, negatief = ONTLADEN,
  nul = INACTIEF, ontbrekend = ONBEKEND.
- Historische batterijenergie komt uit `charged_kwh` en
  `discharged_kwh`. Voor V2 komen die van gemeten Wh per kwartier,
  niet uit lifetime-tellers of een integratie van vermogenssamples.
- Bij onvolledige V2-intervalenergie (`energie_v2_ontbrekend`) of
  minder beschikbare kwartieren dan verwacht op een volledige V2-dag:
  toon een melding. Houd ook rekening met ontbrekende kalenderdagen.
  De gerapporteerde som is de som van bekende waarden; een deels
  beschikbare dag is niet automatisch een volledig dagtotaal.
  De API heeft geen individuele geldigheidsteller voor ieder energieveld.

## Testen (offline)

Met Node.js 18 of recenter:

```bash
node --test tests/dashboard.test.cjs
```

De tests gebruiken nagebootste JSON-responses en een minimale DOM- en
Chart.js-simulatie. Er worden geen verzoeken naar een echte API gestuurd.
Controleer aanvullend in een browser met je eigen cursusconfiguratie:

- geldige en foutieve API-key, server offline en lege datum;
- gemeten 0 versus ontbrekende waarde, correcte tijdstippen;
- 11 december 2026: geladen 0,124 kWh, ontladen 0,282 kWh;
- 17 december 2026: beide 0 kWh, geen fictieve tellerstijging;
- 3 november 2026: V1/V2-overgang en melding bij ontbrekende kwartierwaarden;
- grafieken wissen/vernieuwen, automatische verversing en foutmeldingen;
- herhaal deze tests bij de Sprint 7-code review.

De historische referentiegetallen gelden voor de Energy Server-installatie
uit de cursus, niet voor andere installaties.
