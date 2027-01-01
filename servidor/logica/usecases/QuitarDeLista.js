const { ErrorSistema } = require("../errores/ErrorSistema.js");
const { TipoError } = require("../enums/TipoError.js");
const { exigirSesion } = require("../autorizacion/exigirSesion.js");
const { exigirListaPropia } = require("../servicios/Listas.js");

function QuitarDeLista(cad) {
    this.ejecutar = function (solicitante, listaId, peliculaId, callback) {
        let denegado = exigirSesion(solicitante);
        if (denegado) return callback(denegado);
        peliculaId = typeof peliculaId === "string" ? peliculaId.trim() : "";
        if (!peliculaId) return callback(new ErrorSistema(TipoError.VALIDACION, "Falta la película"));
        exigirListaPropia(cad, solicitante, listaId, function (error, lista) {
            if (error) return callback(error);
            lista.peliculaIds = (lista.peliculaIds || []).filter(function (id) { return id !== peliculaId; });
            cad.actualizarLista(lista, function (err) {
                if (err) return callback(ErrorSistema.interno(err));
                callback({ enLista: false });
            });
        });
    };
}

module.exports.QuitarDeLista = QuitarDeLista;
