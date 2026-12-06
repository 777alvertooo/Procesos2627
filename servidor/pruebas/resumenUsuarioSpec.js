const { TipoError } = require("../logica/enums/TipoError.js");
const { crearSistemaPrueba, registrarYConfirmar } = require("./ayudas.js");

describe("obtenerResumen", function () {
    let sistema;

    beforeEach(function () {
        let turno = 0;
        sistema = crearSistemaPrueba({
            azar: function () { return 0; },
            generarCodigo: function () {
                turno = turno + 1;
                return "PART" + turno;
            }
        });
    });

    it("exige sesión", function (done) {
        sistema.obtenerResumen(undefined, function (res) {
            expect(res.tipo).toEqual(TipoError.CREDENCIALES);
            done();
        });
    });

    it("devuelve un resumen vacío si el usuario aún no ha interactuado", function (done) {
        entrar(sistema, "ana@test.com", "ana", function (ana) {
            sistema.obtenerResumen(ana, function (res) {
                expect(res.error).toBeUndefined();
                expect(res.generoFavorito).toEqual(null);
                expect(res.notaMedia).toEqual(null);
                expect(res.mejorValorada).toEqual(null);
                expect(res.peorValorada).toEqual(null);
                expect(res.pendientes).toEqual({ total: 0, plataformaFavorita: null });
                expect(res.match.partidas).toEqual(0);
                expect(res.comunidad).toEqual({ comentarios: 0, meGustaRecibidos: 0 });
                done();
            });
        });
    });

    it("calcula género, notas, extremos, pendientes, match y comunidad", function (done) {
        entrar(sistema, "ana@test.com", "ana", function (ana) {
            entrar(sistema, "luis@test.com", "luis", function (luis) {
                sistema.anadirPendiente(ana, "whiplash", function () {
                    sistema.anadirPendiente(ana, "el-irlandes", function () {
                        sistema.valorarPelicula(ana, { peliculaId: "parasitos", puntuacion: 5, texto: "Obra maestra" }, function () {
                            sistema.valorarPelicula(ana, { peliculaId: "interstellar", puntuacion: 3, texto: "Correcta" }, function () {
                                sistema.valorarPelicula(luis, { peliculaId: "whiplash", puntuacion: 2, texto: "No me acaba" }, function () {
                                    sistema.valorarPelicula(luis, { peliculaId: "parasitos", puntuacion: 4, texto: "También me gusta" }, function () {
                                    sistema.obtenerPelicula(luis, "parasitos", function (ficha) {
                                        let comentarioId = ficha.comentarios.find(function (c) { return c.nick === "ana"; }).id;
                                        sistema.reaccionarComentario(luis, { comentarioId: comentarioId, tipo: "like" }, function () {
                                            sistema.crearSesionMatch(ana, { medio: "pelicula", tipo: "plataforma", plataforma: "Filmin" }, function (sala) {
                                                sistema.unirseSesionMatch(luis, sala.codigo, function (vista) {
                                                    let elegida = vista.opciones[0].id;
                                                    sistema.elegirMatch(ana, sala.codigo, elegida, function () {
                                                        sistema.elegirMatch(luis, sala.codigo, elegida, function () {
                                                            sistema.obtenerResumen(ana, function (res) {
                                                                expect(res.notaMedia).toEqual(4);
                                                                expect(res.mediaGlobal).toBeGreaterThan(0);
                                                                expect(res.estiloNota).toEqual("generoso");
                                                                expect(res.mejorValorada.puntuacion).toEqual(5);
                                                                expect(res.mejorValorada.id).toEqual("parasitos");
                                                                expect(res.peorValorada.puntuacion).toEqual(3);
                                                                expect(res.peorValorada.id).toEqual("interstellar");
                                                                expect(res.pendientes.total).toEqual(2);
                                                                expect(res.pendientes.plataformaFavorita).toEqual("Netflix");
                                                                expect(res.generoFavorito).toBeDefined();
                                                                expect(res.match.partidas).toEqual(1);
                                                                expect(res.match.porcentajeMatch).toEqual(100);
                                                                expect(res.match.companeroHabitual).toEqual("luis");
                                                                expect(res.match.peliculaMasCoincidencias.id).toEqual(elegida);
                                                                expect(res.comunidad.comentarios).toEqual(2);
                                                                expect(res.comunidad.meGustaRecibidos).toEqual(1);
                                                                done();
                                                            });
                                                        });
                                                    });
                                                });
                                            });
                                        });
                                    });
                                    });
                                });
                            });
                        });
                    });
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
