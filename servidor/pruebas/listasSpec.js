const { TipoError } = require("../logica/enums/TipoError.js");
const { crearSistemaPrueba, registrarYConfirmar } = require("./ayudas.js");

describe("listas propias", function () {
    let sistema;

    beforeEach(function () {
        sistema = crearSistemaPrueba();
    });

    it("exige sesión", function (done) {
        sistema.listarListas(undefined, function (res) {
            expect(res.tipo).toEqual(TipoError.CREDENCIALES);
            done();
        });
    });

    it("crea una lista con nombre y no admite el mismo nombre", function (done) {
        entrar(sistema, "ana@test.com", "ana", function (ana) {
            sistema.crearLista(ana, "  Para el finde  ", function (creada) {
                expect(creada.error).toBeUndefined();
                expect(creada.lista.nombre).toEqual("Para el finde");
                sistema.crearLista(ana, "para el finde", function (repetida) {
                    expect(repetida.tipo).toEqual(TipoError.CONFLICTO);
                    sistema.listarListas(ana, function (listado) {
                        expect(listado.listas.length).toEqual(1);
                        expect(listado.listas[0].nombre).toEqual("Para el finde");
                        done();
                    });
                });
            });
        });
    });

    it("añade y quita títulos, también si ya están puntuados", function (done) {
        entrar(sistema, "ana@test.com", "ana", function (ana) {
            sistema.crearLista(ana, "Terror", function (creada) {
                let listaId = creada.lista.id;
                sistema.valorarPelicula(ana, { peliculaId: "hereditary", puntuacion: 5, texto: "Muy tensa" }, function () {
                    sistema.anadirALista(ana, { listaId: listaId, peliculaId: "hereditary" }, function (alta) {
                        expect(alta.enLista).toEqual(true);
                        sistema.anadirALista(ana, { listaId: listaId, peliculaId: "hereditary" }, function () {
                            sistema.obtenerLista(ana, listaId, function (detalle) {
                                expect(detalle.lista.titulos.length).toEqual(1);
                                expect(detalle.lista.titulos[0].id).toEqual("hereditary");
                                sistema.quitarDeLista(ana, listaId, "hereditary", function (baja) {
                                    expect(baja.enLista).toEqual(false);
                                    sistema.obtenerLista(ana, listaId, function (vacia) {
                                        expect(vacia.lista.titulos).toEqual([]);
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

    it("no deja ver ni cambiar la lista de otra persona", function (done) {
        entrar(sistema, "ana@test.com", "ana", function (ana) {
            entrar(sistema, "luis@test.com", "luis", function (luis) {
                sistema.crearLista(ana, "Con mi hermana", function (creada) {
                    sistema.obtenerLista(luis, creada.lista.id, function (ajena) {
                        expect(ajena.tipo).toEqual(TipoError.NO_ENCONTRADO);
                        sistema.anadirALista(luis, { listaId: creada.lista.id, peliculaId: "dune" }, function (sinPermiso) {
                            expect(sinPermiso.tipo).toEqual(TipoError.NO_ENCONTRADO);
                            sistema.eliminarLista(luis, creada.lista.id, function (noBorra) {
                                expect(noBorra.tipo).toEqual(TipoError.NO_ENCONTRADO);
                                done();
                            });
                        });
                    });
                });
            });
        });
    });

    it("al borrar un título lo saca de las listas", function (done) {
        sistema = crearSistemaPrueba({ emailsAdmin: ["admin@test.com"] });
        entrar(sistema, "admin@test.com", "admin", function (admin) {
            entrar(sistema, "ana@test.com", "ana", function (ana) {
                sistema.crearPelicula(admin, {
                    titulo: "Lista temporal",
                    sinopsis: "Una película de prueba para las listas.",
                    tipo: "plataforma",
                    cartel: "https://example.com/lista.jpg",
                    trailer: "dQw4w9WgXcQ",
                    dondeVer: "Filmin"
                }, function (creada) {
                    sistema.crearLista(ana, "Para el finde", function (lista) {
                        sistema.anadirALista(ana, { listaId: lista.lista.id, peliculaId: creada.id }, function () {
                            sistema.eliminarPelicula(admin, creada.id, function () {
                                sistema.obtenerLista(ana, lista.lista.id, function (detalle) {
                                    expect(detalle.lista.titulos).toEqual([]);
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

function entrar(sistema, email, nick, callback) {
    registrarYConfirmar(sistema, { email: email, nick: nick, password: "clave1234" }, function (res) {
        if (res.error) return callback(res);
        sistema.iniciarSesion(email, "clave1234", callback);
    });
}
