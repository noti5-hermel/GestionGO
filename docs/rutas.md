# Rutas

La sección **Rutas** administra el catálogo de rutas de despacho. Cada ruta tiene un identificador, una descripción y, opcionalmente, una geocerca que puede usarse para filtrar clientes dentro de la ruta.

## Roles con acceso

Disponible para **Administrador**, **Facturación** y otros roles no restringidos. No aparece para Verificador, Motorista, Auxiliar ni roles operativos restringidos.

## Vista general

![Listado de rutas](img/rutas/01-listado.png)
*Figura 1. Catálogo de rutas con paginación y acciones.*

La tabla muestra **ID Ruta**, **Descripción**, **Geocerca Asignada** (Sí/No) y **Acciones**. La paginación muestra de 10 en 10 rutas.

## Crear o editar una ruta

![Formulario de ruta](img/rutas/02-nueva-ruta.png)
*Figura 2. Formulario para añadir o editar una ruta.*

1. Haz clic en **Añadir Ruta** o en el icono de lápiz de una ruta existente.
2. Completa los campos:
   - **ID Ruta**: identificador único, por ejemplo `R-01`. En edición no se puede cambiar.
   - **Descripción**: nombre descriptivo de la ruta, por ejemplo `Ruta hacia las ciudades del este`.
   - **Geocerca (Opcional)**: polígono en formato WKT, por ejemplo `POLYGON((long1 lat1, ...))` o `GEOMETRYCOLLECTION(POLYGON(...))`.
3. Haz clic en **Guardar Ruta** o **Guardar Cambios**.

Si el formato de la geocerca no es válido, verás un mensaje de error al guardar.

!!! tip "Descripción de la ruta e importación"
    La importación de facturas desde Excel busca la ruta por su **descripción**. Mantén descripciones claras y estables para que las hojas de Excel se asocien correctamente.

## Usos de la ruta

- **Clientes**: el campo Ruta del cliente referencia el ID de la ruta.
- **Despachos**: el formulario de despacho permite seleccionar la ruta.
- **Facturación por Despacho**: la asignación masiva usa la geocerca de la ruta (si está configurada) para filtrar clientes que pertenecen a la ruta.
- **Importación de facturación**: cada hoja del Excel indica en la fila 1 el nombre de la ruta y la fecha del despacho.

## Eliminar una ruta

Haz clic en el icono de papelera y confirma. Si la ruta está asociada a despachos u otros registros, el sistema muestra **No se puede eliminar la ruta porque está asociada a otros registros.**
