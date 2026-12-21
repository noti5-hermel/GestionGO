# Usuarios

La sección **Usuarios** permite crear, editar y eliminar las cuentas que inician sesión en GestiónGo y asignarles un rol. Desde el grupo **Administración** también se accede a **Test de Imágenes**, una herramienta de diagnóstico para comprobar la carga de archivos en Supabase Storage.

## Roles con acceso

La sección está disponible en el grupo **Administración** para usuarios con rol **Administrador**. Las acciones de crear, editar y eliminar se ocultan si el rol de la sesión es exactamente `usuariofacturacion`; en ese caso la pantalla queda solo de consulta.

## Vista general

![Listado de usuarios con rol y acciones](img/usuarios/01-listado.png)
*Figura 1. Listado de usuarios con las columnas ID Usuario, Nombre, Email, Rol y Acciones.*

La tabla muestra el **ID Usuario**, el **Nombre**, el **Email**, el **Rol** asignado y las acciones disponibles. En el pie se indica cuántos usuarios se están mostrando.

## Añadir un usuario

1. Haz clic en **Añadir Usuario**.
2. En el diálogo **Añadir Nuevo Usuario**, completa:
   - **Nombre**: nombre completo de la persona, por ejemplo `Juan Pérez`.
   - **Correo Electrónico**: correo válido, por ejemplo `juan.perez@example.com`.
   - **Contraseña**: mínimo 6 caracteres. Es obligatoria al crear un usuario.
   - **Rol de Usuario**: selecciona un rol de la lista desplegable.
3. Haz clic en **Guardar Usuario**.

![Formulario para añadir un usuario](img/usuarios/02-nuevo-usuario.png)
*Figura 2. Diálogo para crear un usuario con nombre, correo, contraseña y rol.*

!!! note "Validaciones del formulario"
    El nombre es obligatorio, el correo debe tener un formato válido y la contraseña debe tener al menos 6 caracteres. Si intentas crear un usuario sin contraseña, el sistema muestra **La contraseña es requerida para nuevos usuarios.**

!!! info "Almacenamiento de contraseñas"
    La contraseña no se guarda en texto plano: se almacena como un hash HMAC-SHA256. Al crear un usuario o restablecer su contraseña, asigna una contraseña temporal y comunícala por un medio seguro.

## Editar un usuario

1. Haz clic en el icono de lápiz de la fila del usuario.
2. En el diálogo **Editar Usuario**, modifica el nombre, el correo o el rol según sea necesario.
3. Si no deseas cambiar la contraseña, deja el campo **Contraseña** en blanco. Para reemplazarla, escribe una nueva de al menos 6 caracteres.
4. Haz clic en **Guardar Cambios**.

El campo **ID Usuario** se muestra deshabilitado durante la edición y no se puede modificar.

!!! warning "Cambios de rol"
    El rol se guarda en la sesión del navegador al iniciar sesión. Si cambias el rol de un usuario, pídele que cierre sesión y vuelva a entrar para que vea el menú y los permisos actualizados. Consulta [Roles y permisos](roles-permisos.md) para entender qué permite cada rol.

## Eliminar un usuario

1. Haz clic en el icono de papelera de la fila del usuario.
2. Confirma la acción en el diálogo **¿Está seguro?**. Esta acción elimina el usuario de forma permanente.

Si el usuario está asociado a otros registros, el sistema no permite eliminarlo y muestra **No se puede eliminar el usuario porque está asociado a otros registros.**

## Test de Imágenes

**Test de Imágenes** es una pantalla de diagnóstico para verificar que el bucket `comprobante` de Supabase Storage esté disponible y que sus políticas de seguridad (RLS) permitan listar, subir y eliminar archivos.

![Prueba de carga de imágenes](img/usuarios/03-test-imagenes.png)
*Figura 3. Pantalla de prueba de carga de imágenes en el bucket `comprobante` (captura opcional).*

1. Abre **Test de Imágenes** en el grupo **Administración**.
2. Selecciona una imagen en el campo de archivo.
3. Haz clic en **Subir Imagen**. El botón cambia a **Subiendo...** mientras se realiza la carga.
4. La imagen aparece en la tabla con su **Vista Previa**, su **Nombre del Archivo** y un enlace **Ver imagen** en la columna **URL Pública**.
5. Para eliminar una imagen de prueba, haz clic en el icono de papelera y confirma en **¿Está seguro?**.

La tabla se actualiza con los archivos más recientes primero y en el pie se muestra el total de imágenes.

!!! warning "Bucket y permisos"
    Si aparece un error al listar, subir o eliminar, verifica que el bucket `comprobante` exista y que sus políticas RLS permitan las operaciones `select`, `insert` y `delete`. Usa esta pantalla solo con imágenes de prueba y elimínalas cuando termines; los comprobantes de las entregas se gestionan desde el [Detalle de despacho](detalle-despacho.md).
