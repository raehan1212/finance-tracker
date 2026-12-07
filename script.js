
/* =========================================
   FINANCE TRACKER - SUPABASE
========================================= */

// KONEKSI SUPABASE
const supabaseClient = window.supabase.createClient(
    window.SUPABASE_CONFIG.url,
    window.SUPABASE_CONFIG.key
);

// DATA APLIKASI
let currentUser = null;
let transaksi = [];
let anggaranBulanan = [];

let idSedangDiedit = null;
let idAnggaranSedangDiedit = null;

let grafikKeuangan = null;


/* =========================================
   ELEMENT HTML
========================================= */

const inputBulanLaporan = document.getElementById("bulanLaporan");

const formTransaksi = document.getElementById("formTransaksi");
const inputJumlah = document.getElementById("jumlah");
const tombolSimpan = document.getElementById("tombolSimpan");
const batalEdit = document.getElementById("batalEdit");

const cariTransaksi = document.getElementById("cariTransaksi");
const filterKategori = document.getElementById("filterKategori");
const filterJenis = document.getElementById("filterJenis");
const resetFilter = document.getElementById("resetFilter");

const formAnggaran = document.getElementById("formAnggaran");
const inputBulanAnggaran = document.getElementById("bulanAnggaran");
const inputKategoriAnggaran = document.getElementById("kategoriAnggaran");
const inputJumlahAnggaran = document.getElementById("jumlahAnggaran");
const batalEditAnggaran = document.getElementById("batalEditAnggaran");

/* =========================================
   FORMAT DAN VALIDASI
========================================= */

function formatRupiah(angka) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(angka) || 0);
}

function normalisasiTanggal(tanggal) {
    if (!tanggal) return "";

    const teks = String(tanggal).trim();

    const iso = teks.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (iso) {
        return `${iso[1]}-${iso[2]}-${iso[3]}`;
    }

    const indonesia = teks.match(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
    );

    if (indonesia) {
        return `${indonesia[3]}-${String(indonesia[2]).padStart(2, "0")}-${String(indonesia[1]).padStart(2, "0")}`;
    }

    const tanggalObjek = new Date(teks);

    if (!Number.isNaN(tanggalObjek.getTime())) {
        const tahun = tanggalObjek.getFullYear();
        const bulan = String(tanggalObjek.getMonth() + 1).padStart(2, "0");
        const hari = String(tanggalObjek.getDate()).padStart(2, "0");

        return `${tahun}-${bulan}-${hari}`;
    }

    return "";
}

function ambilBulanTransaksi(tanggal) {
    const normal = normalisasiTanggal(tanggal);
    return normal ? normal.substring(0, 7) : "";
}

function formatTanggal(tanggal) {
    const normal = normalisasiTanggal(tanggal);

    if (!normal) return "-";

    const bagian = normal.split("-");
    return `${bagian[2]}/${bagian[1]}/${bagian[0]}`;
}

