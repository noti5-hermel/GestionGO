# Iniciar sesión

La pantalla de inicio de sesión es la entrada a **GestiónGo**. Cada usuario accede con su correo electrónico y su contraseña personal; el rol asignado determina las secciones que verá y las acciones que podrá realizar.

## Vista general

![Pantalla de inicio de sesión de GestiónGo](img/login/01-inicio-sesion.png)
*Figura 1. Formulario de inicio de sesión.*

## Iniciar sesión

1. Abre la aplicación en el navegador e ingresa a la pantalla de inicio de sesión.
2. Escribe tu **Correo Electrónico**.
3. Escribe tu **Contraseña**. Por seguridad, los caracteres se muestran ocultos.
4. Haz clic en **Iniciar Sesión** o presiona `Enter`.

Si las credenciales son correctas, la aplicación guarda la sesión en el navegador y te redirige a la pantalla inicial de tu rol:

| Rol | Pantalla inicial |
| --- | --- |
| Administrador | **Dashboard** (`/`) |
| Verificador | **Generación de Ruta** (`/route-generation`) |
| Motorista, Auxiliar y roles operativos restringidos | **Despachos** (`/shipments`) |
| Facturación | **Facturación** (`/invoicing`) |

!!! warning "Credenciales incorrectas"
    Si el correo o la contraseña no coinciden, verás el mensaje **Correo o contraseña incorrectos**. Revisa los datos o solicita al administrador que restablezca tu contraseña.

## Crear el primer usuario administrador

La primera vez que se abre el sistema, si todavía no existen usuarios, la pantalla muestra el formulario **Crear Primer Usuario**.

![Formulario para crear el primer usuario administrador](img/login/02-primer-usuario.png)
*Figura 2. Creación del primer usuario cuando la base de usuarios está vacía.*

1. Escribe tu **Nombre Completo**.
2. Escribe tu **Correo Electrónico**.
3. Define una **Contraseña**.
4. Haz clic en **Crear Usuario Administrador**.

El sistema crea el usuario con rol de administrador y te permite ingresar. A partir de ese momento, la pantalla vuelve a mostrar el formulario normal de inicio de sesión.

!!! note "Contraseñas"
    Las contraseñas se almacenan de forma cifrada mediante un hash HMAC-SHA256; nunca se guardan ni se muestran en texto plano. La clave de cifrado se configura en el servidor.

## ¿Olvidaste tu contraseña?

En la pantalla de inicio de sesión aparece el enlace **¿Olvidaste tu contraseña?**. Actualmente este enlace no completa un proceso automático de recuperación: si no recuerdas tu contraseña, solicita a un administrador que la restablezca desde la sección **Usuarios**.

## Cerrar sesión

Para salir de la aplicación, haz clic en el botón **Cerrar Sesión** ubicado en la parte inferior de la barra lateral. La sesión se elimina del navegador y volverás a la pantalla de inicio de sesión.

!!! tip "Buenas prácticas de seguridad"
    - No compartas tu usuario ni tu contraseña.
    - Cierra sesión al terminar de usar un equipo compartido.
    - Si cambias tu contraseña o tu rol, vuelve a iniciar sesión para que la aplicación cargue los permisos actualizados.
