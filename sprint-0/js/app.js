let knop=document.getElementById("knop");

knop.addEventListener("click", haalActueleEnergieDataOp );

async function haalActueleEnergieDataOp() {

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
    } catch (fout) {
        console.error("API-aanroep mislukt:", fout);
    }

}
