-- ============================================================================
-- HAUSKU — Skema Database Relasional (SQLite / PostgreSQL / MySQL Compatible)
-- Website Order Keranjang Minuman Segar Kemasan 1 Botol
-- ============================================================================

CREATE TABLE IF NOT EXISTS store_settings (
  setting_key   VARCHAR(64) PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id            VARCHAR(48) PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  identifier    VARCHAR(160) NOT NULL UNIQUE,
  phone         VARCHAR(32),
  address       TEXT,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id            VARCHAR(64) PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  category      VARCHAR(48) NOT NULL,
  volume        VARCHAR(48) NOT NULL,
  price         INTEGER NOT NULL CHECK (price >= 0),
  stock         INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  badge         VARCHAR(32),
  description   TEXT,
  image_url     VARCHAR(255) NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  order_id          VARCHAR(32) PRIMARY KEY,
  customer_name     VARCHAR(120) NOT NULL,
  customer_phone    VARCHAR(32) NOT NULL,
  customer_address  TEXT NOT NULL,
  payment_method    VARCHAR(48) NOT NULL,
  notes             TEXT,
  total_bottles     INTEGER NOT NULL CHECK (total_bottles > 0),
  subtotal          INTEGER NOT NULL CHECK (subtotal >= 0),
  shipping_fee      INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  total_amount      INTEGER NOT NULL CHECK (total_amount >= 0),
  status            VARCHAR(32) NOT NULL DEFAULT 'Menunggu',
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id      VARCHAR(32) NOT NULL,
  product_id    VARCHAR(64) NOT NULL,
  product_name  VARCHAR(120) NOT NULL,
  volume        VARCHAR(48) NOT NULL,
  unit_price    INTEGER NOT NULL,
  qty           INTEGER NOT NULL CHECK (qty > 0),
  line_total    INTEGER NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Seed pengaturan awal toko HAUSKU
INSERT OR REPLACE INTO store_settings (setting_key, setting_value) VALUES
  ('brand_name', 'HAUSKU'),
  ('free_shipping_min', '50000'),
  ('shipping_fee', '8000'),
  ('currency', 'IDR');

-- Seed katalog 6 varian minuman HAUSKU kemasan 1 botol
INSERT OR REPLACE INTO products (id, name, category, volume, price, stock, badge, description, image_url, is_active) VALUES
  ('green-detox', 'Green Detox Apple', 'cold-pressed', '1 Botol • 300 ml', 18000, 50, 'Terlaris', 'Perpaduan apel hijau segar, seledri organik, perasan jeruk nipis, dan madu hutan alami.', 'assets/green_detox.jpg', TRUE),
  ('matcha-oat', 'Matcha Oat Latte', 'creamy', '1 Botol • 250 ml', 22000, 40, 'Favorit', 'Matcha ceremonial Uji Jepang berpadu susu oat creamy lembut dengan manis yang pas.', 'assets/matcha_oat.jpg', TRUE),
  ('kiwi-mint', 'Kiwi Mint Splash', 'fruity', '1 Botol • 300 ml', 19000, 45, 'Segar', 'Sari buah kiwi segar dengan potongan bulir asli dan aroma daun mint dingin menyegarkan.', 'assets/kiwi_mint.jpg', TRUE),
  ('honey-lemon', 'Honey Lemon Lime', 'cold-pressed', '1 Botol • 300 ml', 15000, 60, 'Hemat', 'Perasan lemon segar, jeruk nipis lokal, dan madu murni pilihan kaya vitamin C.', 'assets/honey_lemon.jpg', TRUE),
  ('melon-lychee', 'Melon Lychee Fresh', 'fruity', '1 Botol • 300 ml', 17000, 45, 'Baru', 'Sari melon hijau manis dipadukan leci asli dan potongan nata de coco kenyal di dalam botol.', 'assets/melon_lychee.jpg', TRUE),
  ('avocado-pistachio', 'Avocado Pistachio Cream', 'creamy', '1 Botol • 250 ml', 24000, 35, 'Premium', 'Alpukat mentega pilihan yang lembut berpadu gurihnya kacang pistachio panggang.', 'assets/avocado_pistachio.jpg', TRUE);
