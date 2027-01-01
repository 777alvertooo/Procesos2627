const { ErrorSistema } = require("../errores/ErrorSistema.js");
const { TipoError } = require("../enums/TipoError.js");
const { exigirSesion } = require("../autorizacion/exigirSesion.js");
const { exigirListaPropia } = require("../servicios/Listas.js");

function AnadirALista(cad) {
    this.ejecutar = function (solicitante, datos, callback) {
        let denegado = exigirSesion(solicitante);
        if (denegado) return callback(denegado);
        datos = datos || {};
        let peliculaId = typeof datos.peliculaId === "string" ? datos.peliculaId.trim() : "";
        if (!peliculaId) return callback(new ErrorSistema(TipoError.VALIDACION, "Falta la película"));
        exigirListaPropia(cad, solicitante, datos.listaId, function (error, lista) {
            if (error) return callback(error);
            cad.buscarPelicula(peliculaId, function (err, pelicula) {
                if (err) return callback(ErrorSistema.interno(err));
                if (!pelicula) return callback(new ErrorSistema(TipoError.NO_ENCONTRADO, "No existe esa película"));
                if ((lista.peliculaIds || []).indexOf(peliculaId) === -1) {
                    lista.peliculaIds = (lista.peliculaIds || []).concat([peliculaId]);
                }
                cad.actualizarLista(lista, function (err) {
                    if (err) return callback(ErrorSistema.interno(err));
                    callback({ enLista: true });
                });
            });
        });
    };
}

module.exports.AnadirALista = AnadirALista;
