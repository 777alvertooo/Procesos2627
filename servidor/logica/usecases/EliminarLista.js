const { ErrorSistema } = require("../errores/ErrorSistema.js");
const { exigirSesion } = require("../autorizacion/exigirSesion.js");
const { exigirListaPropia } = require("../servicios/Listas.js");

function EliminarLista(cad) {
    this.ejecutar = function (solicitante, listaId, callback) {
        let denegado = exigirSesion(solicitante);
        if (denegado) return callback(denegado);
        exigirListaPropia(cad, solicitante, listaId, function (error, lista) {
            if (error) return callback(error);
            cad.eliminarLista(lista.id, function (err) {
                if (err) return callback(ErrorSistema.interno(err));
                callback({ ok: true });
            });
        });
    };
}

module.exports.EliminarLista = EliminarLista;
