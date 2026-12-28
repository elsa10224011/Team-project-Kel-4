# Narasa

Teknologi utama:

- Laravel 13
- PHP 8.4
- MySQL 8.0 atau PostgreSQL 14
- Redis
- Nginx
- Vite dan Tailwind CSS
- Docker Compose

## Fitur Aplikasi

### Pengguna

- Registrasi dan login
- Melihat daftar serta detail resep
- Mencari resep
- Menyimpan resep
- Mengikuti kreator
- Memberikan komentar dan rating
- Membuat menu atau rencana makan harian
- Melihat notifikasi
- Mengelola profil dan pengaturan akun

### Kreator

- Mengajukan role kreator
- Membuat dan mengelola resep
- Menambahkan bahan, alat, serta langkah memasak
- Melihat resep milik sendiri
- Membagikan cerita atau story

### Administrator

- Memverifikasi resep
- Mengelola resep
- Meninjau pengajuan kreator
- Mengelola pengguna
- Mengelola komentar dan rating
- Meninjau laporan
- Mengelola kategori dan provinsi
- Melihat ringkasan aktivitas melalui dashboard

## Struktur Repository

```text
Team-project-Kel-4/
├── README.md
├── .env                         # Konfigurasi Docker
├── docker-compose.yml           # Nginx, PHP-FPM, Redis, MySQL, phpMyAdmin, Composer, npm
├── docker-compose.mysql.yml     # Override/konfigurasi pengembangan MySQL
├── docker-compose.postgres.yml  # Service PostgreSQL
├── nginx/
│   └── default.conf             # Routing Nginx ke public Laravel
├── php-fpm/
│   ├── Dockerfile               # PHP 8.4-FPM dan ekstensi database/Xdebug
│   ├── php.ini
│   └── www.conf
├── www/
│   └── app/                     # Root aplikasi Laravel Narasa
├── db-data/
│   ├── mysql/                   # Data persistensi MySQL
│   └── postgres/                # Data persistensi PostgreSQL
└── redis-data/                  # Data persistensi Redis
```

## Struktur Aplikasi Laravel

```text
www/app/
├── app/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── AccountController.php
│   │   │   ├── AdminController.php
│   │   │   ├── PageController.php
│   │   │   ├── PlannerController.php
│   │   │   ├── RecipeController.php
│   │   │   └── StoryController.php
│   │   └── Middleware/
│   │       ├── EnsureRole.php
│   │       └── LogoutBlockedUsers.php
│   ├── Models/
│   │   ├── User.php
│   │   ├── Recipe.php
│   │   ├── RecipeIngredient.php
│   │   ├── RecipeTool.php
│   │   ├── RecipeStep.php
│   │   ├── Category.php
│   │   ├── Province.php
│   │   ├── Comment.php
│   │   ├── Rating.php
│   │   ├── MealPlan.php
│   │   └── Model pendukung lainnya
│   └── Providers/
├── bootstrap/
├── config/
├── database/
│   ├── migrations/
│   ├── seeders/
│   │   └── DatabaseSeeder.php
│   └── factories/
├── public/
│   ├── build/                   # Asset hasil build Vite
│   ├── css/
│   └── index.php
├── resources/
│   ├── css/
│   ├── js/
│   └── views/
├── routes/
│   └── web.php
├── storage/
├── tests/
└── artisan
```

## Struktur Data Utama

Migrasi database aplikasi mencakup:

- `users` dan data akun pengguna
- `creator_requests` untuk pengajuan kreator
- `categories` dan `provinces`
- `recipes` beserta `recipe_ingredients`, `recipe_tools`, dan `recipe_steps`
- `ratings` dan `comments`
- `follows` dan `saved_recipes`
- `meal_plans` dan `meal_plan_checks`
- `user_notifications`
- `email_outbox`
- `reports`
- `visits` dan `login_logs`
- `stories` beserta data pendukungnya

Seeder bawaan menyediakan:

- 38 provinsi Indonesia
- Kategori resep
- Akun demo admin, kreator, dan member
- Contoh resep Nusantara
- Satu contoh story

## Arsitektur Docker

| Service | Container | Fungsi | Port |
|---|---|---|---|
| Nginx | `nginx` | Menyajikan aplikasi Laravel | `80` |
| PHP-FPM | `fpm` | Menjalankan Laravel dan Xdebug | `9000` |
| Redis | `redis` | Cache, session, dan queue | `6379` |
| MySQL | `mysql` | Database MySQL | `3306` |
| PostgreSQL | `postgres` | Database PostgreSQL | `5432` |
| phpMyAdmin | `phpmyadmin` | Manajemen database MySQL | `8081` |
| Composer | `composer` | Menjalankan dependency PHP | Satu kali atau on-demand |
| Node/npm | `npm` | Build dan pengembangan frontend | Satu kali atau on-demand |

