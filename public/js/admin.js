// =========================================================
// HALAMAN ADMIN (admin.html)
// CRUD produk lewat Fetch API + daftar pesanan
// =========================================================

// ---------- Elemen HTML ----------
const formProduk = document.querySelector('#form-produk');
const judulForm = document.querySelector('#judul-form');
const btnSimpan = document.querySelector('#btn-simpan');
const btnBatal = document.querySelector('#btn-batal');
const isiTabelProduk = document.querySelector('#isi-tabel-produk');
const isiTabelPesanan = document.querySelector('#isi-tabel-pesanan');
const infoPesananKosong = document.querySelector('#info-pesanan-kosong');
const toastEl = document.querySelector('#toast');

const field = {
  id: document.querySelector('#produk-id'),
  nama: document.querySelector('#nama'),
  kategori: document.querySelector('#kategori'),
  harga: document.querySelector('#harga'),
  stok: document.querySelector('#stok'),
  gambar: document.querySelector('#gambar'),
  deskripsi: document.querySelector('#deskripsi'),
};

// ---------- Fungsi bantu ----------
function rupiah(angka) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(angka);
}

let timerToast;
function tampilToast(pesan, jenis = '') {
  toastEl.textContent = pesan;
  toastEl.className = 'toast ' + jenis;
  toastEl.hidden = false;
  clearTimeout(timerToast);
  timerToast = setTimeout(() => (toastEl.hidden = true), 3000);
}

async function panggilApi(url, opsi) {
  const respon = await fetch(url, opsi);
  const data = await respon.json();
  if (!respon.ok) throw new Error(data.pesan || 'Terjadi kesalahan.');
  return data;
}

// Membuat sel tabel <td> berisi teks (textContent = aman dari XSS)
function sel(teks) {
  const td = document.createElement('td');
  td.textContent = teks;
  return td;
}

// ---------- READ: tabel produk ----------
async function muatProduk() {
  try {
    const produk = await panggilApi('/api/produk');
    isiTabelProduk.innerHTML = '';

    for (const p of produk) {
      const tr = document.createElement('tr');
      tr.append(sel(p.id), sel(p.nama), sel(p.kategori), sel(rupiah(p.harga)), sel(p.stok));

      const tdAksi = document.createElement('td');
      const aksi = document.createElement('div');
      aksi.className = 'aksi-baris';

      const btnEdit = document.createElement('button');
      btnEdit.className = 'btn btn-garis btn-kecil';
      btnEdit.textContent = 'Edit';
      btnEdit.addEventListener('click', () => mulaiEdit(p));

      const btnHapus = document.createElement('button');
      btnHapus.className = 'btn btn-bahaya btn-kecil';
      btnHapus.textContent = 'Hapus';
      btnHapus.addEventListener('click', () => hapusProduk(p));

      aksi.append(btnEdit, btnHapus);
      tdAksi.append(aksi);
      tr.append(tdAksi);
      isiTabelProduk.append(tr);
    }
  } catch (err) {
    tampilToast(err.message, 'error');
  }
}

// ---------- READ: tabel pesanan ----------
async function muatPesanan() {
  try {
    const pesanan = await panggilApi('/api/pesanan');
    isiTabelPesanan.innerHTML = '';
    infoPesananKosong.hidden = pesanan.length > 0;

    for (const p of pesanan) {
      const tr = document.createElement('tr');
      tr.append(
        sel(p.id),
        sel(p.nama_pembeli),
        sel(p.alamat),
        sel(p.jumlah_barang),
        sel(rupiah(p.total)),
        sel(new Date(p.created_at).toLocaleString('id-ID'))
      );
      isiTabelPesanan.append(tr);
    }
  } catch (err) {
    tampilToast(err.message, 'error');
  }
}

// ---------- CREATE & UPDATE: form produk ----------
function resetForm() {
  formProduk.reset();
  field.id.value = '';
  judulForm.textContent = 'Tambah Produk';
  btnSimpan.textContent = 'Simpan';
  btnBatal.hidden = true;
}

function mulaiEdit(produk) {
  field.id.value = produk.id;
  field.nama.value = produk.nama;
  field.kategori.value = produk.kategori;
  field.harga.value = produk.harga;
  field.stok.value = produk.stok;
  field.gambar.value = produk.gambar || '';
  field.deskripsi.value = produk.deskripsi || '';

  judulForm.textContent = `Edit Produk #${produk.id}`;
  btnSimpan.textContent = 'Simpan Perubahan';
  btnBatal.hidden = false;
  formProduk.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

formProduk.addEventListener('submit', async (e) => {
  e.preventDefault();

  const data = {
    nama: field.nama.value,
    kategori: field.kategori.value,
    harga: field.harga.value,
    stok: field.stok.value,
    gambar: field.gambar.value,
    deskripsi: field.deskripsi.value,
  };

  // Jika ada id → UPDATE (PUT). Jika kosong → CREATE (POST).
  const sedangEdit = field.id.value !== '';
  const url = sedangEdit ? `/api/produk/${field.id.value}` : '/api/produk';
  const method = sedangEdit ? 'PUT' : 'POST';

  try {
    await panggilApi(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    tampilToast(sedangEdit ? 'Produk berhasil diubah.' : 'Produk berhasil ditambah.', 'sukses');
    resetForm();
    muatProduk();
  } catch (err) {
    tampilToast(err.message, 'error');
  }
});

btnBatal.addEventListener('click', resetForm);

// ---------- DELETE ----------
async function hapusProduk(produk) {
  if (!confirm(`Hapus produk "${produk.nama}"?`)) return;

  try {
    await panggilApi(`/api/produk/${produk.id}`, { method: 'DELETE' });
    tampilToast('Produk berhasil dihapus.', 'sukses');
    if (field.id.value === String(produk.id)) resetForm();
    muatProduk();
  } catch (err) {
    tampilToast(err.message, 'error');
  }
}

// ---------- Mulai ----------
muatProduk();
muatPesanan();
