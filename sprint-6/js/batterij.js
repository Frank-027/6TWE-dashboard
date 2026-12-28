// ==========================================================
// BATTERIJ
// ==========================================================
// F.Demonie 28/12/26

let batterijGrafiek = null;


/* ==========================================================
   VEILIGE FORMATTERING BATTERIJWAARDEN
   Toegevoegd voor SolarEdge API V2 - 25/12/2026
   ========================================================== */

function formatteerBatterijWaarde(waarde, decimalen = 0) {

    if (typeof waarde !== "number" ||
        !Number.isFinite(waarde)) {

        return "--";
    }

    return waarde.toFixed(decimalen);
}


/* ==========================================================
   ACTUELE BATTERIJ
   ========================================================== */

async function laadActueleBatterij() {

    const melding =
        document.getElementById("meldingActueelBatterij");

    melding.textContent = "";

    try {

        const data = await apiAanroepen(
            `${API_SERVER}/api/batterij/actueel`
        );

        // State of Charge
        document.getElementById("soc").textContent =
            formatteerBatterijWaarde(
                data.battery_percentage, 1
            );

        // Batterijcapaciteit
        document.getElementById("capaciteit").textContent =
            formatteerBatterijWaarde(
                data.full_pack_energy_available_kwh, 2
            );

        // Batterijvermogen en status
        let vermogen = "--";
        let status = "ONBEKEND";

        if (typeof data.power_w === "number" &&
            Number.isFinite(data.power_w)) {

            vermogen = Math.abs(data.power_w).toFixed(0);

            if (data.power_w > 0) {
                status = "LADEN";
            }
            else if (data.power_w < 0) {
                status = "ONTLADEN";
            }
            else {
                status = "INACTIEF";
            }
        }

        document.getElementById(
            "batterijVermogen"
        ).textContent = vermogen;

        document.getElementById(
            "batterijStatus"
        ).textContent = status;

        // Tijdstip laatste batterijmeting
        const tijdstip = typeof data.timestamp === "string"
            ? new Date(data.timestamp)
            : null;

        if (tijdstip !== null &&
            !Number.isNaN(tijdstip.getTime())) {

            const tijdstipTekst = tijdstip.toLocaleString(
                "nl-BE",
                {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                }
            );

            document.getElementById(
                "tijdstipBatterij"
            ).textContent =
                `Laatste batterijmeting: ${tijdstipTekst}`;
        }
        else {

            document.getElementById(
                "tijdstipBatterij"
            ).textContent =
                "Tijdstip batterijmeting onbekend";
        }

    }
    catch (fout) {

        console.error(
            "Fout bij ophalen actuele batterijgegevens:",
            fout
        );

        melding.textContent =
            "De actuele batterijegevens konden niet worden opgehaald.";
    }
}



// ==========================================================
// BATTERIJ PER DAG BINNEN PERIODE
// ==========================================================

async function haalBatterijPeriodeGegevensOp(
    startDatum,
    eindDatum
) {
    const melding =
        document.getElementById("meldingPeriodeBatterij");

    melding.textContent = "";

    try {

        const data = await apiAanroepen(
                `${API_SERVER}/api/batterij/perdag/${startDatum}/${eindDatum}`
        );

        return data;
    }
    catch ( fout ) {
        // Technische informatie voor de ontwikkelaar
        console.error(
            `Fout bij ophalen batterij gegevens voor: ${startDatum}/${eindDatum}`,
            fout
        );

        // Begrijpelijke melding voor de gebruiker
        melding.textContent =
            `De batterij gegevens voor ${startDatum}/${eindDatum} konden niet worden opgehaald.`;
        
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
}

function wisBatterijGrafiek() {

    if (batterijGrafiek !== null) {
        batterijGrafiek.destroy();
        batterijGrafiek = null;
    }
}