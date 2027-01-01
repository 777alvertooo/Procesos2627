const { RespuestaHttp } = require("../RespuestaHttp.js");

function EliminarListaHandler(sistema) {
    this.manejar = function (request, response) {
        sistema.eliminarLista(request.usuario, request.params.id, function (resultado) {
            RespuestaHttp.enviar(response, resultado);
        });
    };
}

module.exports.EliminarListaHandler = EliminarListaHandler;
