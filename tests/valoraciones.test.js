const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { MongoClient } = require("mongodb");
const { CAD } = require("../servidor/datos/cad.js");
const { CADMemoria } = require("../servidor/datos/cadMemoria.js");
const { ValorarPelicula } = require("../servidor/logica/usecases/ValorarPelicula.js");
const { ObtenerPelicula } = require("../servidor/logica/usecases/ObtenerPelicula.js");
const { ListarPeliculas } = require("../servidor/logica/usecases/ListarPeliculas.js");
const { TopSemanal } = require("../servidor/logica/usecases/TopSemanal.js");

const ana = { email: "ana@test.com", nick: "ana" };
const ahora = new Date("2026-12-08T12:00:00.000Z");
const uri = process.env.MONGO_TEST_URI;
if (uri && !/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\/?$/.test(uri)) {
    throw new Error("MONGO_TEST_URI debe apuntar a un MongoDB local sin credenciales ni base de datos");
}

function ejecutar(caso, ...args) {
    return new Promise(function (resolve, reject) {
        caso.ejecutar(...args, function (res) {
            if (res.error) return reject(new Error(res.error));
            resolve(res);
        });
    });
}

function llamar(cad, metodo, ...args) {
    return new Promise(function (resolve, reject) {
        cad[metodo](...args, function (err, res) { err ? reject(err) : resolve(res); });
    });
}

function datos(puntuacion, texto) {
    return { peliculaId: "parasitos", puntuacion: puntuacion, texto: texto || "Opinión actual" };
}

function historico() {
    return [
        { id: "v1", peliculaId: "parasitos", email: ana.email, nick: "ana", puntuacion: 5, texto: "Opinión anterior", fecha: "2026-12-05T10:00:00.000Z" },
        { id: "v2", peliculaId: "parasitos", email: ana.email, nick: "ana", puntuacion: 1, texto: "Opinión reciente", fecha: "2026-12-06T10:00:00.000Z" },
        { id: "v3", peliculaId: "parasitos", email: "luis@test.com", nick: "luis", puntuacion: 5, texto: "Otra opinión", fecha: "2026-12-06T11:00:00.000Z" },
        { id: "v4", peliculaId: "oppenheimer", email: ana.email, nick: "ana", puntuacion: 3, texto: "Bien", fecha: "2026-12-06T12:00:00.000Z" },
        { id: "v5", peliculaId: "oppenheimer", email: "luis@test.com", nick: "luis", puntuacion: 4, texto: "Muy bien", fecha: "2026-12-06T13:00:00.000Z" }
    ];
}

async function preparar(t, motor, antiguas) {
    if (motor === "memoria") {
        const cad = new CADMemoria();
        if (antiguas) {
            cad.valoraciones = historico();
            cad.respuestas = [{ id: "r1", valoracionId: "v1", email: "luis@test.com", nick: "luis", texto: "Respuesta previa", fecha: "2026-12-05T11:00:00.000Z" }];
            cad.reacciones = [{ comentarioId: "v1", email: "luis@test.com", tipo: "like" }, { comentarioId: "r1", email: ana.email, tipo: "like" }];
        }
        return { cad: cad };
    }
    const nombre = "pr49_test_" + randomUUID().replace(/-/g, "");
    const cliente = new MongoClient(uri);
    await cliente.connect();
    const db = cliente.db(nombre);
    const cad = new CAD();
    t.after(async function () {
        await cad.cerrar();
        await db.dropDatabase();
        await cliente.close();
    });
    if (antiguas) {
        await db.collection("valoraciones").insertMany(historico());
        await db.collection("valoraciones").createIndex({ email: 1, peliculaId: 1 });
        await db.collection("respuestas").insertOne({ id: "r1", valoracionId: "v1", email: "luis@test.com", nick: "luis", texto: "Respuesta previa", fecha: "2026-12-05T11:00:00.000Z" });
        await db.collection("reacciones").insertMany([{ comentarioId: "v1", email: "luis@test.com", tipo: "like" }, { comentarioId: "r1", email: ana.email, tipo: "like" }]);
    }
    await llamar(cad, "conectar", uri, nombre);
    return { cad: cad, db: db, nombre: nombre };
}

