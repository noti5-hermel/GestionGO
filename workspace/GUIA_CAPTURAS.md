# Guía de capturas del manual

Esta guía es la lista de verificación de las capturas que usa el manual de GestiónGo. Cada imagen debe guardarse en la ruta exacta indicada; los archivos `.md` ya referencian esos nombres.

## Convenciones

- **Formato**: PNG.
- **Tema**: claro, con la barra lateral visible cuando corresponda.
- **Tamaño**: ventana de aproximadamente 1440 × 900 px y zoom del navegador al 100 %.
- **Datos**: usa datos de ejemplo o de prueba. No incluyas nombres, correos, direcciones, teléfonos, placas, tokens, contraseñas ni enlaces reales. Los datos sensibles deben taparse o reemplazarse.
- **Contenido**: muestra el estado que describe el manual; si ayuda, resalta brevemente el botón o campo mencionado sin tapar la interfaz.
- **Ubicación**: `docs/img/<pagina>/<archivo>.png`.

Hay **41 capturas obligatorias** y **1 opcional**. Las páginas `index.md` y `faq.md` no usan imágenes.

## Login

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/login/01-inicio-sesion.png` | Pantalla de inicio de sesión con correo, contraseña, botón **Iniciar Sesión** y enlace **¿Olvidaste tu contraseña?**. |
| `docs/img/login/02-primer-usuario.png` | Formulario **Crear Primer Usuario** con **Nombre Completo**, **Correo Electrónico**, **Contraseña** y botón **Crear Usuario Administrador**. Solo aparece cuando no existe ningún usuario. |

## Dashboard

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/dashboard/01-panel.png` | Panel principal con los indicadores **Despachos para Hoy** y **Total a Cobrar Hoy**, y los accesos rápidos. |

## Roles y permisos

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/roles-permisos/01-menu-admin.png` | Barra lateral completa de un administrador, con todas las secciones operativas, de catálogo y de administración. |
| `docs/img/roles-permisos/02-menu-motorista.png` | Barra lateral reducida de un motorista o auxiliar, con **Despachos**, **Generación de Ruta** y **Mapa de Rutas**. |

## Instalar la app

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/instalar-app/01-instalar-app.png` | Página **Instalar GestiónGo** con las pestañas **Android (Chrome)** e **iPhone (Safari)** y el botón **Instalar Aplicación**. |

## Clientes

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/clientes/01-listado.png` | Listado de clientes con filtros, tabla y botones **Descargar Plantilla**, **Importar** y **Añadir Cliente**. |
| `docs/img/clientes/02-nuevo-cliente.png` | Formulario de cliente con código, nombre, ruta, impuesto, término de pago, coordenadas y foto de sucursal. |
| `docs/img/clientes/03-geocercas-cliente.png` | Diálogo de geocercas o sucursales de un cliente con sus geocercas configuradas. |

## Geocercas

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/geocercas/01-listado.png` | Listado de geocercas con búsqueda, paginación y botones **Generar faltantes** y **Nueva geocerca**. |
| `docs/img/geocercas/02-nueva-geocerca.png` | Formulario o diálogo de nueva geocerca con cliente, nombre de sucursal, número, estado activo y geocerca. |

## Facturación

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/facturacion/01-listado.png` | Listado de facturas con filtros y botones **Descargar Plantilla**, **Importar desde Excel** y **Nueva Factura**. |
| `docs/img/facturacion/02-nueva-factura.png` | Formulario de nueva factura con sus campos y totales. |
| `docs/img/facturacion/03-plantilla-excel.png` | Hoja de la plantilla de Excel con los encabezados de la fila 3 y algunas filas de ejemplo. |

## Facturación por Despacho

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/facturacion-por-despacho/01-listado.png` | Listado de facturas por despacho con filtros y botones **Asignar Facturas** y **Ordenar facturas**. |
| `docs/img/facturacion-por-despacho/02-asignacion-masiva.png` | Diálogo de asignación masiva con el selector de despacho y la lista de facturas disponibles. |
| `docs/img/facturacion-por-despacho/03-ordenar-facturas.png` | Diálogo de ordenamiento con la lista de facturas y el control de arrastre. |
| `docs/img/facturacion-por-despacho/04-editar-factura.png` | Diálogo de edición con comprobante, forma de pago, monto, estado y fecha de entrega. |

