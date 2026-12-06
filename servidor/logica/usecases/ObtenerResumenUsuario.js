const { ErrorSistema } = require("../errores/ErrorSistema.js");
const { exigirSesion } = require("../autorizacion/exigirSesion.js");

function ObtenerResumenUsuario(cad) {
    this.ejecutar = function (solicitante, callback) {
        let denegado = exigirSesion(solicitante);
        if (denegado) return callback(denegado);
        let email = solicitante.email;

        cad.listarValoracionesUsuario(email, function (err, mias) {
            if (err) return callback(ErrorSistema.interno(err));
            cad.listarTodasValoraciones(function (err, todas) {
                if (err) return callback(ErrorSistema.interno(err));
                cad.listarPendientes(email, function (err, marcas) {
                    if (err) return callback(ErrorSistema.interno(err));
                    cad.listarPeliculas(function (err, peliculas) {
                        if (err) return callback(ErrorSistema.interno(err));
                        cad.listarHistorialMatch(email, function (err, historial) {
                            if (err) return callback(ErrorSistema.interno(err));
                            cad.listarRespuestasUsuario(email, function (err, respuestas) {
                                if (err) return callback(ErrorSistema.interno(err));
                                let idsResena = (mias || []).map(function (v) { return v.id; });
                                cad.listarReacciones(idsResena, function (err, reacciones) {
                                    if (err) return callback(ErrorSistema.interno(err));
                                    callback(construirResumen({
                                        email: email,
                                        mias: mias || [],
                                        todas: todas || [],
                                        marcas: marcas || [],
                                        peliculas: peliculas || [],
                                        historial: historial || [],
                                        respuestas: respuestas || [],
                                        reacciones: reacciones || []
                                    }));
                                });
                            });
                        });
                    });
                });
            });
        });
    };
}

function construirResumen(datos) {
    let porId = {};
    datos.peliculas.forEach(function (pelicula) { porId[pelicula.id] = pelicula; });

    let notaMedia = mediaPuntuaciones(datos.mias);
    let mediaGlobal = mediaPuntuaciones(datos.todas);
    let extremo = extremosValoracion(datos.mias, porId);
    let pendientes = resumenPendientes(datos.marcas, datos.mias, porId);

    return {
        generoFavorito: generoFavorito(datos.mias, datos.marcas, porId),
        notaMedia: notaMedia,
        mediaGlobal: mediaGlobal,
        estiloNota: estiloNota(notaMedia, mediaGlobal),
        mejorValorada: extremo.mejor,
        peorValorada: extremo.peor,
        pendientes: pendientes,
        match: resumenMatch(datos.historial, datos.email),
        comunidad: {
            comentarios: datos.mias.length + datos.respuestas.length,
            meGustaRecibidos: (datos.reacciones || []).filter(function (r) { return r.tipo === "like"; }).length
        }
    };
}

function mediaPuntuaciones(lista) {
    if (!lista.length) return null;
    let suma = 0;
    lista.forEach(function (item) { suma = suma + Number(item.puntuacion); });
    return Math.round((suma / lista.length) * 10) / 10;
}

function estiloNota(propia, global) {
    if (propia === null || global === null) return null;
    if (propia >= global + 0.3) return "generoso";
    if (propia <= global - 0.3) return "exigente";
    return "equilibrado";
}

function generoFavorito(valoraciones, marcas, porId) {
    let conteo = {};
    function sumar(peliculaId) {
        let pelicula = porId[peliculaId];
        (pelicula && pelicula.generos || []).forEach(function (genero) {
            conteo[genero] = (conteo[genero] || 0) + 1;
        });
    }
    valoraciones.forEach(function (v) { sumar(v.peliculaId); });
    marcas.forEach(function (m) { sumar(m.peliculaId); });
    let mejor = null;
    let max = 0;
    Object.keys(conteo).forEach(function (genero) {
        if (conteo[genero] > max) {
            max = conteo[genero];
            mejor = genero;
        }
    });
    return mejor;
}

function extremosValoracion(valoraciones, porId) {
    if (!valoraciones.length) return { mejor: null, peor: null };
    let ordenadas = valoraciones.slice().sort(function (a, b) {
        if (b.puntuacion !== a.puntuacion) return b.puntuacion - a.puntuacion;
        return String(b.fecha || "").localeCompare(String(a.fecha || ""));
    });
    let mejor = ordenadas[0];
    let peor = ordenadas[ordenadas.length - 1];
    return {
        mejor: fichaValoracion(mejor, porId),
        peor: fichaValoracion(peor, porId)
    };
}

function fichaValoracion(valoracion, porId) {
    let pelicula = porId[valoracion.peliculaId];
    return {
        id: valoracion.peliculaId,
        titulo: pelicula ? pelicula.titulo : valoracion.peliculaId,
        puntuacion: valoracion.puntuacion
    };
}

function resumenPendientes(marcas, valoraciones, porId) {
    let vistas = {};
    valoraciones.forEach(function (v) { vistas[v.peliculaId] = true; });
    let activas = [];
    marcas.forEach(function (marca) {
        let pelicula = porId[marca.peliculaId];
        if (!pelicula || vistas[pelicula.id]) return;
        activas.push(pelicula);
    });
    let plataformas = {};
    activas.forEach(function (pelicula) {
        if (pelicula.tipo !== "plataforma" || !pelicula.dondeVer) return;
        plataformas[pelicula.dondeVer] = (plataformas[pelicula.dondeVer] || 0) + 1;
    });
    let plataformaFavorita = null;
    let max = 0;
    Object.keys(plataformas).forEach(function (nombre) {
        if (plataformas[nombre] > max) {
            max = plataformas[nombre];
            plataformaFavorita = nombre;
        }
    });
    return { total: activas.length, plataformaFavorita: plataformaFavorita };
}

function resumenMatch(historial, email) {
    let partidas = historial || [];
    let conMatch = partidas.filter(function (p) { return p.resultado === "match"; });
    let rivales = {};
    partidas.forEach(function (partida) {
        let nick = partida.anfitrionEmail === email ? partida.invitadoNick : partida.anfitrionNick;
        if (!nick) return;
        rivales[nick] = (rivales[nick] || 0) + 1;
    });
    let companero = null;
    let maxRival = 0;
    Object.keys(rivales).forEach(function (nick) {
        if (rivales[nick] > maxRival) {
            maxRival = rivales[nick];
            companero = nick;
        }
    });
    let peliculas = {};
    conMatch.forEach(function (partida) {
        if (!partida.matchId) return;
        if (!peliculas[partida.matchId]) {
            peliculas[partida.matchId] = { id: partida.matchId, titulo: partida.matchTitulo || partida.matchId, veces: 0 };
        }
        peliculas[partida.matchId].veces = peliculas[partida.matchId].veces + 1;
    });
    let masCoincidencias = null;
    Object.keys(peliculas).forEach(function (id) {
        let actual = peliculas[id];
        if (!masCoincidencias || actual.veces > masCoincidencias.veces) masCoincidencias = actual;
    });
    let porcentaje = partidas.length
        ? Math.round((conMatch.length / partidas.length) * 100)
        : 0;
    return {
        partidas: partidas.length,
        porcentajeMatch: porcentaje,
        companeroHabitual: companero,
        peliculaMasCoincidencias: masCoincidencias
    };
}

module.exports.ObtenerResumenUsuario = ObtenerResumenUsuario;
