const { RespuestaHttp } = require("../RespuestaHttp.js");

function RecomendarTitulosHandler(sistema) {
    this.manejar = function (request, response) {
        sistema.recomendarTitulos(request.usuario, function (resultado) {
            RespuestaHttp.enviar(response, resultado);
        });
    };
}

module.exports.RecomendarTitulosHandler = RecomendarTitulosHandler;
