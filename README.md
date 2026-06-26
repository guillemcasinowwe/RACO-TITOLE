# 🔵🔴 El Racó d'en Titole

Una web privada, visual y premium que recoge —como una **biblioteca de noticias**— toda la actualidad del **FC Barcelona** y su entorno, con **fotos**, buscador, favoritos, sección de **Radio** culer y **Voces** de periodistas de confianza (Twitter/X). Cada noticia enlaza a **su medio original**.

---

## ▶️ Cómo abrirla

### ✅ Recomendado: el lanzador (rápido y fiable)
1. Abre la carpeta `barca-news`.
2. Doble clic en **`Iniciar Hemeroteca.bat`**.
3. Se abre sola en el navegador (`http://localhost:8000`). Pon la contraseña y listo.
4. Para cerrarla, cierra la ventanita negra.

> Descarga las noticias directamente (con el Python que ya tienes), así que va siempre fina.

### Alternativa: doble clic en `index.html`
Funciona igual, pero para traer las noticias usa un servicio gratuito intermedio que **a veces va lento**. Si ves "cargando" mucho rato, pulsa **⟳** o usa el lanzador.

---

## 📱 Para que tu padre entre desde su móvil — ¿hay que pagar?

**No, es gratis.** La forma más sencilla, sin instalar nada ni usar la terminal:

### Netlify Drop (recomendada)
1. Entra en **https://app.netlify.com/drop**
2. Arrastra la carpeta `barca-news` entera a la página.
3. Te da una dirección web tipo `https://algo.netlify.app`.
4. Pásasela a tu padre: ya puede entrar **desde el móvil, en cualquier sitio**.

> La versión publicada también muestra las noticias **con fotos** (las saca de los diarios a través de un servicio gratuito). Es ideal para el día a día.
>
> 👉 **Importante:** cambia la contraseña en `config.js` **antes** de subirla a internet.

¿Quieres aún más fiabilidad (sin depender de servicios intermedios)? Se puede publicar con un pequeño servidor propio gratis (Render, PythonAnywhere…). Pídemelo y te lo preparo.

---

## 🔑 La contraseña

Por defecto es **`culers`**. Para cambiarla, abre **`config.js`** y edita:

```js
password: "culers",
```

Para quitarla: `requireLogin: false`.

---

## 🗂️ Qué incluye

- **Secciones (estanterías):** Portada, Última hora, Fichajes, LaLiga, Champions, Plantilla, Hansi Flick, Directiva, Leyendas, Barça Femení y La Masia.
- **Radio 📻:** programas y podcasts culers (Què t'hi jugues, Primer Toc, Tu diràs, Jijantes FC, El Larguero, COPE…). Puedes escuchar en directo o ir a la web del programa.
- **Voces ✦:** los tweets de periodistas y medios de confianza (Gerard Romero, Sique Rodríguez, Matteo Moretto, Fabrizio Romano, MD, SPORT…).
- **Guardadas ♥:** pulsa la estrella de una noticia para guardarla.
- **Buscador**, **modo claro/oscuro** (☾/☀) y botón **actualizar** (⟳).

---

## ✏️ Personalizar (archivo `config.js`)

Todo se cambia ahí, sin tocar nada más:
- **`sources`** → los diarios de los que se sacan las noticias (con foto).
- **`sections`** → las estanterías (palabras clave y búsquedas).
- **`radio`** → los programas de radio/podcast.
- **`voices`** → las cuentas de Twitter/X.
- **`password`, `siteTitle`, `siteSubtitle`**.

---

## 📁 Archivos

| Archivo | Para qué sirve |
|---|---|
| `Iniciar Hemeroteca.bat` | **Doble clic para abrir** (recomendado) |
| `index.html` · `styles.css` · `app.js` | La web (página, diseño, lógica) |
| `config.js` | **Lo que sueles tocar**: contraseña, diarios, secciones, radio, voces |
| `server.py` | Servidor local que descarga las noticias de forma fiable |

---

## ℹ️ Notas

- Diarios con foto verificados: **Mundo Deportivo, SPORT, Marca y Diari ARA**; más **Google Noticias** para ampliar cobertura (fichajes, leyendas, etc.).
- Las últimas noticias quedan guardadas: si un día falla la conexión, sigues viendo las recientes.
- Los enlaces abren la noticia en la web del medio original.

Visca el Barça! 🔵🔴
