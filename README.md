# Versión 9: productos de precio libre

En **Nuevo pedido → Otro producto de la tienda**, ingresa nombre, precio en pesos y cantidad y pulsa **Agregar al pedido**. Se agrega a la comanda actual y se calcula con los productos, adiciones y domicilios. Los productos libres aparecen en el historial, el cierre de caja, los CSV y el respaldo Drive (Google Sheets registra cada ítem en el JSON y en el resumen del pedido). No se agregan al catálogo permanente. Si necesitas venderlo nuevamente, lo introduces otra vez o lo añades desde **Productos y precios**.

El resto de la instalación, configuración de Google Apps Script y advertencias de seguridad se mantienen de la versión 8.

# Tienda Mixta Río Piedras · Comandas V7

Versión para tablet con respaldo automático en Google Sheets. Incluye `index.html`, `mascota-rio-piedras.jpg` y `Code.gs`.

## 1. Publicar la aplicación en GitHub Pages

Sube **index.html** y **mascota-rio-piedras.jpg** a la raíz de tu repositorio público. En Settings → Pages, selecciona **Deploy from a branch**, `main`, `/ (root)`. Abre la URL publicada en la tablet. No subas contraseñas ni claves a GitHub.

## 2. Preparar la hoja privada de Google Drive

1. Con la cuenta Google que será propietaria del respaldo, crea una hoja de cálculo de Google Sheets llamada **Río Piedras · Pedidos**.
2. En la hoja abre **Extensiones → Apps Script**. Borra el contenido inicial y pega TODO el contenido del archivo **Code.gs**; guarda.
3. En Apps Script abre **Configuración del proyecto → Propiedades del script**. Añade la propiedad `CLAVE_PRIVADA` y una clave aleatoria de **mínimo 20 caracteres**. Guarda la clave de forma segura.
4. En la lista de funciones selecciona **configurar** y pulsa **Ejecutar** una vez. Autoriza el acceso a la hoja en la cuenta propietaria. Verifica que se haya creado la pestaña `Pedidos`.
5. Pulsa **Implementar → Nueva implementación → Aplicación web**. Establece **Ejecutar como: yo** y **Quién tiene acceso: cualquier persona**. Autoriza y copia la **URL de la aplicación web**, que debe terminar en `/exec` (no `/dev`).
6. En la aplicación de GitHub Pages abre **Respaldo Drive**. Pega la URL `/exec` y la misma clave privada. Pulsa **Guardar conexión** y luego **Sincronizar ahora**.
7. Haz una comanda de prueba y comprueba que se vea en la pestaña `Pedidos` de Sheets. Después marca **Ya salió** y verifica que se actualice esa misma fila, no que se duplique. También prueba actualizar la página.

**Importante:** cada cambio del código de Apps Script requiere actualizar su implementación (Implementar → Gestionar implementaciones → Editar → Nueva versión). El acceso «cualquier persona» hace posible que la tablet use la aplicación sin iniciar sesión de Google, pero exige cuidar mucho la clave. Usa una clave larga y distinta de otras contraseñas. No compartas la URL del Apps Script con terceros.

## Cómo funciona

- La comanda se escribe **primero en el almacenamiento local del navegador**, por lo que recargar la página no borra los pedidos guardados.
- Con la conexión configurada y acceso a Internet, se envía a Apps Script para guardarla en Sheets. Luego la aplicación comprueba que el servidor tiene el ID y la revisión correcta antes de mostrar «Todo respaldado».
- Los pedidos que aún no están confirmados permanecen pendientes y se reintentan cuando se vuelve a abrir la página, regresa Internet o al pulsar **Sincronizar ahora**.
- Las filas se actualizan por ID; los cambios **Ya salió / pendiente / anulado** no generan una fila nueva.
- La hoja incluye fecha, hora, cliente, cada producto y cantidad, subtotal, domicilio, costo, total, notas, estado y revisión.
- Los pedidos de días anteriores quedan en el historial. Cambia la fecha en **Pedidos** o **Cierre de caja** para consultarlos.
- Sigue disponible la exportación CSV por fecha y el respaldo JSON completo.

