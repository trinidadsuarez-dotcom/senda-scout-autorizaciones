# Verificación — 1 diciembre 2026

## Actualización — 2 diciembre 2026

- Segunda comprobación visual, tras mejorar el acceso al enlace y la confirmación: en una D1 local aislada, el panel muestra «Copiar enlace de autorizaciones» con cero inscritos y permite generar el enlace sin CSV. También está visible en Autorizaciones; se comprobó el contenido del portapapeles al activar y copiar con un solo clic.
- Navegador: recorrido completo de una persona adulta y un menor ficticios, desde el enlace común hasta la firma. Se observan las tres decisiones independientes de imágenes, las referencias legales diferenciadas y «Paso 2 de 2» con foco inicial. Al firmar aparece y recibe el foco «Hemos recibido tu autorización», con actividad, participante y sí/no exactos para cada canal. En el menor figura el uso pendiente de revisión de la asociación.
- Confirmación observada en escritorio y comprobada a 390 px de ancho sin desbordamiento horizontal. La base publicada no se utilizó para firmas de prueba. Las solicitudes anteriores conservan su información original.
- 21 pruebas de CSV y dominio pasan: formatos flexibles, meses españoles, años abreviados con pivote explícito, seriales Excel, horas, fechas imposibles/futuras, calendario de Madrid y recorrido de plantilla exportada/importada.
- 17 pruebas del servidor pasan: las 8 anteriores y 9 del enlace común, incluidos ausencia de censo público, configuración/plazo/activación, una firma por menor, adultos, censo opcional, reintentos, concurrencia, coincidencias ambiguas y conservación de enlaces privados tras cerrar el común.
- TypeScript sin errores tras integrar formulario público y controles administrativos.
- Recorrido HTTP contra Worker y D1 locales: importar CSV con fecha 5/6/2014; crear actividad; compartir; registrar familia sin CSV; repetir sin duplicar; firmar con un tutor; comprobar administración; cerrar enlace común manteniendo acceso al justificante; reactivar con nuevo enlace. Datos exclusivamente ficticios en base local.
- Vista de Inscritos observada con la ayuda de fechas flexible. La verificación visual final del nuevo formulario y la descarga de plantilla quedaron incompletas por fallos de la sesión de navegador; la importación/exportación sí está cubierta por pruebas automatizadas y el flujo de firma por el recorrido HTTP local.

## Verificación inicial

- 9 pruebas de CSV y dominio pasan: CSV con BOM/comillas/saltos/separadores, fechas imposibles, duplicados, columnas no admitidas, límites, fórmulas exportadas, firma parcial/total, permisos por canal, oposición y caducidad.
- 8 pruebas del servidor con SQLite real pasan: autorización y origen, importación atómica, HMAC por destinatario, representación, fechas Europe/Madrid, firma inmutable/concurrente, negativa, texto congelado, huella reproducible, retirada idempotente, revisión documentada, restricciones, ocultación de notas internas y límites.
- Prueba HTTP real contra D1 local: configuración, importación, emisión de enlaces, firma, negativa, acceso denegado sin clave y enlace alterado.
- Navegador: portal y panel de escritorio (1280x900), formulario familiar (390x844), opciones inicialmente sin seleccionar, firma con datos ficticios, estado Autorizada tras segunda firma, recibo con SHA256 y retirada de imágenes manteniendo actividad autorizada.
- Formulario móvil sin desbordamiento horizontal (ancho del documento igual al viewport útil).
- Datos de prueba únicamente en base local. Producción se entrega vacía para configurar entidad y tratamiento reales.

La descarga de PDF utiliza el diálogo de impresión del navegador. Se ha comprobado el justificante en pantalla y los estilos de impresión; no se ha generado ni inspeccionado un PDF independiente. La identidad del firmante sigue siendo declarada, sin verificación oficial. Los requisitos organizativos y los trámites externos de imagen/actividad requieren actuación de la asociación.
