# Camifest · Fotomatón de la fiesta de Camila

Página para que los invitados escaneen un QR, se tomen **fotos, videos y collages** con marcos de fiesta,
los **guarden en su celular** y los compartan en un **álbum** de la fiesta.

```
 Celular del invitado ──► Vercel (esta página, carpeta public/)
        │
        │ 1. pide un "pase de subida"        ┌────────────────────────────┐
        ├──────────────────────────────────► │ API de Regi Bazar (puente) │  usa tus variables de R2
        │ ◄──────────────────────────────────│ /api/camifest/*            │  no guarda nada en BD
        │ 2. sube el archivo DIRECTO         └────────────────────────────┘
        └──────────────────────────────────► Cloudflare R2 (bucket)
```

La foto/video **no pasa por el API**: el API solo reparte URLs firmadas de R2 (válidas 10 min) y lista el álbum.

---

## Publicar hoy (≈ 15 min)

### 1. Cloudflare R2 · permitir que la página suba y lea
Panel de Cloudflare → **R2** → tu bucket → **Settings → CORS Policy → Add**. Pega esto
(cambia el dominio por el que te dé Vercel en el paso 3; puedes agregar varios):

```json
[
  {
    "AllowedOrigins": ["https://TU-PROYECTO.vercel.app"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

### 2. API de Regi Bazar · encender el puente
Los cambios ya están escritos en `C:\Codigos\api\EntregasApi` (sin commit), ver la sección "Cambios en el API".
Haz commit y despliega como siempre. Luego, en las variables de entorno de Render agrega:

| Variable | Valor |
|---|---|
| `Camifest__Enabled` | `true` |
| `Camifest__Origins` | `https://TU-PROYECTO.vercel.app` (varios, separados por coma) |
| `Camifest__Prefix` | opcional, por defecto `camifest/camila-1` (carpeta dentro del bucket) |
| `Camifest__AlbumEnabled` | opcional, `false` para apagar la galería |

Usa las variables de R2 que ya tienes: `CloudflareR2__AccountId`, `CloudflareR2__AccessKeyId`,
`CloudflareR2__SecretAccessKey`, `CloudflareR2__BucketName`. Mientras `Camifest__Enabled` no sea `true`,
los endpoints responden 404 y el resto del API funciona exactamente igual que antes.

### 3. Publicar la página en Vercel
1. Edita `public/js/config.js` y pon `apiBase: 'https://TU-API.onrender.com/api/camifest'`, luego haz commit y push.
2. En [vercel.com/new](https://vercel.com/new) importa este repositorio. No hace falta configurar nada:
   `vercel.json` ya indica que no hay compilación y que la carpeta a publicar es `public`.
3. Vercel te da una dirección como `https://camifest.vercel.app`. **Esa es la que va en los pasos 1 y 2.**
   Usa siempre la dirección de producción (la corta del proyecto): cada push genera además una dirección
   de vista previa distinta que el API no reconocería.
4. Cada `git push` a `main` vuelve a publicar solo.

(La carpeta `public` también funciona tal cual en Cloudflare Pages u otro hosting estático; `_headers` es para Cloudflare.)

### 4. Imprimir el QR
Abre `https://TU-PROYECTO.vercel.app/qr.html`, pega la dirección final, **Imprimir** (tamaño Carta, desactiva
"Encabezados y pies de página") o **Descargar QR (PNG)**.

### 5. Probar con un celular **antes** de la fiesta
Foto → Guardar · Video con sonido → Guardar · Collage · ver que aparezca en el álbum.

---

## Cambios en el API (`C:\Codigos\api\EntregasApi`, sin commit)

| Archivo | Qué hace |
|---|---|
| `Services/CamifestStorageService.cs` | Opciones, firma de URLs de R2 (S3 compatible), lista el álbum. Lista blanca de tipos: jpg/png/webp/mp4/webm/mov. |
| `Controllers/CamifestController.cs` | `GET /api/camifest/config`, `POST /api/camifest/upload-url`, `GET /api/camifest/album`. |
| `Program.cs` (+49 líneas) | Registra el servicio, una política CORS **propia** (`Camifest`, no toca la de Regi Bazar) y un límite de 90 peticiones/min por visitante. |

Compila sin errores. No usa base de datos ni migraciones.

## Personalizar
Todo está en `public/js/config.js`: nombre, apodo, edad, fecha, tema, frases, duración máxima del video (20 s).
Marcos: `public/js/frames.js` (cada marco es una función que dibuja en canvas).
Personajes propios opcionales: ver `public/characters/LEEME.txt`.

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
- Los invitados deciden en cada foto si la suben (interruptor "Compartir en el álbum").
- La URL de subida no puede limitar el tamaño del archivo; el API rechaza lo que el cliente declare mayor a 60 MB
  y limita las peticiones. Si quieres borrar todo después, elimina la carpeta `camifest/` del bucket.
- Arte: los marcos y las mascotas son ilustraciones originales dibujadas por código.
