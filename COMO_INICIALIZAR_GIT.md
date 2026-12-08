# Cómo inicializar Git — paso a paso

Esto lo tienes que correr TÚ, en tu máquina, dentro de la carpeta del
proyecto (`C:\Users\PC-ANDY\Desktop\kobra-app\kobra-app` o donde la tengas
ahora). Yo no tengo acceso a tu computadora para hacerlo por ti.

## 1. Confirma que `.gitignore` ya está correcto (ya lo está)
Ya revisé tu `.gitignore` — ya excluye `node_modules`, `dist` y `.env.local`.
No hace falta tocarlo. Eso significa que cuando hagas el primer commit, tu
clave de Supabase NO se va a subir por accidente.

## 2. Inicializar el repositorio

```bash
cd ruta\a\tu\proyecto\kobra-app
git init
git add .
git commit -m "Primer commit — estado actual del proyecto"
```

## 3. Crear el repositorio en GitHub — PRIVADO, no público

1. Ve a github.com → **New repository**.
2. Nombre: `kobra-app` (o el que prefieras).
3. **Marca "Private"** — esto es lo más importante de todo este paso.
4. NO marques "Add a README" (ya tienes uno).
5. Crea el repositorio.

## 4. Conectar y subir

GitHub te va a mostrar los comandos exactos después de crearlo, pero en
general son:

```bash
git remote add origin https://github.com/TU-USUARIO/kobra-app.git
git branch -M main
git push -u origin main
```

## 5. Activa 2FA en tu cuenta de GitHub

Settings → Password and authentication → Two-factor authentication.
Sin esto, una contraseña filtrada en cualquier otro sitio (si la
reusaste) le da acceso directo a tu código.

## Antes de subir: revisa una vez más

```bash
git status
```

Confirma que **no aparezca `.env.local`** en la lista de archivos que se
van a subir. Si aparece, algo está mal con el `.gitignore` — avísame antes
de hacer `git push`.
