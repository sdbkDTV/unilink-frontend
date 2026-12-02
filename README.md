# UniLink — Ön Yüz (Frontend)

**Fatih Sultan Mehmet Vakıf Üniversitesi — Mühendislik Fakültesi**  
**Bilgisayar Mühendisliği Bölümü Lisans Bitirme Projesi**

**UniLink**, üniversite öğrencilerinin (`.edu.tr` uzantılı doğrulanmış e-posta adresleriyle) akademik projeler, yarışmalar (Teknofest vb.) ve girişim fikirleri için ekip arkadaşı bulmalarını sağlayan bir iş birliği platformudur.

---

## Özellikler

- **Üniversite E-Posta Doğrulama & Güvenli Giriş:** `.edu.tr` tabanlı kayıt, e-posta aktivasyonu, çift token (`accessToken` / `refreshToken`) yönetimi ve şifre sıfırlama akışı.
- **İlan Akışı ve Gelişmiş Filtreleme:** Proje, yarışma ve girişim ilanları arasında kategori, teknoloji, rol, bölüm, üniversite ve kontenjan durumuna göre arama ve filtreleme.
- **İlan Oluşturma ve Yönetme (`İlan aç` / `İlanlarım`):** Rol bazlı kontenjan tanımlama, teknoloji etiketleme, gelen başvuruları görüntüleme ve kabul/ret işlemleri.
- **Başvuru Takibi ve Kaydedilenler:** Yapılan başvuruların anlık durum takibi, geri çekme ve favori ilanları kaydetme.
- **Profil ve Hesap Ayarları:** GitHub/LinkedIn bağlantıları, teknoloji yetkinlikleri yönetimi ve oturum güvenliği sağlayan şifre değiştirme ekranı.

---

## Teknoloji Yığını

- **React 19** + **TypeScript**
- **Vite**
- **Axios** (Token yenileme interceptor ve HTTP 429 hız sınırı yönetimi)

---

## Kurulum ve Çalıştırma

### 1. Gereksinimler
- Node.js (v18+)
- Çalışır durumda UniLink Backend servisi (`http://localhost:8080`)

### 2. Başlatma
```bash
# Bağımlılıkları yükleyin
npm install

# Geliştirme sunucusunu başlatın
npm run dev
```

Uygulama varsayılan olarak `http://localhost:5173` adresinde açılır.

### 3. Derleme (Build)
```bash
npm run build
```
