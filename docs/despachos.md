# Despachos

La sección **Despachos** organiza los envíos diarios. Permite crear despachos, asignar ruta, motorista y auxiliar, revisar el avance de cada etapa y abrir el detalle para registrar entregas.

## Roles con acceso

Todos los roles ven **Despachos** en el menú, pero la vista y las acciones cambian según el rol:

- **Administrador, Facturación y otros roles no restringidos**: ven todos los despachos, pueden crear, editar y eliminar.
- **Bodega, Reparto, Asist. Admon., Gerente Admon. y Cobros**: ven el filtro **Pendientes / Revisados** y solo pueden marcar su propia etapa.
- **Motorista y Auxiliar**: solo ven los despachos donde están asignados, con filtro de fecha; no crean, editan ni eliminan despachos.
- **Verificador** no ve esta sección en el menú.

## Vista general

![Listado de despachos](img/despachos/01-listado.png)
*Figura 1. Listado de despachos en tarjetas colapsables con filtros y paginación.*

Cada despacho se muestra como una tarjeta colapsable. Al expandirla verás:

- **Motorista** y **Auxiliar** asignados.
- **T. Contado** y **T. Crédito**.
- Seis indicadores de estado: **Facturación**, **Bodega**, **Reparto**, **Asist. Admon.**, **Gerente Admon.** y **Cobros**, con etiquetas **OK** o **Pend.**
- Acciones: ver el detalle (icono de ojo), descargar **PDF**, editar (si el rol lo permite) y eliminar (si el rol lo permite).

La paginación muestra de 10 en 10 despachos.

## Filtros según el rol

- **Roles de revisión** (Bodega, Reparto, Asist. Admon., Gerente Admon. y Cobros): usan los botones **Pendientes** y **Revisados** para ver los despachos donde su etapa está pendiente o completada.
- **Resto de roles con filtro de fecha**: usan **Todos**, **Hoy** o seleccionan una fecha específica. Por defecto se muestra **Hoy**.
- **Motorista y Auxiliar**: el filtro **Hoy** muestra los despachos de los últimos tres días hasta hoy, además de limitar la lista a los despachos donde son motorista o auxiliar.

## Crear un despacho

El botón **Nuevo Despacho** solo aparece para roles no restringidos (no se muestra a Motorista, Auxiliar ni roles de revisión).

![Formulario de nuevo despacho](img/despachos/02-nuevo-despacho.png)
*Figura 2. Formulario para crear o editar un despacho.*

1. Haz clic en **Nuevo Despacho**.
2. Selecciona la **Ruta**.
3. Selecciona el **Motorista**. La lista muestra usuarios cuyo rol contiene `motorista`.
4. Selecciona el **Auxiliar**. La lista muestra usuarios cuyo rol contiene `auxiliar`.
5. Indica la **Fecha Despacho**.
6. Haz clic en **Guardar Despacho**.

Al crear un despacho, la etapa de **Facturación** queda marcada como completada y las demás etapas quedan pendientes. Los totales inician en cero hasta que se asignen facturas.

## Editar un despacho y marcar etapas

![Tarjeta de despacho expandida con estados](img/despachos/03-tarjeta-expandida.png)
*Figura 3. Tarjeta expandida con motorista, auxiliar, totales, estados y acciones.*

1. Expande la tarjeta del despacho y haz clic en el icono de lápiz.
2. Según tu rol:
   - **Administrador y roles no restringidos**: pueden modificar ruta, motorista, auxiliar, fecha y las seis etapas.
   - **Roles de revisión**: los campos de ruta, motorista, auxiliar y fecha quedan bloqueados; solo se habilita la casilla de su propia etapa.
3. Marca o desmarca las etapas correspondientes.
4. Haz clic en **Guardar Cambios**.

!!! note "Etapas del despacho"
    Las seis etapas son **Facturación**, **Bodega**, **Reparto**, **Asist. Admon.**, **Gerente Admon.** y **Cobros**. Cada rol de revisión solo puede cambiar su propia casilla, lo que permite controlar el avance sin modificar datos operativos del despacho.

## Ver el detalle y el PDF

- Haz clic en el icono de ojo para abrir el [Detalle de despacho](detalle-despacho.md).
- Haz clic en el icono de documento para generar el informe en PDF y abrir la vista previa con opción de descarga.

## Eliminar un despacho

Solo los roles no restringidos ven el icono de papelera. Al confirmar, se eliminan el despacho, sus asociaciones de facturas y el historial de ubicaciones asociado. Esta acción no se puede deshacer.
