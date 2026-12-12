# Camifest · Fotomatón de la fiesta de Camila

Página para que los invitados escaneen un QR, se tomen **fotos, videos y collages** con marcos de fiesta y
personajes de Bingo, los **guarden en su celular** y los compartan en un **álbum** de la fiesta.

```
 Celular del invitado ──► Vercel (esta página, carpeta public/)
        │
        │ 1. pide un "pase de subida"        ┌────────────────────────────┐
        ├──────────────────────────────────► │ API de Regi Bazar (puente) │  usa tus variables de R2
        │ ◄──────────────────────────────────│ /api/camifest/*            │  no guarda nada en BD
        │ 2. sube el archivo DIRECTO         └────────────────────────────┘
        └──────────────────────────────────► Cloudflare R2 (bucket)
```

La foto o el video **no pasan por el API**: el API solo reparte URLs firmadas de R2 (válidas 10 min) y lista el álbum.

Página publicada: https://camifest.vercel.app/ · API: https://regibazarapi.onrender.com/api/camifest

---

## Qué trae la página

- **Inicio** animado con Bingo, globos, bolas de bingo, banderines y confeti.
- **Permisos explicados** antes de abrir la cámara (cámara y micrófono), con instrucciones por si los niegan.
- **Cámara a pantalla amplia**: los marcos viven en un cajón que se abre y se cierra con el botón "Marcos"
  (también se cambia de marco deslizando el dedo sobre la cámara).
- **Zoom** .5×, 1×, 2× y 5×. El .5× usa el lente gran angular o el zoom propio de la cámara si el celular lo tiene;
  si no, avisa. El 2× y el 5× usan el zoom de la cámara y, si no alcanza, recortan por software.
- **Temporizador**: Desactivado, 3 s o 5 s. En el collage cada una de las 4 fotos espera el tiempo completo.
  Con el temporizador desactivado, la primera foto sale al instante y las demás con una pausa de 2 s.
- Foto, video (hasta 20 s, con sonido) y collage de 4 fotos; opción de usar una foto de la galería.
- 9 marcos con 2 a 4 personajes cada uno, 13 frases y una frase propia, más la opción **Sin marco** al final.
- Al usar una foto de la galería se abre el cajón de marcos con el aviso «Elige el marco para tu foto», para que
  nadie se quede con el marco que había elegido antes sin darse cuenta.
- Guardar en el celular, compartir y álbum de la fiesta (polaroids con filtros Todo / Fotos / Videos / Mías, aviso de fotos nuevas y visor con gestos).
- Toda la página usa la fuente Blue Custard (licencia libre OFL) con los acentos del español agregados; ver `public/vendor/LICENCIAS.txt` y `tools/`.
- Sin emojis: todos los íconos son SVG (Lucide, ver `public/vendor/LICENCIAS.txt`).

---

## Publicar

### 1. Cloudflare R2 · permitir que la página suba y lea
Panel de Cloudflare → **R2** → **el mismo bucket que usa el API** (el de la variable `CloudflareR2__BucketName`,
hoy `regibazar`) → **Settings → CORS Policy → Add**. Pega esto:

```json
[
  {
    "AllowedOrigins": ["https://camifest.vercel.app"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Para comprobar que quedó bien, sin subir nada, desde PowerShell (pide una URL firmada y le hace un preflight):

```powershell
$r = Invoke-RestMethod -Method Post -Uri "https://regibazarapi.onrender.com/api/camifest/upload-url" -ContentType "application/json" -Headers @{ Origin = "https://camifest.vercel.app" } -Body '{"contentType":"image/jpeg","withThumb":false,"sizeBytes":1000}'
curl.exe -s -i -X OPTIONS -H "Origin: https://camifest.vercel.app" -H "Access-Control-Request-Method: PUT" -H "Access-Control-Request-Headers: content-type" $r.uploadUrl
```

Debe responder `200` con `access-control-allow-origin: https://camifest.vercel.app`. Si responde `403` con
"CORS not configured for this bucket", la política no está en ese bucket.

### 2. API de Regi Bazar · el puente
El código ya está en `C:\Codigos\api\EntregasApi` (commit `6eeb4cd`, rama `main`). Variables en Render:

