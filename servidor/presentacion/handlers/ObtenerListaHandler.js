const { RespuestaHttp } = require("../RespuestaHttp.js");

function ObtenerListaHandler(sistema) {
    this.manejar = function (request, response) {
        sistema.obtenerLista(request.usuario, request.params.id, function (resultado) {
            RespuestaHttp.enviar(response, resultado);
        });
    };
}

module.exports.ObtenerListaHandler = ObtenerListaHandler;
