# Detalle de despacho

El **Detalle de despacho** muestra la información del despacho, el avance de sus etapas y la lista de facturas asignadas. Desde aquí se registran entregas, pagos, comprobantes, sucursales y el orden de visita.

## Roles con acceso

Se llega desde el listado de **Despachos** o desde un enlace directo. Las acciones visibles dependen del rol:

| Acción | Roles |
| --- | --- |
| **Iniciar** y **Finalizar** recorrido | Motorista y Auxiliar |
| **Orden de Visita** | Motorista y Auxiliar |
| **Exportar a Maps**, **Ver en Mapa de Rutas**, **PDF**, **Volver** | Todos los roles con acceso |
| **Generar Ruta** y **Waze** por factura | Todos los roles con acceso |
| **Completar** entrega (solo forma de pago) | Motorista y Auxiliar |
| **Editar** factura (comprobante, foto, pago, monto y estado) | Resto de roles con acceso |
| Cambiar la **Sucursal** de una factura | Administrador, Verificador y Facturación |
| Reordenar facturas | Administrador, Gerente Admon. y Facturación |
| **Actualizar desde Excel** | Administrador, Verificador y Facturación |
| **Agregar Factura** | Solo Administrador |
| Quitar una factura del despacho | Solo Administrador |
| Verificación de ubicación por geocerca | Motorista, Auxiliar y Reparto (el Administrador la omite) |

## Vista general

![Detalle de despacho](img/detalle-despacho/01-detalle.png)
*Figura 1. Cabecera, información general, estado del proceso y facturas del despacho.*

La parte superior muestra:

- **Ruta**, **Motorista**, **Auxiliar** y **Fecha**.
- **T. Contado**, **T. Crédito** y **Total General**, calculados a partir de las facturas y sus montos registrados.
- Botones de acción según el rol.
- La tarjeta **Estado del Proceso** con las seis etapas: Fact., Bodega, Reparto, Asist., Gerente y Cobros, cada una como **Completado** o **Pendiente**.

Debajo está la tarjeta **Facturas**, con búsqueda por cliente, código o referencia y la tabla de facturas del despacho.

## Iniciar y finalizar el recorrido

Los botones **Iniciar** y **Finalizar** solo aparecen para **Motorista** y **Auxiliar**.

1. Con el despacho en estado pendiente, haz clic en **Iniciar**. El despacho pasa a estado **en curso**.
2. Un motorista no puede tener dos recorridos activos al mismo tiempo. Si intenta iniciar otro, verá el mensaje **Ya tiene un recorrido activo**.
3. Al iniciar, el navegador guarda el despacho activo para el rastreo de ubicación en segundo plano.
4. Al terminar, haz clic en **Finalizar**. El despacho pasa a estado **finalizado** y se deja de rastrear como recorrido activo.

!!! note "Rastreo de ubicación"
    El rastreo automático en segundo plano se activa para usuarios con rol **Motorista** cuando hay un despacho activo. Las ubicaciones se guardan asociadas al despacho y se muestran en **Mapa en Vivo**. Si el mapa no muestra el recorrido, revisa que el recorrido esté iniciado, que el navegador tenga permiso de ubicación y que el rol del usuario sea exactamente Motorista.

## Orden de Visita y exportación

![Orden de visita](img/detalle-despacho/03-orden-visita.png)
*Figura 2. Diálogo de Orden de Visita con la bodega como punto de partida.*

- **Orden de Visita** (Motorista y Auxiliar): calcula y muestra el orden de entrega. La lista comienza con **Bodega (Partida)**; las facturas entregadas aparecen tachadas con la etiqueta **Entregado** y la referencia de factura.
- **Exportar a Maps**: abre Google Maps en una pestaña nueva con la bodega como origen, las paradas ordenadas como puntos intermedios y la última parada como destino.
- **Waze** (por factura): abre Waze con la ubicación de la geocerca asignada a esa factura. Si la factura no tiene geocerca registrada, verás el aviso **Sin ubicación**.
- **Generar Ruta** (por factura): abre **Generación de Ruta** con el cliente de esa factura precargado. Si el cliente tiene varias sucursales, se abre el selector de geocercas.
- **Ver en Mapa de Rutas**: abre el mapa de rutas con el despacho y su fecha preseleccionados.

!!! tip "Cómo se calcula el orden"
    Si todas las facturas ya tienen un orden guardado, no se llama a Google. Si hay facturas nuevas sin orden, se agregan al final. Si ninguna tiene orden, se optimiza una vez: hasta 25 paradas con Google Routes API y más de 25 paradas con optimización local y trazado por tramos. El resultado se guarda para no volver a calcularlo.