| Variable | Valor |
|---|---|
| `Camifest__Enabled` | `true` |
| `Camifest__Origins` | `https://camifest.vercel.app` (varios, separados por coma) |
| `Camifest__Prefix` | opcional, por defecto `camifest/camila-1` (carpeta dentro del bucket) |
| `Camifest__AlbumEnabled` | opcional, `false` para apagar la galería |

Usa las variables de R2 que ya tienes: `CloudflareR2__AccountId`, `CloudflareR2__AccessKeyId`,
`CloudflareR2__SecretAccessKey`, `CloudflareR2__BucketName`. Mientras `Camifest__Enabled` no sea `true`,
los endpoints responden 404 y el resto del API funciona exactamente igual que antes.

### 3. Vercel
Importado desde este repositorio; `vercel.json` ya indica que no hay compilación y que la carpeta a publicar
es `public`. Cada `git push` a `main` vuelve a publicar solo. Usa siempre la dirección de producción
(`camifest.vercel.app`): cada push genera además una dirección de vista previa distinta que el API no reconocería.

(La carpeta `public` también funciona tal cual en Cloudflare Pages u otro hosting estático; `_headers` es para Cloudflare.)

### 4. Imprimir el QR
Abre `https://camifest.vercel.app/qr.html`, revisa la dirección, **Imprimir** (tamaño Carta, desactiva
"Encabezados y pies de página") o **Descargar QR (PNG)**.

### 5. Probar con un celular **antes** de la fiesta
Foto → Guardar · Video con sonido → Guardar · Collage con temporizador · Zoom · ver que aparezca en el álbum.

---

## Personajes
Los marcos usan hasta 10 personajes (`public/characters/personaje-1.png` a `personaje-10.png`).
Los nombres, las direcciones de descarga y las reglas están en `public/characters/LEEME.txt`.
Si falta algún archivo, otro personaje cargado ocupa su lugar y nunca se repite en un mismo marco.

## Personalizar
Todo está en `public/js/config.js`: nombre, apodo, edad, fecha, tema, frases, duración máxima del video (20 s),
opciones de temporizador y niveles de zoom.
Marcos: `public/js/frames.js` (cada marco es una función que dibuja en canvas).

## Probar en tu compu
```powershell
python -m http.server 8765 --directory public
```
Abre `http://localhost:8765/?demo=1&api=mock`:
- `?demo=1` → cámara de mentiras (para compus sin webcam).
- `?api=mock` → álbum simulado, sin R2.
- `?api=https://…/api/camifest` → probar contra un API real.

## Privacidad y cuidado
- Cualquiera que tenga el enlace puede ver el álbum. Para cerrarlo tras la fiesta: `Camifest__AlbumEnabled=false`
  o `Camifest__Enabled=false`.
- En cada recuerdo, el interruptor "Compartir en el álbum de la fiesta" viene encendido (si el API está activo):
  la subida empieza al terminar la foto, y el invitado puede apagarlo para que se cancele y se quede solo en su celular.
- Nombre opcional: en la pantalla de inicio cada invitado puede escribir su nombre (se recuerda en su celular) y aparece
  junto a sus recuerdos en el álbum. El API lo limpia (solo letras, números, espacios y `. ' -`, máximo 24 caracteres) y lo
  guarda dentro del nombre del archivo en R2 (hexadecimal de su UTF-8), sin base de datos. Los archivos sin nombre se ven igual
  que antes. Cualquiera con el enlace del álbum puede verlo, así que no pidas apellidos ni datos de niños.
- La URL de subida no puede limitar el tamaño del archivo; el API rechaza lo que el cliente declare mayor a 60 MB
  y limita las peticiones. Si quieres borrar todo después, elimina la carpeta `camifest/` del bucket.
- Arte: los personajes de Bluey pertenecen a sus dueños. Se usan como arte descargado de la página oficial, para una
  fiesta privada. Los PNG están dentro de este repositorio, que es público; si prefieres no exponerlos, ponlo en privado
  en GitHub (Vercel puede importar repositorios privados).
