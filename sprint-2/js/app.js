// Een ontbrekende meting is niet hetzelfde als een gemeten nul.
function formaat(waarde, decimalen = 1) {
    return Number.isFinite(waarde) ? waarde.toFixed(decimalen) : "--";
}

let knop=document.getElementById("knop");

knop.addEventListener("click", laadDagGegevens );

async function laadDagGegevens() {

    const datum = document.getElementById("datum").value;
    const melding = document.getElementById("melding");

    // Oude melding verwijderen
    melding.textContent = "";
    wisDagGegevens();

    // Geen datum gekozen
    if (datum === "") {
        melding.textContent = "Kies eerst een datum.";
        return;
    }

    try {
        const antwoord = await fetch(
                `${API_SERVER}/api/energie/dag/${datum}`,
                {
                    headers: {
                        "X-API-Key": API_KEY
                    }
                }
            );

        if (!antwoord.ok) {
            throw new Error(`HTTP-fout ${antwoord.status}`);
        }

        const data = await antwoord.json();

        console.log(data);

        // Geen gegevens gevonden
        if (data.datapunten === 0) {
            melding.textContent =
                "Geen energiegegevens gevonden voor deze datum.";

            return;
        }

        document.getElementById("productie").textContent =
            formaat(data.production_kwh, 2);

        document.getElementById("verbruik").textContent =
            formaat(data.consumption_kwh, 2);

        document.getElementById("zelfverbruik").textContent =
            formaat(data.self_consumption_kwh, 2);

        document.getElementById("injectie").textContent =
            formaat(data.feed_in_kwh, 2);

        document.getElementById("afname").textContent =
            formaat(data.purchased_kwh, 2);
    } catch (fout) {
        console.error("Fout bij ophalen daggegevens:", fout);
        melding.textContent = "De energiegegevens konden niet worden opgehaald.";
        wisDagGegevens();
    }

}
function wisDagGegevens() {
    document.getElementById("productie").textContent = "--";
    document.getElementById("verbruik").textContent = "--";
    document.getElementById("zelfverbruik").textContent = "--";
    document.getElementById("injectie").textContent = "--";
    document.getElementById("afname").textContent = "--";
}
