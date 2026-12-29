// Data contoh demo. Semua tanggal dihitung dari hari ini, jadi demo tidak pernah kedaluwarsa.
window.DEMO_DATA = {
  branches: [{"id":1,"name":"Jakarta","city":"Jakarta"},{"id":2,"name":"Bandung","city":"Bandung"},{"id":3,"name":"Surabaya","city":"Surabaya"},{"id":4,"name":"Semarang","city":"Semarang"},{"id":5,"name":"Head Office","city":"Surabaya"}],
  rooms: [{"id":1,"name":"Ruang Garuda","code":"ROOM-01","floor":"Lantai 1","capacity":12,"color_code":"#2563eb","branch_id":1},{"id":2,"name":"Ruang Merpati","code":"ROOM-02","floor":"Lantai 2","capacity":6,"color_code":"#059669","branch_id":1},{"id":3,"name":"Ruang Cendrawasih","code":"ROOM-03","floor":"Lantai 3","capacity":20,"color_code":"#7c3aed","branch_id":1},{"id":4,"name":"Ruang Semeru","code":"ROOM-SMR","floor":"Lantai 2","capacity":10,"color_code":"#db2777","branch_id":1},{"id":5,"name":"Ruang Anjasmoro","code":"ROOM-NGJ-01","floor":"Lantai 1","capacity":12,"color_code":"#0284c7","branch_id":2},{"id":6,"name":"Ruang Bromo","code":"RM-GARUDA","floor":"Lantai 2","capacity":12,"color_code":"#2563eb","branch_id":3},{"id":7,"name":"Ruang Merbabu","code":"RM-MERPATI","floor":"Lantai 1","capacity":8,"color_code":"#0891b2","branch_id":4},{"id":8,"name":"Ruang Rajawali","code":"RM-RAJAWALI","floor":"Lantai 3","capacity":25,"color_code":"#d97706","branch_id":5}],
  users: [{"id":1,"full_name":"Ahmad Fadillah","dept":"Information Technology","pos":"Manager"},{"id":2,"full_name":"Budi Santoso, S.Kom","dept":"Information Technology","pos":"Senior Staff"},{"id":3,"full_name":"Siti Rahmawati, SE","dept":"Finance & Accounting","pos":"Manager"},{"id":4,"full_name":"Laras Wulandari","dept":"Information Technology","pos":"Direksi"},{"id":5,"full_name":"Rina Kartika","dept":"Human Resources & GA","pos":"Supervisor"},{"id":6,"full_name":"Dimas Pratama","dept":"Marketing & Business Dev","pos":"Staff"},{"id":7,"full_name":"Anisa Putri Wardani","dept":"Operations & Logistics","pos":"Supervisor"},{"id":8,"full_name":"Bayu Mahendra","dept":"Information Technology","pos":"Direksi"}],
  // [ruangan, host, judul, agenda, selisih hari, mulai, selesai, peserta]. Hari 0 memakai menit relatif terhadap sesi yang sedang berjalan.
  meetings: [
    [1,1,'Rapat Direksi Bulanan','Kinerja bulan ini dan target bulan depan',-2,'09:00','10:30',[2,3,5,6]],
    [3,6,'Kick-off Kampanye Baru','Konsep, anggaran, dan jadwal tayang',-2,'13:00','14:30',[1,7]],
    [2,2,'Sprint Planning Aplikasi','Prioritas backlog dua minggu',-1,'09:00','10:00',[1,8]],
    [1,3,'Review Anggaran Triwulan','Realisasi dan rencana berikutnya',-1,'10:30','12:00',[1,5,2]],
    [5,7,'Koordinasi Logistik Cabang','Rute pengiriman antar cabang',-1,'14:00','15:00',[8,1]],
    [4,1,'Evaluasi Vendor IT','Penilaian vendor dan perpanjangan kontrak',0,-150,-60,[2,3,8]],
    [2,5,'Wawancara Kandidat HR','Tahap akhir dua kandidat',0,-120,-60,[1,2]],
    [1,2,'Demo Produk untuk Klien','Presentasi fitur dan tanya jawab',0,0,120,[1,6,7]],
    [6,6,'Brainstorming Konten','Ide konten bulan depan',0,0,90,[4]],
    [3,3,'Rapat Penutupan Buku','Checklist tutup buku',1,'09:00','10:30',[1,5]],
    [1,1,'Weekly Sync Tim IT','Progres dan hambatan mingguan',1,'10:00','11:00',[2,8]],
    [2,5,'Pelatihan Keselamatan Kerja','Materi K3 untuk koordinator',1,'13:30','15:00',[7,6,2]],
    [4,7,'Rencana Distribusi','Kapasitas armada dan gudang',5,'09:00','10:30',[1,8]],
    [3,1,'Townhall Perusahaan','Pencapaian dan arah berikutnya',6,'14:00','16:00',[2,3,4,5,6,7,8]],
    [8,6,'Presentasi Agensi Kreatif','Tiga konsep utama',5,'13:00','14:30',[1,3]],
    [3,1,'Koordinasi Proyek Mingguan','Pembagian pekerjaan minggu ini',0,40,100,[2,5]]
  ],
  // [rapat, penanggung jawab, judul, keterangan, selisih hari tenggat, status]
  tasks: [
    [4,1,'Finalkan kontrak vendor jaringan','Kirim draf ke bagian legal',2,'in_progress'],
    [6,2,'Bandingkan tiga vendor perangkat keras','Harga, garansi, waktu kirim',5,'pending'],
    [4,1,'Susun kebutuhan anggaran IT','Rinci per cabang',6,'pending'],
    [1,1,'Siapkan materi townhall','Ringkasan pencapaian tim',4,'pending'],
    [3,1,'Uji fitur booking di HP','Android dan iPhone',-1,'completed'],
    [3,2,'Perbarui dokumentasi API','Tambahkan contoh permintaan',3,'in_progress'],
    [4,2,'Rekap biaya lisensi software','Per departemen',-1,'completed']
  ]
};
