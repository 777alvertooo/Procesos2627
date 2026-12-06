const { RespuestaHttp } = require("../RespuestaHttp.js");

function ObtenerResumenHandler(sistema) {
    this.manejar = function (request, response) {
        sistema.obtenerResumen(request.usuario, function (resultado) {
            RespuestaHttp.enviar(response, resultado);
        });
    };
}

module.exports.ObtenerResumenHandler = ObtenerResumenHandler;
