# Roles de Usuario

La sección **Roles de Usuario** permite administrar los nombres de los roles que después se asignan a los usuarios en **Usuarios**. El nombre del rol no es solo una etiqueta: la aplicación lo usa para decidir qué secciones aparecen en el menú y qué acciones puede realizar cada usuario.

## Roles con acceso

Disponible en el grupo **Administración** para usuarios con rol **Administrador**.

## Vista general

![Listado de roles de usuario](img/roles-usuario/01-listado.png)
*Figura 1. Listado de roles con ID, nombre del rol y acciones.*

La tabla muestra el **ID**, el **Nombre del Rol** y las acciones de editar y eliminar. En el pie se indica cuántos roles se están mostrando.

## Añadir un rol

1. Haz clic en **Añadir Rol**.
2. En el diálogo **Añadir Nuevo Rol**, completa:
   - **ID del Rol**: número entero que identifica al rol, por ejemplo `4`.
   - **Nombre del Rol**: nombre descriptivo, por ejemplo `Visitante`.
3. Haz clic en **Guardar Rol**.

![Formulario para añadir un rol](img/roles-usuario/02-nuevo-rol.png)
*Figura 2. Diálogo para crear un rol con su ID y nombre.*

## Editar un rol

1. Haz clic en el icono de lápiz de la fila del rol.
2. En el diálogo **Editar Rol**, modifica el **Nombre del Rol**. El campo **ID del Rol** está deshabilitado y no se puede cambiar.
3. Haz clic en **Guardar Cambios**.

!!! warning "Renombrar roles cambia permisos"
    El nombre del rol determina los permisos por coincidencia de palabras clave. Al renombrar un rol, todos los usuarios que lo tengan asignado verán cambiar su menú y sus permisos después de cerrar sesión y volver a entrar. Revisa el nuevo nombre antes de guardar.

## Eliminar un rol

1. Haz clic en el icono de papelera de la fila del rol.
2. Confirma la acción en el diálogo **¿Está seguro?**.

Si el rol está asignado a usuarios u otros registros, el sistema no permite eliminarlo y muestra **No se puede eliminar el rol porque está asociado a otros registros.**

## Cómo se interpretan los nombres de los roles

La aplicación compara el nombre del rol en minúsculas y busca palabras clave dentro del texto, por lo que es importante conservar los nombres o palabras clave esperadas:

| Palabra clave en el nombre | Efecto principal |
| --- | --- |
| `admin` | Acceso total, incluido **Dashboard** y el grupo **Administración**. |
| `verificador` | Menú con **Generación de Ruta** y **Geocercas**. |
| `facturacion` | Todos los módulos operativos y de catálogo, excepto **Dashboard**. |
| `motorista` o `auxiliar` | **Despachos**, **Generación de Ruta** y **Mapa de Rutas**. |
| `bodega`, `reparto`, `gerente.admon` o `cobros` | **Despachos**, con el filtro **Pendientes / Revisados** y su propia etapa de estado. |
| `asist.admon` | **Despachos** y **Clientes**. |

Los roles que no contienen ninguna de esas palabras clave ven todos los módulos excepto **Dashboard**.

!!! warning "Evita palabras clave accidentales"
    Como la comparación es por texto contenido, un nombre personalizado puede activar permisos sin querer. Por ejemplo, `administrativo` contiene `admin` y se comportaría como administrador. Al crear roles nuevos, usa nombres que no incluyan ninguna palabra clave reservada. Para el detalle de cada rol consulta [Roles y permisos](roles-permisos.md).
