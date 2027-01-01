function ListaPendientes(selector) {
    this.mostrar = function (pendientes, listas, acciones) {
        let cadena = '<div class="lista-pendientes">';
        cadena = cadena + '<h1 class="titulo-vista">Pendientes de ver</h1>';
        if (!pendientes.length) {
            cadena = cadena + '<p class="texto-vista">Todavía no tienes títulos en la lista. Márcalos con el marcador del cartel.</p>';
        } else {
            cadena = cadena + rejilla(pendientes, true);
        }
        cadena = cadena + bloqueListas(listas || []);
        cadena = cadena + "</div>";
        $(selector).html(cadena);
        $(".btn-puntuar").on("click", function () { acciones.alPuntuar($(this).attr("data-id")); });
        $(".btn-papelera").on("click", function () { acciones.alQuitar($(this).attr("data-id")); });
        $(".btn-abrir-lista").on("click", function () { acciones.alAbrirLista($(this).attr("data-id")); });
        $(".btn-borrar-lista").on("click", function (evento) {
            evento.stopPropagation();
            acciones.alBorrarLista($(this).attr("data-id"), $(this).attr("data-nombre"));
        });
        $("#formCrearLista").on("submit", function (evento) {
            evento.preventDefault();
            acciones.alCrearLista($("#nombreLista").val());
        });
    };

    this.mostrarLista = function (lista, acciones) {
        let cadena = '<div class="lista-pendientes">';
        cadena = cadena + '<button type="button" id="btnVolverListas" class="btn-volver" aria-label="Volver">';
        cadena = cadena + '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.4 4.6 8 12l7.4 7.4-1.4 1.4L5.2 12 14 3.2z"></path></svg>';
        cadena = cadena + "</button>";
        cadena = cadena + '<h1 class="titulo-vista">' + Html.escapar(lista.nombre) + "</h1>";
        cadena = cadena + '<p class="texto-vista">Añade títulos desde la ficha. Esta lista es tuya, aparte de pendientes.</p>';
        cadena = cadena + '<button type="button" class="btn btn-outline-oliva btn-sm btn-borrar-lista" data-id="' + Html.escapar(lista.id) + '" data-nombre="' + Html.escapar(lista.nombre) + '">Borrar lista</button>';
        if (!(lista.titulos || []).length) {
            cadena = cadena + '<p class="texto-vista">Todavía no hay títulos en esta lista.</p>';
        } else {
            cadena = cadena + rejilla(lista.titulos, false);
        }
        cadena = cadena + "</div>";
        $(selector).html(cadena);
        $("#btnVolverListas").on("click", acciones.alVolver);
        $(".btn-puntuar").on("click", function () { acciones.alPuntuar($(this).attr("data-id")); });
        $(".btn-papelera").on("click", function () { acciones.alQuitar($(this).attr("data-id")); });
        $(".btn-borrar-lista").on("click", function () {
            acciones.alBorrarLista($(this).attr("data-id"), $(this).attr("data-nombre"));
        });
    };

    function bloqueListas(listas) {
        let cadena = '<section class="bloque-listas">';
        cadena = cadena + '<h2 class="titulo-vista">Tus listas</h2>';
        cadena = cadena + '<p class="texto-vista">Crea listas con nombre, como «Para el finde», «Con mi hermana» o «Terror».</p>';
        cadena = cadena + '<form id="formCrearLista" class="form-crear-lista">';
        cadena = cadena + '<input id="nombreLista" class="campo-nombre-lista" type="text" maxlength="40" placeholder="Nombre de la lista">';
        cadena = cadena + '<button type="submit" class="btn btn-oliva btn-sm">Crear lista</button>';
        cadena = cadena + "</form>";
        if (!listas.length) {
            cadena = cadena + '<p class="texto-vista">Todavía no tienes listas propias.</p>';
        } else {
            cadena = cadena + '<div class="rejilla-listas">';
            listas.forEach(function (lista) {
                cadena = cadena + '<article class="tarjeta-lista-propia">';
                cadena = cadena + '<button type="button" class="btn-abrir-lista" data-id="' + Html.escapar(lista.id) + '">';
                cadena = cadena + "<h3>" + Html.escapar(lista.nombre) + "</h3>";
                cadena = cadena + '<p class="donde-ver">' + lista.total + (lista.total === 1 ? " título" : " títulos") + "</p>";
                cadena = cadena + "</button>";
                cadena = cadena + '<button type="button" class="btn-papelera btn-borrar-lista" data-id="' + Html.escapar(lista.id) + '" data-nombre="' + Html.escapar(lista.nombre) + '" aria-label="Borrar lista">';
                cadena = cadena + '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h5v2H4V5h4l1-2zm-1 6h2v10H8V9zm4 0h2v10h-2V9zm4 0h2v10h-2V9zM7 21h10l1-12H6l1 12z"></path></svg>';
                cadena = cadena + "</button></article>";
            });
            cadena = cadena + "</div>";
        }
        cadena = cadena + "</section>";
        return cadena;
    }

    function rejilla(titulos, esPendiente) {
        let cadena = '<div class="rejilla-pendientes">';
        titulos.forEach(function (pelicula) {
            cadena = cadena + '<article class="tarjeta-pendiente">';
            cadena = cadena + '<img src="' + Html.escapar(pelicula.cartel) + '" alt="Cartel de ' + Html.escapar(pelicula.titulo) + '">';
            cadena = cadena + "<div>";
            cadena = cadena + "<h2>" + Html.escapar(pelicula.titulo) + "</h2>";
            cadena = cadena + '<p class="donde-ver">' + Html.escapar(pelicula.dondeVer) + "</p>";
            cadena = cadena + '<div class="acciones-pendiente">';
            cadena = cadena + '<button type="button" class="btn btn-oliva btn-sm btn-puntuar" data-id="' + Html.escapar(pelicula.id) + '">Puntuar</button>';
            cadena = cadena + '<button type="button" class="btn-papelera" data-id="' + Html.escapar(pelicula.id) + '" aria-label="' + (esPendiente ? "Quitar de la lista" : "Quitar de esta lista") + '">';
            cadena = cadena + '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h5v2H4V5h4l1-2zm-1 6h2v10H8V9zm4 0h2v10h-2V9zm4 0h2v10h-2V9zM7 21h10l1-12H6l1 12z"></path></svg>';
            cadena = cadena + "</button></div></div></article>";
        });
        cadena = cadena + "</div>";
        return cadena;
    }
}
