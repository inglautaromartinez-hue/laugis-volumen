# LauGIS Volumen

[Abrir la app de campo](https://evga-lab-mendoza.sanlauti.chatgpt.site/volumen/) · Evga Lab, Mendoza.

## iPhone 16 Pro
**Web instalable.** Abrir en Safari → Compartir → Agregar a inicio. Para trabajar sin señal, abrir la app instalada con conexión una vez y esperar el aviso de disponibilidad. La demostración contiene una nube sintética. Para medir una pila real, capturar una nube con una app LiDAR compatible que exporte PLY o XYZ, guardarla en Archivos e importarla. Safari no entrega sceneDepth de ARKit a esta PWA.

**Captura directa.** El proyecto nativo en ios/LauGIS.xcodeproj incluye los mismos archivos web y un capturador ARKit. Abrir el proyecto en Xcode (Mac), elegir un Team en Signing & Capabilities y un identificador disponible, seleccionar el iPhone conectado con modo desarrollador y ejecutar. En Medir → Capturar con LiDAR habilitar la cámara, recorrer la pila, incluir piso y cresta, y tocar Usar escaneo. Funciona sin servidor. Esta rama distribuye el código fuente, no una app firmada de App Store/TestFlight. El simulador no tiene LiDAR.

## Medir
1. Seleccionar eje vertical y unidad originales. La captura propia entrega Z arriba y metros. Confirmar dimensiones físicas con una longitud conocida. Cambiar eje/unidad reinicia las selecciones.
2. Marcar en planta el contorno del pie en orden. En Piso, tocar tres o más muestras de terreno firme despejado, bien distribuidas. Preferir cuatro o más. Cada toque selecciona la muestra real más cercana en planta.
3. Definir tamaño de celda, calcular y revisar los huecos. Guardar el informe local y exportar el JSON para conservarlo fuera de la app.

## Métodos y límites
PLY ASCII y binario (ambos órdenes de bytes), con x/y/z escalares por vértice; o XYZ de texto con primeras tres columnas numéricas. Hasta 48 MiB y un millón de puntos. Punto decimal. Coordenadas locales métricas después de normalizar respecto de la primera observación. PLY utiliza los vértices, incluidas las nubes exportadas desde mallas; las caras no se rasterizan.
La base es un plano ajustado por mínimos cuadrados. En cada celda se promedia la altura observada sobre el plano, se truncan alturas medias negativas a cero y se integra por área. El borde se aproxima con 4 × 4 subceldas. El rojo señala celdas vacías; si existe alguna, se informa únicamente el subtotal observado. El porcentaje representa área de celdas con muestra, no incertidumbre ni cobertura continua. Una sola muestra llena una celda. No aumentar la celda para disimular huecos. Vehículos, paredes y caras superpuestas distorsionan la media; recortar o repetir. Un piso no plano o invisible requiere referencia independiente.
La captura iOS desproyecta profundidad de alta confianza con intrínsecos y pose ARKit, usa gravedad, limita distancias a 0,20–4,50 m, retiene una muestra por voxel de 3,5 cm, y limita a 200.000 puntos por sesión. Estos son parámetros del prototipo, no especificaciones de precisión. Sin georreferenciación absoluta ni garantía centimétrica. Confirmar con mediciones de campo independientes antes de decisiones comerciales.

## Pruebas y publicación
node --test tests/volume.test.cjs ejecuta casos de volumen, huecos, base, ejes y formatos. El workflow de GitHub compila el proyecto para iOS sin firma. El directorio web/ es una PWA estática servible desde una subruta HTTPS. Si cambia el contenido publicado, incrementar la clave de versión en sw.js. Para campo, comparar el mismo contorno y piso con un levantamiento independiente, registrar errores en m³ y porcentaje, repetibilidad entre operadores y capturas rechazadas.

[Documentación de profundidad de ARKit](https://developer.apple.com/documentation/arkit/ardepthdata) · [Instalar una web en iPhone](https://support.apple.com/guide/iphone/iphea86e5236/ios)
