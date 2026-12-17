# HAUSKU — Website Order Keranjang & Database Minuman Kemasan 1 Botol

Website pemesanan keranjang belanja untuk merk minuman segar **HAUSKU** kemasan 1 botol dengan tema warna **hijau muda segar gradasi**, header *sticky* khusus nama merk & tombol keranjang yang **bersinar di sisi-sisinya dan berdenyut saat ada pesanan**, serta backend database siap pakai.

## Fitur Utama

- **Sticky Header Minimalis**: Hanya menampilkan nama merk **HAUSKU** dan **Tombol Keranjang Pembelian**.
- **Tombol Keranjang Bersinar & Berdenyut**: Efek pendar cahaya berputar pada sisi tombol (*edge glow*) + denyut ritmis otomatis aktif begitu pelanggan menambahkan botol ke keranjang.
- **Katalog Kemasan 1 Botol**: 6 varian minuman segar (*Green Detox Apple*, *Matcha Oat Latte*, *Kiwi Mint Splash*, *Honey Lemon Lime*, *Melon Lychee Fresh*, *Avocado Pistachio Cream*) dengan filter kategori dan stepper jumlah langsung di kartu.
- **Keranjang & Checkout Lengkap**: Progres gratis ongkir (min. Rp 50.000), pilihan pembayaran (QRIS / Transfer Bank / COD), struk order otomatis (`HSK-0001`), salin ringkasan, dan kirim ke WhatsApp.
- **Database & API Backend**:
  - `database/hausku_db.json`: Database JSON terstruktur untuk menyimpan produk, stok, pengaturan ongkir, dan seluruh pesanan pelanggan.
  - `database/schema.sql`: Skema SQL relasional (`products`, `orders`, `order_items`, `store_settings`) siap migrasi ke SQLite / PostgreSQL / MySQL.
  - `admin.html`: Halaman pantau database pesanan, ubah status pengiriman, dan ekspor laporan CSV/JSON.

## Struktur Proyek

```text
Hausku/
├── index.html               # Halaman utama toko order keranjang HAUSKU
├── style.css                # Desain gradasi hijau muda & animasi tombol keranjang
├── app.js                   # Logika keranjang & sinkronisasi database API
├── admin.html               # Dashboard database pesanan & ekspor CSV/JSON
├── server.js                # Server Node.js + Express REST API
├── package.json             # Konfigurasi dependensi Node.js
├── database/
│   ├── hausku_db.json       # Database produk, stok, dan riwayat order
│   └── schema.sql           # Skema tabel SQL + data awal produk HAUSKU
└── assets/                  # Foto studio 6 varian botol HAUSKU
```

## Cara Menjalankan Lokal (dengan Database Server)

```bash
npm install
npm start
```

Lalu buka:
- **Toko HAUSKU**: `http://localhost:3000`
- **Database Admin**: `http://localhost:3000/admin.html`

## Endpoint Database API

| Method | Endpoint | Deskripsi |
| ------ | -------- | --------- |
| `GET` | `/api/products` | Mengambil daftar produk botol & pengaturan toko dari `database/hausku_db.json` |
| `GET` | `/api/orders` | Mengambil semua pesanan tersimpan dan ringkasan statistik omzet |
| `POST` | `/api/orders` | Menyimpan order baru ke `database/hausku_db.json` & mengurangi stok otomatis |
| `PATCH` | `/api/orders/:orderId/status` | Mengubah status pesanan (`Menunggu`, `Diproses`, `Dikirim`, `Selesai`, `Dibatalkan`) |
| `GET` | `/api/export/orders.csv` | Mengunduh seluruh data pesanan dalam format CSV |

### Sinkronisasi Otomatis ke GitHub (Opsional)

Jika `server.js` dijalankan di hosting server (seperti Railway, Render, atau VPS) dan Anda ingin setiap pembaruan `database/hausku_db.json` otomatis tersimpan sebagai commit ke repositori GitHub ini, atur *environment variable* berikut:

```bash
GITHUB_TOKEN=<personal_access_token_repo>
GITHUB_REPO=websprodigital/Hausku
GITHUB_BRANCH=main
```