for (const motor of ["memoria", "mongo"]) {
    const opciones = { skip: motor === "mongo" && !uri };

    test(motor + ": crear y editar conserva el id y una sola valoración", opciones, async function (t) {
        const { cad } = await preparar(t, motor, false);
        const caso = new ValorarPelicula(cad);
        assert.equal((await ejecutar(caso, ana, datos(5))).actualizada, false);
        const inicial = await llamar(cad, "buscarValoracion", ana.email, "parasitos");
        assert.equal((await ejecutar(caso, ana, datos(2, "He cambiado de opinión"))).actualizada, true);
        const actual = await llamar(cad, "buscarValoracion", ana.email, "parasitos");
        assert.equal(actual.id, inicial.id);
        assert.equal(actual.puntuacion, 2);
        assert.equal(actual.texto, "He cambiado de opinión");
        assert.equal((await llamar(cad, "listarValoraciones", "parasitos")).length, 1);
    });

    test(motor + ": catálogo, ficha y orden semanal cuentan la última nota por usuario", opciones, async function (t) {
        const { cad } = await preparar(t, motor, true);
        const catalogo = await ejecutar(new ListarPeliculas(cad), ana);
        const ficha = await ejecutar(new ObtenerPelicula(cad), ana, "parasitos");
        const pelicula = catalogo.peliculas.find(function (p) { return p.id === "parasitos"; });
        assert.equal(ficha.media, 3);
        assert.equal(pelicula.valoracionMedia, ficha.media);
        assert.equal(pelicula.numValoraciones, 2);
        const filtradas = await ejecutar(new ListarPeliculas(cad), ana, { valoracionMinima: 4 });
        assert.equal(filtradas.peliculas.some(function (p) { return p.id === "parasitos"; }), false);
        const top = await ejecutar(new TopSemanal(cad, { ahora: function () { return ahora; } }), ana);
        assert.equal(top.peliculas[0].id, "oppenheimer");
        assert.equal(top.peliculas[1].id, "parasitos");
    });

    test(motor + ": editar duplicados conserva comentarios, respuestas y reacciones", opciones, async function (t) {
        const { cad } = await preparar(t, motor, true);
        await ejecutar(new ValorarPelicula(cad), ana, datos(4));
        const ficha = await ejecutar(new ObtenerPelicula(cad), ana, "parasitos");
        const comentario = ficha.comentarios.find(function (c) { return c.id === "v2"; });
        assert.ok(comentario);
        assert.equal(comentario.puntuacion, 4);
        const anterior = comentario.respuestas.find(function (r) { return r.id === "v1"; });
        assert.ok(anterior, "el texto del comentario antiguo debe seguir accesible");
        assert.equal(anterior.texto, "Opinión anterior");
        assert.equal(anterior.likes, 1);
        const respuesta = comentario.respuestas.find(function (r) { return r.id === "r1"; });
        assert.ok(respuesta, "la respuesta previa debe seguir accesible");
        assert.equal(respuesta.likes, 1);
        assert.equal(respuesta.miReaccion, "like");
        assert.equal((await llamar(cad, "buscarRespuestaPorId", "r1")).valoracionId, "v2");
        assert.equal((await llamar(cad, "listarValoraciones", "parasitos")).length, 2);
    });
}

test("mongo: dos lecturas iniciales simultáneas no permiten dos votos", { skip: !uri }, async function (t) {
    const { cad, db, nombre } = await preparar(t, "mongo", false);
    const otro = new CAD();
    t.after(async function () { await otro.cerrar(); });
    await llamar(otro, "conectar", uri, nombre);
    // Fuerza la intercalación del flujo original. Si la solución ya no hace
    // esta lectura previa, no espera ninguna barrera y termina normalmente.
    const pendientes = [];
    for (const adaptador of [cad, otro]) {
        const buscar = adaptador.buscarValoracion.bind(adaptador);
        adaptador.buscarValoracion = function (email, id, callback) {
            buscar(email, id, function (err, valoracion) {
                pendientes.push(function () { callback(err, valoracion); });
                if (pendientes.length === 2) pendientes.forEach(function (continuar) { continuar(); });
            });
        };
    }
    const resultados = await Promise.all([
        ejecutar(new ValorarPelicula(cad), ana, datos(1)),
        ejecutar(new ValorarPelicula(otro), ana, datos(5))
    ]);
    assert.equal(await db.collection("valoraciones").countDocuments({ email: ana.email, peliculaId: "parasitos" }), 1);
    assert.equal(resultados.filter(function (r) { return !r.actualizada; }).length, 1);
    const guardada = await db.collection("valoraciones").findOne({ email: ana.email, peliculaId: "parasitos" });
    assert.ok(guardada.puntuacion === 1 || guardada.puntuacion === 5);
});

