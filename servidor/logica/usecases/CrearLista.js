const { ErrorSistema } = require("../errores/ErrorSistema.js");
const { TipoError } = require("../enums/TipoError.js");
const { exigirSesion } = require("../autorizacion/exigirSesion.js");
const { identificador } = require("../servicios/Identificador.js");
const { MAX_LISTAS, validarNombre, mismaNombre } = require("../servicios/Listas.js");

function CrearLista(cad) {
    this.ejecutar = function (solicitante, nombre, callback) {
        let denegado = exigirSesion(solicitante);
        if (denegado) return callback(denegado);
        let validado = validarNombre(nombre);
        if (validado.error) return callback(validado.error);
        cad.listarListas(solicitante.email, function (err, listas) {
            if (err) return callback(ErrorSistema.interno(err));
            listas = listas || [];
            if (listas.length >= MAX_LISTAS) {
                return callback(new ErrorSistema(TipoError.CONFLICTO, "Has llegado al máximo de listas"));
            }
            let repetida = listas.some(function (lista) { return mismaNombre(lista.nombre, validado.nombre); });
            if (repetida) return callback(new ErrorSistema(TipoError.CONFLICTO, "Ya tienes una lista con ese nombre"));
            let lista = {
                id: identificador("lista"),
                email: solicitante.email,
                nombre: validado.nombre,
                peliculaIds: []
            };
            cad.insertarLista(lista, function (err) {
                if (err) return callback(ErrorSistema.interno(err));
                callback({ lista: { id: lista.id, nombre: lista.nombre, total: 0, titulos: [] } });
            });
        });
    };
}

module.exports.CrearLista = CrearLista;
