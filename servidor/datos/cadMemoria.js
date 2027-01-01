const { CATALOGO_PELICULAS } = require("./catalogoPeliculas.js");
const { CATALOGO_SERIES } = require("./catalogoSeries.js");
const { CATALOGO_PELICULAS_EXTRA, CATALOGO_SERIES_EXTRA } = require("./catalogoAmpliacion.js");
const { generosDe } = require("./generosCatalogo.js");
const { normalizarValoracionesMemoria } = require("./normalizarValoraciones.js");
const { compararValoraciones, ultimasPorUsuario } = require("../logica/servicios/Valoraciones.js");

function CADMemoria() {
    this.usuarios = {};
    this.peliculas = CATALOGO_PELICULAS.concat(CATALOGO_SERIES, CATALOGO_PELICULAS_EXTRA, CATALOGO_SERIES_EXTRA).map(function (pelicula) {
        let copia = Object.assign({}, pelicula);
        copia.cines = (pelicula.cines || []).slice();
        copia.generos = pelicula.generos ? pelicula.generos.slice() : generosDe(pelicula.id);
        if (pelicula.temporadas) {
            copia.temporadas = pelicula.temporadas.map(function (temporada) {
                return { numero: temporada.numero, capitulos: temporada.capitulos };
            });
        }
        return copia;
    });
    this.pendientes = [];
    this.listas = [];
    this.valoraciones = [];
    this.respuestas = [];
    this.reacciones = [];
    this.sesionesMatch = [];
    this.historialMatch = [];

    this.conectar = function (uri, nombreBD, callback) {
        normalizarValoracionesMemoria(this);
        callback();
    };

    this.buscarUsuario = function (criterio, callback) {
        let usuarios = this.usuarios;
        let encontrado = Object.keys(usuarios).map(function (email) { return usuarios[email]; })
            .find(function (usuario) {
                return Object.keys(criterio).every(function (clave) { return usuario[clave] === criterio[clave]; });
            });
        callback(undefined, encontrado ? Object.assign({}, encontrado) : undefined);
    };

    this.insertarUsuario = function (usuario, callback) {
        if (this.usuarios[usuario.email]) {
            return callback(new Error("Email duplicado: " + usuario.email));
        }
        this.usuarios[usuario.email] = Object.assign({}, usuario);
        callback();
    };

    this.actualizarUsuario = function (usuario, callback, emailAnterior) {
        let claveAnterior = emailAnterior || usuario.email;
        if (claveAnterior === usuario.email) {
            this.usuarios[usuario.email] = Object.assign({}, usuario);
            return callback();
        }
        let cad = this;
        try {
            migrarEmailRelacionado(cad, claveAnterior, usuario.email);
            if (typeof cad._falloTrasMigrarEmail === "function") {
                cad._falloTrasMigrarEmail();
            }
            delete cad.usuarios[claveAnterior];
            cad.usuarios[usuario.email] = Object.assign({}, usuario);
            callback();
        } catch (error) {
            migrarEmailRelacionado(cad, usuario.email, claveAnterior);
            if (!cad.usuarios[claveAnterior] && cad.usuarios[usuario.email]) {
                cad.usuarios[claveAnterior] = cad.usuarios[usuario.email];
                delete cad.usuarios[usuario.email];
            }
            callback(error);
        }
    };

    this.listarUsuarios = function (callback) {
        let usuarios = this.usuarios;
        callback(undefined, Object.keys(usuarios).map(function (email) { return Object.assign({}, usuarios[email]); }));
    };

    this.listarPeliculas = function (callback) {
        let lista = this.peliculas.map(function (pelicula) { return Object.assign({}, pelicula); });
        lista.sort(function (a, b) { return a.orden - b.orden; });
        callback(undefined, lista);
    };

    this.buscarPelicula = function (id, callback) {
        let encontrada = this.peliculas.find(function (pelicula) { return pelicula.id === id; });
        callback(undefined, encontrada ? Object.assign({}, encontrada) : undefined);
    };

    this.insertarPelicula = function (pelicula, callback) {
        if (this.peliculas.some(function (existente) { return existente.id === pelicula.id; })) {
            return callback(new Error("Película duplicada"));
        }
        let copia = Object.assign({}, pelicula);
        copia.cines = (pelicula.cines || []).slice();
        copia.generos = (pelicula.generos || []).slice();
        this.peliculas.push(copia);
        callback();
    };

    this.actualizarPelicula = function (pelicula, callback) {
        let indice = -1;
        this.peliculas.forEach(function (existente, posicion) {
            if (existente.id === pelicula.id) indice = posicion;
        });
        if (indice < 0) return callback(new Error("Película ausente"));
        let copia = Object.assign({}, pelicula);
        copia.cines = (pelicula.cines || []).slice();
        copia.generos = (pelicula.generos || []).slice();
        copia.orden = this.peliculas[indice].orden;
        this.peliculas[indice] = copia;
        callback();
    };

    this.eliminarPelicula = function (id, callback) {
        let idsValoracion = this.valoraciones.filter(function (valoracion) {
            return valoracion.peliculaId === id;
        }).map(function (valoracion) { return valoracion.id; });
        let idsRespuesta = this.respuestas.filter(function (respuesta) {
            return idsValoracion.indexOf(respuesta.valoracionId) !== -1;
        }).map(function (respuesta) { return respuesta.id; });
        let idsComentario = idsValoracion.concat(idsRespuesta);
        this.peliculas = this.peliculas.filter(function (pelicula) { return pelicula.id !== id; });
        this.pendientes = this.pendientes.filter(function (marca) { return marca.peliculaId !== id; });
        this.listas.forEach(function (lista) {
            lista.peliculaIds = (lista.peliculaIds || []).filter(function (peliculaId) { return peliculaId !== id; });
        });
        this.valoraciones = this.valoraciones.filter(function (valoracion) { return valoracion.peliculaId !== id; });
        this.respuestas = this.respuestas.filter(function (respuesta) {
            return idsValoracion.indexOf(respuesta.valoracionId) === -1;
        });
        this.reacciones = this.reacciones.filter(function (reaccion) {
            return idsComentario.indexOf(reaccion.comentarioId) === -1;
        });
        callback();
    };

    this.listarPendientes = function (email, callback) {
        let lista = this.pendientes.filter(function (marca) { return marca.email === email; })
            .map(function (marca) { return Object.assign({}, marca); });
        callback(undefined, lista);
    };

    this.anadirPendiente = function (email, peliculaId, callback) {
        let ya = this.pendientes.some(function (marca) {
            return marca.email === email && marca.peliculaId === peliculaId;
        });
        if (!ya) this.pendientes.push({ email: email, peliculaId: peliculaId });
        callback();
    };

    this.quitarPendiente = function (email, peliculaId, callback) {
        let antes = this.pendientes.length;
        this.pendientes = this.pendientes.filter(function (marca) {
            return !(marca.email === email && marca.peliculaId === peliculaId);
        });
        callback(undefined, antes !== this.pendientes.length);
    };

    this.listarListas = function (email, callback) {
        let lista = this.listas.filter(function (item) { return item.email === email; })
            .map(copiarLista);
        lista.sort(function (a, b) { return String(a.nombre).localeCompare(String(b.nombre), "es"); });
        callback(undefined, lista);
    };

    this.buscarLista = function (id, callback) {
        callback(undefined, copiarLista(this.listas.find(function (lista) { return lista.id === id; })));
    };

    this.insertarLista = function (lista, callback) {
        if (this.listas.some(function (existente) { return existente.id === lista.id; })) {
            return callback(new Error("Lista duplicada"));
        }
        this.listas.push(copiarLista(lista));
        callback();
    };

    this.actualizarLista = function (lista, callback) {
        let indice = -1;
        this.listas.forEach(function (existente, posicion) {
            if (existente.id === lista.id) indice = posicion;
        });
        if (indice < 0) return callback(new Error("Lista ausente"));
        this.listas[indice] = copiarLista(lista);
        callback();
    };

    this.eliminarLista = function (id, callback) {
        this.listas = this.listas.filter(function (lista) { return lista.id !== id; });
        callback();
    };

    this.buscarValoracion = function (email, peliculaId, callback) {
        normalizarValoracionesMemoria(this);
        let propias = this.valoraciones.filter(function (valoracion) {
            return valoracion.email === email && valoracion.peliculaId === peliculaId;
        });
        propias.sort(compararValoraciones);
        callback(undefined, copiar(propias[0]));
    };

    this.buscarValoracionPorId = function (id, callback) {
        callback(undefined, copiar(this.valoraciones.find(function (valoracion) { return valoracion.id === id; })));
    };

    this.insertarValoracion = function (valoracion, callback) {
        if (this.valoraciones.some(function (v) { return v.email === valoracion.email && v.peliculaId === valoracion.peliculaId; })) {
            return callback(Object.assign(new Error("Valoración duplicada"), { code: 11000 }));
        }
        this.valoraciones.push(Object.assign({}, valoracion));
        callback();
    };

    this.guardarValoracion = function (valoracion, callback) {
        normalizarValoracionesMemoria(this);
        let principal = this.valoraciones.find(function (v) {
            return v.email === valoracion.email && v.peliculaId === valoracion.peliculaId;
        });
        if (principal) {
            Object.assign(principal, { puntuacion: valoracion.puntuacion, texto: valoracion.texto, fecha: valoracion.fecha, nick: valoracion.nick });
        } else {
            this.valoraciones.push(Object.assign({}, valoracion));
        }
        callback(undefined, { actualizada: !!principal });
    };

    this.listarValoraciones = function (peliculaId, callback) {
        normalizarValoracionesMemoria(this);
        callback(undefined, this.valoraciones.filter(function (valoracion) {
            return valoracion.peliculaId === peliculaId;
        }).map(function (valoracion) { return Object.assign({}, valoracion); }));
    };

    this.mediasValoracion = function (callback) {
        let acumulado = {};
        ultimasPorUsuario(this.valoraciones).forEach(function (valoracion) {
            let puntos = Number(valoracion.puntuacion);
            if (!valoracion.peliculaId || !puntos) return;
            if (!acumulado[valoracion.peliculaId]) acumulado[valoracion.peliculaId] = { suma: 0, cuenta: 0 };
            acumulado[valoracion.peliculaId].suma = acumulado[valoracion.peliculaId].suma + puntos;
            acumulado[valoracion.peliculaId].cuenta = acumulado[valoracion.peliculaId].cuenta + 1;
        });
        callback(undefined, Object.keys(acumulado).map(function (id) {
            return { peliculaId: id, suma: acumulado[id].suma, cuenta: acumulado[id].cuenta };
        }));
    };

    this.listarValoracionesDesde = function (desdeIso, callback) {
        callback(undefined, this.valoraciones.filter(function (valoracion) {
            return valoracion.fecha && valoracion.fecha >= desdeIso;
        }).map(function (valoracion) { return Object.assign({}, valoracion); }));
    };

    this.listarValoracionesUsuario = function (email, callback) {
        callback(undefined, this.valoraciones.filter(function (valoracion) {
            return valoracion.email === email;
        }).map(function (valoracion) { return Object.assign({}, valoracion); }));
    };

    this.listarTodasValoraciones = function (callback) {
        callback(undefined, this.valoraciones.map(function (valoracion) {
            return Object.assign({}, valoracion);
        }));
    };

    this.insertarRespuesta = function (respuesta, callback) {
        this.respuestas.push(Object.assign({}, respuesta));
        callback();
    };

    this.buscarRespuestaPorId = function (id, callback) {
        callback(undefined, copiar(this.respuestas.find(function (respuesta) { return respuesta.id === id; })));
    };

    this.listarRespuestas = function (valoracionIds, callback) {
        callback(undefined, this.respuestas.filter(function (respuesta) {
            return valoracionIds.indexOf(respuesta.valoracionId) !== -1;
        }).map(function (respuesta) { return Object.assign({}, respuesta); }));
    };

    this.listarRespuestasUsuario = function (email, callback) {
        callback(undefined, this.respuestas.filter(function (respuesta) {
            return respuesta.email === email;
        }).map(function (respuesta) { return Object.assign({}, respuesta); }));
    };

    this.buscarReaccion = function (comentarioId, email, callback) {
        callback(undefined, copiar(this.reacciones.find(function (reaccion) {
            return reaccion.comentarioId === comentarioId && reaccion.email === email;
        })));
    };

    this.guardarReaccion = function (comentarioId, email, tipo, callback) {
        this.reacciones = this.reacciones.filter(function (reaccion) {
            return !(reaccion.comentarioId === comentarioId && reaccion.email === email);
        });
        if (tipo) this.reacciones.push({ comentarioId: comentarioId, email: email, tipo: tipo });
        callback();
    };

    this.listarReacciones = function (comentarioIds, callback) {
        callback(undefined, this.reacciones.filter(function (reaccion) {
            return comentarioIds.indexOf(reaccion.comentarioId) !== -1;
        }).map(function (reaccion) { return Object.assign({}, reaccion); }));
    };

    this.buscarSesionMatch = function (codigo, callback) {
        let encontrada = this.sesionesMatch.find(function (sesion) { return sesion.codigo === codigo; });
        callback(undefined, encontrada ? clonarSesion(encontrada) : undefined);
    };

    this.guardarSesionMatch = function (sesion, callback) {
        let copia = clonarSesion(sesion);
        let indice = this.sesionesMatch.findIndex(function (guardada) { return guardada.codigo === copia.codigo; });
        if (indice === -1) this.sesionesMatch.push(copia);
        else this.sesionesMatch[indice] = copia;
        callback();
    };

    this.cerrarSesionesMatchDe = function (email, callback) {
        this.sesionesMatch.forEach(function (sesion) {
            if (sesion.estado !== "cerrada" && (sesion.anfitrionEmail === email || sesion.invitadoEmail === email)) {
                sesion.estado = "cerrada";
            }
        });
        callback();
    };

    this.insertarHistorialMatch = function (partida, callback) {
        this.historialMatch.push(JSON.parse(JSON.stringify(partida)));
        callback();
    };

    this.listarHistorialMatch = function (email, callback) {
        let lista = this.historialMatch.filter(function (partida) {
            return partida.anfitrionEmail === email || partida.invitadoEmail === email;
        }).map(function (partida) {
            return JSON.parse(JSON.stringify(partida));
        });
        lista.sort(function (a, b) {
            return String(b.fecha || "").localeCompare(String(a.fecha || ""));
        });
        callback(undefined, lista);
    };

    this.cerrar = function () {};
}

