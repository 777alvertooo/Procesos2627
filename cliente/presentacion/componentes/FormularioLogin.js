function FormularioLogin(selector) {
    let accesoRapido = new AccesoRapido();
    let fondoCine = new FondoCine();

    this.mostrar = function (alEnviar, alIrARegistro, alOlvidar) {
        let cadena = '<div id="mLogin" class="pantalla-auth pantalla-login">';
        cadena = cadena + fondoCine.cadena();
        cadena = cadena + '<div class="tarjeta-login">';
        cadena = cadena + '<div class="auth-cabecera">';
        cadena = cadena + Html.marcaAuth();
        cadena = cadena + avatarCuenta();
        cadena = cadena + '<h1 class="titulo-auth">Iniciar sesión</h1>';
        cadena = cadena + "</div>";
        cadena = cadena + '<form id="formLogin" novalidate>';
        cadena = cadena + '<div class="form-group"><label for="email">Email</label>';
        cadena = cadena + '<input type="email" class="form-control campo-gris" id="email" autocomplete="email" required></div>';
        cadena = cadena + '<div class="form-group"><label for="password">Contraseña</label>';
        cadena = cadena + '<input type="password" class="form-control campo-gris" id="password" autocomplete="current-password" required></div>';
        cadena = cadena + '<p class="enlace-olvido-login"><button type="button" id="btnOlvidar" class="btn-enlace">¿Has olvidado tu contraseña?</button></p>';
        cadena = cadena + '<button id="btnLogin" type="submit" class="btn btn-oliva btn-login-principal">Iniciar sesión</button>';
        cadena = cadena + '<p class="bloque-registro-login">¿No eres usuario? ';
        cadena = cadena + '<button type="button" id="btnIrRegistro" class="btn-enlace">Regístrate</button></p>';
        cadena = cadena + "</form>";
        cadena = cadena + accesoRapido.cadena();
        cadena = cadena + "</div></div>";
        $(selector).html(cadena);
        fondoCine.activar();

        $("#formLogin").on("submit", function (evento) {
            evento.preventDefault();
            alEnviar($("#email").val().trim(), $("#password").val());
        });
        $("#btnIrRegistro").on("click", function () {
            alIrARegistro();
        });
        $("#btnOlvidar").on("click", function () {
            alOlvidar();
        });
    };

    this.habilitar = function (habilitado) {
        $("#btnLogin").prop("disabled", !habilitado);
    };

    function avatarCuenta() {
        return '<div class="avatar-cuenta" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="24" r="12" fill="#111"/><path d="M12 54c2-14 12-20 20-20s18 6 20 20" fill="#111"/></svg></div>';
    }
}
