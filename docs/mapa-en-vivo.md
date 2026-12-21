# Mapa en Vivo

El **Mapa en Vivo por Despacho** muestra la ubicación planificada de los clientes, la ruta sugerida, el recorrido real grabado por el motorista y su última ubicación conocida.

## Roles con acceso

Disponible para **Administrador**, **Facturación** y otros roles no restringidos. Motorista, Auxiliar, Verificador y los roles operativos restringidos no ven esta sección en el menú.

## Vista general

![Mapa en vivo de un despacho](img/mapa-en-vivo/01-mapa-en-vivo.png)
*Figura 1. Mapa en vivo con la ruta sugerida y el recorrido real del despacho.*

En la cabecera se muestran:

- **Fecha del Despacho**: por defecto la fecha actual.
- **Despacho**: lista de despachos de la fecha con el formato `ID | Ruta | Motorista`.

Si no hay despachos para la fecha, el desplegable muestra **No hay despachos para esta fecha**. Si no se ha seleccionado un despacho, el área del mapa indica **Por favor, seleccione un despacho para ver la ruta.**

## Elementos del mapa

| Elemento | Significado |
| --- | --- |
| **Línea morada con borde blanco** | Ruta sugerida planificada para el despacho. |
| **Línea naranja** | Recorrido real grabado por el motorista para ese despacho. |
| **Marcador naranja con etiqueta Motorista** | Última ubicación conocida del motorista. |
| **Círculo azul** | Bodega. |
| **Marcadores numerados verdes o rojos** | Paradas pagadas o pendientes, según el estado de la factura. |
| **Polígonos** | Geocercas de los clientes, coloreadas según el estado de pago. |
| **Popup** | Foto de sucursal, cliente, sucursal, código, factura, número de visita y estado. |

La ruta sugerida se calcula y cachea de la misma forma que en **Mapa de Rutas**: se guarda en memoria y en `despacho_ruta` con un hash del recorrido. Si el orden o las paradas cambian, se recalcula; si no cambian, se reutiliza la ruta guardada. La pantalla también permite activar la pantalla completa y ampliar las fotos desde el popup.

## Cómo se genera el recorrido real

- Al iniciar un despacho desde el **Detalle de despacho**, el motorista activa el rastreo de ubicación en su dispositivo.
- El rastreo automático en segundo plano está activo para usuarios con rol **Motorista** cuando hay un despacho activo en el navegador.
- Las coordenadas se guardan en la tabla `location_history` asociadas al `id_despacho`.
- La última ubicación conocida del motorista se consulta en `locations_motoristas`.
- Al seleccionar un despacho, el mapa dibuja la ruta planificada (morada) y el recorrido real (naranja).

!!! note "Actualización de la ubicación"
    La pantalla carga los datos del despacho al seleccionarlo. No hay actualización automática en tiempo real: para ver los puntos más recientes del recorrido, vuelve a seleccionar el despacho o recarga la página.

## Si no se ve el recorrido real

Revisa estos puntos:

1. Que el despacho tenga facturas con clientes y geocercas activas. Si no hay clientes con ubicación registrada, verás **El despacho seleccionado no tiene clientes con ubicación registrada.**
2. Que el recorrido se haya iniciado con **Iniciar** desde el detalle del despacho.
3. Que el usuario que inició el recorrido tenga rol **Motorista** y haya permitido el acceso a la ubicación en el navegador.
4. Que el despacho seleccionado sea el mismo que está en curso.

!!! tip "Ruta planificada vs. recorrido real"
    La línea morada es la ruta calculada por Google o por el orden guardado. La línea naranja es el historial real de ubicaciones del motorista. Una diferencia entre ambas es normal si el motorista tomó calles distintas o visitó las paradas en otro orden.
