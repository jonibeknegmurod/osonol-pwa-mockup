# Osonbor: interaktiv demo (PWA)

Taksi, yetkazish, ovqat va aviachipta narxlarini solishtiruvchi Osonbor ilovasining bosiladigan prototipi. Barcha ma'lumotlar demo.

## GitHub Pages'ga joylash

1. GitHub'da yangi repository oching (masalan `osonbor`).
2. Shu papkadagi **hamma** faylni (yashirin `.nojekyll` bilan birga) repository ildiziga yuklang.
3. **Settings → Pages → Build and deployment**: Source = `Deploy from a branch`, Branch = `main`, papka = `/ (root)`.
4. 1–2 daqiqadan keyin manzil: `https://<github-login>.github.io/osonbor/`.

Hamma yo'llar nisbiy (relative), shuning uchun repository nomi ixtiyoriy.

## Telefonga o'rnatish

- **Android (Chrome):** saytni oching → pastda chiqqan "O‘rnatish" yoki menyu → "Ilovani o‘rnatish".
- **iPhone (Safari):** "Ulashish" → "Bosh ekranga qo‘shish".

O'rnatilgach ilova manzil satrisiz, o'z ikonkasi va ochilish ekrani bilan ishlaydi. Birinchi ochilishdan keyin internetsiz ham ishlaydi.

## Imkoniyatlar

- 60 ta ekran: Taksi, Yetkazish, Ovqat, Aviachipta, onboarding, holatlar, profil.
- Native o'tishlar: ekran o'ngdan kiradi, pastki varaqlar pastdan chiqadi, iOS'dagi kabi chetdan surib orqaga qaytish.
- Android'ning "orqaga" tugmasi ishlaydi.
- Ikonka ustida bosib turilganda servis yorliqlari (Taksi, Yetkazish, Ovqat, Aviachipta).
- Kompyuterda ochilsa: telefon ramkasi va tez o'tish paneli (taqdimot uchun).
- To'g'ridan-to'g'ri havola: `.../#/AviaNatija`, `.../#/OvqatTaom` va hokazo.

## Yangilash

Ekranlar o'zgarsa, `build.py` qayta ishga tushiriladi: u `screens.json` va `sw.js` versiyasini yangilaydi. Fayllarni qayta yuklaganingizdan keyin o'rnatilgan ilova keyingi ochilishda yangilanadi.

Shrift: Onest (SIL Open Font License 1.1, `fonts/LICENSE-OFL.txt`).
