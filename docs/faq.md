# Preguntas frecuentes

Esta página reúne las dudas más comunes sobre el uso de GestiónGo y cómo resolver problemas habituales.

## ¿Cómo recupero mi contraseña?

El enlace **¿Olvidaste tu contraseña?** de la pantalla de inicio de sesión no tiene un flujo automático de recuperación. Si olvidaste tu contraseña, pide a un administrador que la restablezca desde **Usuarios**: debe editar tu usuario, escribir una contraseña nueva de al menos 6 caracteres y guardar los cambios. Después podrás iniciar sesión con esa contraseña.

Si todavía no existe ningún usuario en el sistema, la pantalla de inicio muestra el formulario **Crear Primer Usuario** para crear el administrador inicial.

## ¿Por qué no veo una sección en el menú?

El menú se arma según el rol del usuario. Por ejemplo, un motorista solo ve **Despachos**, **Generación de Ruta** y **Mapa de Rutas**; un verificador ve **Generación de Ruta** y **Geocercas**; y **Dashboard** solo aparece para administradores. Además, **Usuarios**, **Roles de Usuario** y **Test de Imágenes** son exclusivos del grupo **Administración**.

Si un administrador cambió tu rol, cierra sesión y vuelve a entrar: la sesión guarda el rol anterior hasta que se inicie sesión de nuevo. Consulta [Roles y permisos](roles-permisos.md) para ver el detalle.

## ¿Cómo funcionan las varias sucursales o geocercas de un cliente?

Un cliente puede tener varias geocercas en la tabla `geocerca`, por ejemplo para distintas sucursales. Solo se consideran las geocercas con `activa = true`. La **geocerca primaria** es la activa con el menor `numero_geocerca`.

La sucursal asignada a cada entrega se guarda en `facturacion_x_despacho.id_geocerca`. Si una factura no tiene una sucursal asignada, se usa la geocerca primaria del cliente como respaldo. Solo los roles **Administrador**, **Verificador** y **Facturación** pueden cambiar la sucursal desde el [Detalle de despacho](detalle-despacho.md). La foto que se carga en el formulario del cliente se asocia únicamente a la geocerca primaria; para otras sucursales, usa la gestión de [Geocercas](geocercas.md).

## ¿Cómo importo facturas desde Excel?

En [Facturación](facturacion.md), haz clic en **Descargar Plantilla** para obtener el archivo de ejemplo y luego en **Importar desde Excel**. La importación es multi-hoja: cada hoja del libro se procesa como un despacho.

- En la fila 1, la columna B contiene la **ruta** (se busca por su descripción) y la columna D la **fecha del despacho**.
- En la fila 3 están los encabezados: `Code`, `Invoice Number`, `Customer Name`, `Tax ID Number`, `Your Reference`, `Transaction ID`, `Subtotal`, `Total Sales Tax`, `Grand Total`, `Payment Total`, `Net To Pay` y `Terms Description`.
- Los datos de facturas empiezan en la fila 4.

La importación crea o actualiza los clientes que falten y crea un despacho con `facturacion = true`. Las facturas importadas se asignan automáticamente a ese despacho con `monto = 0`, `state = false`, forma de pago **Efectivo** y sin sucursal específica, y se recalcula el total general con la suma de `net_to_pay`. Las facturas creadas manualmente no quedan asignadas: asígnalas después desde [Facturación por Despacho](facturacion-por-despacho.md).

## En la Asignación Masiva no aparece un despacho o una factura

La **Asignación Masiva** solo muestra despachos con estado de recorrido `pendiente`. Si tu despacho ya fue iniciado o finalizado, no aparecerá en la lista.

Tampoco se muestran facturas que ya estén asignadas a cualquier despacho. Las facturas disponibles deben pertenecer a la geocerca de la ruta del despacho o no tener geocerca. La lista no se filtra por fecha de la factura, pero puedes usar la búsqueda y el filtro de fecha de importación del diálogo para encontrarla.

