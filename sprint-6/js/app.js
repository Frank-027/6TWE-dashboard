// ==========================================================
// app.js
// ==========================================================
// F.Demonie 28/12/26


// ==========================================================
// PERIODEGEGEVENS LADEN
// ==========================================================

async function laadPeriodeGegevens() {
    const startDatum = document.getElementById("startDatum").value;
    const eindDatum = document.getElementById("eindDatum").value;
    const meldingDatum = document.getElementById("meldingPeriodeDatum");
    const meldingEnergie = document.getElementById("meldingPeriodeEnergie");
    const meldingBatterij = document.getElementById("meldingPeriodeBatterij");

    meldingDatum.textContent = "";
    meldingEnergie.textContent = "";
    meldingBatterij.textContent = "";

    wisEnergieGrafiek();
    wisBatterijGrafiek();

    if (startDatum === "" || eindDatum === "") {
        meldingDatum.textContent = "Kies een start- en einddatum.";
        return;
    }
    if (startDatum > eindDatum) {
        meldingDatum.textContent = "De startdatum moet vóór de einddatum liggen.";
        return;
    }

    // Beide grafieken zijn onafhankelijk: één ontbrekende reeks
    // verhindert niet dat de andere reeks wordt getoond.
    const energieData = await haalEnergiePeriodeGegevensOp(startDatum, eindDatum);
    if (energieData !== null) {
        if (energieData.length === 0) {
            meldingEnergie.textContent = "Geen energiegegevens gevonden voor deze periode.";
        } else {
            toonEnergieGrafiek(energieData);
            if (energieData.length < aantalDagen(startDatum, eindDatum) ||
                energieData.some(dag => !Number.isFinite(dag.production_kwh) ||
                !Number.isFinite(dag.consumption_kwh))) {
                meldingEnergie.textContent = "Sommige meetwaarden ontbreken in deze periode.";
            }
        }
    }

    const batterijData = await haalBatterijPeriodeGegevensOp(startDatum, eindDatum);
    if (batterijData !== null) {
        if (batterijData.length === 0) {
            meldingBatterij.textContent = "Geen batterijgegevens gevonden voor deze periode.";
        } else {
            toonBatterijGrafiek(batterijData);
            meldingBatterij.textContent = batterijDekking(batterijData, startDatum, eindDatum);
        }
    }
}

// ==========================================================
// EVENT LISTENERS
// ==========================================================

// Vermijd twee overlappende aanvragen voor hetzelfde periode- of dagvak.
function koppelKnop(id, laadGegevens) {
    const knop = document.getElementById(id);
    knop.addEventListener("click", async () => {
        knop.disabled = true;
        try {
            await laadGegevens();
        } finally {
            knop.disabled = false;
        }
    });
}

koppelKnop("knopDag", laadDagGegevens);
koppelKnop("knopPeriode", laadPeriodeGegevens);


// ==========================================================
// PAGINA INITIALISEREN
// ==========================================================

laadActueleEnergie();
laadActueleBatterij();


// ==========================================================
// ACTUELE GEGEVENS AUTOMATISCH VERNIEUWEN
// ==========================================================

const VERNIEUW_INTERVAL = 60_000;

setInterval(() => {
    laadActueleEnergie();
    laadActueleBatterij();
}, VERNIEUW_INTERVAL);
