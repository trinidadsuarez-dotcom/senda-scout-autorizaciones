# Senda — autorizaciones scouts

## Objetivo y alcance
Aplicación web adaptable a móvil y ordenador, publicada con acceso público sin ChatGPT. Administración mediante clave privada. Las familias pueden entrar por un enlace común de actividad para introducir sus datos y acceder a su autorización privada, o utilizar los enlaces individuales previamente emitidos. Andalucía, España, confirmada por el usuario. Nombre legal, NIF, domicilio, contacto, conservación y condiciones reales del tratamiento deben completarse antes de emitir solicitudes. Sin datos reales precargados en el código.

## Requisitos observables
- Administración protegida en servidor; nunca devolver censos ni firmas en rutas públicas.
- Configurar asociación y privacidad; validar campos antes de emitir solicitudes. Mostrar versión de textos y referencias oficiales.
- Crear actividades con fechas, lugar, transporte, descripción, riesgos/medidas, contacto, plazo de firma y condiciones económicas. Congelar su contenido al emitir solicitudes.
- Importar CSV UTF-8 con coma o punto y coma, comillas, BOM y saltos; vista previa, errores por fila, duplicados por ID; nunca importar silenciosamente datos inválidos.
- Importar adultos y menores, distinguidos por fecha de nacimiento. Uno o dos representantes; si uno firma debe declarar facultad suficiente y ausencia de conflicto. Nunca recoger salud ni copia del DNI.
- Emitir enlaces individuales con secretos aleatorios; recoger autorización/denegación de actividad e imágenes opcionales separadas por canal, sin casillas premarcadas. Para adultos solo firma el interesado.
- Firma electrónica simple con nombre, declaración, trazo opcional, instante servidor, texto íntegro congelado y huella SHA-256. No afirmar firma avanzada/cualificada ni identidad verificada.
- Listar pendientes, parciales, autorizadas y no autorizadas. Separar imagen autorizada, denegada, pendiente y retirada. Las imágenes de menores requieren revisión documentada de madurez/representación; la firma de un tutor no habilita publicación automática.
- Retirar consentimiento de imágenes sin retirar autorización de salida; mantener justificante e historial. Exportar listado CSV protegido contra fórmulas y justificante imprimible.
- Datos persistentes entre dispositivos en D1; no depender de localStorage para expedientes. No emails ni mensajes automáticos. Copiar enlace común de actividad para WhatsApp o enlaces individuales para cada destinatario. Especificación del flujo común en `docs/shared-activity-link.md`.
- Cerrar solicitudes caducadas y no sobrescribir firmas ya recibidas. Límites de carga y validación servidor.

## Límites
La aplicación no sustituye permisos administrativos, seguros, protocolos LOPIVI ni revisión jurídica de cada actividad. Base territorial Decreto 45/2000 y desarrollo para actividades en su ámbito, no todas las salidas. No tratamiento de salud, pagos, firma cualificada ni verificación oficial de identidad. Uso real requiere completar condiciones de alojamiento/encargados/transferencias y revisión organizativa. Aplicación web, sin distribución en tiendas.

## Plan
1. Base Vinext + D1; contrato API compartido y reglas legales con versiones.
2. Backend de acceso, configuración, censo, actividades, solicitudes, firmas y retirada.
3. Interfaz responsive: inicio público, administración, formulario familiar y justificante.
4. Verificar controles de acceso, CSV, firma parcial/total, negativa, retirada, conservación de texto y adaptación móvil.
5. Publicar, activar acceso público y entregar enlace y clave privada por separado.