## Limitaciones importantes

- **No hay sincronización bidireccional.** La tablet guarda sus propios datos locales y los envía a Sheets; el archivo de Google Sheets sirve como respaldo y consulta, no como fuente de pedidos para otras tablets. **No registres pedidos simultáneamente en varias tablets** con esta versión.
- El almacenamiento local del navegador puede perderse si se borran datos, se desinstala el navegador o se avería la tablet. Solo los registros indicados como confirmados en Drive están protegidos frente a eso.
- Google Apps Script tiene límites de servicio y posibles retrasos. Si la app muestra «pendiente», revisa la hoja. No te fíes del mensaje de envío: debe indicar confirmación.
- La protección mediante una clave que se guarda en la tablet es una solución sencilla, **no una autenticación de seguridad empresarial**. Evita exponer la URL y no uses la misma clave para otras cuentas.
- Para recuperar pedidos después de reemplazar la tablet, se necesita desarrollar una función de restauración desde Sheets o usar un respaldo JSON. Esta versión no restaura automáticamente desde Drive.
- No alteres las columnas técnicas `ID` y `Revisión` de la hoja.

## Datos del menú

11 productos y 6 adiciones confirmados, incluyendo queso $4.000, tocineta $6.000, salchicha $4.000, carne $6.000, papas $5.000 y huevos $2.000. Domicilio Conurbano $2.000 y afueras $6.000.


## Versión 8: pagos

Al crear un pedido, selecciona **Efectivo**, **Transferencia** o **Mixto**. Para el pago mixto, escribe el importe en efectivo; el resto se calcula para transferencia. En el listado de pedidos puedes corregir el método de pago y las cifras se actualizan en el cierre de caja. Los pedidos anteriores quedan **sin clasificar** para no inventar su forma de pago.

**Actualizar Apps Script**: reemplaza también `Code.gs` por el de esta versión y crea una **nueva versión del despliegue web** desde Administrar implementaciones > Editar > Versión nueva, conservando la URL `/exec`. Las nuevas columnas se añaden sin borrar pedidos existentes. Haz copia de la hoja antes de actualizar.

## Versión 10: origen de los pedidos (tienda / directo)

Al crear una comanda marca **¿El pedido viene de la tienda?** cuando la tienda recibe la venta y después deben conciliar ese dinero. La opción viene desmarcada por defecto. En **Pedidos** se identifica el origen y puede corregirse incluso después de guardarlo.

En **Cierre de caja** aparecen: ventas totales (sin duplicar), ventas de tienda, ventas directas y el detalle por producto de los pedidos provenientes de la tienda, incluidos los domicilios. El origen es **independiente del método de pago** (efectivo, transferencia o mixto). «Ventas de tienda» es un importe **a conciliar**, no necesariamente un saldo aún sin entregar: esta versión no controla pagos de liquidación entre caja y tienda.

La exportación CSV incluye la columna «Origen del pedido». Apps Script agrega la columna a Google Sheets sin borrar las existentes. **Al actualizar la app, actualiza y vuelve a implementar `Code.gs`**; revisa que la columna aparezca y que un pedido de prueba se sincronice. Pedidos anteriores sin marca se muestran como directos por defecto, porque no se conoce su origen histórico. Haz copia de seguridad antes de actualizar.


## Versión 11: domicilios separados en el cierre

En **Cierre de caja**, para la fecha elegida, se muestran por separado **Ventas sin domicilios** (productos y adiciones), **Domicilios por sumar** y **Total con domicilios**. También hay una tabla con el número de domicilios y sus importes por zona (Conurbano o Afueras). El total de domicilios ya se incluye en el total facturado, por lo que **no se debe sumar nuevamente**. Los pagos efectivo/transferencia y la separación tienda/directo siguen referidos al total cobrado, incluyendo domicilios. No se modifican los pedidos guardados ni el esquema de Drive; conserva el Code.gs existente.