## Despachos

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/despachos/01-listado.png` | Listado de despachos con filtros y botón **Nuevo Despacho**. |
| `docs/img/despachos/02-nuevo-despacho.png` | Formulario de nuevo despacho con ruta, motorista, auxiliar, fecha y estados. |
| `docs/img/despachos/03-tarjeta-expandida.png` | Tarjeta de despacho expandida con totales, insignias de estado y acciones de ver, PDF, editar y eliminar. |

## Detalle de despacho

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/detalle-despacho/01-detalle.png` | Vista general del detalle con datos del despacho, totales, botones principales y tabla de facturas. |
| `docs/img/detalle-despacho/02-editar-factura.png` | Diálogo **Editar Factura** con comprobante, foto de ubicación, forma de pago, monto, estado y fecha de entrega. |
| `docs/img/detalle-despacho/03-orden-visita.png` | **Orden de Visita** con la bodega como partida, las paradas ordenadas y las entregadas tachadas. |
| `docs/img/detalle-despacho/04-pdf.png` | Modal **Vista Previa del Informe** con el botón de descarga del PDF. |

## Generación de Ruta

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/generacion-ruta/01-seleccion.png` | Panel de selección de clientes con el buscador y la lista de clientes con geocerca. |
| `docs/img/generacion-ruta/02-ruta-generada.png` | Ruta generada en el mapa con los puntos de entrega y la lista de paradas. |
| `docs/img/generacion-ruta/03-selector-geocercas.png` | Diálogo **Seleccionar geocercas** de un cliente con varias sucursales. |

## Mapa de Rutas

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/mapa-rutas/01-mapa.png` | Mapa de rutas de un despacho con geocercas y marcadores en verde y rojo, bodega en azul y ruta sugerida. |
| `docs/img/mapa-rutas/02-popup-cliente.png` | Ventana emergente de un cliente en el mapa con sus datos y foto. |

## Mapa en Vivo

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/mapa-en-vivo/01-mapa-en-vivo.png` | Mapa en Vivo con la ruta planificada, el recorrido real en naranja, la última ubicación y el botón de pantalla completa. |

## Rutas

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/rutas/01-listado.png` | Catálogo de rutas con búsqueda, paginación y acciones. |
| `docs/img/rutas/02-nueva-ruta.png` | Formulario de nueva ruta con su ID y descripción. |

## Vehículos

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/vehiculos/01-listado.png` | Catálogo de vehículos con búsqueda, paginación y acciones. |
| `docs/img/vehiculos/02-nuevo-vehiculo.png` | Formulario de nuevo vehículo con sus campos. |

## Configuración

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/configuracion/01-terminos-pago.png` | Pestaña **Términos de Pago** con el listado y el botón **Añadir Término**. |
| `docs/img/configuracion/02-impuestos.png` | Pestaña **Impuestos** con el listado y el botón **Añadir Impuesto**. |

## Usuarios

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/usuarios/01-listado.png` | Listado de usuarios con las columnas ID Usuario, Nombre, Email, Rol, Acciones y el botón **Añadir Usuario**. |
| `docs/img/usuarios/02-nuevo-usuario.png` | Diálogo **Añadir Nuevo Usuario** con Nombre, Correo Electrónico, Contraseña y Rol de Usuario. |
| `docs/img/usuarios/03-test-imagenes.png` | **Opcional.** Pantalla **Prueba de Carga de Imágenes** con el selector de archivo, el botón **Subir Imagen** y la tabla de imágenes del bucket `comprobante`. |

## Roles de Usuario

| Archivo | Qué debe mostrar |
| --- | --- |
| `docs/img/roles-usuario/01-listado.png` | Listado de roles con las columnas ID, Nombre del Rol, Acciones y el botón **Añadir Rol**. |
| `docs/img/roles-usuario/02-nuevo-rol.png` | Diálogo **Añadir Nuevo Rol** con ID del Rol y Nombre del Rol. |

## Verificación final

La verificación con MkDocs queda a cargo del usuario. Cuando las capturas estén agregadas, ejecutar desde la raíz del proyecto:

```bash
.venv/Scripts/mkdocs.exe serve
.venv/Scripts/mkdocs.exe build --strict
```

Hasta que se agreguen las capturas, las imágenes referenciadas aparecerán como faltantes.
