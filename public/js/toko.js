// =========================================================
// HALAMAN TOKO (index.html)
// Fetch API + DOM + localStorage
// =========================================================

// ---------- Elemen HTML ----------
const daftarProduk = document.querySelector('#daftar-produk');
const infoKosong = document.querySelector('#info-kosong');
const inputCari = document.querySelector('#input-cari');
const pilihKategori = document.querySelector('#pilih-kategori');

const btnKeranjang = document.querySelector('#btn-keranjang');
const jumlahKeranjang = document.querySelector('#jumlah-keranjang');
const dialogKeranjang = document.querySelector('#dialog-keranjang');
const tutupKeranjang = document.querySelector('#tutup-keranjang');
const keranjangKosong = document.querySelector('#keranjang-kosong');
const daftarKeranjang = document.querySelector('#daftar-keranjang');
const areaCheckout = document.querySelector('#area-checkout');
const totalHarga = document.querySelector('#total-harga');
const formCheckout = document.querySelector('#form-checkout');
const toastEl = document.querySelector('#toast');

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

// Mengambil data dari server. Jika gagal, lempar error berisi pesan dari server.
async function panggilApi(url, opsi) {
  const respon = await fetch(url, opsi);
  const data = await respon.json();
  if (!respon.ok) throw new Error(data.pesan || 'Terjadi kesalahan.');
  return data;
}

