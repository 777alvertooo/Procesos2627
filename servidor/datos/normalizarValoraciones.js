const { compararValoraciones } = require("../logica/servicios/Valoraciones.js");

function gruposDuplicados(valoraciones) {
    let grupos = new Map();
    valoraciones.forEach(function (valoracion) {
        let clave = JSON.stringify([valoracion.email, valoracion.peliculaId]);
        if (!grupos.has(clave)) grupos.set(clave, []);
        grupos.get(clave).push(valoracion);
    });
    return Array.from(grupos.values()).filter(function (grupo) { return grupo.length > 1; })
        .map(function (grupo) { return grupo.sort(compararValoraciones); });
}

function comoRespuesta(valoracion, principalId) {
    // Conserva también la puntuación histórica en el registro, aunque ya no
    // participa en las medias. El id permite conservar sus reacciones.
    let respuesta = Object.assign({}, valoracion, { valoracionId: principalId });
    delete respuesta._id;
    return respuesta;
}

async function normalizarValoracionesMongo(cad) {
    let duplicados = await cad.valoraciones.aggregate([
        { $sort: { fecha: -1, id: -1 } },
        { $group: { _id: { email: "$email", peliculaId: "$peliculaId" }, registros: { $push: "$$ROOT" }, cuenta: { $sum: 1 } } },
        { $match: { cuenta: { $gt: 1 } } }
    ]).toArray();
    for (let grupo of duplicados) {
        let principal = grupo.registros[0];
        for (let extra of grupo.registros.slice(1)) {
            // _id determinista: repetir una migración interrumpida no duplica
            // el comentario, tampoco si arrancan dos instancias a la vez.
            await cad.respuestas.updateOne(
                { _id: "valoracion-" + extra.id },
                { $setOnInsert: comoRespuesta(extra, principal.id) },
                { upsert: true }
            );
            await cad.respuestas.updateMany({ valoracionId: extra.id }, { $set: { valoracionId: principal.id } });
            // Solo se retira el voto después de guardar su texto y sus enlaces.
            await cad.valoraciones.deleteOne({ id: extra.id });
        }
    }
}

function normalizarValoracionesMemoria(cad) {
    gruposDuplicados(cad.valoraciones).forEach(function (grupo) {
        let principal = grupo[0];
        grupo.slice(1).forEach(function (extra) {
            if (!cad.respuestas.some(function (r) { return r.id === extra.id; })) {
                cad.respuestas.push(comoRespuesta(extra, principal.id));
            }
            cad.respuestas.forEach(function (r) {
                if (r.valoracionId === extra.id) r.valoracionId = principal.id;
            });
            cad.valoraciones = cad.valoraciones.filter(function (v) { return v.id !== extra.id; });
        });
    });
}

module.exports = { normalizarValoracionesMongo: normalizarValoracionesMongo, normalizarValoracionesMemoria: normalizarValoracionesMemoria };
