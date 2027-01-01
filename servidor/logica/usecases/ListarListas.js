const { ErrorSistema } = require("../errores/ErrorSistema.js");
const { exigirSesion } = require("../autorizacion/exigirSesion.js");
const { PeliculaMapper } = require("../mappers/PeliculaMapper.js");

function ListarListas(cad) {
    this.ejecutar = function (solicitante, callback) {
        let denegado = exigirSesion(solicitante);
        if (denegado) return callback(denegado);
        cad.listarListas(solicitante.email, function (err, listas) {
            if (err) return callback(ErrorSistema.interno(err));
            cad.listarPeliculas(function (err, peliculas) {
                if (err) return callback(ErrorSistema.interno(err));
                let porId = {};
                peliculas.forEach(function (pelicula) { porId[pelicula.id] = pelicula; });
                callback({
                    listas: (listas || []).map(function (lista) {
                        return listaPublica(lista, porId);
                    })
                });
            });
        });
    };
}

function listaPublica(lista, porId) {
    let titulos = [];
    (lista.peliculaIds || []).forEach(function (id) {
        if (porId[id]) titulos.push(PeliculaMapper.aPublica(porId[id]));
    });
    return {
        id: lista.id,
        nombre: lista.nombre,
        total: titulos.length,
        titulos: titulos
    };
}

module.exports.ListarListas = ListarListas;
module.exports.listaPublica = listaPublica;
