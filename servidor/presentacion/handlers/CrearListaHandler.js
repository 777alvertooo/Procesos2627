const { RespuestaHttp } = require("../RespuestaHttp.js");

function CrearListaHandler(sistema) {
    this.manejar = function (request, response) {
        let nombre = request.body && request.body.nombre;
        sistema.crearLista(request.usuario, nombre, function (resultado) {
            RespuestaHttp.enviar(response, resultado);
        });
    };
}

module.exports.CrearListaHandler = CrearListaHandler;
