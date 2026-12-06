function DetallePerfil(selector) {
    this.mostrar = function (usuario, alEditar, resumen) {
        let cadena = '<div class="card tarjeta tarjeta-detalle"><div class="card-body">';
        cadena = cadena + '<div class="detalle-cabecera">';
        cadena = cadena + '<h4 class="card-title mb-0">Mis datos</h4>';
        cadena = cadena + '<button type="button" id="btnEditarPerfil" class="btn btn-oliva btn-sm">Editar</button>';
        cadena = cadena + "</div>";
        cadena = cadena + '<div class="detalle-campos">';
        cadena = cadena + fila("Nick", usuario.nick);
        cadena = cadena + fila("Email", usuario.email);
        cadena = cadena + fila("Rol", usuario.rol);
        cadena = cadena + fila("Acceso", usuario.origen);
        cadena = cadena + fila("Estado", usuario.estado);
        cadena = cadena + "</div></div></div>";
        cadena = cadena + pintarResumen(resumen);
        $(selector).html(cadena);

        $("#btnEditarPerfil").on("click", function () {
            alEditar();
        });
    };

    this.mostrarEdicion = function (usuario, alGuardar, alCancelar) {
        let cadena = '<div class="card tarjeta tarjeta-detalle"><div class="card-body">';
        cadena = cadena + '<h4 class="card-title">Editar perfil</h4>';
        cadena = cadena + '<form id="formEditarPerfil" novalidate>';
        cadena = cadena + '<div class="form-group"><label for="nickPerfil">Nick</label>';
        cadena = cadena + '<input type="text" class="form-control campo-gris" id="nickPerfil" value="' + Html.escapar(usuario.nick) + '" required></div>';
        cadena = cadena + '<div class="form-group"><label for="emailPerfil">Email</label>';
        cadena = cadena + '<input type="email" class="form-control campo-gris" id="emailPerfil" value="' + Html.escapar(usuario.email) + '" required></div>';
        cadena = cadena + '<hr class="separador-perfil">';
        cadena = cadena + '<p class="texto-suave-perfil">Cambiar contraseña (opcional)</p>';
        if (usuario.origen === "google") {
            cadena = cadena + '<p class="texto-suave-perfil">Tu cuenta usa Google; no puedes cambiar una contraseña local desde aquí.</p>';
        } else {
            cadena = cadena + '<div class="form-group"><label for="passwordActual">Contraseña actual</label>';
            cadena = cadena + '<input type="password" class="form-control campo-gris" id="passwordActual" autocomplete="current-password"></div>';
            cadena = cadena + '<div class="form-group"><label for="passwordNueva">Nueva contraseña</label>';
            cadena = cadena + '<input type="password" class="form-control campo-gris" id="passwordNueva" autocomplete="new-password"></div>';
            cadena = cadena + '<div class="form-group"><label for="confirmarPasswordPerfil">Confirmar nueva contraseña</label>';
            cadena = cadena + '<input type="password" class="form-control campo-gris" id="confirmarPasswordPerfil" autocomplete="new-password"></div>';
        }
        cadena = cadena + '<div class="fila-acciones-centrada mt-3">';
        cadena = cadena + '<button type="button" id="btnCancelarPerfil" class="btn btn-outline-oliva">Cancelar</button>';
        cadena = cadena + '<button type="submit" id="btnGuardarPerfil" class="btn btn-oliva">Guardar</button>';
        cadena = cadena + "</div></form></div></div>";
        $(selector).html(cadena);

        $("#formEditarPerfil").on("submit", function (evento) {
            evento.preventDefault();
            alGuardar({
                nick: $("#nickPerfil").val().trim(),
                email: $("#emailPerfil").val().trim(),
                passwordActual: $("#passwordActual").length ? $("#passwordActual").val() : "",
                passwordNueva: $("#passwordNueva").length ? $("#passwordNueva").val() : "",
                confirmarPassword: $("#confirmarPasswordPerfil").length ? $("#confirmarPasswordPerfil").val() : ""
            });
        });
        $("#btnCancelarPerfil").on("click", function () {
            alCancelar();
        });
    };

    this.habilitar = function (habilitado) {
        $("#btnGuardarPerfil").prop("disabled", !habilitado);
    };

    function fila(etiqueta, valor) {
        return '<div class="detalle-fila"><span class="detalle-etiqueta">' + Html.escapar(etiqueta)
            + '</span><span class="detalle-valor">' + Html.escapar(valor) + "</span></div>";
    }
}

