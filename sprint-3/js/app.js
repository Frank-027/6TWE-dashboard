let energieGrafiek = null; // variabele die bijhoud of we al dan niet al een grafiek hebben

let knop=document.getElementById("knop");

knop.addEventListener("click", laadPeriodeGegevens );

async function laadPeriodeGegevens() {

    // start- en einddatum ophalen + validatie
    const startDatum = document.getElementById("startDatum").value;
    const eindDatum = document.getElementById("eindDatum").value;

    const melding = document.getElementById("melding");

    // Oude melding verwijderen
    melding.textContent = "";
    wisEnergieGrafiek();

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
            `${API_SERVER}/api/energie/perdag/${startDatum}/${eindDatum}`,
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
                "Geen energiegegevens gevonden voor deze periode.";
            return;
        }

        console.log(data);

        // Chart.js laat null als een ontbrekende waarde staan.
        if (data.length < aantalDagen(startDatum, eindDatum) ||
            data.some(dag => [dag.production_kwh, dag.consumption_kwh,
            dag.feed_in_kwh, dag.purchased_kwh].some(waarde => !Number.isFinite(waarde)))) {
            melding.textContent = "Sommige meetwaarden ontbreken in deze periode.";
        }

        // Grafiek arrays vullen met opgehaalde data
        const datums = [];
        const productie = [];
        const verbruik = [];
        const injectie = [];
        const afname = [];

        data.forEach(dag => {
            datums.push(dag.datum);
            productie.push(dag.production_kwh);
            verbruik.push(dag.consumption_kwh);
            injectie.push(dag.feed_in_kwh);
            afname.push(dag.purchased_kwh);

        });

        // Grafiek maken
        // Eerst vorige grafiek leegmaken, vooraleer een nieuwe grafiek te maken
        if (energieGrafiek !== null) {
            energieGrafiek.destroy();
        }
        const ctx = document.getElementById("energieGrafiek");

        energieGrafiek = new Chart(ctx, {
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
                    },
                    {
                        label: "Injectie (kWh)",
                        data: injectie
                    },
                    {
                        label: "Afname (kWh)",
                        data: afname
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
        });
    } catch (fout) {
        console.error("Fout bij ophalen periodegegevens:", fout);
        melding.textContent = "De energiegegevens konden niet worden opgehaald.";
        wisEnergieGrafiek();
    }

}
function wisEnergieGrafiek() {
    if (energieGrafiek !== null) {
        energieGrafiek.destroy();
        energieGrafiek = null;
    }
}

// Datums zijn kalenderdagen. UTC voorkomt een afwijking op een DST-dag.
function aantalDagen(startDatum, eindDatum) {
    return (Date.parse(eindDatum) - Date.parse(startDatum)) / 86400000 + 1;
}
