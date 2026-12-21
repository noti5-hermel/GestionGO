# Clientes

La sección **Clientes** permite administrar la base de clientes: crear, editar, eliminar, buscar, filtrar, importar desde Excel y gestionar las geocercas o sucursales de cada cliente.

## Roles con acceso

Disponible para **Administrador**, **Facturación**, **Asist. Admon.** y otros roles no restringidos. Los roles Motorista, Auxiliar, Bodega, Reparto, Gerente Admon. y Cobros no ven esta sección en el menú.

## Vista general

![Listado de clientes con filtros y acciones](img/clientes/01-listado.png)
*Figura 1. Listado de clientes con búsqueda, filtros y botones de importación.*

En la parte superior encontrarás:

- **Descargar Plantilla**: descarga el archivo `plantilla_clientes.xlsx`.
- **Importar**: carga un archivo Excel con clientes.
- **Añadir Cliente**: abre el formulario para crear un cliente.

La tabla muestra **Código**, **Nombre**, **Ruta**, **Impuesto**, **Térm. Pago** y **Foto Sucursal**. En la columna **Acciones** puedes abrir las geocercas del cliente, editarlo o eliminarlo.

Puedes buscar por código o nombre y filtrar por ruta, término de pago e impuesto. El botón **Limpiar Filtros** restablece los filtros y la paginación muestra de 10 en 10 registros.

## Crear o editar un cliente

![Formulario de cliente](img/clientes/02-nuevo-cliente.png)
*Figura 2. Formulario para añadir o editar un cliente.*

1. Haz clic en **Añadir Cliente** o en el icono de lápiz de un cliente existente.
2. Completa los campos:
   - **Código Cliente**: identificador único. En edición no se puede modificar.
   - **Nombre**: nombre del cliente.
   - **Ruta**: número o ID de la ruta asignada. Debe corresponder a una ruta registrada en **Rutas**.
   - **Impuesto**: selecciona el tipo de impuesto del catálogo.
   - **Término de Pago**: selecciona el término del catálogo.
   - **Actualizar desde Coordenadas (lat, lon)**: opcional. Escribe las coordenadas en formato `latitud, longitud` (por ejemplo `13.7115, -89.2238`). Se guarda la última ubicación conocida y se solicita la generación de geocercas faltantes.
   - **Foto de Sucursal**: opcional. Puedes subir, cambiar o eliminar una imagen; se asocia a la geocerca primaria del cliente.
3. Si estás editando, también verás en modo de solo lectura la **Geocerca** y la **Última Ubicación Conocida**.
4. Haz clic en **Guardar Cliente** o **Guardar Cambios**.

!!! tip "Antes de crear clientes"
    Registra primero las rutas, los impuestos y los términos de pago en **Catálogos** y **Configuración**. Así podrás seleccionar valores válidos en el formulario y en la importación.

## Gestionar las geocercas del cliente

Un cliente puede tener varias sucursales o geocercas. La geocerca **primaria** es la activa con el menor número (`numero_geocerca`); se usa por defecto en entregas, rutas y mapas.

1. En la fila del cliente, haz clic en el icono de ubicación (**Geocercas**).
2. Se abre el diálogo **Geocercas del cliente**, con la tabla de sucursales del cliente.
3. Para agregar una sucursal, completa la parte inferior:
   - **Nombre sucursal**: por ejemplo, `Sucursal Centro`.
   - **Número**: número de prioridad; el menor número activo será la geocerca primaria.
   - **Activa**: activa o desactiva la sucursal.
   - **Coordenadas (lat, lon)**: genera automáticamente un polígono circular de 300 m y actualiza la última ubicación conocida del cliente. Tiene prioridad sobre el WKT manual.
   - **Geocerca manual (WKT)**: polígono en formato WKT, por ejemplo `SRID=4326;POLYGON((...))`. Déjalo vacío si usaste coordenadas.
4. Haz clic en **Agregar geocerca**.
5. Para editar una sucursal, usa el icono de lápiz; para eliminarla, usa el icono de papelera.
6. Cierra el diálogo con **Cerrar**.

![Diálogo de geocercas del cliente](img/clientes/03-geocercas-cliente.png)
*Figura 3. Gestión de sucursales y geocercas de un cliente.*

!!! warning "Geocercas inactivas"
    Solo las geocercas con **Activa** encendida se consideran para entregas, rutas y mapas. Si desactivas una sucursal, las entregas que la tenían asignada usarán la geocerca primaria disponible.

## Importar clientes desde Excel

1. Haz clic en **Descargar Plantilla** y guarda `plantilla_clientes.xlsx`.
2. Completa la primera hoja con estas columnas exactas:

    | Código Cliente | Nombre Cliente | Ruta | ID Impuesto | ID Término Pago |
    | --- | --- | --- | --- | --- |
    | C001 | Cliente de Ejemplo | 15 | 1 | 2 |

3. Haz clic en **Importar** y selecciona el archivo `.xlsx` o `.xls`.
4. El sistema valida las columnas y guarda los clientes: crea los nuevos y actualiza los existentes por **Código Cliente**.

!!! note "Validación de la importación"
    - **Código Cliente** y **Nombre Cliente** son obligatorios.
    - **Ruta**, **ID Impuesto** e **ID Término Pago** se interpretan como números. Si un ID no existe en los catálogos, el campo queda vacío.
    - La importación lee la primera hoja del archivo.
    - Si los encabezados no coinciden, verás el mensaje de archivo vacío o inválido con la lista de encabezados esperados.

## Eliminar un cliente

Haz clic en el icono de papelera y confirma la acción. La eliminación es permanente. Si el cliente tiene facturas, despachos u otros registros relacionados, la base de datos puede rechazar la operación para proteger la integridad de los datos.
