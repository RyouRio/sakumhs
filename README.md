# SakuMhs — Aplikasi Web Manajemen Keuangan Mahasiswa

Aplikasi manajemen keuangan mahasiswa (MVP) berbasis RESTful API dengan **Golang (Gin)**, **React + TypeScript + Tailwind CSS**, dan **MySQL**.

## Struktur Direktori

```
keuangan-mahasiswa/
├── database/
│   └── schema.sql            # Skema database MySQL & seed data awal
├── backend/
│   ├── .env.example          # Contoh konfigurasi environment backend
│   ├── go.mod
│   ├── main.go               # Entry point Gin server & routing API
│   ├── config/database.go    # Koneksi GORM ke MySQL
│   ├── models/models.go      # Model User, Category, Transaction, Budget
│   ├── middleware/auth.go    # Middleware autentikasi JWT
│   ├── utils/
│   │   ├── jwt.go            # Generator & parser JWT
│   │   └── response.go       # Format respons JSON standar
│   └── handlers/
│       ├── auth_handler.go
│       ├── category_handler.go
│       ├── transaction_handler.go
│       ├── budget_handler.go
│       └── dashboard_handler.go
└── frontend/
    ├── .env.example          # Contoh konfigurasi URL API frontend
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── context/          # AuthContext & ToastContext
        ├── services/api.ts   # Axios instance + JWT interceptor
        ├── components/       # Layout, Modal Transaksi, Banner Pengingat, dll.
        └── pages/            # Login, Register, Dashboard, Transaksi, Anggaran, Kategori, Pengaturan
```

## Panduan Menjalankan Aplikasi Secara Lokal

### 1. Setup Database (MySQL)
1. Pastikan MySQL Server sudah berjalan.
2. Impor file `database/schema.sql`:
   ```bash
   mysql -u root -p < database/schema.sql
   ```
   *(Opsional: Akun demo tersedia di `schema.sql` dengan email `budi@mahasiswa.ac.id` dan password `password123`, atau Anda dapat langsung mendaftar akun baru di halaman Daftar).*

### 2. Menjalankan Backend (Golang + Gin)
1. Masuk ke folder `backend/`:
   ```bash
   cd backend
   ```
2. Salin `.env.example` menjadi `.env` dan sesuaikan kredensial MySQL Anda:
   ```bash
   cp .env.example .env
   ```
3. Unduh dependensi dan jalankan server:
   ```bash
   go mod tidy
   go run main.go
   ```
   Backend akan berjalan di `http://localhost:8080`.

### 3. Menjalankan Frontend (React + TypeScript)
1. Buka terminal baru dan masuk ke folder `frontend/`:
   ```bash
   cd frontend
   ```
2. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
3. Instal dependensi dan jalankan server pengembangan:
   ```bash
   npm install
   npm run dev
   ```
   Frontend akan berjalan di `http://localhost:5173`.
