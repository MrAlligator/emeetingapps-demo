# E-Meeting Preview & Demo

Halaman preview dan demo interaktif untuk aplikasi **E-Meeting** (booking ruang rapat lintas cabang, notulensi, tugas tindak lanjut, dan layar kiosk).

- **Live Demo (GitHub Pages):** https://mralligator.github.io/emeetingapps-demo/

## Yang Bisa Dicoba di Demo

Demo berjalan sepenuhnya di browser tanpa server maupun database (data contoh tersimpan di `localStorage` dan dapat di-reset kapan saja lewat tombol **Ulangi** pada bilah demo):

- **Karyawan** (`demo/karyawan/dashboard.html`) — booking ruang rapat dengan deteksi bentrok jadwal, melihat undangan, check-in rapat, dan memperbarui status tugas. Rapat yang tidak di-check-in dalam 15 menit setelah mulai dibatalkan otomatis dan ruangannya bebas lagi.
- **Admin** (`demo/admin/dashboard.html`) — mengelola seluruh jadwal rapat, mengubah jadwal, dan mengisi notulensi.
- **Layar Kiosk** (`demo/layar/index.html`) — tampilan status ruangan (tersedia / digunakan) untuk tablet atau TV di depan pintu ruang rapat.

## Menjalankan Secara Lokal

Tidak perlu web server atau database:
1. Clone atau unduh repositori ini.
2. Buka langsung `index.html` di browser (atau akses `demo/index.html` untuk langsung memilih peran demo).

## Struktur Folder

- `index.html` — halaman utama preview produk & formulir kontak.
- `assets/` — ikon, tangkapan layar, dan rekaman GIF fitur.
- `demo/` — simulasi interaktif portal Karyawan, Admin, dan Layar Kiosk.
