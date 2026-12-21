# Geocercas

La sección **Geocercas** administra las geocercas y sucursales de todos los clientes en una sola tabla. Cada geocerca define la ubicación y el polígono que se usan para rutas, mapas y validación de entregas.

## Roles con acceso

Disponible para **Administrador**, **Verificador**, **Facturación** y otros roles no restringidos. Los roles Motorista, Auxiliar, Bodega, Reparto, Gerente Admon. y Cobros no ven esta sección.

## Vista general

![Listado de geocercas de clientes](img/geocercas/01-listado.png)
*Figura 1. Listado de geocercas con búsqueda, botón de generación y acciones.*

La pantalla muestra:

- **Generar faltantes**: ejecuta la generación automática de geocercas para clientes con ubicación conocida que aún no tienen geocerca.
- **Nueva geocerca**: abre el formulario para crear una geocerca manualmente.
- Búsqueda por código o nombre del cliente.
- Tabla con **Cliente**, **Sucursal**, **#**, **Activa**, **Geocerca** y **Acciones**.
- Paginación de 10 registros.

## Crear o editar una geocerca

![Formulario de nueva geocerca](img/geocercas/02-nueva-geocerca.png)
*Figura 2. Formulario para crear o editar una geocerca.*

1. Haz clic en **Nueva geocerca** o en el icono de lápiz de una fila.
2. Completa los campos:
   - **Cliente**: selecciona el cliente. En edición no se puede cambiar.
   - **Nombre sucursal**: nombre descriptivo, por ejemplo `Sucursal Centro`.
   - **Numero**: número entero mayor o igual a 1. El menor número entre las geocercas activas se considera la geocerca **primaria**.
   - **Activa**: interruptor para habilitar o deshabilitar la sucursal.
   - **Generar desde coordenadas (lat, lon)**: escribe `latitud, longitud` para generar un polígono circular de 300 m. Tiene prioridad sobre el WKT manual y actualiza la última ubicación conocida del cliente.
   - **Geocerca manual (WKT)**: pega un polígono en formato WKT, por ejemplo `SRID=4326;POLYGON((...))`.
3. Haz clic en **Guardar**.

!!! note "Geocerca obligatoria"
    Al crear una geocerca debes ingresar coordenadas o un WKT. Si editas una geocerca existente y dejas el campo WKT vacío, se conserva la geometría actual.

## Generar geocercas faltantes

Haz clic en **Generar faltantes**. El sistema busca clientes con última ubicación conocida que no tengan geocerca y crea las geocercas correspondientes.

- Si genera geocercas, verás un mensaje con la cantidad generada.
- Si no hay pendientes, verás **Nada que actualizar**.

## Reglas importantes

- **Solo las geocercas activas** se usan en rutas, mapas y entregas.
- La **geocerca primaria** de un cliente es la activa con menor `numero_geocerca`.
- La sucursal asignada a una entrega se guarda en la factura del despacho. Si no se asigna una sucursal específica, se usa la primaria.
- En el detalle de un despacho, solo **Administrador**, **Verificador** y **Facturación** pueden cambiar la sucursal de una entrega.
- El botón **Generar Ruta** de la aplicación usa la geocerca asignada a la entrega o, si no existe, la primaria del cliente.

## Eliminar una geocerca

Usa el icono de papelera y confirma la eliminación. Si la geocerca está siendo utilizada por entregas o registros relacionados, conviene verificar antes de eliminarla; si era la primaria, las entregas sin sucursal específica pasarán a usar la siguiente geocerca activa.