function escapeHTML(teks) {
    return String(teks ?? "").replace(/[&<>"']/g, karakter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[karakter]);
}

function formatInputAngka(input) {
    if (!input) return;

    input.addEventListener("input", function() {
        const angka = this.value.replace(/\D/g, "");

        this.value = angka
            ? Number(angka).toLocaleString("id-ID")
            : "";
    });
}

function ambilAngka(input) {
    return Number((input?.value || "").replace(/\D/g, ""));
}

function bulanSaatIni() {
    const sekarang = new Date();

    return `${sekarang.getFullYear()}-${String(
        sekarang.getMonth() + 1
    ).padStart(2, "0")}`;
}

/* =========================================
   NOTIFICATION POPUP
========================================= */

function tampilkanNotifikasi(pesan, jenis = "success") {
    const container = document.getElementById("notificationContainer");

    if (!container) {
        console.warn(pesan);
        return;
    }

    const konfigurasi = {
        success: {
            ikon: "✓",
            judul: "Berhasil"
        },
        error: {
            ikon: "!",
            judul: "Terjadi Kesalahan"
        },
        warning: {
            ikon: "⚠",
            judul: "Perhatian"
        },
        info: {
            ikon: "i",
            judul: "Informasi"
        }
    };

    const config = konfigurasi[jenis] || konfigurasi.info;

    const popup = document.createElement("div");
    popup.className = `notification-popup ${jenis}`;

    const icon = document.createElement("div");
    icon.className = "notification-icon";
    icon.textContent = config.ikon;

    const content = document.createElement("div");
    content.className = "notification-content";

    const title = document.createElement("strong");
    title.textContent = config.judul;

    const description = document.createElement("p");
    description.textContent = pesan;

    const close = document.createElement("button");
    close.type = "button";
    close.className = "notification-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Tutup notifikasi");

    const progress = document.createElement("div");
    progress.className = "notification-progress";

    content.append(title, description);
    popup.append(icon, content, close, progress);
    container.appendChild(popup);

    const tutup = () => {
        if (!popup.isConnected) return;
        popup.classList.add("notification-hide");
        setTimeout(() => popup.remove(), 300);
    };

    close.addEventListener("click", tutup);

    const timer = setTimeout(tutup, 3500);

    close.addEventListener("click", () => clearTimeout(timer));
}

/* =========================================
   ARAHKAN ALERT KE NOTIFIKASI MODERN
========================================= */

window.alert = function(pesan) {
    const teks = String(pesan);

    let jenis = "info";

    if (
        teks.toLowerCase().includes("gagal") ||
        teks.toLowerCase().includes("kesalahan")
    ) {
        jenis = "error";
    } else if (
        teks.toLowerCase().includes("mohon") ||
        teks.toLowerCase().includes("belum")
    ) {
        jenis = "warning";
    } else if (
        teks.toLowerCase().includes("berhasil")
    ) {
        jenis = "success";
    }

    tampilkanNotifikasi(teks, jenis);
};

/* =========================================
   KONFIRMASI MODERN
========================================= */

function konfirmasiModern(pesan) {
    return new Promise((resolve) => {
        const modal = document.createElement("div");

        modal.style.cssText = `
            position: fixed;
            inset: 0;
            background: rgba(0, 0, 0, 0.65);
            backdrop-filter: blur(6px);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 99999;
            padding: 20px;
        `;

        modal.innerHTML = `
            <div style="
                width: 100%;
                max-width: 380px;
                background: #172033;
                border: 1px solid rgba(255,255,255,0.12);
                border-radius: 16px;
                padding: 25px;
                color: white;
                font-family: Arial, sans-serif;
                box-shadow: 0 15px 45px rgba(0,0,0,0.4);
            ">
                <h3 style="margin-bottom:12px;">Konfirmasi</h3>
                <p style="color:#cbd5e1; line-height:1.6;">
                    ${pesan}
                </p>
                <div style="
                    display:flex;
                    justify-content:flex-end;
                    gap:10px;
                    margin-top:25px;
                ">
                    <button id="batalKonfirmasi" style="
                        padding:10px 16px;
                        border:1px solid #475569;
                        border-radius:8px;
                        background:transparent;
                        color:white;
                        cursor:pointer;
                    ">Batal</button>

                    <button id="yaKonfirmasi" style="
                        padding:10px 16px;
                        border:none;
                        border-radius:8px;
                        background:#16a34a;
                        color:white;
                        cursor:pointer;
                    ">Ya, lanjutkan</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        function selesai(nilai) {
            modal.remove();
            resolve(nilai);
        }

        modal.querySelector("#batalKonfirmasi")
            .addEventListener("click", () => selesai(false));

        modal.querySelector("#yaKonfirmasi")
            .addEventListener("click", () => selesai(true));

        modal.addEventListener("click", (event) => {
            if (event.target === modal) selesai(false);
        });
    });
}

/* =========================================
   STATUS KONEKSI
========================================= */

function ubahStatusSinkronisasi(status, detail) {
    const teks = document.getElementById("syncText");
    const keterangan = document.getElementById("syncDetail");
    const ikon = document.querySelector(".sync-icon");

    if (teks) teks.textContent = status;
    if (keterangan) keterangan.textContent = detail;

    if (!ikon || !teks) return;

    if (status === "Tersinkron") {
        ikon.textContent = "☁️";
        teks.style.color = "#16a34a";
    } else if (status === "Menyinkronkan...") {
        ikon.textContent = "🔄";
        teks.style.color = "#d97706";
    } else {
        ikon.textContent = "⚠️";
        teks.style.color = "#dc2626";
    }
}


/* =========================================
   PENYIMPANAN LOKAL PER PENGGUNA
========================================= */

function kunciLokal(nama) {
    return `${nama}_${currentUser.id}`;
}

function simpanCache() {
    if (!currentUser) return;

    localStorage.setItem(
        kunciLokal("transaksi"),
        JSON.stringify(transaksi)
    );

    localStorage.setItem(
        kunciLokal("anggaranBulanan"),
        JSON.stringify(anggaranBulanan)
    );
}


/* =========================================
   AMBIL DATA DARI SUPABASE
========================================= */

async function ambilDataSupabase() {
    const hasilTransaksi = await supabaseClient
        .from("transaksi")
        .select("*")
        .eq("user_id", currentUser.id)
        .order("tanggal", { ascending: false });

    if (hasilTransaksi.error) {
        throw hasilTransaksi.error;
    }

    const hasilAnggaran = await supabaseClient
        .from("anggaran")
        .select("*")
        .eq("user_id", currentUser.id)
        .order("bulan", { ascending: false });

    if (hasilAnggaran.error) {
        throw hasilAnggaran.error;
    }

    transaksi = (hasilTransaksi.data || []).map(item => ({
        id: String(item.id),
        nama: item.nama,
        jumlah: Number(item.jumlah),
        jenis: item.jenis,
        kategori: item.kategori,
        tanggal: item.tanggal
    }));

    anggaranBulanan = (hasilAnggaran.data || []).map(item => ({
        id: String(item.id),
        bulan: item.bulan,
        kategori: item.kategori,
        jumlah: Number(item.jumlah_anggaran)
    }));

    simpanCache();

    tampilkanTransaksi();

    ubahStatusSinkronisasi(
        "Tersinkron",
        `${transaksi.length} transaksi dan ${anggaranBulanan.length} anggaran berhasil dimuat.`
    );
}


/* =========================================
   SIMPAN TRANSAKSI KE SUPABASE
========================================= */

async function simpanTransaksiSupabase(data) {
    if (!navigator.onLine) {
        throw new Error("Internet diperlukan untuk menyimpan data.");
    }

    const hasil = await supabaseClient
        .from("transaksi")
        .insert({
            user_id: currentUser.id,
            nama: data.nama,
            jumlah: data.jumlah,
            jenis: data.jenis,
            kategori: data.kategori,
            tanggal: data.tanggal
        })
        .select()
        .single();

    if (hasil.error) throw hasil.error;

    return hasil.data;
}


/* =========================================
   EDIT TRANSAKSI DI SUPABASE
========================================= */

async function updateTransaksiSupabase(id, data) {
    if (!navigator.onLine) {
        throw new Error("Internet diperlukan untuk memperbarui data.");
    }

    const hasil = await supabaseClient
        .from("transaksi")
        .update({
            nama: data.nama,
            jumlah: data.jumlah,
            jenis: data.jenis,
            kategori: data.kategori,
            tanggal: data.tanggal
        })
        .eq("id", id)
        .eq("user_id", currentUser.id)
        .select()
        .single();

    if (hasil.error) throw hasil.error;

    return hasil.data;
}


/* =========================================
   HAPUS TRANSAKSI DARI SUPABASE
========================================= */

async function hapusTransaksiSupabase(id) {
    if (!navigator.onLine) {
        throw new Error("Internet diperlukan untuk menghapus data.");
    }

    const hasil = await supabaseClient
        .from("transaksi")
        .delete()
        .eq("id", id)
        .eq("user_id", currentUser.id);

    if (hasil.error) throw hasil.error;
}


/* =========================================
   SIMPAN ANGGARAN KE SUPABASE
========================================= */

async function simpanAnggaranSupabase(bulan, kategori, jumlah) {
    if (!navigator.onLine) {
        throw new Error("Internet diperlukan untuk menyimpan anggaran.");
    }

    const hasil = await supabaseClient
        .from("anggaran")
        .upsert({
            user_id: currentUser.id,
            bulan,
            kategori,
            jumlah_anggaran: jumlah
        }, {
            onConflict: "user_id,bulan,kategori"
        })
        .select()
        .single();

    if (hasil.error) throw hasil.error;

    return hasil.data;
}


/* =========================================
   UPDATE ANGGARAN DI SUPABASE
========================================= */

async function updateAnggaranSupabase(id, bulan, kategori, jumlah) {
    if (!navigator.onLine) {
        throw new Error("Tidak ada koneksi internet.");
    }

    const hasil = await supabaseClient
        .from("anggaran")
        .update({
            bulan: bulan,
            kategori: kategori,
            jumlah_anggaran: jumlah
        })
        .eq("id", id)
        .eq("user_id", currentUser.id)
        .select()
        .single();

    if (hasil.error) {
        throw hasil.error;
    }

    return hasil.data;
}


/* =========================================
   HAPUS ANGGARAN DARI SUPABASE
========================================= */

async function hapusAnggaranSupabase(id) {
    if (!navigator.onLine) {
        throw new Error("Internet diperlukan untuk menghapus anggaran.");
    }

    const hasil = await supabaseClient
        .from("anggaran")
        .delete()
        .eq("id", id)
        .eq("user_id", currentUser.id);

    if (hasil.error) throw hasil.error;
}


/* =========================================
   LAPORAN BULANAN
========================================= */

function tampilkanLaporanBulanan() {
    const elemenPemasukan = document.getElementById("laporanPemasukan");
    const elemenPengeluaran = document.getElementById("laporanPengeluaran");
    const elemenSaldo = document.getElementById("laporanSaldo");
    const elemenKategori = document.getElementById("kategoriTerbesar");

    if (!elemenPemasukan || !elemenPengeluaran ||
        !elemenSaldo || !elemenKategori) return;

    const bulanDefault = bulanSaatIni();

    if (inputBulanLaporan && !inputBulanLaporan.value) {
        inputBulanLaporan.value = bulanDefault;
    }

    const bulanDipilih = inputBulanLaporan?.value || bulanDefault;

    const dataBulan = transaksi.filter(item =>
        ambilBulanTransaksi(item.tanggal) === bulanDipilih
    );

    let pemasukan = 0;
    let pengeluaran = 0;
    const kategori = {};

    dataBulan.forEach(item => {
        const jumlah = Number(item.jumlah) || 0;

        if (item.jenis === "pemasukan") {
            pemasukan += jumlah;
        } else {
            pengeluaran += jumlah;

            const nama = item.kategori || "Lainnya";
            const kunci = nama.toLowerCase();

            if (!kategori[kunci]) {
                kategori[kunci] = { nama, jumlah: 0 };
            }

            kategori[kunci].jumlah += jumlah;
        }
    });

    elemenPemasukan.textContent = formatRupiah(pemasukan);
    elemenPengeluaran.textContent = formatRupiah(pengeluaran);
    elemenSaldo.textContent = formatRupiah(pemasukan - pengeluaran);

    const terbesar = Object.values(kategori)
        .sort((a, b) => b.jumlah - a.jumlah)[0];

    if (terbesar) {
        elemenKategori.innerHTML = `
            <div class="largest-category">
                <strong>${escapeHTML(terbesar.nama)}</strong>
                <span>${formatRupiah(terbesar.jumlah)}</span>
            </div>
        `;
    } else {
        elemenKategori.innerHTML =
            "<p>Belum ada pengeluaran pada bulan ini.</p>";
    }
}

if (inputBulanLaporan) {
    inputBulanLaporan.addEventListener(
        "change",
        tampilkanLaporanBulanan
    );
}


/* =========================================
   PERHITUNGAN ANGGARAN
========================================= */

function hitungPengeluaranKategori(bulan, kategori) {
    return transaksi
        .filter(item =>
            item.jenis === "pengeluaran" &&
            String(item.kategori).trim().toLowerCase() ===
                String(kategori).trim().toLowerCase() &&
            ambilBulanTransaksi(item.tanggal) === bulan
        )
        .reduce((total, item) => total + Number(item.jumlah), 0);
}

function hitungSisaAnggaran(item) {
    const jumlah = Number(item.jumlah) || 0;

    const terpakai = hitungPengeluaranKategori(
        item.bulan,
        item.kategori
    );

    const sisa = jumlah - terpakai;

    return {
        terpakai,
        sisa,
        persentase: jumlah > 0 ? (terpakai / jumlah) * 100 : 0
    };
}


/* =========================================
   EDIT ANGGARAN
========================================= */

function editAnggaran(id) {
    const item = anggaranBulanan.find(
        data => String(data.id) === String(id)
    );

    if (!item) {
        tampilkanNotifikasi("Data anggaran tidak ditemukan.", "error");
        return;
    }

    idAnggaranSedangDiedit = String(id);

    inputBulanAnggaran.value = item.bulan;
    inputKategoriAnggaran.value = item.kategori;
    inputJumlahAnggaran.value =
        Number(item.jumlah).toLocaleString("id-ID");

    const tombolSimpan = formAnggaran.querySelector(
        'button[type="submit"]'
    );

    if (tombolSimpan) {
        tombolSimpan.textContent = "Simpan Perubahan";
    }

    if (batalEditAnggaran) {
        batalEditAnggaran.hidden = false;
    }

    formAnggaran.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}


/* =========================================
   BATAL EDIT ANGGARAN
========================================= */

function batalkanEditAnggaran() {
    idAnggaranSedangDiedit = null;

    inputKategoriAnggaran.value = "";
    inputJumlahAnggaran.value = "";
    inputBulanAnggaran.value = bulanSaatIni();

    const tombolSimpan = formAnggaran.querySelector(
        'button[type="submit"]'
    );

    if (tombolSimpan) {
        tombolSimpan.textContent = "+ Simpan Anggaran";
    }

    if (batalEditAnggaran) {
        batalEditAnggaran.hidden = true;
    }
}

if (batalEditAnggaran) {
    batalEditAnggaran.addEventListener(
        "click",
        batalkanEditAnggaran
    );
}


/* =========================================
   TAMPILKAN ANGGARAN
========================================= */


function tampilkanAnggaran() {
    const daftar = document.getElementById("daftarAnggaran");

    if (!daftar) return;

    const bulanDipilih = inputBulanAnggaran?.value || "";

    const dataTampil = anggaranBulanan.filter(item =>
        !bulanDipilih || item.bulan === bulanDipilih
    );

    if (dataTampil.length === 0) {
        daftar.innerHTML = `
            <div class="budget-empty">
                <span>📊</span>
                <h4>Belum Ada Anggaran</h4>
                <p>Tambahkan anggaran bulanan untuk mulai mengelola keuanganmu.</p>
            </div>
        `;
        return;
    }

    daftar.innerHTML = dataTampil.map(item => {
        const hasil = hitungSisaAnggaran(item);

        let kelas = "";
        let kelasPesan = "safe";
        let pesan = "Pengeluaran masih dalam batas aman.";

        if (hasil.persentase >= 100) {
            kelas = "danger";
            kelasPesan = "danger";
            pesan = "Anggaran sudah habis atau terlampaui!";
        } else if (hasil.persentase >= 80) {
            kelas = "warning";
            kelasPesan = "warning";
            pesan = "Penggunaan anggaran sudah mencapai 80%.";
        }

        const lebar = Math.min(100, Math.max(0, hasil.persentase));

        return `
            <div class="budget-item">
                <div class="budget-item-header">
                    <div class="budget-title">
                        <span class="budget-category-icon">💰</span>
                        <div>
                            <h4>${escapeHTML(item.kategori)}</h4>
                            <small>Periode ${escapeHTML(item.bulan)}</small>
                        </div>
                    </div>

                    <div class="budget-actions">
                        <button
                            type="button"
                            class="budget-edit"
                            data-id="${escapeHTML(item.id)}"
                        >
                            <span>✎</span> Edit
                        </button>

                        <button
                            type="button"
                            class="budget-delete"
                            data-id="${escapeHTML(item.id)}"
                        >
                            <span>🗑</span> Hapus
                        </button>
                    </div>
                </div>

                <div class="budget-main-amount">
                    <small>Total Anggaran</small>
                    <h3>${formatRupiah(item.jumlah)}</h3>
                </div>

                <div class="budget-details">
                    <span>Terpakai</span>
                    <strong>${formatRupiah(hasil.terpakai)}</strong>
                </div>

                <div class="budget-progress">
                    <div
                        class="budget-progress-fill ${kelas}"
                        style="width: ${lebar}%"
                    ></div>
                </div>

                <div class="budget-details budget-bottom-details">
                    <span>${hasil.persentase.toFixed(1)}% digunakan</span>
                    <strong>Sisa: ${formatRupiah(hasil.sisa)}</strong>
                </div>

                <div class="budget-alert ${kelasPesan}">
                    ${pesan}
                </div>
            </div>
        `;
    }).join("");

    daftar.querySelectorAll(".budget-edit").forEach(tombol => {
        tombol.addEventListener("click", () => {
            editAnggaran(tombol.dataset.id);
        });
    });

    daftar.querySelectorAll(".budget-delete").forEach(tombol => {
        tombol.addEventListener("click", () => {
            hapusAnggaran(tombol.dataset.id);
        });
    });
}



/* =========================================
   FORM ANGGARAN
========================================= */

if (inputBulanAnggaran) {
    inputBulanAnggaran.value = bulanSaatIni();

    inputBulanAnggaran.addEventListener(
        "change",
        tampilkanAnggaran
    );
}

formatInputAngka(inputJumlahAnggaran);

if (formAnggaran) {
    formAnggaran.addEventListener("submit", async function(event) {
        event.preventDefault();

        const bulan = inputBulanAnggaran?.value || "";
        const kategori = inputKategoriAnggaran?.value?.trim() || "";
        const jumlah = ambilAngka(inputJumlahAnggaran);

        if (
            !bulan ||
            !kategori ||
            !Number.isSafeInteger(jumlah) ||
            jumlah <= 0
        ) {
            alert("Mohon isi semua data anggaran dengan benar.");
            return;
        }

        const sedangEdit = idAnggaranSedangDiedit !== null;

        try {
            ubahStatusSinkronisasi(
                "Menyinkronkan...",
                sedangEdit
                    ? "Memperbarui anggaran di Supabase..."
                    : "Menyimpan anggaran ke Supabase..."
            );

            if (sedangEdit) {
                await updateAnggaranSupabase(
                    idAnggaranSedangDiedit,
                    bulan,
                    kategori,
                    jumlah
                );
            } else {
                await simpanAnggaranSupabase(
                    bulan,
                    kategori,
                    jumlah
                );
            }

            batalkanEditAnggaran();

            await ambilDataSupabase();

            alert(
                sedangEdit
                    ? "Anggaran berhasil diperbarui!"
                    : "Anggaran berhasil disimpan!"
            );

        } catch (error) {
            console.error(error);

            ubahStatusSinkronisasi(
                "Gagal sinkronisasi",
                error.message
            );

            alert("Gagal menyimpan anggaran: " + error.message);
        }
    });
}


/* =========================================
   HAPUS ANGGARAN
========================================= */

async function hapusAnggaran(id) {
   if (!(await konfirmasiModern("Apakah kamu yakin ingin menghapus anggaran ini?"))) return;

    try {
        await hapusAnggaranSupabase(id);

        if (String(idAnggaranSedangDiedit) === String(id)) {
            batalkanEditAnggaran();
        }

        await ambilDataSupabase();

        alert("Anggaran berhasil dihapus!");

    } catch (error) {
        console.error(error);
        alert("Gagal menghapus anggaran: " + error.message);
    }
}


/* =========================================
   FORM TRANSAKSI
========================================= */

formatInputAngka(inputJumlah);

if (formTransaksi) {
    formTransaksi.addEventListener("submit", async function(event) {
        event.preventDefault();

        const nama = document.getElementById("nama").value.trim();
        const jumlah = ambilAngka(inputJumlah);
        const jenis = document.getElementById("jenis").value;
        const kategori = document.getElementById("kategori").value;
        const tanggal = document.getElementById("tanggal").value;

        if (
            !nama ||
            !Number.isSafeInteger(jumlah) ||
            jumlah <= 0 ||
            !tanggal ||
            !["pemasukan", "pengeluaran"].includes(jenis)
        ) {
            tampilkanNotifikasi(
                "Mohon isi semua data transaksi dengan benar.",
                "warning"
            );
            return;
        }

        const data = {
            nama,
            jumlah,
            jenis,
            kategori,
            tanggal
        };

        const sedangEdit = idSedangDiedit !== null;

        try {
            tombolSimpan.disabled = true;

            ubahStatusSinkronisasi(
                "Menyinkronkan...",
                sedangEdit
                    ? "Memperbarui transaksi di Supabase..."
                    : "Menyimpan transaksi ke Supabase..."
            );

            if (sedangEdit) {
                await updateTransaksiSupabase(idSedangDiedit, data);
            } else {
                await simpanTransaksiSupabase(data);
            }

            batalkanEdit();

            await ambilDataSupabase();

            tampilkanNotifikasi(
                sedangEdit
                    ? "Transaksi berhasil diperbarui!"
                    : "Transaksi berhasil disimpan!",
                "success"
            );

        } catch (error) {
            console.error(error);

            ubahStatusSinkronisasi(
                "Gagal sinkronisasi",
                error.message
            );

            tampilkanNotifikasi(
                "Gagal menyimpan transaksi: " + error.message,
                "error"
            );

        } finally {
            tombolSimpan.disabled = false;
        }
    });
}


/* =========================================
   EDIT TRANSAKSI
========================================= */


function editTransaksi(id) {
    const item = transaksi.find(
        data => String(data.id) === String(id)
    );

    if (!item) {
        alert("Transaksi tidak ditemukan!");
        console.error("ID tidak ditemukan:", id, transaksi);
        return;
    }

    idSedangDiedit = String(id);

    document.getElementById("nama").value =
        item.nama || "";

    inputJumlah.value =
        Number(item.jumlah || 0).toLocaleString("id-ID");

    document.getElementById("jenis").value =
        item.jenis || "pengeluaran";

    document.getElementById("kategori").value =
        item.kategori || "";

    document.getElementById("tanggal").value =
        normalisasiTanggal(item.tanggal);

    tombolSimpan.textContent = "Simpan Perubahan";

    if (batalEdit) {
        batalEdit.hidden = false;
    }

    // Pindah ke menu Transaksi
bukaSection("transaksi");

// Gulir ke formulir
formTransaksi.scrollIntoView({
    behavior: "smooth",
    block: "center"
});

    document.getElementById("nama").focus();
}



/* =========================================
   BATAL EDIT TRANSAKSI
========================================= */

function batalkanEdit() {
    idSedangDiedit = null;

    if (formTransaksi) {
        formTransaksi.reset();
    }

    if (tombolSimpan) {
        tombolSimpan.textContent = "+ Simpan Transaksi";
    }

    if (batalEdit) {
        batalEdit.hidden = true;
    }
}

if (batalEdit) {
    batalEdit.addEventListener("click", batalkanEdit);
}


/* =========================================
   HAPUS TRANSAKSI
========================================= */

async function hapusTransaksi(id) {
   if (!(await konfirmasiModern("Apakah kamu yakin ingin menghapus transaksi?"))) return;

    try {
        ubahStatusSinkronisasi(
            "Menyinkronkan...",
            "Menghapus transaksi dari Supabase..."
        );

        await hapusTransaksiSupabase(id);

        if (String(idSedangDiedit) === String(id)) {
            batalkanEdit();
        }

        await ambilDataSupabase();

        alert("Transaksi berhasil dihapus!");

    } catch (error) {
        console.error(error);

        ubahStatusSinkronisasi(
            "Gagal sinkronisasi",
            error.message
        );

        alert("Gagal menghapus transaksi: " + error.message);
    }
}


/* =========================================
   PENCARIAN DAN FILTER
========================================= */

function filterTransaksi() {
    const kataKunci =
        (cariTransaksi?.value || "").toLowerCase().trim();

    const kategoriDipilih = filterKategori?.value || "";
    const jenisDipilih = filterJenis?.value || "";

    const hasil = transaksi.filter(item => {
        const cocokNama =
           String(item.nama || "").toLowerCase().includes(kataKunci);

        const cocokKategori =
            !kategoriDipilih || item.kategori === kategoriDipilih;

        const cocokJenis =
            !jenisDipilih || item.jenis === jenisDipilih;

        return cocokNama && cocokKategori && cocokJenis;
    });

    tampilkanDaftar(hasil);
}

if (cariTransaksi) {
    cariTransaksi.addEventListener("input", filterTransaksi);
}

if (filterKategori) {
    filterKategori.addEventListener("change", filterTransaksi);
}

if (filterJenis) {
    filterJenis.addEventListener("change", filterTransaksi);
}

if (resetFilter) {
    resetFilter.addEventListener("click", function() {
        cariTransaksi.value = "";
        filterKategori.value = "";
        filterJenis.value = "";

        filterTransaksi();
    });
}


/* =========================================
   TAMPILKAN DAFTAR TRANSAKSI
========================================= */

function tampilkanDaftar(dataTransaksi) {
    const daftar = document.getElementById("daftarTransaksi");

    if (!daftar) {
        console.error("Elemen daftarTransaksi tidak ditemukan.");
        return;
    }

    daftar.innerHTML = "";

    if (!Array.isArray(dataTransaksi) || dataTransaksi.length === 0) {
        const baris = document.createElement("tr");
        const kolom = document.createElement("td");

        kolom.colSpan = 6;
        kolom.textContent = "Transaksi tidak ditemukan.";
        kolom.className = "empty";

        baris.appendChild(kolom);
        daftar.appendChild(baris);
        return;
    }

    dataTransaksi.forEach(item => {
        const baris = document.createElement("tr");

        const isi = [
            item.nama || "-",
            item.jenis === "pemasukan" ? "Pemasukan" : "Pengeluaran",
            item.kategori || "-",
            formatTanggal(item.tanggal),
            formatRupiah(item.jumlah)
        ];

        isi.forEach((nilai, index) => {
            const kolom = document.createElement("td");
            kolom.textContent = nilai;

            if (index === 1) {
                kolom.className =
                    item.jenis === "pemasukan"
                        ? "type-income"
                        : "type-expense";
            }

            baris.appendChild(kolom);
        });

        // Kolom tombol aksi
        const kolomAksi = document.createElement("td");

        // Tombol Edit
        const tombolEdit = document.createElement("button");

        tombolEdit.type = "button";
        tombolEdit.className = "btn-edit";
        tombolEdit.textContent = "Edit";
        tombolEdit.dataset.action = "edit";
        tombolEdit.dataset.id = String(item.id);

        // Tombol Hapus
        const tombolHapus = document.createElement("button");

        tombolHapus.type = "button";
        tombolHapus.className = "btn-delete";
        tombolHapus.textContent = "Hapus";
        tombolHapus.dataset.action = "delete";
        tombolHapus.dataset.id = String(item.id);

        kolomAksi.appendChild(tombolEdit);
        kolomAksi.appendChild(tombolHapus);

        baris.appendChild(kolomAksi);
        daftar.appendChild(baris);
    });
}


/* =========================================
   EVENT TOMBOL EDIT DAN HAPUS
========================================= */

const daftarTransaksiElement =
    document.getElementById("daftarTransaksi");

if (daftarTransaksiElement) {
    daftarTransaksiElement.addEventListener(
        "click",
        function(event) {

            // Pastikan target klik adalah elemen HTML
            const target = event.target;

            if (!(target instanceof Element)) {
                return;
            }

            // Cari tombol aksi terdekat
            const tombol = target.closest(
                "button[data-action]"
            );

            if (
                !tombol ||
                !daftarTransaksiElement.contains(tombol)
            ) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();

            const id = tombol.dataset.id;
            const aksi = tombol.dataset.action;

            console.log("Tombol transaksi diklik:", aksi, id);

            if (!id) {
                alert("ID transaksi tidak ditemukan.");
                return;
            }

            if (aksi === "edit") {
                editTransaksi(id);
            }

            if (aksi === "delete") {
                hapusTransaksi(id);
            }
        },
        true
    );
}


/* =========================================
   DASHBOARD DAN GRAFIK
========================================= */

function tampilkanTransaksi() {
    let pemasukan = 0;
    let pengeluaran = 0;

    transaksi.forEach(item => {
        if (item.jenis === "pemasukan") {
            pemasukan += Number(item.jumlah);
        } else {
            pengeluaran += Number(item.jumlah);
        }
    });

    const saldo = pemasukan - pengeluaran;

    const elemenSaldo = document.getElementById("saldo");
    const elemenPemasukan = document.getElementById("pemasukan");
    const elemenPengeluaran = document.getElementById("pengeluaran");

    if (elemenSaldo) {
        elemenSaldo.textContent = formatRupiah(saldo);
    }

    if (elemenPemasukan) {
        elemenPemasukan.textContent = formatRupiah(pemasukan);
    }

    if (elemenPengeluaran) {
        elemenPengeluaran.textContent = formatRupiah(pengeluaran);
    }

    filterTransaksi();

    buatGrafik(pemasukan, pengeluaran);

    tampilkanAnggaran();

    tampilkanLaporanBulanan();
}

function buatGrafik(pemasukan, pengeluaran) {
    const canvas = document.getElementById("grafikKeuangan");

    if (!canvas || typeof Chart === "undefined") return;

    if (grafikKeuangan) {
        grafikKeuangan.destroy();
    }

    grafikKeuangan = new Chart(canvas, {
        type: "doughnut",

        data: {
            labels: ["Pemasukan", "Pengeluaran"],

            datasets: [{
                data: [pemasukan, pengeluaran],
                backgroundColor: ["#16a34a", "#dc2626"],
                borderWidth: 2,
                hoverOffset: 8
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "65%",

            plugins: {
                legend: {
                    position: "bottom"
                },

                tooltip: {
                    callbacks: {
                        label: context =>
                            context.label + ": " +
                            formatRupiah(context.raw)
                    }
                }
            }
        }
    });
}


/* =========================================
   EKSPOR EXCEL
========================================= */

const tombolExport = document.getElementById("exportExcel");

if (tombolExport) {
    tombolExport.addEventListener("click", function() {
        if (typeof XLSX === "undefined") {
            alert("Library Excel belum berhasil dimuat.");
            return;
        }

        if (transaksi.length === 0) {
            alert("Belum ada transaksi untuk diekspor!");
            return;
        }

        const dataExcel = transaksi.map((item, index) => ({
            "No": index + 1,
            "Nama Transaksi": item.nama,
            "Jenis": item.jenis === "pemasukan"
                ? "Pemasukan"
                : "Pengeluaran",
            "Kategori": item.kategori,
            "Tanggal": formatTanggal(item.tanggal),
            "Jumlah (Rp)": item.jumlah
        }));

        const pemasukan = transaksi
            .filter(item => item.jenis === "pemasukan")
            .reduce(
                (total, item) => total + Number(item.jumlah),
                0
            );

        const pengeluaran = transaksi
            .filter(item => item.jenis === "pengeluaran")
            .reduce(
                (total, item) => total + Number(item.jumlah),
                0
            );

        const lembarTransaksi =
            XLSX.utils.json_to_sheet(dataExcel);

        lembarTransaksi["!cols"] = [
            { wch: 6 },
            { wch: 25 },
            { wch: 18 },
            { wch: 18 },
            { wch: 15 },
            { wch: 20 }
        ];

        const lembarRingkasan = XLSX.utils.aoa_to_sheet([
            ["LAPORAN KEUANGAN"],
            ["Total Pemasukan", pemasukan],
            ["Total Pengeluaran", pengeluaran],
            ["Total Saldo", pemasukan - pengeluaran]
        ]);

        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
            workbook,
            lembarTransaksi,
            "Riwayat Transaksi"
        );

        XLSX.utils.book_append_sheet(
            workbook,
            lembarRingkasan,
            "Ringkasan"
        );

        XLSX.writeFile(workbook, "Laporan_Keuangan.xlsx");

        alert("Laporan Excel berhasil dibuat!");
    });
}


/* =========================================
   EKSPOR PDF
========================================= */

const tombolDownloadPDF = document.getElementById("downloadPDF");

if (tombolDownloadPDF) {
    tombolDownloadPDF.addEventListener(
        "click",
        downloadLaporanPDF
    );
}

function downloadLaporanPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert("Library PDF belum berhasil dimuat.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF();

    const bulanDipilih =
        document.getElementById("bulanLaporan")?.value ||
        bulanSaatIni();

    const namaBulan = new Date(bulanDipilih + "-01")
        .toLocaleDateString("id-ID", {
            month: "long",
            year: "numeric"
        });

    const dataBulan = transaksi.filter(item =>
        ambilBulanTransaksi(item.tanggal) === bulanDipilih
    );

    let pemasukan = 0;
    let pengeluaran = 0;

    const kategori = {};

    dataBulan.forEach(item => {
        const jumlah = Number(item.jumlah) || 0;

        if (item.jenis === "pemasukan") {
            pemasukan += jumlah;
        } else {
            pengeluaran += jumlah;

            const nama = item.kategori || "Lainnya";

            kategori[nama] =
                (kategori[nama] || 0) + jumlah;
        }
    });

    const terbesar = Object.entries(kategori)
        .sort((a, b) => b[1] - a[1])[0];

    const rupiah = jumlah =>
        "Rp " + Number(jumlah).toLocaleString("id-ID");

    pdf.setFontSize(20);
    pdf.text("LAPORAN KEUANGAN", 15, 20);

    pdf.setFontSize(12);
    pdf.text("Finance Tracker", 15, 29);
    pdf.text("Periode: " + namaBulan, 15, 38);

    pdf.line(15, 43, 195, 43);

    pdf.setFontSize(14);
    pdf.text("Ringkasan Keuangan", 15, 54);

    pdf.setFontSize(11);
    pdf.text(
        "Total Pemasukan: " + rupiah(pemasukan),
        15,
        65
    );

    pdf.text(
        "Total Pengeluaran: " + rupiah(pengeluaran),
        15,
        74
    );

    pdf.text(
        "Selisih: " + rupiah(pemasukan - pengeluaran),
        15,
        83
    );

    pdf.line(15, 90, 195, 90);

    pdf.setFontSize(14);
    pdf.text("Kategori Pengeluaran Terbesar", 15, 101);

    pdf.setFontSize(11);

    pdf.text(
        terbesar
            ? terbesar[0] + ": " + rupiah(terbesar[1])
            : "Belum ada pengeluaran.",
        15,
        111
    );

    pdf.line(15, 118, 195, 118);

    pdf.setFontSize(14);
    pdf.text("Rincian Transaksi", 15, 129);

    let posisiY = 140;

    pdf.setFontSize(9);

    if (dataBulan.length === 0) {
        pdf.text(
            "Belum ada transaksi pada bulan ini.",
            15,
            posisiY
        );
    } else {
        dataBulan.forEach((item, index) => {
            if (posisiY > 275) {
                pdf.addPage();
                posisiY = 20;
            }

            const jenis = item.jenis === "pemasukan"
                ? "Pemasukan"
                : "Pengeluaran";

            pdf.text([
                `${index + 1}. ${item.nama}`,
                `   ${jenis} | ${item.kategori || "Lainnya"}`,
                `   ${formatTanggal(item.tanggal)} | ${rupiah(item.jumlah)}`
            ], 15, posisiY);

            posisiY += 18;
        });
    }

    pdf.save(`Laporan_Keuangan_${bulanDipilih}.pdf`);
}


/* =========================================
   KONEKSI INTERNET
========================================= */

window.addEventListener("offline", function() {
    ubahStatusSinkronisasi(
        "Gagal sinkronisasi",
        "Internet terputus. Perubahan baru belum dapat disimpan."
    );
});

window.addEventListener("online", function() {
    if (!currentUser) return;

    ambilDataSupabase().catch(error => {
        console.error(error);

        ubahStatusSinkronisasi(
            "Gagal sinkronisasi",
            error.message
        );
    });
});


/* =========================================
   LOGOUT
========================================= */

async function logout() {
    const konfirmasi = await konfirmasiModern(
        "Apakah kamu ingin keluar dari akun?"
    );

    if (!konfirmasi) return;

    try {
        if (logoutButton) {
            logoutButton.disabled = true;
        }

        const hasil = await supabaseClient.auth.signOut();

        if (hasil.error) {
            throw hasil.error;
        }

        window.location.href = "login.html";

    } catch (error) {
        console.error("Gagal logout:", error);

        tampilkanNotifikasi(
            "Gagal keluar dari akun: " + error.message,
            "error"
        );

        if (logoutButton) {
            logoutButton.disabled = false;
        }
    }
}


/* =========================================
   MULAI APLIKASI
========================================= */

async function mulaiAplikasi() {
    try {
        ubahStatusSinkronisasi(
            "Menyinkronkan...",
            "Memeriksa sesi akun..."
        );

        const hasilSesi =
            await supabaseClient.auth.getSession();

        if (hasilSesi.error) {
            throw hasilSesi.error;
        }

        const session = hasilSesi.data.session;

        if (!session) {
            window.location.href = "login.html";
            return;
        }

        currentUser = session.user;

// Tampilkan informasi akun yang sedang login.
tampilkanInformasiAkun(currentUser);

await ambilDataSupabase();
    } catch (error) {
        console.error(
            "Aplikasi gagal dimulai:",
            error
        );

        ubahStatusSinkronisasi(
            "Gagal sinkronisasi",
            error.message
        );

        alert(
            "Gagal menghubungkan aplikasi ke Supabase: " +
            error.message
        );
    }
}

mulaiAplikasi();

/* =========================================
   MENU AKUN DAN PROFIL PENGGUNA
========================================= */

const accountButton = document.getElementById("accountButton");
const accountDropdown = document.getElementById("accountDropdown");
const accountWrapper = document.getElementById("accountWrapper");
const logoutButton = document.getElementById("logoutButton");

function tampilkanInformasiAkun(user) {
    if (!user) return;

    const email = user.email || "Email tidak tersedia";
    const nama = email.includes("@")
        ? email.split("@")[0]
        : "Pengguna";

    const inisial = nama
        .split(/[._\s-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(kata => kata.charAt(0).toUpperCase())
        .join("") || "FT";

    const elemenNama = [
        document.getElementById("profileName"),
        document.getElementById("dropdownName")
    ];

    const elemenEmail = [
        document.getElementById("profileEmail"),
        document.getElementById("dropdownEmail")
    ];

    const elemenAvatar = [
        document.getElementById("profileAvatar"),
        document.getElementById("dropdownAvatar")
    ];

    elemenNama.forEach(elemen => {
        if (elemen) elemen.textContent = nama;
    });

    elemenEmail.forEach(elemen => {
        if (elemen) elemen.textContent = email;
    });

    elemenAvatar.forEach(elemen => {
        if (elemen) elemen.textContent = inisial;
    });
}

function tutupMenuAkun() {
    if (!accountDropdown || !accountButton) return;

    accountDropdown.hidden = true;
    accountDropdown.classList.remove("show");
    accountButton.setAttribute("aria-expanded", "false");
}

function toggleMenuAkun() {
    if (!accountDropdown || !accountButton) return;

    const sedangTerbuka = !accountDropdown.hidden;

    accountDropdown.hidden = sedangTerbuka;
    accountDropdown.classList.toggle("show", !sedangTerbuka);

    accountButton.setAttribute(
        "aria-expanded",
        String(!sedangTerbuka)
    );
}

if (accountButton && accountDropdown) {
    accountButton.addEventListener("click", function(event) {
        event.stopPropagation();
        toggleMenuAkun();
    });
}

document.addEventListener("click", function(event) {
    if (
        accountWrapper &&
        !accountWrapper.contains(event.target)
    ) {
        tutupMenuAkun();
    }
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") {
        tutupMenuAkun();
    }
});


/* =========================================
   TOMBOL LOGOUT
========================================= */

if (logoutButton) {
    logoutButton.addEventListener("click", logout);
}


/* =========================================
   NAVIGASI SIDEBAR
========================================= */

const semuaNavLink = document.querySelectorAll(
    ".sidebar-nav .nav-link, .welcome-button, .quick-card"
);

const semuaSection = document.querySelectorAll(
    ".content-section"
);

const breadcrumbTitle = document.getElementById(
    "breadcrumbTitle"
);

function bukaSection(namaSection) {
    const sectionTujuan = document.getElementById(namaSection);

    if (!sectionTujuan) return;

    semuaSection.forEach(section => {
        section.classList.toggle(
            "active",
            section.id === namaSection
        );
    });

    document.querySelectorAll(".sidebar-nav .nav-link")
        .forEach(link => {
            link.classList.toggle(
                "active",
                link.dataset.section === namaSection
            );
        });

    if (breadcrumbTitle) {
        const linkAktif = document.querySelector(
            `.sidebar-nav .nav-link[data-section="${namaSection}"]`
        );

        breadcrumbTitle.textContent = linkAktif
            ? linkAktif.textContent.trim()
            : namaSection;
    }

    tutupMenuAkun();

    document.getElementById("sidebar")?.classList.remove("open");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    if (namaSection === "grafik" && grafikKeuangan) {
        grafikKeuangan.resize();
    }
}

semuaNavLink.forEach(link => {
    link.addEventListener("click", function(event) {
        const namaSection = this.dataset.section ||
            this.getAttribute("href")?.replace("#", "");

        if (!namaSection) return;

        event.preventDefault();

        bukaSection(namaSection);

        history.replaceState(null, "", `#${namaSection}`);
    });
});
// Navigasi awal berdasarkan URL
document.addEventListener("DOMContentLoaded", function() {
    const sectionAwal = window.location.hash.replace("#", "");

    if (sectionAwal && document.getElementById(sectionAwal)) {
        bukaSection(sectionAwal);
    } else {
        bukaSection("dashboard");
    }
});