Jaringan internal Docker memakai bridge network `dev`. Nginx menerima request pada port `80`, meneruskan file PHP ke `php_fpm:9000`, dan membaca aplikasi dari `/var/www/html/app/public`.

## Prasyarat

- Docker Desktop atau Docker Engine
- Docker Compose v2
- Port `80`, `3306`, `5432`, `6379`, `8081`, dan `9000` tersedia

Pastikan Docker berjalan:

```bash
docker --version
docker compose version
```

## Menjalankan Aplikasi

Jalankan semua service dari root repository:

```bash
docker compose up -d --build
```

Periksa status container:

```bash
docker compose ps
```

Buka aplikasi:

- Aplikasi: <http://localhost>
- phpMyAdmin: <http://localhost:8081>

## Konfigurasi Database Laravel

Konfigurasi Docker terdapat di `.env` pada root repository.

Konfigurasi aktif saat ini memakai PostgreSQL:

```env
DB=postgres
COMPOSE_FILE="docker-compose.yml;docker-compose.postgres.yml"

MYSQL_DATABASE=local_db
MYSQL_USER=admin
MYSQL_PASSWORD=admin
MYSQL_ROOT_PASSWORD=root

POSTGRES_DB=local_db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
```

Sesuaikan `www/app/.env` untuk Laravel. Contoh PostgreSQL:

```env
APP_NAME=Narasa
APP_ENV=local
APP_DEBUG=true
APP_URL=http://localhost

DB_CONNECTION=pgsql
DB_HOST=postgres
DB_PORT=5432
DB_DATABASE=local_db
DB_USERNAME=postgres
DB_PASSWORD=postgres

CACHE_STORE=database
SESSION_DRIVER=database
QUEUE_CONNECTION=database

REDIS_CLIENT=predis
REDIS_HOST=redis
REDIS_PORT=6379
```

Contoh MySQL:

```env
DB_CONNECTION=mysql
DB_HOST=mysql
DB_PORT=3306
DB_DATABASE=local_db
DB_USERNAME=admin
DB_PASSWORD=admin

CACHE_STORE=database
SESSION_DRIVER=database
QUEUE_CONNECTION=database

REDIS_CLIENT=predis
REDIS_HOST=redis
REDIS_PORT=6379
```

`DB_HOST` harus memakai nama container, yaitu `postgres` atau `mysql`, bukan `localhost`.

## Inisialisasi Laravel

Jalankan perintah berikut dari root repository:

```bash
# Install package PHP
docker compose run --rm -w /var/www/html/app composer install

# Pasang connector PHP untuk Redis
docker compose run --rm -w /var/www/html/app composer require predis/predis

# Buat file konfigurasi Laravel jika belum ada
copy www\app\.env.example www\app\.env

# Generate application key
docker compose exec php_fpm php app/artisan key:generate

# Jalankan migrasi dan data awal
docker compose exec php_fpm php app/artisan migrate --seed

# Install dan build frontend
docker compose run --rm -w /var/www/html/app npm install
docker compose run --rm -w /var/www/html/app npm run build
```

Untuk Linux atau WSL, pastikan folder Laravel dapat ditulis:

```bash
docker compose exec -u root php_fpm sh -c "chown -R www-data:www-data /var/www/html/app/storage /var/www/html/app/bootstrap/cache"
docker compose exec -u root php_fpm sh -c "chmod -R 775 /var/www/html/app/storage /var/www/html/app/bootstrap/cache"
docker compose exec php_fpm php app/artisan optimize:clear
```

## Akun Demo

Akun berikut dibuat oleh `DatabaseSeeder`:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@narasa.test` | `admin12345` |
| Kreator | `kreator@narasa.test` | `kreator12345` |
| Member | `member@narasa.test` | `member12345` |

Hanya gunakan akun demo pada lingkungan pengembangan.

## Mengakses Database dari Host

| Database | Host | Port | Database | User | Password |
|---|---|---|---:|---|---|
| PostgreSQL | `localhost` | `5432` | `local_db` | `postgres` | `postgres` |
| MySQL | `localhost` | `3306` | `local_db` | `admin` | `admin` |

phpMyAdmin dapat dibuka di <http://localhost:8081>.