## Registrar una entrega

### Editar factura (roles generales)

![Editar factura del despacho](img/detalle-despacho/02-editar-factura.png)
*Figura 3. Formulario para editar una factura del despacho.*

1. En la fila de la factura, haz clic en el icono de lápiz (**Editar**).
2. Completa o actualiza:
   - **Comprobante**: imagen del comprobante de pago.
   - **Foto de Ubicación**: imagen opcional de la sucursal o ubicación.
   - **Forma de Pago**: **Efectivo**, **Tarjeta**, **Transferencia**, **Cheque**, **Quedan**, **Firma**, **Credito** o **Devolucion**.
   - **Monto**.
   - **Estado**: **Completado** o **Pendiente**.
3. Haz clic en **Guardar**.

Si subes un comprobante o registras un monto mayor a `0`, la factura se marca automáticamente como **Completado**, aunque el estado seleccionado sea Pendiente. Al subir un comprobante también se registra la fecha y hora de entrega. Si la factura tiene geocerca, la acción requiere verificación de ubicación para los roles restringidos.

### Completar entrega (Motorista y Auxiliar)

1. Haz clic en el icono de check (**Completar**).
2. El sistema verifica la ubicación GPS contra la geocerca del cliente. Si estás fuera del rango permitido, verás **Fuera de rango** y no se abrirá el formulario.
3. Selecciona la **Forma de Pago**. El **Monto** se muestra de solo lectura con el valor de la factura.
4. Haz clic en **Guardar**. La factura se marca como **Completado**.

### Tomar foto con la cámara

Haz clic en el icono de cámara de la fila. Se solicita permiso de cámara, se toma la foto y se guarda como **Comprobante** de la factura; la factura se marca como **Completado** y se registra la fecha de entrega.

### Verificación de ubicación

Para **Motorista**, **Auxiliar** y **Reparto**, las acciones de editar, completar o tomar foto pasan por una verificación de ubicación:

- Si la factura tiene geocerca, se consulta si la ubicación actual está dentro de la geocerca del cliente.
- Si no tiene geocerca, se permite continuar y se guarda la ubicación capturada como última ubicación conocida del cliente al registrar el comprobante.
- Si la precisión del GPS es baja (más de 150 m), se muestra una advertencia.
- Si el GPS está desactivado, no hay permisos o la señal no responde, la acción protegida no se realiza y se muestra el error correspondiente.

## Sucursal de la entrega

Si un cliente tiene varias geocercas activas, la columna **Sucursal** muestra un selector para **Administrador**, **Verificador** y **Facturación**. Las opciones incluyen **Primaria (auto)** y las sucursales del cliente. Al cambiarla, se actualiza la geocerca, la foto y el nombre de la sucursal usados en rutas, Waze y mapas.

## Reordenar facturas

Los roles **Administrador**, **Gerente Admon.** y **Facturación** ven la columna **Orden** con un asa para arrastrar y flechas arriba/abajo. En la tabla, el arrastre solo se permite entre facturas del mismo grupo (mismo estado de pago y misma geocerca); si intentas mover una factura a otro grupo, verás **Movimiento no permitido**.

## Actualizar desde Excel

Disponible para **Administrador**, **Verificador** y **Facturación**.

1. Haz clic en **Actualizar desde Excel** y selecciona un archivo con la misma estructura de la plantilla de facturación (primera hoja).
2. Si la ruta o la fecha del Excel no coinciden con el despacho actual, el sistema pide confirmación y mantiene la ruta y fecha del despacho.
3. Se conservan las facturas ya entregadas o con comprobante (bloqueadas).
4. Las facturas no entregadas se reemplazan por las del Excel y se recalculan los totales.

## Agregar o quitar facturas

- **Agregar Factura** (solo Administrador): abre el diálogo **Nueva Facturación** con **No. Factura**, **Cliente** y **Total**. Crea la factura, la asigna al despacho con la geocerca primaria del cliente y recalcula los totales.
- **Quitar factura** (solo Administrador): usa el icono de papelera de la fila. La factura no se borra del sistema, solo se elimina su asociación con el despacho.

## Informe PDF

Haz clic en **PDF** para generar el informe del despacho. Se abre la **Vista Previa del Informe** con el botón para descargar el archivo.

![Vista previa del informe PDF](img/detalle-despacho/04-pdf.png)
*Figura 4. Vista previa del informe del despacho con opción de descarga.*
