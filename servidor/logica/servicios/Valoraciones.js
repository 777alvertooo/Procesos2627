function compararValoraciones(a, b) {
    let fechaA = String(a.fecha || "");
    let fechaB = String(b.fecha || "");
    if (fechaA !== fechaB) return fechaA > fechaB ? -1 : 1;
    let idA = String(a.id || "");
    let idB = String(b.id || "");
    return idA === idB ? 0 : (idA > idB ? -1 : 1);
}

function ultimasPorUsuario(valoraciones) {
    let unicas = new Map();
    (valoraciones || []).forEach(function (valoracion) {
        let clave = JSON.stringify([valoracion.peliculaId, valoracion.email || valoracion.id]);
        let actual = unicas.get(clave);
        if (!actual || compararValoraciones(valoracion, actual) < 0) unicas.set(clave, valoracion);
    });
    return Array.from(unicas.values());
}

module.exports = { compararValoraciones: compararValoraciones, ultimasPorUsuario: ultimasPorUsuario };