function pintarResumen(resumen) {
    if (!resumen || resumen.error) return "";
    let cadena = '<section class="resumen-perfil" aria-label="Tu resumen">';
    cadena = cadena + "<h3>Tu resumen</h3>";
    cadena = cadena + '<p class="texto-suave-perfil">Un vistazo a cómo ves el cine y cómo juegas al Match.</p>';
    cadena = cadena + '<div class="rejilla-resumen">';
    cadena = cadena + tarjeta("Género favorito", resumen.generoFavorito || "Aún sin datos", "El que más aparece en tus valoraciones y pendientes");
    cadena = cadena + tarjeta("Tu nota media", textoNota(resumen), textoEstilo(resumen.estiloNota, resumen.mediaGlobal));
    cadena = cadena + tarjeta("Mejor valorada", textoTitulo(resumen.mejorValorada), resumen.mejorValorada ? (resumen.mejorValorada.puntuacion + " ★") : "Sin valoraciones");
    cadena = cadena + tarjeta("Peor valorada", textoTitulo(resumen.peorValorada), resumen.peorValorada ? (resumen.peorValorada.puntuacion + " ★") : "Sin valoraciones");
    cadena = cadena + tarjeta("Pendientes", String((resumen.pendientes && resumen.pendientes.total) || 0),
        resumen.pendientes && resumen.pendientes.plataformaFavorita
            ? ("Más en " + resumen.pendientes.plataformaFavorita)
            : "Sin plataforma mayoritaria");
    cadena = cadena + tarjeta("Match", ((resumen.match && resumen.match.partidas) || 0) + " partidas", textoMatch(resumen.match));
    cadena = cadena + tarjeta("Comunidad", String((resumen.comunidad && resumen.comunidad.comentarios) || 0) + " comentarios",
        ((resumen.comunidad && resumen.comunidad.meGustaRecibidos) || 0) + " me gusta en tus reseñas");
    if (resumen.match && resumen.match.companeroHabitual) {
        cadena = cadena + tarjeta("Compañero habitual", resumen.match.companeroHabitual,
            resumen.match.peliculaMasCoincidencias
                ? ("Más coincidencias: " + resumen.match.peliculaMasCoincidencias.titulo)
                : "Todavía sin coincidencias");
    }
    cadena = cadena + "</div></section>";
    return cadena;
}

function tarjeta(titulo, dato, detalle) {
    let cadena = '<article class="tarjeta-resumen">';
    cadena = cadena + '<p class="tarjeta-resumen-etiqueta">' + Html.escapar(titulo) + "</p>";
    cadena = cadena + '<p class="tarjeta-resumen-dato">' + Html.escapar(dato) + "</p>";
    if (detalle) cadena = cadena + '<p class="tarjeta-resumen-detalle">' + Html.escapar(detalle) + "</p>";
    cadena = cadena + "</article>";
    return cadena;
}

function textoNota(resumen) {
    if (resumen.notaMedia === null || resumen.notaMedia === undefined) return "Sin notas";
    return String(resumen.notaMedia).replace(".", ",") + " ★";
}

function textoEstilo(estilo, mediaGlobal) {
    if (!estilo) return "Valora algo para ver tu estilo";
    let base = estilo === "generoso" ? "Eres generoso" : (estilo === "exigente" ? "Eres exigente" : "Estás equilibrado");
    if (mediaGlobal === null || mediaGlobal === undefined) return base;
    return base + " · media global " + String(mediaGlobal).replace(".", ",") + " ★";
}

function textoTitulo(ficha) {
    return ficha && ficha.titulo ? ficha.titulo : "—";
}

function textoMatch(match) {
    if (!match || !match.partidas) return "Aún no has jugado";
    return match.porcentajeMatch + "% con match";
}