test("mongo: el índice rechaza inserciones duplicadas incluso fuera del caso de uso", { skip: !uri }, async function (t) {
    const { cad, db } = await preparar(t, "mongo", true);
    const indices = await db.collection("valoraciones").indexes();
    assert.ok(indices.some(function (i) { return i.unique && i.key.email === 1 && i.key.peliculaId === 1; }));
    await assert.rejects(db.collection("valoraciones").insertOne({ id: "duplicada", email: ana.email, peliculaId: "parasitos", puntuacion: 5 }), { code: 11000 });
    // La migración debe poder repetirse sin duplicar los comentarios guardados.
    await cad.cerrar();
    await llamar(cad, "conectar", uri, db.databaseName);
    assert.equal(await db.collection("respuestas").countDocuments({ id: "v1" }), 1);
    assert.equal(await db.collection("reacciones").countDocuments({}), 2);
});

for (const motor of ["memoria", "mongo"]) {
    test(motor + ": veinte envíos mantienen un voto y sus campos completos", { skip: motor === "mongo" && !uri }, async function (t) {
        const { cad } = await preparar(t, motor, false);
        const caso = new ValorarPelicula(cad);
        const resultados = await Promise.all(Array.from({ length: 20 }, function (_, i) {
            return ejecutar(caso, ana, datos(i % 5 + 1, "Envío " + i));
        }));
        assert.equal(resultados.filter(function (r) { return !r.actualizada; }).length, 1);
        const lista = await llamar(cad, "listarValoraciones", "parasitos");
        assert.equal(lista.length, 1);
        const numero = Number(lista[0].texto.split(" ")[1]);
        assert.equal(lista[0].puntuacion, numero % 5 + 1);
        // Distintos usuarios y títulos no deben compartir la valoración.
        await ejecutar(caso, { email: "luis@test.com", nick: "luis" }, datos(3));
        await ejecutar(caso, ana, { peliculaId: "oppenheimer", puntuacion: 4, texto: "Otro título" });
        assert.equal((await llamar(cad, "listarValoraciones", "parasitos")).length, 2);
        assert.equal((await llamar(cad, "listarValoraciones", "oppenheimer")).length, 1);
    });
}

test("mongo: una migración interrumpida conserva datos y puede reanudarse", { skip: !uri }, async function (t) {
    const { normalizarValoracionesMongo } = require("../servidor/datos/normalizarValoraciones.js");
    const cliente = new MongoClient(uri);
    await cliente.connect();
    const db = cliente.db("pr49_test_" + randomUUID().replace(/-/g, ""));
    t.after(async function () { await db.dropDatabase(); await cliente.close(); });
    const cad = { valoraciones: db.collection("valoraciones"), respuestas: db.collection("respuestas") };
    await cad.valoraciones.insertMany(historico());
    await cad.respuestas.insertOne({ id: "r1", valoracionId: "v1", texto: "Respuesta previa" });
    const actualizar = cad.respuestas.updateMany.bind(cad.respuestas);
    cad.respuestas.updateMany = async function () { throw new Error("Interrupción simulada al migrar enlaces"); };
    await assert.rejects(normalizarValoracionesMongo(cad), /Interrupción simulada/);
    assert.equal(await cad.valoraciones.countDocuments({ id: "v1" }), 1);
    assert.equal(await cad.respuestas.countDocuments({ id: "v1" }), 1);
    cad.respuestas.updateMany = actualizar;
    await normalizarValoracionesMongo(cad);
    await normalizarValoracionesMongo(cad);
    assert.equal(await cad.valoraciones.countDocuments({ id: "v1" }), 0);
    assert.equal(await cad.respuestas.countDocuments({ id: "v1" }), 1);
    assert.equal((await cad.respuestas.findOne({ id: "v1" })).puntuacion, 5);
    assert.equal((await cad.respuestas.findOne({ id: "r1" })).valoracionId, "v2");
});

test("mongo: respeta un índice único previo con el nombre antiguo", { skip: !uri }, async function (t) {
    const cliente = new MongoClient(uri);
    await cliente.connect();
    const nombre = "pr49_test_" + randomUUID().replace(/-/g, "");
    const db = cliente.db(nombre);
    const cad = new CAD();
    t.after(async function () { await cad.cerrar(); await db.dropDatabase(); await cliente.close(); });
    await db.collection("valoraciones").createIndex({ email: 1, peliculaId: 1 }, { unique: true });
    await llamar(cad, "conectar", uri, nombre);
    const indice = (await db.collection("valoraciones").indexes()).find(function (i) { return i.name === "email_1_peliculaId_1"; });
    assert.equal(indice.unique, true);
});
