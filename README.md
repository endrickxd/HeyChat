<div align="center">
  <h1>Heychat</h1>
  <p><strong>Mensajería en tiempo real con Socket.IO, audio y una interfaz Glassmorphism.</strong></p>
  <p>
    <img src="https://img.shields.io/badge/Node.js-18.18%2B-339933?logo=nodedotjs&logoColor=white" alt="Node.js 18.18+">
    <img src="https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white" alt="Express 5">
    <img src="https://img.shields.io/badge/Socket.IO-4.x-010101?logo=socketdotio&logoColor=white" alt="Socket.IO 4">
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License">
  </p>
</div>

Heychat es una aplicación web de chat para conversar en una sala compartida. Utiliza Socket.IO sobre WebSocket para distribuir mensajes y eventos en tiempo real. La interfaz incluye alias y avatares, mensajes, respuestas, reacciones, imágenes, notas de voz y preferencias visuales.

## Vista previa

> La carpeta `docs/screenshots/` está reservada para las capturas reales de la aplicación. Añade allí la pantalla de bienvenida, una conversación de demostración, el panel de preferencias y la vista móvil antes de publicar el repositorio.

## Funcionalidades

- Comunicación bidireccional en tiempo real con Socket.IO.
- Sala pública con contador de usuarios conectados.
- Historial temporal de mensajes en memoria.
- Alias y selección de avatar.
- Mensajes de texto, respuestas y reacciones.
- Envío de imágenes y grabación de notas de voz.
- Reproductor de audio integrado.
- Temas claro/oscuro y colores de interfaz configurables.
- Diseño adaptable a escritorio y dispositivos móviles.

## Tecnologías

| Tecnología | Uso |
|---|---|
| Node.js | Entorno de ejecución del servidor |
| Express 5 | Servidor HTTP y publicación de archivos estáticos |
| Socket.IO 4 | Comunicación en tiempo real mediante WebSocket y fallback compatible |
| HTML5 | Estructura de la interfaz |
| CSS3 | Diseño adaptable, animaciones y Glassmorphism |
| JavaScript | Lógica del cliente y manipulación del DOM |
| MediaRecorder API | Grabación de notas de voz desde el navegador |
| FileReader API | Lectura de imágenes seleccionadas por el usuario |
| GSAP | Animaciones de interfaz |
| Phosphor Icons | Iconografía |
| Emoji Button | Selector de emojis |

## Requisitos

- Node.js 18.18 o superior.
- npm 9 o superior.
- Navegador moderno con soporte para WebSocket.
- Micrófono y contexto seguro HTTPS para grabar audio cuando se accede desde otro dispositivo o dominio. En `localhost`, los navegadores permiten el acceso a medios sin HTTPS.

## Instalación y configuración

1. Clona el repositorio:

   ```bash
   git clone https://github.com/USUARIO/Heychat.git
   cd Heychat
   ```

2. Instala las dependencias:

   ```bash
   npm install
   ```

3. Crea tu archivo de entorno a partir de la plantilla:

   **Linux / macOS**
   ```bash
   cp .env.example .env
   ```

   **PowerShell**
   ```powershell
   Copy-Item .env.example .env
   ```

4. Configura las variables de `.env` si necesitas cambiar el puerto o la interfaz de red:

   ```env
   PORT=3000
   HOST=127.0.0.1
   NODE_ENV=development
   ```

   Para que otros dispositivos de tu red puedan acceder, cambia `HOST` a `0.0.0.0`. No expongas el servidor directamente a Internet sin desplegarlo detrás de HTTPS y un proxy inverso correctamente configurado.

5. Inicia la aplicación:

   ```bash
   npm start
   ```

