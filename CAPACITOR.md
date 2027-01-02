# Fase 2 — APK con Capacitor

No implementar todavía. Cuando la PWA ya se use en el teléfono:

1. `bun run build`
2. `npx cap add android` sobre el mismo `dist/`
3. La API de Gemini sigue en el servidor (`/api/research`); la app nativa es un WebView
4. Si el popup de Google falla en WebView, pasar `signInWithPopup` a redirect
5. Sideload del APK. Play Store queda fuera de alcance

El núcleo (cupo, día 0, ahorro, localStorage) no depende de Capacitor.
