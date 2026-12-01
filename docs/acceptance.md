# Verificación — 1 diciembre 2026

- 9 pruebas de CSV y dominio pasan: CSV con BOM/comillas/saltos/separadores, fechas imposibles, duplicados, columnas no admitidas, límites, fórmulas exportadas, firma parcial/total, permisos por canal, oposición y caducidad.
- 8 pruebas del servidor con SQLite real pasan: autorización y origen, importación atómica, HMAC por destinatario, representación, fechas Europe/Madrid, firma inmutable/concurrente, negativa, texto congelado, huella reproducible, retirada idempotente, revisión documentada, restricciones, ocultación de notas internas y límites.
- Prueba HTTP real contra D1 local: configuración, importación, emisión de enlaces, firma, negativa, acceso denegado sin clave y enlace alterado.
- Navegador: portal y panel de escritorio (1280x900), formulario familiar (390x844), opciones inicialmente sin seleccionar, firma con datos ficticios, estado Autorizada tras segunda firma, recibo con SHA256 y retirada de imágenes manteniendo actividad autorizada.
- Formulario móvil sin desbordamiento horizontal (ancho del documento igual al viewport útil).
- Datos de prueba únicamente en base local. Producción se entrega vacía para configurar entidad y tratamiento reales.

La descarga de PDF utiliza el diálogo de impresión del navegador. Se ha comprobado el justificante en pantalla y los estilos de impresión; no se ha generado ni inspeccionado un PDF independiente. La identidad del firmante sigue siendo declarada, sin verificación oficial. Los requisitos organizativos y los trámites externos de imagen/actividad requieren actuación de la asociación.
