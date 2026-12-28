// Een ontbrekende meting is niet hetzelfde als een gemeten nul.
function formaat(waarde, decimalen = 1) {
    return Number.isFinite(waarde) ? waarde.toFixed(decimalen) : "--";
}

let knop=document.getElementById("knop");

knop.addEventListener("click", haalActueleEnergieDataOp );

async function haalActueleEnergieDataOp() {
    const melding = document.getElementById("melding");
    melding.textContent = "";

    try {
        const antwoord = await fetch(
            `${API_SERVER}/api/energie/actueel`,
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

        document.getElementById("productie").textContent =
            formaat(data.production_w, 0);

        document.getElementById("verbruik").textContent =
            formaat(data.consumption_w, 0);

        document.getElementById("naarHuis").textContent =
            formaat(data.naar_huis_w, 0);

        document.getElementById("naarBatterij").textContent =
            formaat(data.naar_batterij_w, 0);

        document.getElementById("naarNet").textContent =
            formaat(data.naar_net_w, 0);

        document.getElementById("afname").textContent =
            formaat(data.purchased_w, 0);

        const tijdstip = typeof data.timestamp === "string"
            ? new Date(data.timestamp) : null;

        document.getElementById("tijdstip").textContent =
            tijdstip !== null && !Number.isNaN(tijdstip.getTime())
                ? `Laatste meting: ${tijdstip.toLocaleString("nl-BE", {
                    day: "2-digit", month: "2-digit", year: "numeric",
                    hour: "2-digit", minute: "2-digit"
                })}`
                : "Tijdstip onbekend";
    } catch (fout) {
        console.error("Fout bij ophalen energiegegevens:", fout);
        melding.textContent = "De actuele energiegegevens konden niet worden opgehaald.";
        document.getElementById("productie").textContent = "--";
        document.getElementById("verbruik").textContent = "--";
        document.getElementById("naarHuis").textContent = "--";
        document.getElementById("naarBatterij").textContent = "--";
        document.getElementById("naarNet").textContent = "--";
        document.getElementById("afname").textContent = "--";
        document.getElementById("tijdstip").textContent = "";
    }

}
