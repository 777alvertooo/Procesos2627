const { MongoClient } = require("mongodb");
const { CATALOGO_PELICULAS } = require("./catalogoPeliculas.js");
const { CATALOGO_SERIES } = require("./catalogoSeries.js");
const { CATALOGO_PELICULAS_EXTRA, CATALOGO_SERIES_EXTRA } = require("./catalogoAmpliacion.js");
const { generosDe } = require("./generosCatalogo.js");
const { normalizarValoracionesMongo } = require("./normalizarValoraciones.js");

function CAD() {
    this.cliente = undefined;
    this.usuarios = undefined;
    this.peliculas = undefined;
    this.pendientes = undefined;
    this.listas = undefined;
    this.valoraciones = undefined;
    this.respuestas = undefined;
    this.reacciones = undefined;
    this.sesionesMatch = undefined;
    this.historialMatch = undefined;

    this.conectar = function (uri, nombreBD, callback) {
        let cad = this;
        this.cliente = new MongoClient(uri);
        this.cliente.connect()
            .then(function () {
                let db = cad.cliente.db(nombreBD);
                cad.usuarios = db.collection("usuarios");
                cad.peliculas = db.collection("peliculas");
                cad.pendientes = db.collection("pendientes");
                cad.listas = db.collection("listas");
                cad.valoraciones = db.collection("valoraciones");
                cad.respuestas = db.collection("respuestas");
                cad.reacciones = db.collection("reacciones");
                cad.sesionesMatch = db.collection("sesionesMatch");
                cad.historialMatch = db.collection("historialMatch");
                return cad.usuarios.createIndex({ email: 1 }, { unique: true });
            })
            .then(function () { return cad.peliculas.createIndex({ id: 1 }, { unique: true }); })
            .then(function () { return cad.pendientes.createIndex({ email: 1, peliculaId: 1 }, { unique: true }); })
            .then(function () { return cad.listas.createIndex({ id: 1 }, { unique: true }); })
            .then(function () { return cad.listas.createIndex({ email: 1 }); })
            .then(function () { return cad.valoraciones.createIndex({ id: 1 }, { unique: true }); })
            .then(function () { return normalizarValoracionesMongo(cad); })
            .then(function () { return cad.valoraciones.indexes(); })
            .then(function (indices) {
                if (indices.some(function (indice) {
                    return indice.unique && !indice.partialFilterExpression && !indice.sparse &&
                        Object.keys(indice.key).length === 2 && indice.key.email === 1 && indice.key.peliculaId === 1;
                })) return;
                // Si queda el índice no único de #49 (mismas claves), Mongo
                // rechaza crear otro con unique. Hay que dropearlo antes.
                let cadena = Promise.resolve();
                indices.forEach(function (indice) {
                    if (indice.name === "_id_") return;
                    if (Object.keys(indice.key).length === 2 && indice.key.email === 1 && indice.key.peliculaId === 1) {
                        cadena = cadena.then(function () {
                            return cad.valoraciones.dropIndex(indice.name).catch(function () {});
                        });
                    }
                });
                return cadena.then(function () {
                    return cad.valoraciones.createIndex(
                        { email: 1, peliculaId: 1 },
                        { unique: true, name: "valoracion_usuario_pelicula_unica" }
                    );
                });
            })
            .then(function () { return cad.sesionesMatch.createIndex({ codigo: 1 }, { unique: true }); })
            .then(function () { return cad.historialMatch.createIndex({ id: 1 }, { unique: true }); })
            .then(function () { return cad.historialMatch.createIndex({ anfitrionEmail: 1, fecha: -1 }); })
            .then(function () { return cad.historialMatch.createIndex({ invitadoEmail: 1, fecha: -1 }); })
            .then(function () { return sembrarPeliculas(cad.peliculas); })
            .then(function () { callback(); })
            .catch(callback);
    };

    this.buscarUsuario = function (criterio, callback) {
        this.usuarios.findOne(criterio, { projection: { _id: 0 } })
            .then(function (usuario) { callback(undefined, usuario || undefined); })
            .catch(callback);
    };

    this.insertarUsuario = function (usuario, callback) {
        this.usuarios.insertOne(limpiar(usuario))
            .then(function () { callback(); })
            .catch(callback);
    };

    this.actualizarUsuario = function (usuario, callback, emailAnterior) {
        let cad = this;
        let anterior = emailAnterior || usuario.email;
        if (anterior === usuario.email) {
            return this.usuarios.replaceOne({ email: anterior }, limpiar(usuario))
                .then(function () { callback(); })
                .catch(callback);
        }
        migrarEmailConCompensacion(cad, anterior, usuario)
            .then(function () { callback(); })
            .catch(callback);
    };

    this.listarUsuarios = function (callback) {
        this.usuarios.find({}, { projection: { _id: 0 } }).sort({ fechaAlta: 1 }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.listarPeliculas = function (callback) {
        this.peliculas.find({}, { projection: { _id: 0 } }).sort({ orden: 1 }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.buscarPelicula = function (id, callback) {
        this.peliculas.findOne({ id: id }, { projection: { _id: 0 } })
            .then(function (pelicula) { callback(undefined, pelicula || undefined); })
            .catch(callback);
    };

    this.insertarPelicula = function (pelicula, callback) {
        this.peliculas.insertOne(limpiar(pelicula))
            .then(function () { callback(); })
            .catch(callback);
    };

    this.actualizarPelicula = function (pelicula, callback) {
        let datos = limpiar(pelicula);
        delete datos.id;
        delete datos.orden;
        this.peliculas.updateOne({ id: pelicula.id }, { $set: datos })
            .then(function (resultado) {
                if (!resultado.matchedCount) return callback(new Error("Película ausente"));
                callback();
            })
            .catch(callback);
    };

    this.eliminarPelicula = function (id, callback) {
        let cad = this;
        this.valoraciones.find({ peliculaId: id }, { projection: { _id: 0, id: 1 } }).toArray()
            .then(function (valoraciones) {
                let idsValoracion = valoraciones.map(function (valoracion) { return valoracion.id; });
                return cad.respuestas.find({ valoracionId: { $in: idsValoracion } }, { projection: { _id: 0, id: 1 } }).toArray()
                    .then(function (respuestas) {
                        let idsComentario = idsValoracion.concat(respuestas.map(function (respuesta) { return respuesta.id; }));
                        return cad.reacciones.deleteMany({ comentarioId: { $in: idsComentario } });
                    })
                    .then(function () { return cad.respuestas.deleteMany({ valoracionId: { $in: idsValoracion } }); })
                    .then(function () { return cad.valoraciones.deleteMany({ peliculaId: id }); })
                    .then(function () { return cad.pendientes.deleteMany({ peliculaId: id }); })
                    .then(function () { return cad.listas.updateMany({}, { $pull: { peliculaIds: id } }); })
                    .then(function () { return cad.peliculas.deleteOne({ id: id }); });
            })
            .then(function () { callback(); })
            .catch(callback);
    };

    this.listarPendientes = function (email, callback) {
        this.pendientes.find({ email: email }, { projection: { _id: 0 } }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.anadirPendiente = function (email, peliculaId, callback) {
        this.pendientes.updateOne(
            { email: email, peliculaId: peliculaId },
            { $set: { email: email, peliculaId: peliculaId } },
            { upsert: true }
        ).then(function () { callback(); }).catch(callback);
    };

    this.quitarPendiente = function (email, peliculaId, callback) {
        this.pendientes.deleteOne({ email: email, peliculaId: peliculaId })
            .then(function (resultado) { callback(undefined, resultado.deletedCount > 0); })
            .catch(callback);
    };

    this.listarListas = function (email, callback) {
        this.listas.find({ email: email }, { projection: { _id: 0 } }).sort({ nombre: 1 }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.buscarLista = function (id, callback) {
        this.listas.findOne({ id: id }, { projection: { _id: 0 } })
            .then(function (lista) { callback(undefined, lista || undefined); })
            .catch(callback);
    };

    this.insertarLista = function (lista, callback) {
        this.listas.insertOne(limpiar(lista))
            .then(function () { callback(); })
            .catch(callback);
    };

    this.actualizarLista = function (lista, callback) {
        this.listas.updateOne(
            { id: lista.id },
            { $set: { nombre: lista.nombre, peliculaIds: lista.peliculaIds || [] } }
        ).then(function (resultado) {
            if (!resultado.matchedCount) return callback(new Error("Lista ausente"));
            callback();
        }).catch(callback);
    };

    this.eliminarLista = function (id, callback) {
        this.listas.deleteOne({ id: id })
            .then(function () { callback(); })
            .catch(callback);
    };

    this.buscarValoracion = function (email, peliculaId, callback) {
        this.valoraciones.find({ email: email, peliculaId: peliculaId }, { projection: { _id: 0 } })
            .sort({ fecha: -1, id: -1 }).limit(1).toArray()
            .then(function (lista) { callback(undefined, lista[0] || undefined); })
            .catch(callback);
    };

    this.buscarValoracionPorId = function (id, callback) {
        this.valoraciones.findOne({ id: id }, { projection: { _id: 0 } })
            .then(function (valoracion) { callback(undefined, valoracion || undefined); })
            .catch(callback);
    };

    this.insertarValoracion = function (valoracion, callback) {
        this.valoraciones.insertOne(limpiar(valoracion))
            .then(function () { callback(); })
            .catch(callback);
    };

    this.guardarValoracion = function (valoracion, callback) {
        let coleccion = this.valoraciones;
        let filtro = { email: valoracion.email, peliculaId: valoracion.peliculaId };
        let cambios = { puntuacion: valoracion.puntuacion, texto: valoracion.texto, fecha: valoracion.fecha, nick: valoracion.nick };
        coleccion.updateOne(filtro, {
            $set: cambios,
            $setOnInsert: { id: valoracion.id, email: valoracion.email, peliculaId: valoracion.peliculaId }
        }, { upsert: true })
            .catch(function (err) {
                if (err.code !== 11000 || !err.keyPattern || !err.keyPattern.email || !err.keyPattern.peliculaId) throw err;
                // Otro escritor pudo crear la valoración entre la búsqueda y el
                // upsert del motor. El índice impide duplicarla; se edita esa fila.
                return coleccion.updateOne(filtro, { $set: cambios }).then(function (res) {
                    if (!res.matchedCount) throw err;
                    return res;
                });
            })
            .then(function (res) { callback(undefined, { actualizada: !res.upsertedCount }); })
            .catch(callback);
    };

    this.listarValoraciones = function (peliculaId, callback) {
        this.valoraciones.find({ peliculaId: peliculaId }, { projection: { _id: 0 } }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.mediasValoracion = function (callback) {
        this.valoraciones.aggregate([
            { $sort: { fecha: -1, id: -1 } },
            { $group: { _id: { usuario: { $cond: ["$email", "$email", "$id"] }, peliculaId: "$peliculaId" }, valoracion: { $first: "$$ROOT" } } },
            { $replaceRoot: { newRoot: "$valoracion" } },
            { $group: { _id: "$peliculaId", suma: { $sum: "$puntuacion" }, cuenta: { $sum: 1 } } }
        ]).toArray()
            .then(function (lista) {
                callback(undefined, lista.map(function (fila) {
                    return { peliculaId: fila._id, suma: fila.suma, cuenta: fila.cuenta };
                }));
            })
            .catch(callback);
    };

    this.listarValoracionesDesde = function (desdeIso, callback) {
        this.valoraciones.find({ fecha: { $gte: desdeIso } }, { projection: { _id: 0, peliculaId: 1, puntuacion: 1, fecha: 1, email: 1 } }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.listarValoracionesUsuario = function (email, callback) {
        this.valoraciones.find({ email: email }, { projection: { _id: 0 } }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.listarTodasValoraciones = function (callback) {
        this.valoraciones.find({}, { projection: { _id: 0 } }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.insertarRespuesta = function (respuesta, callback) {
        this.respuestas.insertOne(limpiar(respuesta))
            .then(function () { callback(); })
            .catch(callback);
    };

    this.buscarRespuestaPorId = function (id, callback) {
        this.respuestas.findOne({ id: id }, { projection: { _id: 0 } })
            .then(function (respuesta) { callback(undefined, respuesta || undefined); })
            .catch(callback);
    };

    this.listarRespuestas = function (valoracionIds, callback) {
        this.respuestas.find({ valoracionId: { $in: valoracionIds } }, { projection: { _id: 0 } }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.listarRespuestasUsuario = function (email, callback) {
        this.respuestas.find({ email: email }, { projection: { _id: 0 } }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.buscarReaccion = function (comentarioId, email, callback) {
        this.reacciones.findOne({ comentarioId: comentarioId, email: email }, { projection: { _id: 0 } })
            .then(function (reaccion) { callback(undefined, reaccion || undefined); })
            .catch(callback);
    };

    this.guardarReaccion = function (comentarioId, email, tipo, callback) {
        let filtro = { comentarioId: comentarioId, email: email };
        let accion = tipo
            ? this.reacciones.updateOne(filtro, { $set: { comentarioId: comentarioId, email: email, tipo: tipo } }, { upsert: true })
            : this.reacciones.deleteOne(filtro);
        accion.then(function () { callback(); }).catch(callback);
    };

    this.listarReacciones = function (comentarioIds, callback) {
        this.reacciones.find({ comentarioId: { $in: comentarioIds } }, { projection: { _id: 0 } }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.buscarSesionMatch = function (codigo, callback) {
        this.sesionesMatch.findOne({ codigo: codigo }, { projection: { _id: 0 } })
            .then(function (sesion) { callback(undefined, sesion || undefined); })
            .catch(callback);
    };

    this.guardarSesionMatch = function (sesion, callback) {
        this.sesionesMatch.replaceOne({ codigo: sesion.codigo }, limpiar(sesion), { upsert: true })
            .then(function () { callback(); })
            .catch(callback);
    };

    this.cerrarSesionesMatchDe = function (email, callback) {
        this.sesionesMatch.updateMany(
            { estado: { $ne: "cerrada" }, $or: [{ anfitrionEmail: email }, { invitadoEmail: email }] },
            { $set: { estado: "cerrada" } }
        ).then(function () { callback(); }).catch(callback);
    };

    this.insertarHistorialMatch = function (partida, callback) {
        this.historialMatch.insertOne(limpiar(partida))
            .then(function () { callback(); })
            .catch(callback);
    };

    this.listarHistorialMatch = function (email, callback) {
        this.historialMatch.find(
            { $or: [{ anfitrionEmail: email }, { invitadoEmail: email }] },
            { projection: { _id: 0 } }
        ).sort({ fecha: -1 }).toArray()
            .then(function (lista) { callback(undefined, lista); })
            .catch(callback);
    };

    this.cerrar = function () {
        if (this.cliente) return this.cliente.close();
    };
}

function migrarEmailConCompensacion(cad, anterior, usuario) {
    let nuevo = usuario.email;
    return migrarEmailRelacionadoMongo(cad, anterior, nuevo)
        .then(function () {
            if (typeof cad._falloTrasMigrarEmail === "function") {
                return Promise.resolve().then(function () { return cad._falloTrasMigrarEmail(); });
            }
        })
        .then(function () {
            return cad.usuarios.replaceOne({ email: anterior }, limpiar(usuario));
        })
        .catch(function (error) {
            return migrarEmailRelacionadoMongo(cad, nuevo, anterior)
                .catch(function () {})
                .then(function () { return Promise.reject(error); });
        });
}

function migrarEmailRelacionadoMongo(cad, emailAnterior, emailNuevo) {
    return Promise.all([
        cad.pendientes.updateMany({ email: emailAnterior }, { $set: { email: emailNuevo } }),
        cad.listas
            ? cad.listas.updateMany({ email: emailAnterior }, { $set: { email: emailNuevo } })
            : Promise.resolve(),
        cad.valoraciones.updateMany({ email: emailAnterior }, { $set: { email: emailNuevo } }),
        cad.respuestas.updateMany({ email: emailAnterior }, { $set: { email: emailNuevo } }),
        cad.reacciones.updateMany({ email: emailAnterior }, { $set: { email: emailNuevo } }),
        migrarSesionesMatchEmail(cad, emailAnterior, emailNuevo),
        cad.historialMatch
            ? cad.historialMatch.updateMany({ anfitrionEmail: emailAnterior }, { $set: { anfitrionEmail: emailNuevo } })
            : Promise.resolve(),
        cad.historialMatch
            ? cad.historialMatch.updateMany({ invitadoEmail: emailAnterior }, { $set: { invitadoEmail: emailNuevo } })
            : Promise.resolve()
    ]);
}

function migrarSesionesMatchEmail(cad, emailAnterior, emailNuevo) {
    // No usar "elecciones." + email: Mongo interpreta los puntos del email
    // como ruta anidada (pepe@test.com → elecciones.pepe@test.com).
    return cad.sesionesMatch.aggregate([
        {
            $addFields: {
                _eleccionesArr: { $objectToArray: { $ifNull: ["$elecciones", {}] } },
                _reiniciosArr: { $objectToArray: { $ifNull: ["$reinicios", {}] } }
            }
        },
        {
            $match: {
                $or: [
                    { anfitrionEmail: emailAnterior },
                    { invitadoEmail: emailAnterior },
                    { "_eleccionesArr.k": emailAnterior },
                    { "_reiniciosArr.k": emailAnterior }
                ]
            }
        },
        { $project: { _eleccionesArr: 0, _reiniciosArr: 0 } }
    ]).toArray().then(function (sesiones) {
        return Promise.all((sesiones || []).map(function (sesion) {
            if (sesion.anfitrionEmail === emailAnterior) sesion.anfitrionEmail = emailNuevo;
            if (sesion.invitadoEmail === emailAnterior) sesion.invitadoEmail = emailNuevo;
            renombrarClaveMapa(sesion.elecciones, emailAnterior, emailNuevo);
            renombrarClaveMapa(sesion.reinicios, emailAnterior, emailNuevo);
            let codigo = sesion.codigo;
            let datos = limpiar(sesion);
            return cad.sesionesMatch.replaceOne({ codigo: codigo }, datos);
        }));
    });
}

function renombrarClaveMapa(mapa, emailAnterior, emailNuevo) {
    if (!mapa || !Object.prototype.hasOwnProperty.call(mapa, emailAnterior)) return;
    if (!Object.prototype.hasOwnProperty.call(mapa, emailNuevo)) {
        mapa[emailNuevo] = mapa[emailAnterior];
    }
    delete mapa[emailAnterior];
}

function sembrarPeliculas(coleccion) {
    let cadena = Promise.resolve();
    CATALOGO_PELICULAS.concat(CATALOGO_SERIES, CATALOGO_PELICULAS_EXTRA, CATALOGO_SERIES_EXTRA).forEach(function (pelicula) {
        cadena = cadena.then(function () {
            let copia = Object.assign({}, pelicula);
            copia.cines = (pelicula.cines || []).slice();
            let sinopsis = copia.sinopsis;
            let temporadas = (copia.temporadas || []).map(function (temporada) {
                return { numero: temporada.numero, capitulos: temporada.capitulos };
            });
            delete copia.sinopsis;
            delete copia.temporadas;
            let cambios = { sinopsis: sinopsis };
            if (copia.medio === "serie") cambios.temporadas = temporadas;
            return coleccion.updateOne(
                { id: copia.id },
                { $setOnInsert: copia, $set: cambios },
                { upsert: true }
            ).then(function () {
                // Los títulos sembrados antes de existir los géneros los reciben
                // una sola vez; si un administrador los cambia después, se respetan.
                return coleccion.updateOne(
                    { id: copia.id, generos: { $exists: false } },
                    { $set: { generos: generosDe(copia.id) } }
                );
            });
        });
    });
    return cadena;
}

function limpiar(usuario) {
    let copia = {};
    Object.keys(usuario).forEach(function (clave) {
        if (usuario[clave] !== undefined && clave !== "_id" && typeof usuario[clave] !== "function") {
            copia[clave] = usuario[clave];
        }
    });
    return copia;
}

module.exports.CAD = CAD;
