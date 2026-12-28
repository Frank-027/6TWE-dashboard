// ==========================================================
// BATTERIJ
// ==========================================================

let batterijGrafiek = null;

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

// ==========================================================
// ACTUELE BATTERIJ
// ==========================================================

async function laadActueleBatterij() {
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
        console.error("Fout bij ophalen actuele batterijgegevens:", fout);
        melding.textContent = "De actuele batterijegevens konden niet worden opgehaald.";
        document.getElementById("soc").textContent = "--";
        document.getElementById("capaciteit").textContent = "--";
        document.getElementById("batterijVermogen").textContent = "--";
        document.getElementById("batterijStatus").textContent = "ONBEKEND";
        document.getElementById("tijdstipBatterij").textContent = "";
    }
}


// ==========================================================
// BATTERIJ PER DAG BINNEN PERIODE
// ==========================================================

async function haalBatterijPeriodeGegevensOp(startDatum, eindDatum) {
    const melding = document.getElementById("meldingPeriodeBatterij");
    melding.textContent = "";

    try {
        const response = await fetch(
            `${API_SERVER}/api/batterij/perdag/${startDatum}/${eindDatum}`,
            { headers: { "X-API-Key": API_KEY } }
        );
        if (!response.ok) {
            throw new Error(`HTTP-fout ${response.status}`);
        }
        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Onverwachte API-response");
        }
        return data;
    } catch (fout) {
        console.error("Fout bij ophalen batterijhistoriek:", fout);
        melding.textContent = "De batterijgegevens voor deze periode konden niet worden opgehaald.";
        return null;
    }
}


// ==========================================================
// BATTERIJGRAFIEK
// ==========================================================

function toonBatterijGrafiek(data) {

    const datums = [];
    const geladen = [];
    const ontladen = [];

    data.forEach(dag => {

        datums.push(dag.datum);
        geladen.push(dag.charged_kwh);
        ontladen.push(dag.discharged_kwh);

    });

    if (batterijGrafiek !== null) {
        batterijGrafiek.destroy();
    }

    const ctx =
        document.getElementById("batterijGrafiek");

    batterijGrafiek = new Chart(
        ctx,
        {
            type: "bar",
            data: {
                labels: datums,
                datasets: [
                    {
                        label: "Geladen (kWh)",
                        data: geladen
                    },
                    {
                        label: "Ontladen (kWh)",
                        data: ontladen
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
                            text: "Energie (kWh)"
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
        }
    );
}function wisBatterijGrafiek() {
    if (batterijGrafiek !== null) {
        batterijGrafiek.destroy();
        batterijGrafiek = null;
    }
}
