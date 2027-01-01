const { RespuestaHttp } = require("../RespuestaHttp.js");

function ListarListasHandler(sistema) {
    this.manejar = function (request, response) {
        sistema.listarListas(request.usuario, function (resultado) {
            RespuestaHttp.enviar(response, resultado);
        });
    };
}

module.exports.ListarListasHandler = ListarListasHandler;
