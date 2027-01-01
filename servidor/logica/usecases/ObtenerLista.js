const { ErrorSistema } = require("../errores/ErrorSistema.js");
const { exigirSesion } = require("../autorizacion/exigirSesion.js");
const { exigirListaPropia } = require("../servicios/Listas.js");
const { listaPublica } = require("./ListarListas.js");

function ObtenerLista(cad) {
    this.ejecutar = function (solicitante, listaId, callback) {
        let denegado = exigirSesion(solicitante);
        if (denegado) return callback(denegado);
        exigirListaPropia(cad, solicitante, listaId, function (error, lista) {
            if (error) return callback(error);
            cad.listarPeliculas(function (err, peliculas) {
                if (err) return callback(ErrorSistema.interno(err));
                let porId = {};
                peliculas.forEach(function (pelicula) { porId[pelicula.id] = pelicula; });
                callback({ lista: listaPublica(lista, porId) });
            });
        });
    };
}

module.exports.ObtenerLista = ObtenerLista;
