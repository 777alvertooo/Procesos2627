const { RespuestaHttp } = require("../RespuestaHttp.js");

function AnadirAListaHandler(sistema) {
    this.manejar = function (request, response) {
        sistema.anadirALista(request.usuario, request.body || {}, function (resultado) {
            RespuestaHttp.enviar(response, resultado);
        });
    };
}

module.exports.AnadirAListaHandler = AnadirAListaHandler;
