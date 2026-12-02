# Enlace común de actividad para familias

## Objetivo y decisiones

El administrador comparte un único enlace por actividad en el grupo de WhatsApp que ya utiliza la asociación. Cada familia introduce sus propios datos, decide por separado sobre participación e imágenes y obtiene un justificante privado. El usuario confirmó una firma de tutor por menor, con declaración de facultades suficientes. Los adultos firman por sí mismos. No hace falta importar CSV para utilizar este flujo.

Se conservan los enlaces individuales y la importación CSV opcional. No hay envío automático por WhatsApp ni acceso al grupo desde Senda. La publicación incluye también la corrección pendiente de formatos de fecha CSV.

## Criterios de aceptación

1. Desde Actividades, el administrador activa, copia y desactiva un enlace común. Desactivar impide nuevas altas por ese enlace; no elimina autorizaciones ni justificantes existentes. El plazo de la actividad se comprueba en servidor.
2. Sin cuenta de ChatGPT ni clave administrativa, una familia ve solo la actividad y la información de la asociación. No puede consultar ni buscar inscritos, contactos o firmas ajenas.
3. El formulario recoge nombre, nacimiento y sección del participante. Para menores exige nombre y correo del tutor; para adultos exige su propio correo. No solicita salud ni copias de DNI.
4. Tras introducir los datos, se abre la autorización privada existente con una firma. Participación e imágenes mantienen elecciones separadas sin preseleccionar y declaración de facultades. Se conservan las comprobaciones y la revisión específica de imágenes de menores.
5. Se registra una solicitud pendiente al continuar a la autorización y se actualiza al firmar. La familia puede guardar su enlace privado y completar otro participante mediante un intento nuevo.
6. Repetir el envío del mismo intento no duplica datos. Conocer un nombre, correo o fecha no permite recuperar autorizaciones ajenas. Los enlaces comunes y privados utilizan propósitos criptográficos distintos.
7. El CSV es opcional: si hay una única coincidencia exacta de nombre normalizado y nacimiento, se vincula internamente al inscrito sin mostrar ni sobrescribir sus contactos. Una solicitud preexistente de otro intento no se devuelve públicamente; se indica utilizar el enlace privado o contactar con la asociación. Sin coincidencia se crea un inscrito con los datos declarados. Las coincidencias no acreditan identidad.
8. La importación CSV y el formulario admiten fechas españolas sin ceros, separadores habituales, meses españoles y fechas Excel compatibles; normalizan a un día ISO. Siguen rechazando fechas imposibles, incompletas o futuras. El cálculo de edad utiliza Europe/Madrid.
9. Los datos y firmas actuales, la clave administrativa y el público del sitio permanecen. La base de datos publicada no se usa para pruebas ficticias.

## Plan técnico

- Extender Activity con activación y nonce del enlace común, sin migración estructural. Filtrar esos detalles de las respuestas públicas y de los documentos de firma.
- Acciones autenticadas: setActivitySharing y enlaces calculados en adminLoad. Acciones públicas acotadas: activityGet y activityJoin, con validación del token, configuración y plazo.
- Crear participante/solicitud de forma atómica; identificar el intento con UUID aleatorio y HMAC del servidor. Mantener el contrato canónico del backend para fechas y la firma existente.
- Añadir ruta /actividad en el fragmento, formulario adaptable y recuperación del enlace privado del propio intento mediante sessionStorage. Mantener /firmar como destino individual.
- Verificar pruebas de API/SQLite, fechas, accesos, idempotencia, cierre, censo opcional y renderizado. Compilar, publicar ambos cambios y sincronizar el repositorio GitHub.

## Límites

Sin censo previo, solo se conocen las familias que han iniciado el formulario: la aplicación no puede enumerar quién falta dentro del grupo de WhatsApp. La identidad sigue siendo declarada; el enlace compartido puede reenviarse. La recepción de una firma de tutor no habilita automáticamente la publicación de imágenes de menores.
