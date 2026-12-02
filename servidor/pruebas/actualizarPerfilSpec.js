const { TipoError } = require("../logica/enums/TipoError.js");
const { crearSistemaPrueba, registrarYConfirmar } = require("./ayudas.js");

describe("actualizarPerfil", function () {
    let sistema;
    let pepe = { email: "pepe@test.com", rol: "usuario" };

    beforeEach(function (done) {
        sistema = crearSistemaPrueba();
        registrarYConfirmar(sistema, { email: "pepe@test.com", nick: "pepe", password: "clave1234" }, function () {
            done();
        });
    });

    it("permite cambiar el nick y el email", function (done) {
        sistema.actualizarPerfil(pepe, { nick: "pepeNuevo", email: "pepe2@test.com" }, function (res) {
            expect(res.error).toBeUndefined();
            expect(res.nick).toEqual("pepeNuevo");
            expect(res.email).toEqual("pepe2@test.com");
            done();
        });
    });

    it("al cambiar el email conserva pendientes, valoraciones, reacciones y Match", function (done) {
        sistema.iniciarSesion("pepe@test.com", "clave1234", function (usuario) {
            sistema.anadirPendiente(usuario, "whiplash", function () {
                sistema.valorarPelicula(usuario, { peliculaId: "parasitos", puntuacion: 5, texto: "Una obra redonda" }, function () {
                    sistema.crearSesionMatch(usuario, { medio: "pelicula", tipo: "cine" }, function (sala) {
                        expect(sala.codigo).toBeDefined();
                        sistema._cadPrueba.historialMatch.push({
                            id: "hist-1",
                            anfitrionEmail: "pepe@test.com",
                            invitadoEmail: "otro@test.com",
                            resultado: "coincide"
                        });
                        sistema.actualizarPerfil(usuario, { nick: "pepe", email: "pepe2@test.com" }, function (perfil) {
                            expect(perfil.error).toBeUndefined();
                            expect(perfil.email).toEqual("pepe2@test.com");
                            let nuevo = { email: "pepe2@test.com", nick: "pepe", rol: "usuario" };
                            sistema.listarPendientes(nuevo, function (lista) {
                                expect(lista.pendientes.length).toEqual(1);
                                expect(lista.pendientes[0].id).toEqual("whiplash");
                                sistema.obtenerPelicula(nuevo, "parasitos", function (ficha) {
                                    expect(ficha.yaValorada).toEqual(true);
                                    expect(ficha.comentarios[0].esMio).toEqual(true);
                                    let comentarioId = ficha.comentarios[0].id;
                                    sistema.reaccionarComentario(nuevo, { comentarioId: comentarioId, tipo: "like" }, function (reaccion) {
                                        expect(reaccion.error).toBeUndefined();
                                        expect(reaccion.miReaccion).toEqual("like");
                                        sistema.obtenerSesionMatch(nuevo, sala.codigo, function (partida) {
                                            expect(partida.error).toBeUndefined();
                                            expect(partida.codigo).toEqual(sala.codigo);
                                            expect(sistema._cadPrueba.historialMatch[0].anfitrionEmail).toEqual("pepe2@test.com");
                                            expect(sistema._cadPrueba.historialMatch[0].invitadoEmail).toEqual("otro@test.com");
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

    it("migra las claves de elecciones y reinicios al cambiar el email durante un Match", function (done) {
        registrarYConfirmar(sistema, { email: "luis@test.com", nick: "luis", password: "clave1234" }, function () {
            sistema.iniciarSesion("pepe@test.com", "clave1234", function (pepeSesion) {
                sistema.iniciarSesion("luis@test.com", "clave1234", function (luis) {
                    sistema.crearSesionMatch(pepeSesion, { medio: "pelicula", tipo: "cine" }, function (sala) {
                        sistema.unirseSesionMatch(luis, sala.codigo, function (vista) {
                            sistema.elegirMatch(pepeSesion, sala.codigo, vista.opciones[0].id, function () {
                                sistema.actualizarPerfil(pepeSesion, { nick: "pepe", email: "pepe2@test.com" }, function (perfil) {
                                    expect(perfil.error).toBeUndefined();
                                    let sesion = sistema._cadPrueba.sesionesMatch.find(function (partida) {
                                        return partida.codigo === sala.codigo;
                                    });
                                    expect(sesion.anfitrionEmail).toEqual("pepe2@test.com");
                                    expect(sesion.elecciones["pepe2@test.com"]).toEqual(vista.opciones[0].id);
                                    expect(sesion.elecciones["pepe@test.com"]).toBeUndefined();
                                    sistema.elegirMatch(luis, sala.codigo, vista.opciones[1].id, function (despues) {
                                        expect(despues.error).toBeUndefined();
                                        expect(despues.estado === "eligiendo" || despues.estado === "agotada" || despues.estado === "coincide").toEqual(true);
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

    it("si falla tras migrar datos relacionados no deja el email a medias", function (done) {
        sistema.iniciarSesion("pepe@test.com", "clave1234", function (usuario) {
            sistema.anadirPendiente(usuario, "whiplash", function () {
                sistema.valorarPelicula(usuario, { peliculaId: "parasitos", puntuacion: 4, texto: "Buena" }, function () {
                    sistema.crearSesionMatch(usuario, { medio: "pelicula", tipo: "cine" }, function (sala) {
                        sistema._cadPrueba.historialMatch.push({
                            id: "hist-fallo",
                            anfitrionEmail: "pepe@test.com",
                            invitadoEmail: "otro@test.com"
                        });
                        sistema._cadPrueba._falloTrasMigrarEmail = function () {
                            throw new Error("fallo simulado tras migrar email");
                        };
                        sistema.actualizarPerfil(usuario, { nick: "pepe", email: "pepe2@test.com" }, function (perfil) {
                            expect(perfil.error).toBeDefined();
                            delete sistema._cadPrueba._falloTrasMigrarEmail;
                            expect(sistema._cadPrueba.usuarios["pepe@test.com"]).toBeDefined();
                            expect(sistema._cadPrueba.usuarios["pepe2@test.com"]).toBeUndefined();
                            expect(sistema._cadPrueba.pendientes.some(function (marca) {
                                return marca.email === "pepe@test.com" && marca.peliculaId === "whiplash";
                            })).toEqual(true);
                            expect(sistema._cadPrueba.pendientes.some(function (marca) {
                                return marca.email === "pepe2@test.com";
                            })).toEqual(false);
                            expect(sistema._cadPrueba.valoraciones.some(function (valoracion) {
                                return valoracion.email === "pepe@test.com" && valoracion.peliculaId === "parasitos";
                            })).toEqual(true);
                            expect(sistema._cadPrueba.sesionesMatch[0].anfitrionEmail).toEqual("pepe@test.com");
                            expect(sistema._cadPrueba.historialMatch[0].anfitrionEmail).toEqual("pepe@test.com");
                            sistema.listarPendientes(usuario, function (lista) {
                                expect(lista.pendientes.length).toEqual(1);
                                sistema.obtenerSesionMatch(usuario, sala.codigo, function (partida) {
                                    expect(partida.error).toBeUndefined();
                                    done();
                                });
                            });
                        });
                    });
                });
            });
        });
    });

    it("permite cambiar la contraseña", function (done) {
        sistema.actualizarPerfil(pepe, {
            nick: "pepe",
            email: "pepe@test.com",
            passwordActual: "clave1234",
            passwordNueva: "nuevaClave9",
            confirmarPassword: "nuevaClave9"
        }, function (res) {
            expect(res.error).toBeUndefined();
            sistema.iniciarSesion("pepe@test.com", "nuevaClave9", function (login) {
                expect(login.error).toBeUndefined();
                done();
            });
        });
    });

    it("rechaza un nick vacío", function (done) {
        sistema.actualizarPerfil(pepe, { nick: "   ", email: "pepe@test.com" }, function (res) {
            expect(res.tipo).toEqual(TipoError.VALIDACION);
            done();
        });
    });

    it("rechaza si la contraseña actual no es correcta", function (done) {
        sistema.actualizarPerfil(pepe, {
            nick: "pepe",
            email: "pepe@test.com",
            passwordActual: "malaclave",
            passwordNueva: "nuevaClave9",
            confirmarPassword: "nuevaClave9"
        }, function (res) {
            expect(res.tipo).toEqual(TipoError.CREDENCIALES);
            done();
        });
    });
});
