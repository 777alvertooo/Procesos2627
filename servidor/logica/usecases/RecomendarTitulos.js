const { ErrorSistema } = require("../errores/ErrorSistema.js");
const { exigirSesion } = require("../autorizacion/exigirSesion.js");
const { PeliculaMapper } = require("../mappers/PeliculaMapper.js");
const { ultimasPorUsuario } = require("../servicios/Valoraciones.js");

const NOTA_ALTA = 4;
const LIMITE = 5;
const PESO_GENERO = 3;
const PESO_PLATAFORMA = 2;

function RecomendarTitulos(cad) {
    this.ejecutar = function (solicitante, callback) {
        let denegado = exigirSesion(solicitante);
        if (denegado) return callback(denegado);
        cad.listarPeliculas(function (err, peliculas) {
            if (err) return callback(ErrorSistema.interno(err));
            cad.listarValoracionesUsuario(solicitante.email, function (err, mias) {
                if (err) return callback(ErrorSistema.interno(err));
                cad.mediasValoracion(function (err, medias) {
                    if (err) return callback(ErrorSistema.interno(err));
                    callback(construir(peliculas || [], mias || [], medias || []));
                });
            });
        });
    };
}

function construir(peliculas, mias, medias) {
    let porId = {};
    peliculas.forEach(function (pelicula) { porId[pelicula.id] = pelicula; });
    let mediasPorId = {};
    medias.forEach(function (fila) {
        mediasPorId[fila.peliculaId] = {
            suma: fila.suma || 0,
            cuenta: fila.cuenta || 0,
            media: fila.cuenta ? fila.suma / fila.cuenta : 0
        };
    });

    let vistas = {};
    let altas = [];
    ultimasPorUsuario(mias).forEach(function (valoracion) {
        vistas[valoracion.peliculaId] = true;
        if (Number(valoracion.puntuacion) >= NOTA_ALTA) altas.push(valoracion);
    });

    let perfil = perfilDeGustos(altas, porId);
    let personalizado = altas.length > 0;
    let candidatas = peliculas.filter(function (pelicula) {
        return !vistas[pelicula.id];
    });

    candidatas.sort(function (a, b) {
        let pa = puntuar(a, perfil, mediasPorId[a.id], personalizado);
        let pb = puntuar(b, perfil, mediasPorId[b.id], personalizado);
        if (pb !== pa) return pb - pa;
        let ma = mediasPorId[a.id];
        let mb = mediasPorId[b.id];
        if (!!ma !== !!mb) return ma ? -1 : 1;
        if (ma && mb) {
            if (mb.media !== ma.media) return mb.media - ma.media;
            if (mb.cuenta !== ma.cuenta) return mb.cuenta - ma.cuenta;
        }
        return (a.orden || 0) - (b.orden || 0);
    });

    return {
        personalizado: personalizado,
        titulos: candidatas.slice(0, LIMITE).map(function (pelicula) {
            return PeliculaMapper.aPublica(pelicula, mediasPorId[pelicula.id] || { suma: 0, cuenta: 0 });
        })
    };
}

function perfilDeGustos(altas, porId) {
    let generos = {};
    let plataformas = {};
    altas.forEach(function (valoracion) {
        let pelicula = porId[valoracion.peliculaId];
        if (!pelicula) return;
        (pelicula.generos || []).forEach(function (genero) {
            generos[genero] = (generos[genero] || 0) + 1;
        });
        if (pelicula.dondeVer) {
            plataformas[pelicula.dondeVer] = (plataformas[pelicula.dondeVer] || 0) + 1;
        }
    });
    return { generos: generos, plataformas: plataformas };
}

function puntuar(pelicula, perfil, media, personalizado) {
    let puntos = 0;
    if (personalizado) {
        (pelicula.generos || []).forEach(function (genero) {
            puntos = puntos + (perfil.generos[genero] || 0) * PESO_GENERO;
        });
        if (pelicula.dondeVer && perfil.plataformas[pelicula.dondeVer]) {
            puntos = puntos + perfil.plataformas[pelicula.dondeVer] * PESO_PLATAFORMA;
        }
    }
    if (media && media.cuenta) puntos = puntos + media.media;
    return puntos;
}

module.exports.RecomendarTitulos = RecomendarTitulos;
