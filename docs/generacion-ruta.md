# Generación de Ruta

La sección **Generación de Ruta** permite buscar clientes, seleccionar una o varias sucursales y generar una vista previa de la ruta en el mapa. También permite exportar la ruta a Google Maps.

## Roles con acceso

Disponible para **Administrador**, **Verificador**, **Facturación**, **Motorista**, **Auxiliar** y otros roles no restringidos. Los roles Bodega, Reparto, Asist. Admon., Gerente Admon. y Cobros no ven esta sección.

## Vista general

![Selección de clientes en Generación de Ruta](img/generacion-ruta/01-seleccion.png)
*Figura 1. Panel de selección de clientes y botones para generar o exportar la ruta.*

La pantalla se divide en dos áreas:

- **Izquierda**: buscador de clientes, lista de seleccionados y botones **Generar Ruta** y **Exportar a Maps**.
- **Derecha**: tarjeta **Ruta Generada** con el mapa y la lista **Puntos de Entrega**.

## Generar una ruta

1. En el buscador, escribe el **código o nombre del cliente**. Solo aparecen clientes que tienen al menos una geocerca activa.
2. Haz clic en el cliente para agregarlo a la lista **Seleccionados**.
   - Si el cliente tiene una sola geocerca, se agrega directamente.
   - Si tiene varias sucursales, se abre el diálogo **Seleccionar geocercas**.
3. Repite el proceso para agregar todos los clientes que necesites. Puedes quitar un cliente con el icono **X**.
4. Haz clic en **Generar Ruta**.

![Ruta generada con mapa y puntos de entrega](img/generacion-ruta/02-ruta-generada.png)
*Figura 2. Vista previa de la ruta con el mapa y la lista ordenada de puntos de entrega.*

La ruta respeta el orden en que agregaste los clientes y sucursales. El mapa muestra los marcadores numerados y la polilínea calculada con Google Routes API; debajo se lista cada punto con el nombre del cliente, código y sucursal.

!!! note "Orden de la ruta"
    En esta pantalla la ruta se dibuja en el orden de la lista de seleccionados; no se reordena automáticamente. Para una ruta optimizada por Google o por el algoritmo local, usa **Orden de Visita** en el detalle del despacho o **Mapa de Rutas**.

## Seleccionar varias sucursales de un cliente

![Selector de geocercas](img/generacion-ruta/03-selector-geocercas.png)
*Figura 3. Diálogo para elegir una o varias sucursales de un cliente.*

1. Al seleccionar un cliente con varias geocercas se abre el diálogo **Seleccionar geocercas**.
2. Marca una o varias sucursales. La sucursal primaria aparece preseleccionada.
3. Haz clic en **Agregar seleccionada(s)**.

Cada sucursal seleccionada se trata como una parada independiente de la ruta.

## Exportar a Google Maps

Haz clic en **Exportar a Maps** para abrir Google Maps en una pestaña nueva.

- El **primer cliente** de la lista es el origen.
- El **último cliente** es el destino.
- Los clientes intermedios se agregan como paradas.

Si no hay clientes seleccionados, verás el aviso **Sin selección**.

## Abrir desde el detalle de un despacho

El botón **Generar Ruta** de una factura abre esta pantalla con el parámetro `?customer=<código>`. La aplicación busca al cliente y:

- Si tiene una sola geocerca, la agrega y genera la ruta automáticamente.
- Si tiene varias, abre el selector de geocercas.
- Si no tiene geocerca activa, muestra **Cliente sin geocerca**.

!!! tip "Textos con caracteres especiales"
    En la versión actual algunos títulos de esta pantalla pueden mostrarse con caracteres mal codificados (por ejemplo, `SelecciÃ³n` o `cÃ³digo`). Corresponden a los mismos controles descritos aquí y no afectan el funcionamiento de la ruta.
