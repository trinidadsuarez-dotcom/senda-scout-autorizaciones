# Operación de Senda

1. Entrar en Administración con la clave entregada por separado.
2. Completar Asociación con datos y tratamiento reales; revisar contratos de alojamiento, encargados y transferencias antes de importar personas. No se afirma residencia exclusiva de datos en la UE.
3. Importar CSV UTF-8. Cabeceras: `id;nombre;fecha_nacimiento;seccion;email;tutor1;email_tutor1;tutor2;email_tutor2`. Nombre completo; apellidos adicional admitido. Coma o punto y coma. Las fechas se convierten automáticamente: `5/6/2014`, `05-06-2014`, `5.6.2014`, `2014/6/5`, `2014-06-05`, `5 de junio de 2014`, `5-jun-14` y seriales Excel de cinco dígitos (sistema 1900, también con fracción horaria). Si incluyen hora, se conserva el día escrito, sin desplazamiento de zona. Con el año al final se interpreta día/mes/año; los años 00–29 son 2000–2029 y 30–99 son 1930–1999. No se adivinan años sueltos, fechas estadounidenses mes/día/año ni seriales del sistema 1904. Revisa las fechas con año completo en la vista previa; se rechazan fechas imposibles, anteriores a 1900 o futuras. Máximo500 filas/lote,1MB. IDs existentes se omiten, no se sobrescriben. No incluir salud ni DNI.
4. Crear actividad. Para el grupo de WhatsApp, activar su enlace común y copiarlo: cada familia introduce sus propios datos y continúa a su autorización privada. Este flujo admite una firma de tutor por menor, con declaración de facultades, o la firma del propio adulto. El CSV es opcional; al elegir actividad permite ver inscritos sin autorización iniciada. Sin censo previo, solo se conocen quienes han iniciado el formulario. La información se congela por expediente.
5. Compartir el enlace común en el grupo habitual de familias. Senda no envía mensajes automáticamente. El enlace privado de cada justificante debe guardarse y no publicarse en el grupo. El administrador puede desactivar nuevas entradas por el enlace común sin borrar expedientes existentes. Se conserva la alternativa de emitir enlaces individuales a inscritos: dos representantes en el censo generan dos enlaces y requieren ambas firmas; con uno se requiere declaración de facultades suficientes, sin resolver así discrepancias legales.
6. Consultar estados, exportar CSV y guardar justificantes con Imprimir/GuardarPDF.

## Límites deliberados

- Firma electrónica simple con identidad declarada. Sin OTP, certificado ni firma cualificada. La posesión del enlace permite actuar como destinatario; comprobar discrepancias por canal conocido.
- Las imágenes de menores requieren comprobación externa del consentimiento propio cuando hay madurez o la vía de representación del art.3 LO1/1982, incluidos los trámites aplicables ante el Ministerio Fiscal. La app no los realiza. Registrar evidencia, canales exactos y vigencia antes de captar o utilizar imágenes para estos fines.
- Retirada de imágenes en el enlace individual; el equipo debe ejecutarla en sus archivos y canales. No borra imágenes de servicios externos.
- Incidencias bloquean actividad o imágenes ante oposición o duda recibida por otra vía. Son registros conservadores e inmutables: resolver fuera del sistema y gestionar un nuevo expediente cuando corresponda. Nunca borrar evidencia vigente para aparentar autorización.
- No automatiza permisos, seguros, protocolos LOPIVI ni verificación de tutela.
- Configuración y revisión de menores quedan congeladas por expediente. No hay edición de personas importadas ni de actividades en esta versión; los duplicados no actualizan el censo. Para corregir información, conservar la evidencia procedente y crear registros correctos.
- Máximo5000 personas y1000 expedientes. Aplicar conservación antes de eliminar; no borrar evidencia vigente para liberar espacio. Se puede exportar listado CSV y justificantes individuales imprimibles. No existe copia de seguridad automática implementada por la aplicación.
- Sin modo offline ni almacenamiento local de expedientes. La clave administrativa está en sessionStorage de la pestaña; cerrar sesión la elimina. No compartir la clave ni el archivo de acceso.

## Desarrollo y comprobaciones

Node>=22.13, npm y Git. `npm ci`; `.dev.vars` con `ADMIN_KEY` local de32 caracteres o más. El manifiesto declara DB. Cambios de esquema: `npm run db:generate`; no modificar migraciones aplicadas. El README del runtime explica cómo compilar y aplicar D1 local. Bases local y publicada distintas. No sembrar datos de prueba en producción.

Comprobaciones: `node --test tests/csv.test.mjs`, `node --import tsx --test tests/server.test.ts`, `node node_modules/typescript/bin/tsc --noEmit`, `npm run build`. Las pruebas del servidor usan SQLite en memoria con adaptador de la interfaz D1. Incluyen acceso, origen, validación atómica, HMAC, firma doble, denegación, texto congelado, huella, retirada, revisión por canal, incidencias, vencimiento y límites. Una prueba HTTP local valida integración con el Worker.

## Despliegue, secretos y evidencia

Sites aloja un Worker Vinext y aplica las migraciones. `.openai/hosting.json` contiene el ID real de este Site; conservarlo. `ADMIN_KEY` es secreto de ejecución del alojamiento, nunca Git ni archivos públicos. La misma clave deriva los enlaces mediante HMAC-SHA256. Rotarla invalida la clave y todos los enlaces previos, pero no altera firmas/expedientes. Preparar redistribución antes de rotar.

Cada firma tiene una huella Senda-SHA256-v1 del JSON canónico (claves ordenadas) con solicitud, versión, texto, participante, actividad, configuración y firma sin hash. El atributo posterior revokedAt no forma parte de la firma original. La huella comprueba integridad, no acredita identidad ni equivale a sello de tiempo cualificado. Las referencias/notas internas quedan solo en administración.
