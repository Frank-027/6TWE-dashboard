// variabelen die bijhouden of we al dan niet al een grafiek hebben
let batterijGrafiek1 = null;
let batterijGrafiek2 = null;

// Een ontbrekende meting is niet hetzelfde als een gemeten nul.
function formaat(waarde, decimalen = 1) {
    return Number.isFinite(waarde) ? waarde.toFixed(decimalen) : "--";
}

function batterijStatus(w) {
    if (!Number.isFinite(w)) return "ONBEKEND";
    if (w > 0) return "LADEN";
    if (w < 0) return "ONTLADEN";
    return "INACTIEF";
}

// V2 geeft aan of intervalenergie ontbreekt bij de aanwezige kwartieren.
// Op een normale dag verwachten we 96 kwartieren (92/100 bij de
// omschakeling zomertijd/wintertijd, in de Europese tijdzone).
function batterijDekking(data, startDatum, eindDatum) {
    const onvolledig = data.length < aantalDagen(startDatum, eindDatum) || data.some(dag => {
        // De API gebruikt Belgische kalenderdagen, niet de tijdzone
        // van de browser. De laatste zondag van maart/oktober wijkt af.
        const datum = new Date(dag.datum + "T00:00:00Z");
        let verwachteKwartieren = 96;
        if (datum.getUTCDate() >= 25 && datum.getUTCDay() === 0) {
            if (datum.getUTCMonth() === 2) verwachteKwartieren = 92;
            if (datum.getUTCMonth() === 9) verwachteKwartieren = 100;
        }

        return dag.energie_v2_ontbrekend === true ||
            !Number.isFinite(dag.charged_kwh) ||
            !Number.isFinite(dag.discharged_kwh) ||
            (dag.energie_bron === "V2" &&
                dag.energie_v2_datapunten < verwachteKwartieren);
    });

    return onvolledig
        ? "Niet alle batterijmetingen zijn beschikbaar. Totalen tonen de bekende energie."
        : "";
}

async function laadBatterijActueel() {
    const melding = document.getElementById("meldingActueelBatterij");
    melding.textContent = "";

    try {
        const response = await fetch(
            `${API_SERVER}/api/batterij/actueel`,
            { headers: { "X-API-Key": API_KEY } }
        );

        if (!response.ok) {
            throw new Error(`HTTP-fout ${response.status}`);
        }

        const data = await response.json();

        document.getElementById("soc").textContent =
            formaat(data.battery_percentage, 1);
        document.getElementById("capaciteit").textContent =
            formaat(data.full_pack_energy_available_kwh, 2);
        document.getElementById("batterijVermogen").textContent =
            Number.isFinite(data.power_w) ? formaat(Math.abs(data.power_w), 0) : "--";
        document.getElementById("batterijStatus").textContent =
            batterijStatus(data.power_w);

        const tijdstip = typeof data.timestamp === "string"
            ? new Date(data.timestamp) : null;

        document.getElementById("tijdstipBatterij").textContent =
            tijdstip !== null && !Number.isNaN(tijdstip.getTime())
                ? `Laatste batterijmeting: ${tijdstip.toLocaleString("nl-BE", {
                    day: "2-digit", month: "2-digit", year: "numeric",
                    hour: "2-digit", minute: "2-digit"
                })}`
                : "Tijdstip onbekend";
    } catch (fout) {
        console.error("Fout bij ophalen batterijgegevens:", fout);
        melding.textContent = "De actuele batterijegevens konden niet worden opgehaald.";
        document.getElementById("soc").textContent = "--";
        document.getElementById("capaciteit").textContent = "--";
        document.getElementById("batterijVermogen").textContent = "--";
        document.getElementById("batterijStatus").textContent = "ONBEKEND";
        document.getElementById("tijdstipBatterij").textContent = "";
    }
}

laadBatterijActueel();


let knop=document.getElementById("knop");
knop.addEventListener("click",
    laadPeriodeBatterijGegevens );