6. Abre [http://localhost:3000](http://localhost:3000).

### Desarrollo

Node.js 18.18+ permite reiniciar el servidor al detectar cambios con:

```bash
npm run dev
```

Pruebas automatizadas de validación y permisos de eventos:

```bash
npm test
```

Verificación sintáctica de los archivos JavaScript principales:

```bash
npm run check
```

Comprobación de estado del servidor:

```bash
curl http://localhost:3000/health
```

La respuesta esperada es:

```json
{"status":"ok"}
```

## Estructura del proyecto

```text
Heychat/
├── docs/
│   └── screenshots/          # Capturas para la documentación
├── public/
│   ├── assets/
│   │   ├── css/
│   │   │   └── style.css
│   │   ├── image/
│   │   │   └── Photo.jpg
│   │   └── js/
│   │       └── app.js
│   └── index.html
├── src/
│   ├── config/
│   │   ├── loadEnv.js        # Carga variables locales sin dependencias
│   │   └── security.js       # Límites y valores permitidos
│   ├── middleware/
│   │   ├── rateLimiter.js    # Control de frecuencia por conexión
│   │   └── securityHeaders.js
│   ├── sockets/
│   │   └── chatHandlers.js   # Eventos y reglas del chat
│   └── server.js             # Arranque de Express y Socket.IO
├── tests/
│   └── chatHandlers.test.js  # Pruebas de eventos y validaciones
├── .env.example
├── .gitignore
├── LICENSE
├── package.json
└── README.md
```

## Medidas de seguridad implementadas

- **Validación en el servidor:** alias, texto, reacciones, avatares, colores y eventos se validan en el servidor. La validación del navegador es solo una ayuda de experiencia de usuario.
- **Límites de contenido:** mensajes de hasta 2.000 caracteres, imágenes JPG/PNG/WEBP de hasta 2 MB y audios WEBM/OGG/MP4 de hasta 1 MB.
- **Límite de eventos:** control de frecuencia por conexión para mensajes y acciones generales.
- **Protección contra XSS en mensajes:** los datos de usuario se insertan en el DOM mediante `textContent` y nodos, no interpolando el contenido recibido dentro de HTML.
- **Autorización de eliminación:** una conexión solo puede eliminar mensajes cuyo `senderId` coincida con su propio identificador de Socket.IO.
- **Protección de origen:** el servidor valida el origen de las conexiones entrantes cuando el navegador lo proporciona.
- **Cabeceras HTTP:** Content Security Policy, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`.
- **Límites de Socket.IO:** tamaño máximo de paquete de 3 MB y compresión por mensaje desactivada.
- **Historial acotado:** el servidor conserva como máximo los últimos 200 mensajes en memoria.
- **Limpieza de conexiones:** los datos temporales de usuarios y limitadores se liberan al desconectarse.
- **Sin previsualización remota de enlaces:** se retiró la descarga automática de URLs enviadas por los usuarios para evitar que el servidor realice peticiones arbitrarias a destinos internos o privados (riesgo SSRF).

### Consideraciones de seguridad y alcance

Heychat es actualmente una sala pública basada en alias. No implementa cuentas, autenticación, persistencia en base de datos ni cifrado de extremo a extremo. Los mensajes y archivos se mantienen en memoria del proceso y desaparecen al reiniciar el servidor. Los controles de frecuencia también son locales al proceso y no sustituyen un limitador distribuido para despliegues con varias instancias.

Para un despliegue público se recomienda añadir autenticación real, HTTPS obligatorio, proxy inverso con límites de conexión, almacenamiento de archivos fuera del proceso, moderación y registros operativos con protección de datos. No deben enviarse contraseñas ni información sensible a esta versión de la aplicación.

## Capturas para GitHub

Guarda las imágenes dentro de `docs/screenshots/` y enlázalas desde esta sección. Se recomienda incluir:

- `heychat-home.png`: pantalla de bienvenida.
- `heychat-chat.png`: sala con mensajes de ejemplo.
- `heychat-mobile.png`: diseño en pantalla móvil.
- `heychat-settings.png`: panel de preferencias.

Usa datos ficticios en las capturas y evita mostrar información personal. Las capturas deben actualizarse cuando cambie la interfaz.

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm install` | Instala dependencias |
| `npm start` | Inicia el servidor |
| `npm run dev` | Inicia el servidor con reinicio automático |
| `npm run check` | Comprueba sintaxis JavaScript |
| `npm test` | Ejecuta pruebas automatizadas |

## Licencia

Este proyecto se distribuye bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE).

---

Desarrollado por **Endric Xavier Matos**.