function copiar(dato) {
    return dato ? Object.assign({}, dato) : undefined;
}

function copiarLista(lista) {
    if (!lista) return undefined;
    let copia = Object.assign({}, lista);
    copia.peliculaIds = (lista.peliculaIds || []).slice();
    return copia;
}

function clonarSesion(sesion) {
    return JSON.parse(JSON.stringify(sesion));
}

function migrarEmailRelacionado(cad, emailAnterior, emailNuevo) {
    cad.pendientes.forEach(function (marca) {
        if (marca.email === emailAnterior) marca.email = emailNuevo;
    });
    (cad.listas || []).forEach(function (lista) {
        if (lista.email === emailAnterior) lista.email = emailNuevo;
    });
    cad.valoraciones.forEach(function (valoracion) {
        if (valoracion.email === emailAnterior) valoracion.email = emailNuevo;
    });
    cad.respuestas.forEach(function (respuesta) {
        if (respuesta.email === emailAnterior) respuesta.email = emailNuevo;
    });
    cad.reacciones.forEach(function (reaccion) {
        if (reaccion.email === emailAnterior) reaccion.email = emailNuevo;
    });
    cad.sesionesMatch.forEach(function (sesion) {
        if (sesion.anfitrionEmail === emailAnterior) sesion.anfitrionEmail = emailNuevo;
        if (sesion.invitadoEmail === emailAnterior) sesion.invitadoEmail = emailNuevo;
        renombrarClaveMapa(sesion.elecciones, emailAnterior, emailNuevo);
        renombrarClaveMapa(sesion.reinicios, emailAnterior, emailNuevo);
    });
    (cad.historialMatch || []).forEach(function (partida) {
        if (partida.anfitrionEmail === emailAnterior) partida.anfitrionEmail = emailNuevo;
        if (partida.invitadoEmail === emailAnterior) partida.invitadoEmail = emailNuevo;
    });
}

function renombrarClaveMapa(mapa, emailAnterior, emailNuevo) {
    if (!mapa || !Object.prototype.hasOwnProperty.call(mapa, emailAnterior)) return;
    if (!Object.prototype.hasOwnProperty.call(mapa, emailNuevo)) {
        mapa[emailNuevo] = mapa[emailAnterior];
    }
    delete mapa[emailAnterior];
}

module.exports.CADMemoria = CADMemoria;
module.exports.migrarEmailRelacionado = migrarEmailRelacionado;
module.exports.renombrarClaveMapa = renombrarClaveMapa;