## Solo veo 10 registros en Facturación por Despacho

La tabla de **Facturación por Despacho** carga como máximo 10 registros por página y no muestra controles visibles de paginación. Para encontrar un registro, usa los filtros por despacho, monto, fecha de entrega, forma de pago, estado o fecha. En **Despachos** también se muestran 10 registros por página, pero allí sí hay controles de paginación.

## ¿Por qué cambia o se recalcula una ruta?

Las rutas se cachean en memoria y en la tabla `despacho_ruta` con un hash que incluye el orden exacto de las paradas. Si cambias el orden de las paradas, la ruta guardada deja de coincidir y debe recalcularse, lo que puede aumentar el consumo de la API de Google Routes.

Cuando un despacho tiene más de 25 paradas, la optimización se realiza localmente y la solicitud se divide en tramos para respetar el límite de la API. Si todas las facturas del despacho ya tienen un orden asignado, no se vuelve a llamar a Google; las facturas nuevas se agregan al final. Si ninguna tiene orden, se optimiza la ruta (con Google para 25 paradas o menos y localmente para más de 25). Consulta [Rutas](rutas.md) y [Detalle de despacho](detalle-despacho.md).

## ¿Cómo se rastrea la ubicación del motorista?

El seguimiento en segundo plano se activa solo para usuarios cuyo rol sea exactamente `motorista` y cuando hay un despacho activo. Mientras el recorrido está en curso, la aplicación guarda las coordenadas en `location_history` asociadas al despacho y actualiza la última ubicación en `locations_motoristas`.

El [Mapa en Vivo](mapa-en-vivo.md) muestra la ruta planificada, el recorrido real registrado para el despacho y la última ubicación conocida. Los roles auxiliares no activan este rastreo en segundo plano. Para que funcione, el motorista debe permitir la ubicación en el navegador y mantener la aplicación abierta durante el recorrido.

## ¿Por qué el Mapa en Vivo no se actualiza solo?

El **Mapa en Vivo** no hace sondeo automático (no consulta datos cada cierto tiempo). Se actualiza al cambiar de despacho en el selector o al recargar la página. Si no ves movimiento, recarga la pantalla y verifica que el motorista tenga un despacho activo, la ubicación permitida y que el recorrido haya sido iniciado.

## ¿Por qué falla la verificación de ubicación de una entrega?

Al completar una entrega, los roles **Motorista**, **Auxiliar** y **Reparto** validan la ubicación contra la geocerca del cliente (el administrador omite esta verificación). Si el GPS informa una precisión mayor a 150 metros, la aplicación muestra una advertencia como **Precisión baja (Xm). Intente moverse a un lugar más despejado.** y no permite continuar hasta obtener una lectura mejor.

Si la ubicación no coincide con el cliente, comprueba que:

- El cliente tenga una geocerca activa y que sus coordenadas o polígono sean correctos en [Geocercas](geocercas.md).
- La factura esté asignada a la sucursal correcta en el [Detalle de despacho](detalle-despacho.md). Solo Administrador, Verificador y Facturación pueden cambiarla.
- El dispositivo tenga el GPS activado, permisos de ubicación concedidos y una lectura reciente al aire libre.

Si la factura no tiene geocerca, la validación usa la ubicación capturada en ese momento.

## ¿Por qué veo textos con caracteres extraños?

Algunos textos heredados de la interfaz, especialmente en **Generación de Ruta**, se muestran con errores de codificación, por ejemplo `SelecciÃ³n` o `cÃ³digo`. Es un detalle visual de codificación y no afecta el funcionamiento: la pantalla y los pasos descritos en el manual son los mismos.

## ¿Qué hago si la aplicación muestra un error inesperado?

Primero intenta recargar la página y repetir la acción. Si el problema continúa, anota el mensaje de error y avisa al administrador o al equipo de soporte con una captura. La aplicación cuenta con reporte automático de errores para el equipo técnico.
