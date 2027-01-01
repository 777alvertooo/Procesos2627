const { TipoError } = require("../logica/enums/TipoError.js");
const { crearSistemaPrueba, registrarYConfirmar } = require("./ayudas.js");

describe("recomendaciones personales", function () {
    let sistema;

    beforeEach(function () {
        sistema = crearSistemaPrueba();
    });

    it("exige sesión", function (done) {
        sistema.recomendarTitulos(undefined, function (res) {
            expect(res.tipo).toEqual(TipoError.CREDENCIALES);
            done();
        });
    });

    it("sin notas altas recomienda títulos con mejor media y no marca personalizado", function (done) {
        entrar(sistema, "ana@test.com", "ana", function (ana) {
            sistema.recomendarTitulos(ana, function (res) {
                expect(res.error).toBeUndefined();
                expect(res.personalizado).toEqual(false);
                expect(res.titulos.length).toEqual(5);
                done();
            });
        });
    });

    it("no recomienda un título que el usuario ya ha puntuado", function (done) {
        entrar(sistema, "ana@test.com", "ana", function (ana) {
            sistema.valorarPelicula(ana, { peliculaId: "oppenheimer", puntuacion: 5, texto: "Obra maestra" }, function () {
                sistema.recomendarTitulos(ana, function (res) {
                    let ids = res.titulos.map(function (titulo) { return titulo.id; });
                    expect(res.personalizado).toEqual(true);
                    expect(ids.indexOf("oppenheimer")).toEqual(-1);
                    expect(res.titulos.length).toEqual(5);
                    done();
                });
            });
        });
    });

    it("prioriza el mismo género y la misma plataforma que las notas altas", function (done) {
        entrar(sistema, "ana@test.com", "ana", function (ana) {
            sistema.valorarPelicula(ana, { peliculaId: "oppenheimer", puntuacion: 5, texto: "Drama histórico" }, function () {
                sistema.recomendarTitulos(ana, function (res) {
                    expect(res.personalizado).toEqual(true);
                    let primero = res.titulos[0];
                    let comparteGenero = (primero.generos || []).some(function (genero) {
                        return genero === "Drama" || genero === "Histórico";
                    });
                    let mismaPlataforma = primero.dondeVer === "En cines";
                    expect(comparteGenero || mismaPlataforma).toEqual(true);
                    done();
                });
            });
        });
    });
});

function entrar(sistema, email, nick, callback) {
    registrarYConfirmar(sistema, { email: email, nick: nick, password: "clave1234" }, function (res) {
        if (res.error) return callback(res);
        sistema.iniciarSesion(email, "clave1234", callback);
    });
}
