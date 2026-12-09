require("dotenv").config({ quiet: true });
const { CAD } = require("../datos/cad.js");

describe("migración de email en MongoDB", function () {
    let cad;
    // Flag explícita: evita alargar la suite cuando no se quiere pegar a Atlas.
    let disponible = process.env.RUN_MONGO_TESTS === "1" && !!process.env.MONGO_URI;
    let BD = "procesos2627_test_migrar_email";

    beforeEach(function (done) {
        if (!disponible) return done();
        cad = new CAD();
        cad.conectar(process.env.MONGO_URI, BD, function (err) {
            if (err) return done(err);
            Promise.all([
                cad.usuarios.deleteMany({}),
                cad.sesionesMatch.deleteMany({}),
                cad.pendientes.deleteMany({}),
                cad.valoraciones.deleteMany({}),
                cad.respuestas.deleteMany({}),
                cad.reacciones.deleteMany({}),
                cad.historialMatch ? cad.historialMatch.deleteMany({}) : Promise.resolve()
            ]).then(function () { done(); }).catch(done);
        });
    }, 60000);

    afterEach(function (done) {
        if (!disponible || !cad || !cad.cliente) return done();
        cad.cliente.close().then(function () { done(); }).catch(done);
    }, 60000);

    it("migra elecciones y reinicios aunque el email tenga puntos y no sea anfitrión/invitado", function (done) {
        if (!disponible) {
            console.log("SKIP migración Mongo: define RUN_MONGO_TESTS=1 y MONGO_URI");
            return done();
        }
        cad.usuarios.insertOne({ email: "pepe@test.com", nick: "pepe", password: "x" })
            .then(function () {
                return cad.sesionesMatch.insertOne({
                    codigo: "MAIL01",
                    anfitrionEmail: "otra@test.com",
                    invitadoEmail: "ana@test.com",
                    estado: "eligiendo",
                    elecciones: { "pepe@test.com": "peli2" },
                    reinicios: { "pepe@test.com": true }
                });
            })
            .then(function () {
                return new Promise(function (resolve, reject) {
                    cad.actualizarUsuario(
                        { email: "pepe2@test.com", nick: "pepe", password: "x" },
                        function (err) { if (err) reject(err); else resolve(); },
                        "pepe@test.com"
                    );
                });
            })
            .then(function () {
                return cad.sesionesMatch.findOne({ codigo: "MAIL01" }, { projection: { _id: 0 } });
            })
            .then(function (sesion) {
                expect(sesion.elecciones["pepe2@test.com"]).toEqual("peli2");
                expect(sesion.elecciones["pepe@test.com"]).toBeUndefined();
                expect(sesion.reinicios["pepe2@test.com"]).toEqual(true);
                expect(sesion.reinicios["pepe@test.com"]).toBeUndefined();
                expect(sesion.anfitrionEmail).toEqual("otra@test.com");
                expect(sesion.invitadoEmail).toEqual("ana@test.com");
                done();
            })
            .catch(done);
    }, 60000);
});
