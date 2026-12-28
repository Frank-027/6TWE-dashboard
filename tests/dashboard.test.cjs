// Offline regressietests. Geen API-server, echte API-key of Chart.js nodig.
// Node simuleert DOM, fetch en Chart.js; geen visuele browsertest.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const actualEnergy = {
    production_w: 487.4948, consumption_w: 753.8704,
    naar_huis_w: 382.681, naar_batterij_w: 104,
    naar_net_w: 0.8139, purchased_w: 371.1894,
    timestamp: "2026-12-28T13:15:00"
};
const actualBattery = {
    battery_percentage: 0, full_pack_energy_available_kwh: null,
    power_w: null, timestamp: "2026-12-28T13:15:00"
};
const dayEnergy = {
    datapunten: 96, production_kwh: 3.178351075,
    consumption_kwh: 19.424648275, self_consumption_kwh: 3.043536575,
    feed_in_kwh: 0.134814475, purchased_kwh: null
};
const batteryDays = [
    { datum: "2026-12-11", charged_kwh: 0.124, discharged_kwh: 0.282,
        soc_begin: 0, soc_einde: 3, energie_bron: "V2",
        energie_v2_datapunten: 96, energie_v2_ontbrekend: false },
    { datum: "2026-12-17", charged_kwh: 0, discharged_kwh: 0,
        soc_begin: 0, soc_einde: null, energie_bron: "V2",
        energie_v2_datapunten: 96, energie_v2_ontbrekend: false },
    { datum: "2026-12-18", charged_kwh: null, discharged_kwh: 0,
        energie_bron: "V2", energie_v2_datapunten: 10,
        energie_v2_ontbrekend: true }
];

async function boot(n, overrides = {}) {
    const dir = path.join(__dirname, "..", "sprint-" + n);
    const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    const elements = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)]
        .map(m => [m[1], { textContent: "", value: "", addEventListener() {} }]));
    const routes = {
        "/api/energie/actueel": actualEnergy,
        "/api/batterij/actueel": actualBattery,
        "/api/energie/dag/2026-12-24": dayEnergy,
        "/api/energie/perdag/2026-12-11/2026-12-18": [
            { datum: "2026-12-11", ...dayEnergy },
        ],
        "/api/batterij/perdag/2026-12-11/2026-12-18": batteryDays,
        ...overrides
    };
    const calls = [], errors = [], charts = [], intervals = [];
    const context = vm.createContext({
        document: { getElementById(id) {
            assert.ok(elements[id], "HTML-element ontbreekt: " + id);
            return elements[id];
        }},
        API_SERVER: "http://example.invalid", API_KEY: "TEST-ONLY",
        console: { log() {}, error(...args) { errors.push(args); } },
        async fetch(url, options) {
            assert.equal(options.headers["X-API-Key"], "TEST-ONLY");
            const route = new URL(url).pathname;
            calls.push(route);
            assert.ok(Object.hasOwn(routes, route), "Onverwachte route: " + route);
            const value = routes[route];
            if (value instanceof Error) throw value;
            if (value?.httpError) return { ok: false, status: value.httpError };
            return { ok: true, json: async () => value };
        },
        Chart: class {
            constructor(element, config) { this.element = element; this.config = config; charts.push(this); }
            destroy() { this.destroyed = true; }
        },
        AbortController, setTimeout, clearTimeout,
        setInterval(fn, ms) { intervals.push({fn, ms}); }
    });
    for (const match of html.matchAll(/<script src="(js\/[^"]+)"/g)) {
        if (match[1] === "js/config.js") continue;
        vm.runInContext(fs.readFileSync(path.join(dir, match[1]), "utf8"), context,
            { filename: match[1] });
    }
    await new Promise(resolve => setImmediate(resolve));
    const run = name => vm.runInContext(name + "()", context);
    const val = id => elements[id].textContent;
    const period = () => {
        elements.startDatum.value = "2026-12-11";
        elements.eindDatum.value = "2026-12-18";
    };
    return { elements, routes, calls, errors, charts, intervals, run, val, period };
}

test("Sprint 0: correct API-request en HTTP 401 opgevangen", async () => {
    const s = await boot(0);
    await s.run("haalActueleEnergieDataOp");
    assert.equal(s.errors.length, 0);
    s.routes["/api/energie/actueel"] = {httpError: 401};
    await s.run("haalActueleEnergieDataOp");
    assert.equal(s.errors.length, 1);
});

test("Sprint 1: zes energiestromen, gemeten 0 versus null, HTTP-fout", async () => {
    const s = await boot(1, {"/api/energie/actueel": {...actualEnergy,
        production_w: 0, naar_batterij_w: null}});
    await s.run("haalActueleEnergieDataOp");
    assert.equal(s.val("productie"), "0");
    assert.equal(s.val("naarBatterij"), "--");
    assert.equal(s.val("afname"), "371");
    assert.match(s.val("tijdstip"), /28\/12\/2026/);
    s.routes["/api/energie/actueel"] = {httpError: 401};
    await s.run("haalActueleEnergieDataOp");
    assert.equal(s.val("productie"), "--");
    assert.match(s.val("melding"), /niet/);
});

test("Sprint 2: dag met null, lege datum en nul datapunten", async () => {
    const s = await boot(2);
    s.elements.datum.value = "2026-12-24";
    await s.run("laadDagGegevens");
    assert.equal(s.val("productie"), "3.18");
    assert.equal(s.val("afname"), "--");
    s.elements.datum.value = "";
    await s.run("laadDagGegevens");
    assert.equal(s.val("productie"), "--");
    assert.match(s.val("melding"), /Kies/);
    s.elements.datum.value = "2026-12-24";
    s.routes["/api/energie/dag/2026-12-24"] = {datapunten: 0};
    await s.run("laadDagGegevens");
    assert.match(s.val("melding"), /Geen/);
});

