# Mapa de Rutas

El **Mapa de Rutas** muestra las geocercas y la ruta de un despacho sobre OpenStreetMap. Los marcadores y polígonos se colorean según el estado de pago y se numeran según el orden de visita.

## Roles con acceso

Disponible para **Administrador**, **Facturación**, **Motorista**, **Auxiliar** y otros roles no restringidos. Los roles Bodega, Reparto, Asist. Admon., Gerente Admon., Cobros y Verificador no ven esta sección.

- **Motorista y Auxiliar**: solo ven los despachos donde están asignados y el mapa oculta los polígonos de las geocercas.
- **Resto de roles**: ven todos los despachos de la fecha seleccionada y los polígonos de las geocercas.

## Vista general

![Mapa de rutas de un despacho](img/mapa-rutas/01-mapa.png)
*Figura 1. Mapa con la ruta sugerida, la bodega y los marcadores de los clientes.*

En la cabecera se eligen:

- **Fecha**: por defecto la fecha actual.
- **Despacho**: lista de despachos de esa fecha. Para motoristas y auxiliares solo aparecen sus despachos asignados.

Si no hay despachos en la fecha, el desplegable muestra **No hay despachos en esta fecha** (o **Sin despachos asignados** para motoristas y auxiliares). Si no hay ninguno seleccionado, el mapa muestra el mensaje correspondiente.

## Elementos del mapa

| Elemento | Significado |
| --- | --- |
| **Círculo azul** | Bodega, punto de partida y destino de la ruta sugerida. |
| **Línea morada con borde blanco** | Ruta sugerida calculada con Google Routes API. |
| **Marcador numerado verde** | Parada con factura pagada (`state = true`). |
| **Marcador numerado rojo** | Parada con factura pendiente. |
| **Polígono verde o rojo** | Geocerca de la parada, del mismo color que su estado de pago. |
| **Etiqueta permanente** | Nombre del cliente, sucursal, código y factura. |

Al hacer clic en un marcador se abre un popup con la foto de la sucursal (si existe), nombre del cliente, sucursal, código, factura, número de visita y estado **Pagado** o **Pendiente**.

![Popup de un cliente en el mapa](img/mapa-rutas/02-popup-cliente.png)
*Figura 2. Popup con la información de la parada y la foto de la sucursal.*

Haz clic en la foto del popup para ampliarla. El botón de la esquina superior derecha del mapa permite activar y salir de la pantalla completa.

## Ruta sugerida y caché

La ruta se calcula una sola vez y se reutiliza:

- **Caché en memoria** durante la sesión del navegador.
- **Caché persistente** en la tabla `despacho_ruta`, asociada al despacho y a un hash del recorrido.
- El hash incluye el orden exacto de las paradas, la bodega y si la bodega se muestra o no. Si agregas, quitas o reordenas paradas, la ruta se vuelve a calcular.
- Con **25 paradas o menos**, Google Routes API optimiza el orden y la aplicación guarda ese orden en las facturas del despacho.
- Con **más de 25 paradas**, el orden se calcula localmente (sin costo) y la polilínea se solicita a Google por tramos.
- Si el orden no cambia, al volver a abrir el mapa no se consume una nueva llamada a Google.

!!! note "Si la ruta no aparece"
    Si Google no responde o falta la clave de Maps, el mapa muestra un aviso en la parte inferior: **No se pudo calcular la ruta. Intentá de nuevo en unos segundos.** Los marcadores y geocercas siguen visibles aunque la línea de ruta no se pueda dibujar.

## Abrir desde el detalle del despacho

El botón **Ver en Mapa de Rutas** del detalle abre esta pantalla con la fecha y el despacho preseleccionados mediante los parámetros `fecha` y `despacho` de la URL.
