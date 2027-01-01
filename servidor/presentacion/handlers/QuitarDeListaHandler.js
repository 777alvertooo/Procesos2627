const { RespuestaHttp } = require("../RespuestaHttp.js");

function QuitarDeListaHandler(sistema) {
    this.manejar = function (request, response) {
        sistema.quitarDeLista(request.usuario, request.params.listaId, request.params.peliculaId, function (resultado) {
            RespuestaHttp.enviar(response, resultado);
        });
    };
}

module.exports.QuitarDeListaHandler = QuitarDeListaHandler;