test("Sprint 3: vier grafiekreeksen en null, omgekeerde periode wist grafiek", async () => {
    const s = await boot(3);
    s.period();
    await s.run("laadPeriodeGegevens");
    const c = s.charts[0];
    assert.equal(c.config.data.datasets.length, 4);
    assert.equal(c.config.data.datasets[3].data[0], null);
    s.elements.startDatum.value = "2026-12-19";
    await s.run("laadPeriodeGegevens");
    assert.equal(c.destroyed, true);
});

for (const n of [4,5,6]) {
    const actual = n === 4 ? "laadBatterijActueel" : "laadActueleBatterij";
    const period = n === 4 ? "laadPeriodeBatterijGegevens" : "laadPeriodeGegevens";

    test("Sprint " + n + ": actuele batterij, null, 0, laden, ontladen, fout", async () => {
        const s = await boot(n);
        assert.equal(s.val("soc"), "0.0");
        assert.equal(s.val("capaciteit"), "--");
        assert.equal(s.val("batterijVermogen"), "--");
        assert.equal(s.val("batterijStatus"), "ONBEKEND");
        assert.match(s.val("tijdstipBatterij"), /28\/12\/2026/);
        for (const [power_w, status] of [[0,"INACTIEF"],[104,"LADEN"],[-105,"ONTLADEN"]]) {
            s.routes["/api/batterij/actueel"] = {...actualBattery, power_w};
            await s.run(actual);
            assert.equal(s.val("batterijStatus"), status);
            assert.equal(s.val("batterijVermogen"), String(Math.abs(power_w)));
        }
        s.routes["/api/batterij/actueel"] = new Error("Offline");
        await s.run(actual);
        assert.equal(s.val("soc"), "--");
        assert.equal(s.val("batterijStatus"), "ONBEKEND");
        assert.match(s.val("meldingActueelBatterij"), /niet/);
    });

    test("Sprint " + n + ": batterijhistoriek, nul/null, gedeeltelijke data", async () => {
        const s = await boot(n);
        s.period();
        await s.run(period);
        const chart = s.charts.find(c => c.element === s.elements[n===4 ? "batterijEnergieGrafiek" : "batterijGrafiek"]);
        assert.deepEqual(Array.from(chart.config.data.datasets[0].data), [0.124, 0, null]);
        assert.deepEqual(Array.from(chart.config.data.datasets[1].data), [0.282, 0, 0]);
        assert.match(s.val(n===4 ? "melding" : "meldingPeriodeBatterij"), /Niet alle/);
    });
}

for (const n of [5,6]) {
    test("Sprint " + n + ": grafieken onafhankelijk, dag- en actuele energievakken null-veilig", async () => {
        const s = await boot(n, {"/api/energie/actueel": {...actualEnergy, production_w: null}});
        assert.equal(s.val("productieActueel"), "--");
        assert.equal(s.val("afnameActueel"), "371");
        s.elements.datum.value = "2026-12-24";
        await s.run("laadDagGegevens");
        assert.equal(s.val("productieDag"), "3.18");
        assert.equal(s.val("afnameDag"), "--");
        s.routes["/api/energie/dag/2026-12-24"] = {httpError: 500};
        await s.run("laadDagGegevens");
        assert.equal(s.val("productieDag"), "--");
        s.period();
        s.routes["/api/energie/perdag/2026-12-11/2026-12-18"] = {httpError: 500};
        await s.run("laadPeriodeGegevens");
        assert.ok(s.charts.some(c => c.element === s.elements.batterijGrafiek));
        assert.match(s.val("meldingPeriodeEnergie"), /niet/);
    });
}

test("Sprint 6: exact één initiële fetch per actuele endpoint; alleen die worden ververst", async () => {
    const s = await boot(6);
    assert.deepEqual(s.calls, ["/api/energie/actueel", "/api/batterij/actueel"]);
    assert.equal(s.intervals.length, 1);
    assert.equal(s.intervals[0].ms, 60000);
    s.intervals[0].fn();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(s.calls, ["/api/energie/actueel", "/api/batterij/actueel",
        "/api/energie/actueel", "/api/batterij/actueel"]);
});

test("Sprint 6: lege batterijhistoriek laat energiegrafiek intact; ongeldige invoer wist beide", async () => {
    const s = await boot(6);
    s.period();
    s.routes["/api/batterij/perdag/2026-12-11/2026-12-18"] = [];
    await s.run("laadPeriodeGegevens");
    assert.equal(s.charts.length, 1);
    assert.match(s.val("meldingPeriodeBatterij"), /Geen/);
    s.elements.startDatum.value = "";
    await s.run("laadPeriodeGegevens");
    assert.ok(s.charts[0].destroyed);
});

test("Sprint 6: apiAanroepen activeert een timeout van 5 seconden", async () => {
    const timers = [];
    let cleared = false;
    const context = vm.createContext({
        API_KEY: "TEST-ONLY",
        AbortController,
        setTimeout(fn, ms) { timers.push({fn, ms}); return 1; },
        clearTimeout(id) { assert.equal(id, 1); cleared = true; },
        fetch(url, {signal}) {
            return new Promise((resolve, reject) => {
                signal.addEventListener("abort", () => reject(new Error("Aborted")));
            });
        }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../sprint-6/js/api.js"), "utf8"), context);
    const promise = vm.runInContext('apiAanroepen("http://example.invalid")', context);
    assert.equal(timers[0].ms, 5000);
    timers[0].fn();
    await assert.rejects(promise, /Aborted/);
    assert.ok(cleared);
});
