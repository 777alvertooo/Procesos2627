const { ErrorSistema } = require("../errores/ErrorSistema.js");
const { TipoError } = require("../enums/TipoError.js");

const MAX_LISTAS = 20;
const MAX_NOMBRE = 40;

function normalizarNombre(nombre) {
    if (typeof nombre !== "string") return "";
    return nombre.trim().replace(/\s+/g, " ");
}

function validarNombre(nombre) {
    let limpio = normalizarNombre(nombre);
    if (!limpio) return { error: new ErrorSistema(TipoError.VALIDACION, "Escribe un nombre para la lista") };
    if (limpio.length > MAX_NOMBRE) {
        return { error: new ErrorSistema(TipoError.VALIDACION, "El nombre de la lista es demasiado largo") };
    }
    return { nombre: limpio };
}

function mismaNombre(a, b) {
    return String(a || "").toLowerCase() === String(b || "").toLowerCase();
}

function exigirListaPropia(cad, solicitante, listaId, callback) {
    listaId = typeof listaId === "string" ? listaId.trim() : "";
    if (!listaId) return callback(new ErrorSistema(TipoError.VALIDACION, "Falta la lista"));
    cad.buscarLista(listaId, function (err, lista) {
        if (err) return callback(ErrorSistema.interno(err));
        if (!lista || lista.email !== solicitante.email) {
            return callback(new ErrorSistema(TipoError.NO_ENCONTRADO, "No existe esa lista"));
        }
        callback(undefined, lista);
    });
}

module.exports.MAX_LISTAS = MAX_LISTAS;
module.exports.MAX_NOMBRE = MAX_NOMBRE;
module.exports.normalizarNombre = normalizarNombre;
module.exports.validarNombre = validarNombre;
module.exports.mismaNombre = mismaNombre;
module.exports.exigirListaPropia = exigirListaPropia;
