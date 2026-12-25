# Guia Completo: GitHub → AdMob → Google Play Store (Até a Borda 3D)

Tudo já está configurado com **Capacitor 6 + Google AdMob + GitHub Actions** para gerar tanto o **APK de teste** quanto o **AAB assinado da Play Store** direto na nuvem.

---

## 1. Personalizar Package ID (antes do 1º envio à Play Store!)
Abra `capacitor.config.json` e troque:
```json
"appId": "com.seuprojeto.ateaborda3d"
```
por um ID único seu (ex.: `"com.seunome.ateaborda3d"`). Depois de enviar o primeiro `.aab` na Google Play Console, esse ID não pode ser alterado.

---

## 2. Configurar seus IDs reais do Google AdMob
Enquanto estiver testando, o jogo usa os **IDs oficiais de teste do Google** (seguros contra bloqueio de conta).

Quando for publicar na Play Store:
1. Crie o app **Até a Borda 3D** em [admob.google.com](https://admob.google.com/) e crie 2 blocos de anúncio (3 se quiser banner):
   - **Premiado (Rewarded)** — usado em `+1 Vida · Continuar` e `Desbloquear Tema`
   - **Intersticial (Interstitial)** — exibido a cada 3 partidas com intervalo mínimo de 90s
   - *(Opcional)* **Banner adaptativo**
2. Edite `js/admob-config.js`:
   - Mude `ADMOB_IS_TESTING: false`
   - Cole seus blocos reais em `ADMOB_REWARDED_ID` e `ADMOB_INTERSTITIAL_ID`
   - Opcional: mude `SIMULATE_ADS_IN_BROWSER: false`
3. No repositório do GitHub, vá em **Settings → Secrets and variables → Actions** e adicione o secret:
   - `ADMOB_APP_ID` = seu App ID do AdMob (`ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`)
   *(O workflow injeta esse valor automaticamente no `AndroidManifest.xml` durante o build!)*

---

## 3. Subir no GitHub e testar o APK no celular
1. Crie um repositório no GitHub (ex.: `ate-a-borda-3d`) e envie os arquivos (ou extraia `ate-a-borda-3d.zip`).
2. Assim que fizer push em `main`, o workflow **Build Android APK (Até a Borda 3D)** compila e publica `ate-a-borda-3d.apk` direto na aba **Releases**.

---

## 4. Assinar e gerar o `.aab` da Google Play Store
1. Gere sua chave de upload `.jks` (ou use a mesma dos seus outros apps):
   ```bash
   keytool -genkey -v -keystore upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias ateaborda
   ```
2. Converta para Base64 no PowerShell:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("upload-keystore.jks")) | Set-Clipboard
   ```
3. Em **Settings → Secrets and variables → Actions**, cadastre:
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
   - `ADMOB_APP_ID`
4. Em **Actions → Build Play Store AAB (Até a Borda 3D — Assinado) → Run workflow**, defina `version_code` (`1`) e `version_name` (`1.0.0`) e baixe o artefato **`ate-a-borda-3d-playstore-aab`** (`app-release.aab`).

---

## 5. Checklist do Google Play Console
- **Política de Privacidade (obrigatório):** ative o **GitHub Pages** na branch `main` (`/root`) e informe `https://SEU_USUARIO.github.io/ate-a-borda-3d/privacy.html` *(o link também já aparece dentro do app em Opções!)*.
- **Segurança dos dados (Data Safety):**
  - Coleta dados? **Sim** (somente via SDK do Google AdMob: *IDs de dispositivo ou outros IDs* para publicidade e diagnóstico/desempenho).
  - Criptografado em trânsito? **Sim**.
  - Criação de conta? **Não**.
- **Declaração de anúncios:** marque **"Sim, meu app contém anúncios"**.
- **Assets prontos:** abra `store-assets/export-pngs.html` para baixar `icon-512.png` (`512×512`) e `feature-graphic-1024x500.png` (`1024×500`).
- **Textos da ficha da loja:** copie direto de `PLAY_STORE_LISTING.md`.
- **`app-ads.txt` (recomendado pelo AdMob):** se publicar o site no GitHub Pages, adicione o arquivo `app-ads.txt` com sua linha de publisher do AdMob na raiz do domínio.