// ---------- Keranjang (disimpan di localStorage) ----------
// Bentuk data: [{ id, nama, harga, stok, jumlah }]
function muatKeranjang() {
  try {
    const data = JSON.parse(localStorage.getItem('keranjang'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

let keranjang = muatKeranjang();

function simpanKeranjang() {
  localStorage.setItem('keranjang', JSON.stringify(keranjang));
  renderKeranjang();
}

function tambahKeKeranjang(produk) {
  const ada = keranjang.find((item) => item.id === produk.id);
  if (ada) {
    if (ada.jumlah >= produk.stok) {
      tampilToast('Jumlah sudah mencapai stok yang tersedia.', 'error');
      return;
    }
    ada.jumlah++;
    ada.stok = produk.stok;
  } else {
    keranjang.push({ id: produk.id, nama: produk.nama, harga: produk.harga, stok: produk.stok, jumlah: 1 });
  }
  simpanKeranjang();
  tampilToast(`"${produk.nama}" masuk keranjang.`, 'sukses');
}

function ubahJumlah(id, perubahan) {
  const item = keranjang.find((i) => i.id === id);
  if (!item) return;

  const jumlahBaru = item.jumlah + perubahan;
  if (jumlahBaru < 1) {
    keranjang = keranjang.filter((i) => i.id !== id);
  } else if (jumlahBaru > item.stok) {
    tampilToast('Jumlah sudah mencapai stok yang tersedia.', 'error');
    return;
  } else {
    item.jumlah = jumlahBaru;
  }
  simpanKeranjang();
}

function renderKeranjang() {
  daftarKeranjang.innerHTML = '';

  const totalItem = keranjang.reduce((n, i) => n + i.jumlah, 0);
  jumlahKeranjang.textContent = totalItem;

  const kosong = keranjang.length === 0;
  keranjangKosong.hidden = !kosong;
  areaCheckout.hidden = kosong;

  let total = 0;
  for (const item of keranjang) {
    total += item.harga * item.jumlah;

    const li = document.createElement('li');
    li.className = 'item-keranjang';

    const info = document.createElement('div');
    info.className = 'item-info';
    const nama = document.createElement('div');
    nama.className = 'item-nama';
    nama.textContent = item.nama; // textContent = aman dari XSS
    const harga = document.createElement('div');
    harga.className = 'item-harga';
    harga.textContent = `${rupiah(item.harga)} x ${item.jumlah} = ${rupiah(item.harga * item.jumlah)}`;
    info.append(nama, harga);

    const jumlah = document.createElement('div');
    jumlah.className = 'item-jumlah';
    const kurang = document.createElement('button');
    kurang.textContent = '−';
    kurang.addEventListener('click', () => ubahJumlah(item.id, -1));
    const angka = document.createElement('span');
    angka.textContent = item.jumlah;
    const tambah = document.createElement('button');
    tambah.textContent = '+';
    tambah.addEventListener('click', () => ubahJumlah(item.id, 1));
    jumlah.append(kurang, angka, tambah);

    li.append(info, jumlah);
    daftarKeranjang.append(li);
  }
  totalHarga.textContent = rupiah(total);
}

// ---------- Tampilan produk ----------
function buatKartuProduk(produk) {
  const kartu = document.createElement('article');
  kartu.className = 'kartu-produk';

  const gambar = document.createElement('div');
  gambar.className = 'gambar-produk';
  if (produk.gambar) {
    const img = document.createElement('img');
    img.src = produk.gambar;
    img.alt = produk.nama;
    img.addEventListener('error', () => {
      img.remove();
      gambar.textContent = '🛍️';
    });
    gambar.append(img);
  } else {
    gambar.textContent = '🛍️';
  }

  const isi = document.createElement('div');
  isi.className = 'isi-produk';

  const kategori = document.createElement('div');
  kategori.className = 'kategori-produk';
  kategori.textContent = produk.kategori;

  const nama = document.createElement('div');
  nama.className = 'nama-produk';
  nama.textContent = produk.nama;

  const deskripsi = document.createElement('div');
  deskripsi.className = 'deskripsi-produk';
  deskripsi.textContent = produk.deskripsi || '';

  const harga = document.createElement('div');
  harga.className = 'harga-produk';
  harga.textContent = rupiah(produk.harga);

  const stok = document.createElement('div');
  stok.className = 'stok-produk';
  stok.textContent = produk.stok > 0 ? `Stok: ${produk.stok}` : 'Stok habis';

  const tombol = document.createElement('button');
  tombol.className = 'btn btn-utama';
  tombol.textContent = produk.stok > 0 ? '+ Keranjang' : 'Habis';
  tombol.disabled = produk.stok === 0;
  tombol.addEventListener('click', () => tambahKeKeranjang(produk));

  isi.append(kategori, nama, deskripsi, harga, stok, tombol);
  kartu.append(gambar, isi);
  return kartu;
}

async function muatProduk() {
  const params = new URLSearchParams();
  if (inputCari.value.trim()) params.set('cari', inputCari.value.trim());
  if (pilihKategori.value) params.set('kategori', pilihKategori.value);

  try {
    const produk = await panggilApi('/api/produk?' + params.toString());
    daftarProduk.innerHTML = '';
    infoKosong.hidden = produk.length > 0;
    produk.forEach((p) => daftarProduk.append(buatKartuProduk(p)));
  } catch (err) {
    tampilToast(err.message, 'error');
  }
}

async function muatKategori() {
  try {
    const daftar = await panggilApi('/api/kategori');
    for (const nama of daftar) {
      const opsi = document.createElement('option');
      opsi.value = nama;
      opsi.textContent = nama;
      pilihKategori.append(opsi);
    }
  } catch (err) {
    tampilToast(err.message, 'error');
  }
}

// ---------- Event ----------
// Search: tunggu 300 ms setelah berhenti mengetik supaya tidak memanggil server terus-menerus
let timerCari;
inputCari.addEventListener('input', () => {
  clearTimeout(timerCari);
  timerCari = setTimeout(muatProduk, 300);
});
pilihKategori.addEventListener('change', muatProduk);

btnKeranjang.addEventListener('click', () => dialogKeranjang.showModal());
tutupKeranjang.addEventListener('click', () => dialogKeranjang.close());

formCheckout.addEventListener('submit', async (e) => {
  e.preventDefault();

  const data = {
    nama: document.querySelector('#nama-pembeli').value,
    alamat: document.querySelector('#alamat-pembeli').value,
    items: keranjang.map((i) => ({ id_produk: i.id, jumlah: i.jumlah })),
  };

  try {
    const hasil = await panggilApi('/api/pesanan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    keranjang = [];
    simpanKeranjang();
    formCheckout.reset();
    dialogKeranjang.close();
    tampilToast(`Pesanan #${hasil.id} berhasil! Total ${rupiah(hasil.total)}`, 'sukses');
    muatProduk(); // stok berubah, muat ulang
  } catch (err) {
    tampilToast(err.message, 'error');
  }
});

// ---------- Mulai ----------
renderKeranjang();
muatKategori();
muatProduk();