/* =========================================
   TANGGAL DASHBOARD
========================================= */

const tanggalHariIni = document.getElementById(
    "tanggalHariIni"
);

if (tanggalHariIni) {
    tanggalHariIni.textContent = new Date()
        .toLocaleDateString("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
}


/* =========================================
   MENU MOBILE
========================================= */

const mobileMenu = document.getElementById("mobileMenu");
const sidebar = document.getElementById("sidebar");

if (mobileMenu && sidebar) {
    mobileMenu.addEventListener("click", function() {
        sidebar.classList.toggle("open");
    });

    document.addEventListener("click", function(event) {
        if (
            window.innerWidth <= 760 &&
            !sidebar.contains(event.target) &&
            !mobileMenu.contains(event.target)
        ) {
            sidebar.classList.remove("open");
        }
    });
}


/* =========================================
   PERBARUI INFORMASI AKUN
========================================= */

async function perbaruiProfilAkun() {
    const hasil = await supabaseClient.auth.getUser();

    if (hasil.error) {
        console.error(
            "Gagal mengambil informasi akun:",
            hasil.error
        );
        return;
    }

    if (hasil.data.user) {
        currentUser = hasil.data.user;
        tampilkanInformasiAkun(currentUser);
    }
}

// Perbarui profil saat sesi pengguna berubah.
supabaseClient.auth.onAuthStateChange((event, session) => {

    if (event === "SIGNED_OUT") {
        window.location.href = "login.html";
        return;
    }

    if (session?.user) {
        currentUser = session.user;
        tampilkanInformasiAkun(currentUser);
    }

});