async function laadPeriodeBatterijGegevens() {

    // start- en einddatum ophalen + validatie
    const startDatum = document.getElementById("startDatum").value;
    const eindDatum = document.getElementById("eindDatum").value;

    const melding = document.getElementById("melding");

    // Oude melding en grafieken verwijderen
    melding.textContent = "";
    wisBatterijGrafieken();

    // Geen datum gekozen
    if (startDatum === "" || eindDatum === "" ) {
        melding.textContent = "Kies eerst een start- en einddatum.";
        return;
    }

    // Foute datum keuze
    if (startDatum > eindDatum) {
        melding.textContent =
            "De startdatum moet vóór de einddatum liggen.";
        return;
    }

    // Data Array ophalen
    try {
        const antwoord = await fetch(
            `${API_SERVER}/api/batterij/perdag/${startDatum}/${eindDatum}`,
            {
                headers: { "X-API-Key": API_KEY }
            }
        );

        if (!antwoord.ok) {
            throw new Error(`HTTP-fout ${antwoord.status}`);
        }

        const data = await antwoord.json();

        // Krijgen we data terug ??
        if (!Array.isArray(data)) {
            throw new Error("Onverwachte API-response");
        }

        if (data.length === 0) {
            melding.textContent =
                "Geen batterij gegevens gevonden voor deze periode.";
            return;
        }

        console.log(data);

        melding.textContent = batterijDekking(data, startDatum, eindDatum);
        toonBatterijGrafiek( data );
        toonBatterijSOC( data );
    } catch (fout) {
        console.error("Fout bij ophalen batterijhistoriek:", fout);
        melding.textContent = "De batterijhistoriek kon niet worden opgehaald.";
        wisBatterijGrafieken();
    }

}

function toonBatterijGrafiek(data) {

    // Grafiek arrays vullen met opgehaalde data
    const datums = [];
    const geladenEnergie = [];
    const ontladenEnergie = [];

    data.forEach(dag => {
        datums.push(dag.datum);
        geladenEnergie.push(dag.charged_kwh);
        ontladenEnergie.push(dag.discharged_kwh);
    });

    // Grafiek maken
    // Eerst vorige grafiek leegmaken, vooraleer een nieuwe grafiek te maken
    if (batterijGrafiek1 !== null) {
        batterijGrafiek1.destroy();
    }
    const ctx = document.getElementById("batterijEnergieGrafiek");

    batterijGrafiek1 = new Chart(ctx, {
        type: "bar",

        data: {
            labels: datums,
            datasets: [
                {
                    label: "Geladen energie (kWh)",
                    data: geladenEnergie
                },
                {
                    label: "Ontladen energie (kWh)",
                    data: ontladenEnergie
                }
            ]
        },

        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: "Batterij energie ( kWh)"
                    }
                },

                x: {
                    title: {
                        display: true,
                        text: "Datum"
                    }
                }
            }
        }
    });
}

function toonBatterijSOC(data) {

    // Grafiek arrays vullen met opgehaalde data
    const datums = [];
    const soc_begin = [];
    const soc_einde = [];

    data.forEach(dag => {
        datums.push(dag.datum);
        soc_begin.push(dag.soc_begin);
        soc_einde.push(dag.soc_einde);
    });

    // Grafiek maken
    // Eerst vorige grafiek leegmaken, vooraleer een nieuwe grafiek te maken
    if (batterijGrafiek2 !== null) {
        batterijGrafiek2.destroy();
    }
    const ctx = document.getElementById("batterijSOCGrafiek");

    batterijGrafiek2 = new Chart(ctx, {
        type: "line",

        data: {
            labels: datums,
            datasets: [
                {
                    label: "SOC begin (%)",
                    data: soc_begin
                },
                {
                    label: "SOC einde (%)",
                    data: soc_einde
                }
            ]
        },

        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: "Batterij SOC (%)"
                    }
                },

                x: {
                    title: {
                        display: true,
                        text: "Datum"
                    }
                }
            }
        }
    });
}
function wisBatterijGrafieken() {
    if (batterijGrafiek1 !== null) {
        batterijGrafiek1.destroy();
        batterijGrafiek1 = null;
    }
    if (batterijGrafiek2 !== null) {
        batterijGrafiek2.destroy();
        batterijGrafiek2 = null;
    }
}

// Datums zijn kalenderdagen. UTC voorkomt een afwijking op een DST-dag.
function aantalDagen(startDatum, eindDatum) {
    return (Date.parse(eindDatum) - Date.parse(startDatum)) / 86400000 + 1;
}
