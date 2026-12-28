// ==========================================================
// ENERGIE
// ==========================================================

let energieGrafiek = null;

// ==========================================================
// ACTUELE ENERGIE
// ==========================================================

// Een ontbrekende meting is niet hetzelfde als een gemeten nul.
function formaat(waarde, decimalen = 1) {
    return Number.isFinite(waarde) ? waarde.toFixed(decimalen) : "--";
}

async function laadActueleEnergie() {
    const melding = document.getElementById("meldingActueelEnergie");
    melding.textContent = "";

    try {
        const response = await fetch(
            `${API_SERVER}/api/energie/actueel`,
            { headers: { "X-API-Key": API_KEY } }
        );
        if (!response.ok) {
            throw new Error(`HTTP-fout ${response.status}`);
        }
        const data = await response.json();

        document.getElementById("productieActueel").textContent =
            formaat(data.production_w, 0);

        document.getElementById("verbruikActueel").textContent =
            formaat(data.consumption_w, 0);

        document.getElementById("naarNetActueel").textContent =
            formaat(data.naar_net_w, 0);

        document.getElementById("afnameActueel").textContent =
            formaat(data.purchased_w, 0);

        const tijdstip = typeof data.timestamp === "string"
            ? new Date(data.timestamp) : null;

        document.getElementById("tijdstipEnergie").textContent =
            tijdstip !== null && !Number.isNaN(tijdstip.getTime())
                ? `Laatste energiemeting: ${tijdstip.toLocaleString("nl-BE", {
                    day: "2-digit", month: "2-digit", year: "numeric",
                    hour: "2-digit", minute: "2-digit"
                })}`
                : "Tijdstip onbekend";
    } catch (fout) {
        console.error("Fout bij ophalen actuele energie:", fout);
        melding.textContent = "De actuele energiegegevens konden niet worden opgehaald.";
        document.getElementById("productieActueel").textContent = "--";
        document.getElementById("verbruikActueel").textContent = "--";
        document.getElementById("naarNetActueel").textContent = "--";
        document.getElementById("afnameActueel").textContent = "--";
        document.getElementById("tijdstipEnergie").textContent = "";
    }
}


// ==========================================================
// ENERGIE VAN ÉÉN DAG
// ==========================================================

async function laadDagGegevens() {
    const datum = document.getElementById("datum").value;
    const melding = document.getElementById("meldingDag");
    melding.textContent = "";
    wisDagGegevens();

    if (datum === "") {
        melding.textContent = "Kies eerst een datum.";
        return;
    }

    try {
        const response = await fetch(
            `${API_SERVER}/api/energie/dag/${datum}`,
            { headers: { "X-API-Key": API_KEY } }
        );
        if (!response.ok) {
            throw new Error(`HTTP-fout ${response.status}`);
        }
        const data = await response.json();

        if (data.datapunten === 0) {
            melding.textContent = "Geen energiegegevens gevonden voor deze datum.";
            return;
        }

        document.getElementById("productieDag").textContent =
            formaat(data.production_kwh, 2);

        document.getElementById("verbruikDag").textContent =
            formaat(data.consumption_kwh, 2);

        document.getElementById("zelfconsumptieDag").textContent =
            formaat(data.self_consumption_kwh, 2);

        document.getElementById("injectieDag").textContent =
            formaat(data.feed_in_kwh, 2);

        document.getElementById("afnameDag").textContent =
            formaat(data.purchased_kwh, 2);

    } catch (fout) {
        console.error("Fout bij ophalen daggegevens:", fout);
        melding.textContent = `De energiegegevens voor ${datum} konden niet worden opgehaald.`;
        wisDagGegevens();
    }
}

function wisDagGegevens() {
    document.getElementById("productieDag").textContent = "--";
    document.getElementById("verbruikDag").textContent = "--";
    document.getElementById("zelfconsumptieDag").textContent = "--";
    document.getElementById("injectieDag").textContent = "--";
    document.getElementById("afnameDag").textContent = "--";
}


// ==========================================================
// ENERGIE PER DAG BINNEN PERIODE
// ==========================================================

async function haalEnergiePeriodeGegevensOp(startDatum, eindDatum) {
    const melding = document.getElementById("meldingPeriodeEnergie");
    melding.textContent = "";

    try {
        const response = await fetch(
            `${API_SERVER}/api/energie/perdag/${startDatum}/${eindDatum}`,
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
        console.error("Fout bij ophalen energiehistoriek:", fout);
        melding.textContent = "De energiegegevens voor deze periode konden niet worden opgehaald.";
        return null;
    }
}


// ==========================================================
// ENERGIEGRAFIEK
// ==========================================================

function toonEnergieGrafiek(data) {

    const datums = [];
    const productie = [];
    const verbruik = [];

    data.forEach(dag => {

        datums.push(dag.datum);
        productie.push(dag.production_kwh);
        verbruik.push(dag.consumption_kwh);

    });

    if (energieGrafiek !== null) {
        energieGrafiek.destroy();
    }

    const ctx =
        document.getElementById("energieGrafiek");

    energieGrafiek = new Chart(
        ctx,
        {
            type: "bar",
            data: {
                labels: datums,
                datasets: [
                    {
                        label: "Productie (kWh)",
                        data: productie
                    },
                    {
                        label: "Verbruik (kWh)",
                        data: verbruik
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
}function wisEnergieGrafiek() {
    if (energieGrafiek !== null) {
        energieGrafiek.destroy();
        energieGrafiek = null;
    }
}

// Datums zijn kalenderdagen. UTC voorkomt een afwijking op een DST-dag.
function aantalDagen(startDatum, eindDatum) {
    return (Date.parse(eindDatum) - Date.parse(startDatum)) / 86400000 + 1;
}
