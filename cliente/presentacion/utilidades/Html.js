const Html = {
    // Escapa texto para insertarlo en HTML (contenido o atributos entre comillas).
    // jQuery solo convierte <, > y &; las comillas hay que marcarlas a mano.
    escapar: function (texto) {
        return $("<div>").text(texto === undefined || texto === null ? "" : String(texto)).html()
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    },
    marcaAuth: function () {
        return '<p class="marca-auth">Quelve</p>';
    }
};
