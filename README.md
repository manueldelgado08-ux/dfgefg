Snake - Juego clásico
======================

Descripción
-----------
Juego "Cortejo Nazareno", una versión temática de Snake en HTML/CSS/JavaScript puro. El cortejo (serpiente) está formado por nazarenos; la "comida" son iglesias que visitar. El cortejo crece al llegar a las iglesias y la partida termina si choca contra los bordes o contra sí mismo.

Características
---------------
- Movimiento en cuadrícula.
- Comida en posiciones aleatorias.
- Control con teclas de dirección (arriba/abajo/izquierda/derecha) o WASD.
- Puntuación mostrada en pantalla.
- Reiniciar tras perder (botón o tecla R).
- Velocidad progresiva a medida que comes más comida.
- Sonidos simples (Web Audio) al comer y al perder.

Temática
--------
- Cada segmento es un nazareno con túnica (colores típicos: morado, negro, blanco, rojo).
- Las iglesias aparecen como iconos simples en la cuadrícula; al llegar a una iglesia se considera una visita.
- Fondo nocturno y tonos solemnes, con mensajes temáticos al terminar la estación de penitencia.

Archivos
-------
- `index.html` - interfaz y canvas.
- `style.css` - estilos simples.
- `game.js` - lógica del juego (clases y bucle de juego).

Cómo ejecutar
-------------
Opciones:

1) Abrir localmente
- Abre `index.html` en tu navegador (doble clic o "Abrir con").

2) Servir con un servidor local (recomendado para evitar restricciones de CORS/Audio en algunos navegadores):

```bash
# desde el directorio del proyecto
python3 -m http.server 8000
# luego abre en tu navegador:
# http://localhost:8000
```

Controles
--------
- Flechas o WASD para mover.
- R para reiniciar.
- Haz clic en el canvas para iniciar (necesario en algunos navegadores para activar audio).

Notas
-----
No se usan librerías externas. El proyecto es auto-contenido y fácilmente ampliable. Si quieres que añada niveles, guardado de récords, o una versión móvil con controles táctiles, dime y lo añado.

Autenticación con Firebase (Google Sign-In)
----------------------------------------
Si quieres permitir iniciar sesión con Google, sigue estos pasos:

1. Crea un proyecto en https://console.firebase.google.com/
2. Ve a "Authentication" -> "Sign-in method" y habilita el proveedor "Google".
3. En la sección de configuración del proyecto (ícono de engranaje -> Configuración del proyecto) copia el objeto de configuración (apiKey, authDomain, projectId, appId, etc.).
4. Abre `auth.js` y pega tu objeto en la constante `firebaseConfig` reemplazando los placeholders.
5. Sirve el sitio con un servidor local o sube a hosting. Asegúrate de añadir el origen (http://localhost:8000) en la configuración de OAuth de Firebase si usas `localhost`.

Notas de seguridad
- No cometas tus credenciales públicas en repositorios públicos si no quieres compartirlas. El `firebaseConfig` contiene claves de proyecto que normalmente se incluyen en clientes, pero mantén cuidado con reglas del servidor y Firestore si los usas.

Después de configurar, verás un botón "Entrar con Google" en la página; al iniciar sesión, el HUD mostrará el nombre del usuario.
