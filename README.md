# Mervil & Pia

Jurnal dua orang dengan kalender, timeline, buku, stiker dan tautan video Drive. Antarmuka Indonesia/Inggris. Gunakan Node 24, jalankan `npm ci`, lalu `npm run dev`. Uji dengan `npm test` dan `npm run build`.

## Mode lokal

Tanpa kedua variabel Supabase, aplikasi menyimpan data di IndexedDB browser. Data ini tidak tersinkron ke perangkat lain dan tidak dipindahkan otomatis saat mengaktifkan Supabase. Jangan hapus data situs jika masih membutuhkannya.

## Jurnal bersama di Vercel

1. Buat proyek Supabase baru. Di Authentication, nonaktifkan pendaftaran publik. Buat dua pengguna email/password yang terkonfirmasi.
2. Ganti dua alamat contoh di bagian akhir `supabase.sql` (semua kemunculan). Jalankan sekali di SQL Editor. Periksa tabel members berisi dua UUID yang benar. Kebijakan RLS membatasi jurnal dan bucket privat ke kedua UUID ini.
3. Salin `.env.example` ke `.env.local` untuk lokal. Isi URL proyek dan **publishable key**. Jangan gunakan service role atau secret key.
4. Impor repo di Vercel sebagai Next.js, atur kedua environment variable tersebut sebelum build dan deploy ulang setelah perubahan. Gunakan HTTPS.
5. Pastikan kedua akun dapat melihat cerita yang sama dan pengguna lain ditolak. Tampilan utama mengecek pembaruan setiap 30 detik. Jika revisi bentrok, salin teks sebelum memuat ulang.

## Media dan cetak

- Unggah JPG, PNG, WebP maksimal 25 MB per file. Foto dikonversi di browser ke WebP kualitas 93%, sisi terpanjang hingga 3000 px. Thumbnail 480 px. Simpan file asli terpisah. Unggahan yang dibatalkan bisa tertinggal di penyimpanan.
- Tempel tautan file Google Drive, bagikan izin lihat kepada pasangan. Jika preview gagal, gunakan Buka di Drive. Video tidak disalin ke Supabase atau disematkan di PDF.
- Buku kita → Cetak / PDF → Simpan sebagai PDF. Gunakan Edge/Chrome desktop, A5, margin nol, nonaktifkan header/footer dan aktifkan grafik latar. Gunakan pratinjau sebelum mencetak. Stiker menghias bentangan pertama tiap cerita.
- Aset dari desain Figma Mervil & Pia, termasuk ilustrasi pilihan Pinterest. Hak penggunaan ulang ilustrasi pihak ketiga belum diverifikasi.
